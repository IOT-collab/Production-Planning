"""Incoming order register and its links to existing project orders."""
import json

from .store import store
from .workflow import check, process_date, value

STATUSES = ("Pending", "In progress", "On hold", "Completed", "Cancelled")
TYPES = ("New order", "Repeat order", "Service order", "Other")
PRIORITIES = ("Low", "Medium", "High", "Urgent")


def register_project(q, project, plan, step, costing_person=""):
    # Existing project orders keep their serial and any manually entered details.
    if q("SELECT serialNo FROM IncomingOrders WHERE project=@project", {"project": project}):
        return
    q("INSERT INTO IncomingOrders(project,costingPerson,orderStatus,orderType,priority,readyForProposal) "
      "VALUES(@project,@person,@status,@type,@priority,@ready)",
      {"project": project, "person": costing_person or "", "status": "Pending" if step == 1 else "In progress",
       "type": "", "priority": "", "ready": int(step != 1)})


def backfill(q):
    rows = q("SELECT p.id,p.planData,p.step,p.costingIncharge FROM Projects p "
             "ORDER BY (SELECT MIN(e.created) FROM Events e WHERE e.project=p.id),p.id")
    for row in rows:
        plan = json.loads(row["planData"] or "{}")
        if plan.get("sourceJob"):
            continue
        register_project(q, row["id"], plan, row["step"], row["costingIncharge"])


def list_orders():
    with store.transaction() as q:
        return q("SELECT serialNo,project,costingPerson,orderStatus,orderType,priority,readyForProposal,processDate "
                 "FROM IncomingOrders ORDER BY serialNo")


def save_order(user, form):
    check(any(r in user["roles"] for r in ("Admin", "Sales", "Finance", "MD")),
          "Sales, Finance or MD access required", 403)
    person = value(form, "costingPerson", 150, True)
    status = value(form, "orderStatus", 32, True)
    kind = value(form, "orderType", 32, True)
    priority = value(form, "priority", 16, True)
    check(status in STATUSES and kind in TYPES and priority in PRIORITIES, "Check order options")
    serial = value(form, "serialNo", 12)
    check(not serial or serial.isascii() and serial.isdigit() and int(serial) > 0, "Invalid serial")
    params = {"person": person, "status": status, "type": kind, "priority": priority, "date": process_date(form)}
    with store.transaction() as q:
        if serial:
            params["serial"] = int(serial)
            count = q("UPDATE IncomingOrders SET costingPerson=@person,orderStatus=@status,"
                      "orderType=@type,priority=@priority,processDate=@date,readyForProposal=1 WHERE serialNo=@serial", params)
            check(count == 1, "Order not found", 404)
        else:
            q("INSERT INTO IncomingOrders(costingPerson,orderStatus,orderType,priority,processDate) "
              "VALUES(@person,@status,@type,@priority,@date)", params)
    return {"status": "saved"}
