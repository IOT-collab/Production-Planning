"""Maintain BOM materials and versioned BOM files without advancing a workflow."""
import hashlib
import json
import re
from uuid import uuid4

from .store import store
from .workflow import Upload, check, now, permitted, process_date, value, visible


def save_bom(user, form):
    check(any(permitted(user, role) for role in ("Purchase", "Design", "Mechanical")),
          "Purchase, Design or Mechanical access required", 403)
    project = value(form, "id", 48, True)
    purchaser = value(form, "purchaserName", 150)
    try:
        version = int(value(form, "versionNo", 12, True))
        rows = json.loads(value(form, "materials", 100000, True))
    except (ValueError, TypeError):
        check(False, "Invalid BOM")
    check(isinstance(rows, list) and len(rows) <= 1000, "Invalid BOM rows")
    materials = []
    for row in rows:
        check(isinstance(row, dict), "Invalid BOM row")
        item, qty = str(row.get("item") or "").strip(), str(row.get("qty") or "").strip()
        check(0 < len(item) <= 200 and re.fullmatch(r"\d{1,9}", qty) and int(qty) > 0,
              "Enter a material and a positive whole-number quantity")
        materials.append((item, int(qty)))
    upload = form.get("bomFile")
    if isinstance(upload, Upload) and upload.data:
        check(len(upload.data) <= 10485760 and len(upload.name) <= 240
              and not re.search(r"[\\/\x00-\x1f]", upload.name)
              and re.search(r"\.(xlsx|csv)$", upload.name, re.I), "Invalid BOM file")
    else:
        upload = None
    with store.transaction() as q:
        found = q("SELECT * FROM Projects WHERE id=@id", {"id": project})
        check(found and visible(user, found[0]), "Project unavailable", 404)
        p = found[0]
        check(p["versionNo"] == version, "Reopen this BOM", 409)
        stamp = now()
        dated = process_date(form, stamp)
        count = q("UPDATE Projects SET versionNo=versionNo+1,updated=@stamp WHERE id=@id AND versionNo=@version",
                  {"stamp": stamp, "id": project, "version": version})
        check(count == 1, "Reopen this BOM", 409)
        q("DELETE FROM Materials WHERE project=@id", {"id": project})
        for index, (item, qty) in enumerate(materials):
            q("INSERT INTO Materials(project,itemIndex,item,qty) VALUES(@id,@index,@item,@qty)",
              {"id": project, "index": index, "item": item, "qty": qty})
        if upload:
            blob = str(uuid4())
            store.put(blob, upload.data)
            q("INSERT INTO Documents(project,kind,rev,blobId,filename,bytes,sha256,versionNo) "
              "SELECT @id,5,COALESCE(MAX(rev),0)+1,@blob,@name,@size,@hash,@version "
              "FROM Documents WHERE project=@id AND kind=5",
              {"id": project, "blob": blob, "name": upload.name, "size": len(upload.data),
               "hash": hashlib.sha256(upload.data).hexdigest(), "version": version + 1})
        q("INSERT INTO Events(project,versionNo,actor,actedAs,fromStep,toStep,decision,notes,created,snapshot,processDate,personIncharge) "
          "VALUES(@id,@version,@actor,@role,@step,@step,'BOM updated','',@stamp,@snapshot,@date,@purchaser)",
          {"id": project, "version": version + 1, "actor": user["id"], "role": user["roles"][0],
           "step": p["step"], "stamp": stamp, "date": dated, "purchaser": purchaser,
           "snapshot": json.dumps(materials)})
    return {"id": project}
