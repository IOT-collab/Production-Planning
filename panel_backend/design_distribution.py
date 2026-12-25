"""Store mechanical and assembly design copies with their handoff details."""
import hashlib
import json
import re
from uuid import uuid4

from .store import store
from .workflow import Upload, check, now, permitted, process_date, value, visible

COPY_LABELS = {"mechanical": "Mechanical design copy", "assembly": "Assembly design copy"}
ALLOWED = re.compile(r"\.(pdf|dwg|dxf|png|jpe?g|xlsx)$", re.I)


def _upload(form):
    upload = form.get("designFile")
    check(isinstance(upload, Upload) and upload.data, "Upload the design file")
    check(len(upload.data) <= 10485760 and len(upload.name) <= 240
          and not re.search(r"[\\/\x00-\x1f]", upload.name)
          and ALLOWED.search(upload.name), "Use a PDF, DWG, DXF, image or XLSX file up to 10 MB")
    return upload


def _can_manage(user):
    return any(permitted(user, role) for role in ("Design", "Sales", "MD", "PlantHead"))


def _can_receive(user, copy_type):
    return permitted(user, "Mechanical" if copy_type == "mechanical" else "Assembly")


def save_distribution(user, form):
    check(_can_manage(user), "Design access required", 403)
    project = value(form, "id", 48, True)
    copy_type = value(form, "copyType", 16, True)
    check(copy_type in COPY_LABELS, "Select a design copy")
    person = value(form, "personIncharge", 150, True)
    dated = process_date(form)
    try:
        version = int(value(form, "versionNo", 12, True))
    except ValueError:
        check(False, "Invalid project version")

    upload = _upload(form)

    blob_id = str(uuid4())
    with store.transaction() as q:
        found = q("SELECT * FROM Projects WHERE id=@id", {"id": project})
        check(found and visible(user, found[0]), "Project unavailable", 404)
        current = found[0]
        check(current["versionNo"] == version, "Reopen this project and try again", 409)
        stamp, next_version = now(), version + 1
        count = q("UPDATE Projects SET versionNo=@next,updated=@stamp "
                  "WHERE id=@id AND versionNo=@version",
                  {"next": next_version, "stamp": stamp, "id": project, "version": version})
        check(count == 1, "Reopen this project and try again", 409)
        previous = q("SELECT COALESCE(MAX(rev),0) AS rev FROM DesignDistributions "
                     "WHERE project=@id AND copyType=@copyType",
                     {"id": project, "copyType": copy_type})
        revision = previous[0]["rev"] + 1
        store.put(blob_id, upload.data)
        q("INSERT INTO DesignDistributions(project,copyType,rev,processDate,personIncharge,blobId,"
          "filename,bytes,sha256,versionNo) VALUES(@id,@copyType,@rev,@date,@person,@blob,@filename,"
          "@bytes,@hash,@version)",
          {"id": project, "copyType": copy_type, "rev": revision, "date": dated,
           "person": person, "blob": blob_id, "filename": upload.name, "bytes": len(upload.data),
           "hash": hashlib.sha256(upload.data).hexdigest(), "version": next_version})
        q("INSERT INTO Events(project,versionNo,actor,actedAs,fromStep,toStep,decision,notes,created,"
          "snapshot,processDate,personIncharge) VALUES(@id,@version,@actor,@role,@step,@step,@decision,"
          "'',@stamp,@snapshot,@date,@person)",
          {"id": project, "version": next_version, "actor": user["id"], "role": user["roles"][0],
           "step": current["step"], "decision": COPY_LABELS[copy_type] + " distributed",
           "stamp": stamp, "snapshot": json.dumps({"copyType": copy_type, "revision": revision}),
           "date": dated, "person": person})
    return {"id": project, "copyType": copy_type, "versionNo": next_version}


def save_direct_distribution(user, form):
    check(_can_manage(user), "Design access required", 403)
    entry_id = value(form, "entryId", 48)
    customer = value(form, "customer", 150, not entry_id)
    panel = value(form, "panel", 100, not entry_id)
    copy_type = value(form, "copyType", 16, True)
    check(copy_type in COPY_LABELS, "Select a design copy")
    person = value(form, "personIncharge", 150, True)
    dated, upload = process_date(form), _upload(form)
    stamp = now()
    if not entry_id:
        entry_id = "DD-" + str(uuid4())
    blob_id = str(uuid4())
    with store.transaction() as q:
        if customer:
            q("INSERT INTO DirectDesignEntries(id,customer,panel,created,updated) "
              "VALUES(@id,@customer,@panel,@stamp,@stamp)",
              {"id": entry_id, "customer": customer, "panel": panel, "stamp": stamp})
        else:
            rows = q("SELECT id FROM DirectDesignEntries WHERE id=@id", {"id": entry_id})
            check(rows, "Direct design entry unavailable", 404)
            q("UPDATE DirectDesignEntries SET updated=@stamp WHERE id=@id",
              {"stamp": stamp, "id": entry_id})
        previous = q("SELECT COALESCE(MAX(rev),0) AS rev FROM DirectDesignCopies "
                     "WHERE entryId=@id AND copyType=@type",
                     {"id": entry_id, "type": copy_type})
        revision = previous[0]["rev"] + 1
        store.put(blob_id, upload.data)
        q("INSERT INTO DirectDesignCopies(entryId,copyType,rev,processDate,personIncharge,blobId,"
          "filename,bytes,sha256) VALUES(@id,@type,@rev,@date,@person,@blob,@name,@bytes,@hash)",
          {"id": entry_id, "type": copy_type, "rev": revision, "date": dated, "person": person,
           "blob": blob_id, "name": upload.name, "bytes": len(upload.data),
           "hash": hashlib.sha256(upload.data).hexdigest()})
    return {"entryId": entry_id, "copyType": copy_type, "revision": revision}


def direct_distributions(user):
    with store.transaction() as q:
        entries = q("SELECT * FROM DirectDesignEntries ORDER BY updated DESC")
        result = []
        for entry in entries:
            rows = q("SELECT * FROM DirectDesignCopies WHERE entryId=@id ORDER BY rev",
                     {"id": entry["id"]})
            copies = {}
            for row in rows:
                if _can_manage(user) or _can_receive(user, row["copyType"]):
                    copies[row["copyType"]] = {
                        "processDate": row["processDate"], "personIncharge": row["personIncharge"],
                        "rev": row["rev"], "file": {"name": row["filename"], "rev": row["rev"],
                            "url": "/api/files/" + row["blobId"]},
                    }
            if copies:
                result.append({"id": entry["id"], "customer": entry["customer"], "panel": entry["panel"],
                               "designDistribution": copies, "canManageDesignDistribution": _can_manage(user)})
        return {"canManage": _can_manage(user), "entries": result}
