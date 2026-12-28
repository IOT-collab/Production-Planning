"""Client drawing certification reviews and uploaded evidence."""
import hashlib
import json
import re
from uuid import uuid4

from .review_flow import review_state
from .store import store
from .workflow import Upload, check, now, permitted, process_date, value, visible

CERTIFICATION_ROLES = ("Sales", "Design", "PlantHead", "MD")
ALLOWED = re.compile(r"\.(pdf|dwg|dxf|png|jpe?g)$", re.I)


def save_certification(user, form):
    check(any(permitted(user, role) for role in CERTIFICATION_ROLES),
          "Client certification access required", 403)
    project = value(form, "id", 48, True)
    try:
        version = int(value(form, "versionNo", 12, True))
        review = int(value(form, "reviewNo", 1, True))
    except ValueError:
        check(False, "Invalid review")
    check(review in (1, 2, 3), "Choose Review 1, 2 or 3")
    result = value(form, "reviewResult", 16, True)
    check(result in ("Approved", "Failed"), "Choose Approved or Failed")
    dated = process_date(form)
    timed = value(form, "processTime", 5, True)
    check(re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", timed), "Enter time as HH:MM")
    incharge = value(form, "personIncharge", 150, True)
    upload = form.get("certificationFile")
    check(upload is None or isinstance(upload, Upload), "Invalid certification file")
    if upload and upload.data:
        check(len(upload.data) <= 10485760 and len(upload.name) <= 240
              and not re.search(r"[\\/\x00-\x1f]", upload.name) and ALLOWED.search(upload.name),
              "Upload a PDF, DWG, DXF or image file up to 10 MB")
    else:
        upload = None

    certification_id = str(uuid4())
    blob_id = str(uuid4()) if upload else None
    stamp = now()
    with store.transaction() as q:
        rows = q("SELECT * FROM Projects WHERE id=@id", {"id": project})
        check(rows and visible(user, rows[0]), "Project unavailable", 404)
        current = rows[0]
        check(current["step"] >= 10, "Drawing certification opens after design is prepared", 409)
        check(current["versionNo"] == version, "Refresh this project before recording certification", 409)
        previous = q("SELECT reviewNo,reviewResult FROM ClientCertifications WHERE project=@id "
                     "ORDER BY created DESC", {"id": project})
        state = review_state({n: next((row["reviewResult"] for row in previous
                                      if row["reviewNo"] == n), None) for n in (1, 2, 3)})
        check(state["activeReview"] == review, "Only the active certification review can be recorded", 409)
        new_version = version + 1
        updated = q("UPDATE Projects SET versionNo=@next,updated=@stamp "
                    "WHERE id=@id AND versionNo=@version",
                    {"next": new_version, "stamp": stamp, "id": project, "version": version})
        check(updated == 1, "Refresh this project before recording certification", 409)
        if upload:
            store.put(blob_id, upload.data)
        q("INSERT INTO ClientCertifications(certificationId,project,reviewNo,reviewResult,processDate,"
          "processTime,personIncharge,blobId,filename,bytes,sha256,created,actor) "
          "VALUES(@certification,@project,@review,@result,@date,@time,@person,@blob,@filename,"
          "@bytes,@hash,@created,@actor)",
          {"certification": certification_id, "project": project, "review": review,
           "result": result, "date": dated, "time": timed, "person": incharge,
           "blob": blob_id, "filename": upload.name if upload else None,
           "bytes": len(upload.data) if upload else None,
           "hash": hashlib.sha256(upload.data).hexdigest() if upload else None,
           "created": stamp, "actor": user["id"]})
        q("INSERT INTO Events(project,versionNo,actor,actedAs,fromStep,toStep,decision,notes,created,"
          "snapshot,processDate,personIncharge) VALUES(@id,@version,@actor,'ClientInspection',@step,@step,"
          "@decision,@notes,@stamp,@snapshot,@date,@person)",
          {"id": project, "version": new_version, "actor": user["id"], "step": current["step"],
           "decision": f"Drawing certification Review {review} · {result}",
           "notes": "", "stamp": stamp, "date": dated, "person": incharge,
           "snapshot": json.dumps({"certificationId": certification_id, "reviewNo": review,
                                   "reviewResult": result, "processTime": timed,
                                   "filename": upload.name if upload else None}, ensure_ascii=False)})
    next_state = review_state({**{n: next((row["reviewResult"] for row in previous
                                          if row["reviewNo"] == n), None) for n in (1, 2, 3)}, review: result})
    return {"id": project, "versionNo": new_version, "certificationId": certification_id,
            "reviewNo": review, "reviewResult": result, "clientCertificationState": next_state}
