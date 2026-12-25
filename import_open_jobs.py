"""Build a separate local working database from CURRENT OPEN JOB.xlsx."""
import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import sqlite3
from uuid import uuid4
import xml.etree.ElementTree as ET
import zipfile

BASE = Path(__file__).resolve().parent
NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}


def read_jobs(path):
    with zipfile.ZipFile(path) as book:
        strings = []
        if "xl/sharedStrings.xml" in book.namelist():
            root = ET.fromstring(book.read("xl/sharedStrings.xml"))
            strings = ["".join(t.text or "" for t in si.iter("{" + NS["m"] + "}t")) for si in root]
        sheet = ET.fromstring(book.read("xl/worksheets/sheet1.xml"))
        rows = []
        for row in sheet.findall(".//m:sheetData/m:row", NS):
            cells = {}
            for cell in row.findall("m:c", NS):
                col = "".join(c for c in cell.get("r") if c.isalpha())
                v = cell.find("m:v", NS)
                value = v.text if v is not None else None
                if cell.get("t") == "s" and value is not None:
                    value = strings[int(value)]
                elif cell.get("t") == "inlineStr":
                    value = "".join(t.text or "" for t in cell.findall(".//m:t", NS))
                if value is not None:
                    cells[col] = value.strip()
            if cells:
                rows.append(cells)
    header = next(i for i, row in enumerate(rows) if row.get("A") == "S.NO")
    jobs, current = [], None
    for row in rows[header + 1:]:
        if row.get("A"):
            if not row.get("B") or not row.get("C"):
                raise ValueError("Incomplete job heading")
            current = {"serial": int(row["A"]), "number": row["B"], "client": row["C"], "items": []}
            jobs.append(current)
        elif row.get("C"):
            if current is None:
                raise ValueError("Panel without a job")
            qty = row.get("F", "").split(maxsplit=1)
            current["items"].append({"description": row["C"], "quantity": qty[0] if qty else "",
                                     "unit": qty[1] if len(qty) > 1 else "", "panelType": row.get("H", "")})
    if not jobs or len({j["serial"] for j in jobs}) != len(jobs) or any(not j["items"] for j in jobs):
        raise ValueError("Invalid job register")
    return jobs


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("workbook", type=Path)
    jobs = read_jobs(parser.parse_args().workbook)
    folder = BASE / "data" / "current"
    target, staging = folder / "vertex.sqlite", folder / "import-staging.sqlite"
    if target.exists() or staging.exists():
        raise SystemExit("Current workspace already exists; nothing overwritten.")
    folder.mkdir(parents=True, exist_ok=True)
    original = sqlite3.connect((BASE / "data" / "vertex.sqlite").resolve().as_uri() + "?mode=ro", uri=True)
    copy = sqlite3.connect(staging)
    try:
        original.backup(copy)
        copy.execute("PRAGMA foreign_keys=ON")
        with copy:
            for table in ("Deliveries", "Specifications", "Documents", "Materials", "Events",
                          "IncomingOrders", "Projects", "SupplyOrders"):
                copy.execute(f"DELETE FROM {table}")
            stamp = datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")
            for job in jobs:
                types = list(dict.fromkeys(i["panelType"] for i in job["items"] if i["panelType"]))
                source = {k: job[k] for k in ("serial", "number", "items")}
                source["tracking"] = False
                copy.execute("INSERT INTO Projects(id,customer,panel,source,detail,costingIncharge,step,versionNo,updated,planData) "
                             "VALUES(?,?,?,?,?,?,1,1,?,?)",
                             ("PR-" + str(uuid4()), job["client"], " / ".join(types), "", "", "", stamp,
                              json.dumps({"sourceJob": source}, ensure_ascii=False)))
        if copy.execute("PRAGMA foreign_key_check").fetchall() or copy.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
            raise ValueError("Database validation failed")
    finally:
        copy.close()
        original.close()
    staging.rename(target)
    print(f"Imported {len(jobs)} jobs and {sum(len(j['items']) for j in jobs)} panel rows.")


if __name__ == "__main__":
    main()
