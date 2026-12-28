"""Initialize or upgrade the ERP database. Run explicitly before cloud startup."""
import json

from .store import (BASE, CAPACITY_SETTINGS_DDL, CLIENT_CERTIFICATION_DDL, DIRECT_DESIGNS_DDL, DISTRIBUTION_DDL,
                    PRODUCTION_UPDATE_DDL, QUALITY_INSPECTION_DDL, SUPPLY_DDL, store)


def migrate():
    if store.local:
        store.initialize_local()
        return

    items = json.loads((BASE / "items.json").read_text(encoding="utf-8-sig"))
    if len(items) != 5450 or any(item["serialNo"] != i for i, item in enumerate(items, 1)):
        raise ValueError("Invalid inventory sequence")

    conn = store.connect()
    try:
        cursor = conn.cursor()
        cursor.execute("SET QUOTED_IDENTIFIER ON; SET ANSI_NULLS ON; SET XACT_ABORT ON;")
        if cursor.execute("SELECT OBJECT_ID('dbo.Projects', 'U')").fetchone()[0] is None:
            schema = (BASE / "schema.sql").read_text(encoding="utf-8-sig")
            for statement in schema.split(";"):
                if statement.strip():
                    cursor.execute(statement)
        if cursor.execute("SELECT COL_LENGTH('dbo.Projects', 'planData')").fetchone()[0] is None:
            cursor.execute("ALTER TABLE Projects ADD planData nvarchar(max)")
        if cursor.execute("SELECT COL_LENGTH('dbo.Projects', 'costingIncharge')").fetchone()[0] is None:
            cursor.execute("ALTER TABLE Projects ADD costingIncharge nvarchar(150) NOT NULL DEFAULT ''")
        if cursor.execute("SELECT COL_LENGTH('dbo.Projects', 'orderClass')").fetchone()[0] is None:
            cursor.execute("ALTER TABLE Projects ADD orderClass nvarchar(32)")
        if cursor.execute("SELECT COL_LENGTH('dbo.Projects', 'enquiryDeadline')").fetchone()[0] is None:
            cursor.execute("ALTER TABLE Projects ADD enquiryDeadline varchar(32)")
        if cursor.execute("SELECT OBJECT_ID('dbo.Inventory', 'U')").fetchone()[0] is None:
            cursor.execute((BASE / "inventory.sql").read_text(encoding="utf-8-sig"))
        if cursor.execute("SELECT OBJECT_ID('dbo.SupplyOrders', 'U')").fetchone()[0] is None:
            cursor.execute(SUPPLY_DDL)
        if cursor.execute("SELECT OBJECT_ID('dbo.IncomingOrders', 'U')").fetchone()[0] is None:
            ddl = (BASE / "incoming-orders.sql").read_text(encoding="utf-8-sig")
            ddl = ddl.replace("INTEGER PRIMARY KEY AUTOINCREMENT", "int IDENTITY(1,1) PRIMARY KEY")
            for statement in ddl.split(";"):
                if statement.strip():
                    cursor.execute(statement)
        if cursor.execute("SELECT COL_LENGTH('dbo.IncomingOrders', 'readyForProposal')").fetchone()[0] is None:
            cursor.execute("ALTER TABLE IncomingOrders ADD readyForProposal int NOT NULL DEFAULT 1")
            cursor.execute("UPDATE IncomingOrders SET readyForProposal=0 WHERE project IN "
                           "(SELECT id FROM Projects WHERE step=1)")
        if cursor.execute("SELECT OBJECT_ID('dbo.Specifications', 'U')").fetchone()[0] is None:
            cursor.execute((BASE / "specifications.sql").read_text(encoding="utf-8-sig"))
        if cursor.execute("SELECT OBJECT_ID('dbo.DesignDistributions', 'U')").fetchone()[0] is None:
            cursor.execute(DISTRIBUTION_DDL)
        for table, statement in zip(("DirectDesignEntries", "DirectDesignCopies"),
                                    DIRECT_DESIGNS_DDL.split(";")):
            if statement.strip() and cursor.execute(
                    f"SELECT OBJECT_ID('dbo.{table}', 'U')").fetchone()[0] is None:
                cursor.execute(statement)
        if cursor.execute("SELECT OBJECT_ID('dbo.ProductionUpdates', 'U')").fetchone()[0] is None:
            cursor.execute(PRODUCTION_UPDATE_DDL)
        if cursor.execute("SELECT OBJECT_ID('dbo.CapacitySettings', 'U')").fetchone()[0] is None:
            cursor.execute(CAPACITY_SETTINGS_DDL)
        if cursor.execute("SELECT OBJECT_ID('dbo.QualityInspections', 'U')").fetchone()[0] is None:
            cursor.execute(QUALITY_INSPECTION_DDL)
        if cursor.execute("SELECT OBJECT_ID('dbo.ClientCertifications', 'U')").fetchone()[0] is None:
            cursor.execute(CLIENT_CERTIFICATION_DDL)
        if cursor.execute("SELECT COL_LENGTH('dbo.QualityInspections', 'reviewResult')").fetchone()[0] is None:
            cursor.execute("ALTER TABLE dbo.QualityInspections ADD reviewResult nvarchar(16) NULL "
                           "CONSTRAINT CK_QualityInspections_reviewResult "
                           "CHECK(reviewResult IN ('Approved','Failed'))")
        for table in ("Events", "IncomingOrders"):
            if cursor.execute(f"SELECT COL_LENGTH('dbo.{table}', 'processDate')").fetchone()[0] is None:
                cursor.execute(f"ALTER TABLE {table} ADD processDate varchar(10)")
        if cursor.execute("SELECT COL_LENGTH('dbo.Events', 'personIncharge')").fetchone()[0] is None:
            cursor.execute("ALTER TABLE Events ADD personIncharge nvarchar(150)")
        cursor.execute("""
            INSERT INTO Inventory(serialNo,itemName,itemCode,hsnCode,unitName)
            SELECT src.* FROM OPENJSON(CAST(? AS nvarchar(max)))
            WITH(serialNo int,itemName nvarchar(250),itemCode varchar(32),
                 hsnCode nvarchar(64),unitName nvarchar(32)) src
            WHERE NOT EXISTS (SELECT 1 FROM Inventory i WHERE i.itemCode=src.itemCode)
        """, json.dumps(items, ensure_ascii=False))
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    from .incoming import backfill
    from .workflow import route_removed_approval
    with store.transaction() as q:
        route_removed_approval(q)
        backfill(q)


if __name__ == "__main__":
    migrate()
    print("Schema and inventory ready")
