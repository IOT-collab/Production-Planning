"""Shared SQLite / Azure SQL and document storage for the ERP."""
from __future__ import annotations

import contextlib
import os
from pathlib import Path
import re
import sqlite3
import struct

BASE = Path(__file__).resolve().parent.parent
ROOT = Path(os.environ.get("DATA_DIR", str(BASE / "data"))).resolve()
LOCAL = (os.environ.get("VERTEX_LOCAL", "1") == "1"
         and not os.environ.get("WEBSITE_SITE_NAME")
         and os.environ.get("NODE_ENV") != "production")
SUPPLY_DDL = """CREATE TABLE SupplyOrders (
 po nvarchar(64) PRIMARY KEY, itemCode varchar(32) NOT NULL REFERENCES Inventory(itemCode),
 vendor nvarchar(150) NOT NULL, qty int NOT NULL, remaining int NOT NULL, eta varchar(10) NOT NULL
);"""
DISTRIBUTION_DDL = """CREATE TABLE DesignDistributions (
 project varchar(48) NOT NULL REFERENCES Projects(id), copyType varchar(16) NOT NULL
 CHECK(copyType IN ('mechanical','assembly')), rev int NOT NULL,
 processDate varchar(10) NOT NULL, personIncharge nvarchar(150) NOT NULL,
 blobId varchar(40) NOT NULL UNIQUE, filename nvarchar(240) NOT NULL,
 bytes int NOT NULL, sha256 varchar(64) NOT NULL, versionNo int NOT NULL,
 PRIMARY KEY(project,copyType,rev)
);"""
DIRECT_DESIGNS_DDL = """CREATE TABLE DirectDesignEntries (
 id varchar(48) PRIMARY KEY, customer nvarchar(150) NOT NULL, panel nvarchar(100) NOT NULL,
 created varchar(32) NOT NULL, updated varchar(32) NOT NULL
);
CREATE TABLE DirectDesignCopies (
 entryId varchar(48) NOT NULL REFERENCES DirectDesignEntries(id), copyType varchar(16) NOT NULL
 CHECK(copyType IN ('mechanical','assembly')), rev int NOT NULL,
 processDate varchar(10) NOT NULL, personIncharge nvarchar(150) NOT NULL,
 blobId varchar(40) NOT NULL UNIQUE, filename nvarchar(240) NOT NULL,
 bytes int NOT NULL, sha256 varchar(64) NOT NULL, PRIMARY KEY(entryId,copyType,rev)
);"""
PRODUCTION_UPDATE_DDL = """CREATE TABLE ProductionUpdates (
 updateId varchar(40) PRIMARY KEY, project varchar(48) NOT NULL REFERENCES Projects(id),
 stageKey varchar(32) NOT NULL CHECK(stageKey IN ('laser-cutting','bending-machine','welding-work',
 'grinding','surfacing','treatment-plant','paint-shop','assembly','filter','bush','wiring',
 'full-body-assembly')),
 processDate varchar(10) NOT NULL, workerName nvarchar(150) NOT NULL,
 supervisorName nvarchar(150) NOT NULL, blobId varchar(40) NOT NULL UNIQUE,
 filename nvarchar(240) NOT NULL, bytes int NOT NULL, sha256 varchar(64) NOT NULL,
 completedQty int, delayReason nvarchar(1000) NOT NULL DEFAULT '', downtimeHours real,
 created varchar(32) NOT NULL, actor varchar(64) NOT NULL
);"""
CAPACITY_SETTINGS_DDL = """CREATE TABLE CapacitySettings (
 stationKey varchar(8) PRIMARY KEY, crew int NOT NULL CHECK(crew BETWEEN 0 AND 99)
);"""
QUALITY_INSPECTION_DDL = """CREATE TABLE QualityInspections (
 inspectionId varchar(40) PRIMARY KEY, project varchar(48) NOT NULL REFERENCES Projects(id),
 stageKey varchar(32) NOT NULL CHECK(stageKey IN ('laser-cutting','bending-machine','welding-work',
 'grinding','surfacing','treatment-plant','paint-shop','assembly','filter','bush','wiring',
 'full-body-assembly')),
 reviewNo int NOT NULL CHECK(reviewNo BETWEEN 1 AND 3),
 reviewResult nvarchar(16) CHECK(reviewResult IN ('Approved','Failed')), processDate varchar(10) NOT NULL,
 inspectionTime varchar(5) NOT NULL, inspectionIncharge nvarchar(150) NOT NULL,
 blobId varchar(40) UNIQUE, filename nvarchar(240), bytes int, sha256 varchar(64),
 created varchar(32) NOT NULL, actor varchar(64) NOT NULL
);"""
CLIENT_CERTIFICATION_DDL = """CREATE TABLE ClientCertifications (
 certificationId varchar(40) PRIMARY KEY, project varchar(48) NOT NULL REFERENCES Projects(id),
 reviewNo int NOT NULL CHECK(reviewNo BETWEEN 1 AND 3),
 reviewResult nvarchar(16) NOT NULL CHECK(reviewResult IN ('Approved','Failed')),
 processDate varchar(10) NOT NULL, processTime varchar(5) NOT NULL,
 personIncharge nvarchar(150) NOT NULL, blobId varchar(40) UNIQUE,
 filename nvarchar(240), bytes int, sha256 varchar(64),
 created varchar(32) NOT NULL, actor varchar(64) NOT NULL,
 UNIQUE(project,reviewNo)
);"""


