"""Persisted enquiry deadlines measured in elapsed calendar time."""
from datetime import datetime, timedelta, timezone

from .store import store
from .workflow import check, now, permitted, process_date, value

ORDER_HOURS = {"Standard": 1, "Non-standard": 72}


def deadline_for(order_class, start):
    check(order_class in ORDER_HOURS, "Select Standard or Non-standard")
    date = datetime.fromisoformat(start.replace("Z", "+00:00"))
    return (date + timedelta(hours=ORDER_HOURS[order_class])).isoformat(
        timespec="milliseconds").replace("+00:00", "Z")


def classify(user, form):
    check(permitted(user, "Sales"), "Sales access required", 403)
    project = value(form, "id", 48, True)
    order_class = value(form, "orderClass", 32, True)
    stamp = now()
    dated = process_date(form, stamp)
    deadline = deadline_for(order_class, stamp)
    with store.transaction() as q:
        rows = q("SELECT * FROM Projects WHERE id=@id", {"id": project})
        check(rows, "Unknown project", 404)
        p = rows[0]
        check(not p.get("orderClass"), "This enquiry already has a timer", 409)
        version = p["versionNo"] + 1
        count = q("UPDATE Projects SET orderClass=@class,enquiryDeadline=@deadline,"
                  "versionNo=@version,updated=@stamp WHERE id=@id AND versionNo=@old",
                  {"class": order_class, "deadline": deadline, "version": version,
                   "stamp": stamp, "id": project, "old": p["versionNo"]})
        check(count == 1, "Reopen this enquiry", 409)
        q("INSERT INTO Events(project,versionNo,actor,actedAs,fromStep,toStep,decision,notes,created,snapshot,processDate) "
          "VALUES(@id,@version,@actor,@role,@step,@step,@decision,@notes,@stamp,@snapshot,@date)",
          {"id": project, "version": version, "actor": user["id"], "role": "Sales",
           "step": p["step"], "decision": "Order classification set", "notes": "",
           "stamp": stamp, "date": dated, "snapshot": '{"orderClass":"' + order_class + '","enquiryDeadline":"' + deadline + '"}'})
    return {"id": project}
