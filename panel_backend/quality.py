"""Three recorded inspection reviews for every production process."""
import hashlib
import json
import re
from uuid import uuid4

from .production import PROCESSES
from .store import store
from .review_flow import review_state
from .workflow import Upload, check, now, permitted, process_date, value, visible

QUALITY_ROLES = ("Quality", "Production", "Assembly", "PlantHead", "Design", "MD", "Sales")
REPORT = re.compile(r"\.(pdf|png|jpe?g|webp|xlsx?|docx?|dwg|dxf)$", re.I)


def save_inspection(user, form):
    check(any(permitted(user, role) for role in QUALITY_ROLES),
          "Quality inspection access required", 403)
    project = value(form, "id", 48, True)
    stage = value(form, "stageKey", 32, True)
    check(stage in PROCESSES, "Select a production process")
    review_raw = value(form, "reviewNo", 1, True)
    check(review_raw in ("1", "2", "3"), "Review number must be 1, 2 or 3")
    result = value(form, "reviewResult", 16, True)
    check(result in ("Approved", "Failed"), "Choose Approved or Failed")
    dated = process_date(form)
    inspection_time = value(form, "inspectionTime", 5, True)
    check(re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", inspection_time),
          "Enter inspection time as HH:MM")
    incharge = value(form, "inspectionIncharge", 150, True)
    upload = form.get("inspectionFile")
    check(upload is None or isinstance(upload, Upload), "Invalid inspection file")
    if upload and upload.data:
        check(len(upload.data) <= 10485760 and len(upload.name) <= 240
              and not re.search(r"[\\/\x00-\x1f]", upload.name) and REPORT.search(upload.name),
              "Upload a PDF, image, spreadsheet, Word, DWG or DXF file up to 10 MB")
    else:
        upload = None

    inspection_id, blob_id, stamp = str(uuid4()), str(uuid4()) if upload else None, now()
    with store.transaction() as q:
        rows = q("SELECT * FROM Projects WHERE id=@id", {"id": project})
        check(rows and visible(user, rows[0]), "Project unavailable", 404)
        check(rows[0]["step"] == 12, "Quality inspections are available after production starts")
        check(any(permitted(user, role) for role in QUALITY_ROLES),
              "Quality inspection access required", 403)
        p = rows[0]
        prior = q("SELECT reviewNo,reviewResult FROM QualityInspections WHERE project=@project "
                  "AND stageKey=@stage ORDER BY created DESC",
                  {"project": project, "stage": stage})
        state = review_state({n: next((row["reviewResult"] for row in prior
                                      if row["reviewNo"] == n), None) for n in (1, 2, 3)})
        check(state["activeReview"] == int(review_raw),
              "Only the active quality review can be recorded", 409)
        version = p["versionNo"] + 1
        if upload:
            store.put(blob_id, upload.data)
        updated = q("UPDATE Projects SET versionNo=@version,updated=@stamp "
                    "WHERE id=@id AND versionNo=@old",
                    {"version": version, "stamp": stamp, "id": project, "old": p["versionNo"]})
        check(updated == 1, "Project changed. Reopen it and try again.", 409)
        q("INSERT INTO QualityInspections(inspectionId,project,stageKey,reviewNo,reviewResult,processDate,"
          "inspectionTime,inspectionIncharge,blobId,filename,bytes,sha256,created,actor) "
          "VALUES(@inspection,@project,@stage,@review,@result,@date,@time,@incharge,@blob,@filename,"
          "@bytes,@hash,@created,@actor)",
          {"inspection": inspection_id, "project": project, "stage": stage,
           "review": int(review_raw), "result": result, "date": dated, "time": inspection_time,
           "incharge": incharge, "blob": blob_id, "filename": upload.name if upload else None,
           "bytes": len(upload.data) if upload else None,
           "hash": hashlib.sha256(upload.data).hexdigest() if upload else None,
           "created": stamp, "actor": user["id"]})
        q("INSERT INTO Events(project,versionNo,actor,actedAs,fromStep,toStep,decision,notes,created,"
          "processDate,personIncharge,snapshot) VALUES(@project,@version,@actor,'Quality',@step,@step,"
          "@decision,@notes,@created,@date,@incharge,@snapshot)",
          {"project": project, "version": version, "actor": user["id"], "step": p["step"],
           "decision": f"Quality inspection · {PROCESSES[stage]} · Review {review_raw}",
           "notes": "Inspection recorded at " + inspection_time,
           "created": stamp, "date": dated, "incharge": incharge,
          "snapshot": json.dumps({"stageKey": stage, "reviewNo": int(review_raw), "reviewResult": result,
                                   "inspectionTime": inspection_time}, separators=(",", ":"))})
    return {"id": project, "inspectionId": inspection_id, "stageKey": stage,
            "reviewNo": int(review_raw), "reviewResult": result}