class Store:
    def __init__(self):
        self.local = LOCAL
        self.root = ROOT
        self.blobs = None
        self.identity = None
        if self.local:
            (self.root / "files").mkdir(parents=True, exist_ok=True)
        else:
            from azure.identity import AzureCliCredential, ManagedIdentityCredential
            from azure.storage.blob import BlobServiceClient
            self.identity = (AzureCliCredential() if os.environ.get("MIGRATION_CLI") == "1"
                             and not os.environ.get("WEBSITE_SITE_NAME") else ManagedIdentityCredential())
            account = os.environ["BLOB_ACCOUNT"]
            self.blobs = BlobServiceClient(
                f"https://{account}.blob.core.windows.net", credential=self.identity
            ).get_container_client(os.environ["BLOB_CONTAINER"])

    def connect(self):
        if self.local:
            conn = sqlite3.connect(self.root / "vertex.sqlite", timeout=10)
            conn.row_factory = sqlite3.Row
            conn.execute("PRAGMA foreign_keys=ON")
            return conn
        import pyodbc
        token = self.identity.get_token("https://database.windows.net/.default").token.encode("utf-16-le")
        packed = struct.pack("<I", len(token)) + token
        return pyodbc.connect(
            "Driver={ODBC Driver 18 for SQL Server};"
            f"Server=tcp:{os.environ['SQL_SERVER']},1433;"
            f"Database={os.environ['SQL_DATABASE']};Encrypt=yes;",
            attrs_before={1256: packed}, autocommit=False,
        )

    @contextlib.contextmanager
    def transaction(self):
        conn = self.connect()
        try:
            if self.local:
                conn.execute("BEGIN IMMEDIATE")
            yield Query(conn, self.local)
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def initialize_local(self):
        if not self.local:
            return
        import json
        items = json.loads((BASE / "items.json").read_text(encoding="utf-8-sig"))
        if len(items) != 5450 or any(x["serialNo"] != i for i, x in enumerate(items, 1)):
            raise ValueError("Invalid inventory sequence")
        conn = self.connect()
        try:
            conn.execute("PRAGMA journal_mode=WAL")
            schema = (BASE / "schema.sql").read_text(encoding="utf-8-sig")
            if not conn.execute("SELECT name FROM sqlite_master WHERE name='Projects'").fetchone():
                conn.executescript(schema.replace("nvarchar(max)", "text"))
            if "planData" not in {r["name"] for r in conn.execute("PRAGMA table_info(Projects)")}:
                conn.execute("ALTER TABLE Projects ADD planData text")
            if "costingIncharge" not in {r["name"] for r in conn.execute("PRAGMA table_info(Projects)")}:
                conn.execute("ALTER TABLE Projects ADD costingIncharge nvarchar(150) NOT NULL DEFAULT ''")
            columns = {r["name"] for r in conn.execute("PRAGMA table_info(Projects)")}
            for column, datatype in (("orderClass", "nvarchar(32)"), ("enquiryDeadline", "varchar(32)")):
                if column not in columns:
                    conn.execute(f"ALTER TABLE Projects ADD {column} {datatype}")
            if not conn.execute("SELECT name FROM sqlite_master WHERE name='IncomingOrders'").fetchone():
                conn.executescript((BASE / "incoming-orders.sql").read_text(encoding="utf-8-sig"))
            if not conn.execute("SELECT name FROM sqlite_master WHERE name='Specifications'").fetchone():
                conn.executescript((BASE / "specifications.sql").read_text(encoding="utf-8-sig"))
            conn.execute(DISTRIBUTION_DDL.replace("CREATE TABLE", "CREATE TABLE IF NOT EXISTS"))
            for statement in DIRECT_DESIGNS_DDL.split(";"):
                if statement.strip():
                    conn.execute(statement.replace("CREATE TABLE", "CREATE TABLE IF NOT EXISTS"))
            conn.execute(PRODUCTION_UPDATE_DDL.replace("CREATE TABLE", "CREATE TABLE IF NOT EXISTS"))
            conn.execute(CAPACITY_SETTINGS_DDL.replace("CREATE TABLE", "CREATE TABLE IF NOT EXISTS"))
            conn.execute(QUALITY_INSPECTION_DDL.replace("CREATE TABLE", "CREATE TABLE IF NOT EXISTS"))
            conn.execute(CLIENT_CERTIFICATION_DDL.replace("CREATE TABLE", "CREATE TABLE IF NOT EXISTS"))
            quality_columns = {r["name"] for r in conn.execute("PRAGMA table_info(QualityInspections)")}
            if "reviewResult" not in quality_columns:
                conn.execute("ALTER TABLE QualityInspections ADD reviewResult nvarchar(16)")
            production_columns = {r["name"] for r in conn.execute("PRAGMA table_info(ProductionUpdates)")}
            for column, datatype in (("completedQty", "int"), ("delayReason", "nvarchar(1000) NOT NULL DEFAULT ''"),
                                     ("downtimeHours", "real")):
                if column not in production_columns:
                    conn.execute(f"ALTER TABLE ProductionUpdates ADD {column} {datatype}")
            if "readyForProposal" not in {r["name"] for r in conn.execute("PRAGMA table_info(IncomingOrders)")}:
                conn.execute("ALTER TABLE IncomingOrders ADD readyForProposal int NOT NULL DEFAULT 1")
                conn.execute("UPDATE IncomingOrders SET readyForProposal=0 WHERE project IN "
                             "(SELECT id FROM Projects WHERE step=1)")
                conn.commit()
            for table in ("Events", "IncomingOrders"):
                if "processDate" not in {r["name"] for r in conn.execute(f"PRAGMA table_info({table})")}:
                    conn.execute(f"ALTER TABLE {table} ADD processDate varchar(10)")
            if "personIncharge" not in {r["name"] for r in conn.execute("PRAGMA table_info(Events)")}:
                conn.execute("ALTER TABLE Events ADD personIncharge nvarchar(150)")
            conn.execute("BEGIN IMMEDIATE")
            ddl = (BASE / "inventory.sql").read_text(encoding="utf-8-sig")
            conn.execute(ddl.replace("CREATE TABLE", "CREATE TABLE IF NOT EXISTS"))
            conn.execute(SUPPLY_DDL.replace("CREATE TABLE", "CREATE TABLE IF NOT EXISTS"))
            conn.executemany(
                "INSERT INTO Inventory(serialNo,itemName,itemCode,hsnCode,unitName) "
                "VALUES (:serialNo,:itemName,:itemCode,:hsnCode,:unitName) "
                "ON CONFLICT(itemCode) DO NOTHING", items,
            )
            from .incoming import backfill
            from .workflow import route_removed_approval
            q = Query(conn, self.local)
            route_removed_approval(q)
            backfill(q)
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def put(self, name, data):
        if self.local:
            with (self.root / "files" / name).open("xb") as f:
                f.write(data)
        else:
            self.blobs.get_blob_client(name).upload_blob(data, overwrite=False)

    def get(self, name):
        if self.local:
            return (self.root / "files" / name).read_bytes()
        return self.blobs.get_blob_client(name).download_blob().readall()


class Query:
    def __init__(self, conn, local):
        self.conn, self.local = conn, local

    def __call__(self, sql, params=None):
        params = params or {}
        if self.local:
            cursor = self.conn.execute(sql, params)
        else:
            values = []
            def replace(match):
                values.append(params[match.group(1)])
                return "?"
            statement = re.sub(r"@(\w+)", replace, sql)
            cursor = self.conn.cursor().execute(statement, *values)
        if sql.lstrip().upper().startswith("SELECT"):
            names = [col[0] for col in cursor.description]
            return [dict(zip(names, row)) for row in cursor.fetchall()]
        return cursor.rowcount


store = Store()
