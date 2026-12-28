"""Design-area client review notes and drawing uploads."""
import hashlib
import json
import re
from uuid import uuid4

from .store import store
from .review_flow import event_review_results, review_state
from .workflow import Upload, check, now, permitted, process_date, value, visible

FILE_FIELDS = {"generalNotes": "General Notes", "ga": "GA", "iga": "IGA"}
ALLOWED = re.compile(r"\.(pdf|docx|dwg|dxf|png|jpe?g|xlsx)$", re.I)


def save_design_review(user, form):
    check(any(permitted(user, r) for r in ("Design", "Sales", "MD", "PlantHead")),
          "Design access required", 403)
    project = value(form, "id", 48, True)
    try:
        version = int(value(form, "versionNo", 12, True))
        review = int(value(form, "review", 1, True))
    except ValueError:
        check(False, "Invalid review")
    check(review in (1, 2, 3), "Select Client review 1, 2 or 3")
    result = value(form, "reviewResult", 16, True)
    check(result in ("Approved", "Failed"), "Choose Approved or Failed")
    notes = value(form, "notes", 2000)
    process = process_date(form)
    person = value(form, "personIncharge", 150)
    files = {}
    for field, label in FILE_FIELDS.items():
        upload = form.get(field)
        if not isinstance(upload, Upload) or not upload.data:
            continue
        check(len(upload.data) <= 10485760 and len(upload.name) <= 240
              and not re.search(r"[\\/\x00-\x1f]", upload.name)
              and ALLOWED.search(upload.name), "Check " + label + " file type or size")
        files[field] = {"id": str(uuid4()), "name": upload.name, "data": upload.data,
                        "sha256": hashlib.sha256(upload.data).hexdigest()}
    check(notes or files, "Add a review note or upload a file")
    with store.transaction() as q:
        found = q("SELECT * FROM Projects WHERE id=@id", {"id": project})
        check(found and visible(user, found[0]), "Project unavailable", 404)
        check(found[0]["versionNo"] == version, "Reopen this design review", 409)
        review_events = q("SELECT decision,snapshot FROM Events WHERE project=@id "
                          "AND decision LIKE 'Design client review %' ORDER BY versionNo DESC",
                          {"id": project})
        review_numbers = {f"Design client review {n}": n for n in (1, 2, 3)}
        state = review_state(event_review_results(review_events, review_numbers))
        check(state["activeReview"] == review,
              "Only the active design review can be recorded", 409)
        stamp, new_version = now(), version + 1
        count = q("UPDATE Projects SET versionNo=@next,updated=@stamp "
                  "WHERE id=@id AND versionNo=@version",
                  {"next": new_version, "stamp": stamp, "id": project, "version": version})
        check(count == 1, "Reopen this design review", 409)
        saved_files = {}
        for field, upload in files.items():
            store.put(upload["id"], upload["data"])
            kind = {"generalNotes": 0, "ga": 1, "iga": 2}[field]
            q("INSERT INTO Documents(project,kind,rev,blobId,filename,bytes,sha256,versionNo) "
              "SELECT @id,@kind,COALESCE(MAX(rev),0)+1,@blob,@name,@bytes,@hash,@version "
              "FROM Documents WHERE project=@id AND kind=@kind",
              {"id": project, "kind": kind, "blob": upload["id"], "name": upload["name"],
               "bytes": len(upload["data"]), "hash": upload["sha256"], "version": new_version})
            saved_files[field] = {"name": upload["name"], "id": upload["id"]}
        snapshot = json.dumps({"review": review, "reviewResult": result,
                               "files": saved_files}, ensure_ascii=False)
        q("INSERT INTO Events(project,versionNo,actor,actedAs,fromStep,toStep,decision,notes,created,"
          "snapshot,processDate,personIncharge) VALUES(@id,@version,@actor,'Design',@step,@step,"
          "@decision,@notes,@stamp,@snapshot,@date,@person)",
          {"id": project, "version": new_version, "actor": user["id"], "step": found[0]["step"],
           "decision": f"Design client review {review}", "notes": notes, "stamp": stamp,
           "snapshot": snapshot, "date": process, "person": person})
    return {"id": project, "versionNo": new_version, "review": review,
            "reviewResult": result}
