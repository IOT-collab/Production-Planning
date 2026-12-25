"""Edit Excel-sourced jobs and record a user-reported current workflow stage."""
import json
import re

from .store import store
from .workflow import check, now, value, permitted

STEPS = (1, 2, 3, 5, 6, 7, 8, 9, 10, 11)


def save_imported_job(user, form):
    check(any(permitted(user, role) for role in ("Sales", "Design", "MD", "PlantHead")),
          "Insufficient permission", 403)
    project = value(form, "id", 48, True)
    try:
        version = int(value(form, "versionNo", 12, True))
        rows = json.loads(value(form, "items", 100000, True))
        step = int(value(form, "stage", 2) or 0)
    except (ValueError, TypeError):
        check(False, "Invalid job details")
    check(isinstance(rows, list) and 0 < len(rows) <= 1000 and (step == 0 or step in STEPS),
          "Invalid job details")
    clean = []
    for row in rows:
        check(isinstance(row, dict), "Invalid panel row")
        item = {k: str(row.get(k) or "").strip() for k in ("description", "quantity", "unit", "panelType")}
        check(item["description"] and len(item["description"]) <= 500
              and len(item["unit"]) <= 32 and len(item["panelType"]) <= 32
              and (not item["quantity"] or re.fullmatch(r"\d{1,12}(\.\d{1,6})?", item["quantity"])),
              "Check panel description and quantity")
        clean.append(item)
    client = value(form, "client", 150, True)
    number = value(form, "jobNumber", 80, True)
    with store.transaction() as q:
        found = q("SELECT * FROM Projects WHERE id=@id", {"id": project})
        check(found and found[0]["versionNo"] == version, "Reopen this job", 409)
        plan = json.loads(found[0].get("planData") or "{}")
        source = plan.get("sourceJob")
        check(source, "Not an imported job")
        check(not step or not source.get("tracking"), "Current stage already recorded", 409)
        source.update(number=number, items=clean)
        if step:
            source["tracking"] = True
        types = list(dict.fromkeys(r["panelType"] for r in clean if r["panelType"]))
        stamp = now()
        count = q("UPDATE Projects SET customer=@client,panel=@panel,planData=@plan,step=@step,"
                  "versionNo=versionNo+1,updated=@stamp WHERE id=@id AND versionNo=@version",
                  {"client": client, "panel": " / ".join(types)[:100], "plan": json.dumps(plan),
                   "step": step or found[0]["step"], "stamp": stamp, "id": project, "version": version})
        check(count == 1, "Reopen this job", 409)
        if step:
            q("INSERT INTO IncomingOrders(project,costingPerson,orderStatus,orderType,priority,readyForProposal) "
              "VALUES(@id,'','','','',@ready)", {"id": project, "ready": int(step != 1)})
            q("INSERT INTO Events(project,versionNo,actor,actedAs,fromStep,toStep,decision,notes,created,snapshot,processDate) "
              "VALUES(@id,@version,@actor,'Sales',@step,@step,'Current stage recorded','',@stamp,'{}',@date)",
              {"id": project, "version": version + 1, "actor": user["id"], "step": step,
               "stamp": stamp, "date": stamp[:10]})
    return {"id": project, "versionNo": version + 1}
