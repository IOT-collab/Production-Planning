"""Daily shop-floor updates and process photos."""
import hashlib
import re
from uuid import uuid4

from .store import store
from .workflow import Upload, check, now, permitted, process_date, value, visible

PROCESSES = {
    "laser-cutting": "Laser Cutting",
    "bending-machine": "Bending Machine",
    "welding-work": "Welding Work",
    "grinding": "Grinding",
    "surfacing": "Surfacing",
    "treatment-plant": "Treatment Plant",
    "paint-shop": "Paint Shop",
    "assembly": "Assembly",
    "filter": "Filter",
    "bush": "Bush",
    "wiring": "Wiring",
    "full-body-assembly": "Full Body Assembly",
}
PHOTO = re.compile(r"\.(png|jpe?g|webp)$", re.I)


def save_daily_update(user, form):
    check(any(permitted(user, role) for role in ("Production", "Assembly", "Mechanical", "PlantHead")),
          "Production access required", 403)
    project = value(form, "id", 48, True)
    stage = value(form, "stageKey", 32, True)
    check(stage in PROCESSES, "Select a production process")
    dated = process_date(form)
    worker = value(form, "workerName", 150, True)
    supervisor = value(form, "supervisorName", 150, True)
    completed_raw = value(form, "completedQty", 6, True)
    check(re.fullmatch(r"\d{1,5}", completed_raw) and int(completed_raw) <= 10000,
          "Enter completed quantity from 0 to 10000")
    downtime_raw = value(form, "downtimeHours", 8, True)
    check(re.fullmatch(r"\d{1,2}(\.\d{1,2})?", downtime_raw), "Enter downtime from 0 to 24 hours")
    downtime_hours = float(downtime_raw)
    check(0 <= downtime_hours <= 24, "Enter downtime from 0 to 24 hours")
    delay_reason = value(form, "delayReason", 1000)
    upload = form.get("processPhoto")
    check(isinstance(upload, Upload) and upload.data, "Upload a process photo")
    check(len(upload.data) <= 10485760 and len(upload.name) <= 240
          and not re.search(r"[\\/\x00-\x1f]", upload.name) and PHOTO.search(upload.name),
          "Use a JPG, PNG or WEBP photo up to 10 MB")

    update_id, blob_id, stamp = str(uuid4()), str(uuid4()), now()
    with store.transaction() as q:
        rows = q("SELECT * FROM Projects WHERE id=@id", {"id": project})
        check(rows and visible(user, rows[0]), "Project unavailable", 404)
        check(any(permitted(user, role) for role in ("Production", "Assembly", "Mechanical", "PlantHead")),
              "Production access required", 403)
        store.put(blob_id, upload.data)
        q("INSERT INTO ProductionUpdates(updateId,project,stageKey,processDate,workerName,supervisorName,"
          "blobId,filename,bytes,sha256,completedQty,delayReason,downtimeHours,created,actor) "
          "VALUES(@update,@project,@stage,@date,@worker,@supervisor,@blob,@filename,@bytes,@hash,"
          "@completed,@reason,@downtime,@created,@actor)",
          {"update": update_id, "project": project, "stage": stage, "date": dated,
           "worker": worker, "supervisor": supervisor, "blob": blob_id, "filename": upload.name,
           "bytes": len(upload.data), "hash": hashlib.sha256(upload.data).hexdigest(),
           "completed": int(completed_raw), "reason": delay_reason, "downtime": downtime_hours,
           "created": stamp, "actor": user["id"]})
        q("UPDATE Projects SET updated=@stamp WHERE id=@id", {"stamp": stamp, "id": project})
    return {"id": project, "updateId": update_id, "stageKey": stage}
