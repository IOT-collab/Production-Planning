"""Order dates, production progress and supplier receipts."""
from datetime import date, datetime
import json
import hashlib
import math
import re
from uuid import uuid4

from .store import store
from .review_flow import review_state
from .workflow import AppError, Upload, check, now, permitted, process_date, value, visible

PO_STAGES = ("payment", "deadline", "review1", "review2", "review3", "financeApproval")


def save_po_stage(plan, form):
    stage = value(form, "poStage", 16, True)
    check(stage in PO_STAGES, "Invalid PO section")
    stages = plan.setdefault("poStages", {})
    if stage.startswith("review"):
        try:
            review_no = int(stage[-1])
        except ValueError:
            raise AppError("Invalid PO review")
        state = review_state({n: (stages.get(f"review{n}") or {}).get("reviewResult")
                              for n in (1, 2, 3)})
        check(state["activeReview"] == review_no,
              "Only the active PO review can be recorded", 409)
        result = value(form, "reviewResult", 16, True)
        check(result in ("Approved", "Failed"), "Choose Approved or Failed")
    elif stage == "financeApproval":
        state = review_state({n: (stages.get(f"review{n}") or {}).get("reviewResult")
                              for n in (1, 2, 3)})
        check(state["approvedAt"] is not None,
              "Finance approval is available after a PO review is approved", 409)
    entry = stages.setdefault(stage, {})
    entry["date"] = process_date(form)
    entry["notes"] = value(form, "notes", 2000)
    if stage.startswith("review"):
        entry["reviewResult"] = result
    upload = form.get("paymentFile")
    if stage in ("payment", "financeApproval"):
        if stage == "payment":
            plan["paymentTerms"] = value(form, "paymentTerms", 200)
        else:
            plan["financeIncharge"] = value(form, "financeIncharge", 150, True)
        if isinstance(upload, Upload) and upload.data:
            check(len(upload.data) <= 10485760 and len(upload.name) <= 240
                  and not re.search(r"[\\\\/\x00-\x1f]", upload.name)
                  and re.search(r"\.(pdf|docx|xlsx|csv|png|jpe?g)$", upload.name, re.I),
                  "Invalid payment terms file or over 10 MB")
            blob_id = str(uuid4())
            store.put(blob_id, upload.data)
            entry.setdefault("files", []).append({"id": blob_id, "name": upload.name,
                "sha256": hashlib.sha256(upload.data).hexdigest()})
    elif stage == "deadline":
        value(form, "timeDeadline", 16, True)
        plan["timeDeadline"] = details(form)["timeDeadline"]
    else:
        check(not isinstance(upload, Upload) or not upload.data, "Unexpected file")
    return stage


def download_po_file(user, project_id, blob_id):
    with store.transaction() as q:
        rows = q("SELECT * FROM Projects WHERE id=@id", {"id": project_id})
        check(rows and visible(user, rows[0]), "File unavailable", 404)
        plan = json.loads(rows[0].get("planData") or "{}")
        stages = plan.get("poStages", {})
        files = [f for key in ("payment", "financeApproval") for f in stages.get(key, {}).get("files", [])]
        match = next((f for f in files if f["id"] == blob_id), None)
        check(match, "File unavailable", 404)
    return match["name"], store.get(blob_id)


def details(form):
    def day(key):
        v = value(form, key, 80)
        if v:
            try:
                check(date.fromisoformat(v).isoformat() == v, "Invalid date")
            except ValueError:
                raise AppError("Invalid date")
        return v
    po_date, due = day("poDate"), day("due")
    deadline = value(form, "timeDeadline", 16)
    if deadline:
        try:
            check(re.fullmatch(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}", deadline)
                  and datetime.fromisoformat(deadline), "Invalid time deadline")
        except ValueError:
            raise AppError("Invalid time deadline")
    try:
        qty, amount = float(value(form, "qtyPlan", 80) or 1), float(value(form, "value", 80) or 0)
    except ValueError:
        raise AppError("Invalid quantity or value")
    check(not po_date or not due or po_date <= due, "Due date precedes PO")
    check(math.isfinite(qty) and qty.is_integer() and 0 < qty <= 10000
          and math.isfinite(amount) and 0 <= amount < 1e12)
    return {"po": value(form, "po", 80), "poDate": po_date, "due": due,
            "team": value(form, "team", 80), "financeIncharge": value(form, "financeIncharge", 150),
            "paymentTerms": value(form, "paymentTerms", 200), "timeDeadline": deadline,
            "qty": int(qty), "value": amount}


def change_plan(user, form):
    project_id, action = form.get("id"), form.get("action")
    with store.transaction() as q:
        rows = q("SELECT * FROM Projects WHERE id=@id", {"id": project_id})
        check(rows, "Reopen this order", 409)
        o = rows[0]
        check(str(o["versionNo"]) == str(form.get("versionNo")), "Reopen this order", 409)
        plan = json.loads(o.get("planData") or "{}")
        check(not plan.get("sourceJob") or plan["sourceJob"].get("tracking"),
              "Record the current stage first", 409)
        stage = plan.get("station", 0)
        if action == "design-incharge":
            check(any(permitted(user, r) for r in ("Design", "PlantHead", "MD")),
                  "Design access required", 403)
            plan["designIncharge"] = value(form, "designIncharge", 150)
            decision = "Design Incharge updated"
        elif action == "po-stage":
            check(any(permitted(user, r) for r in ("Sales", "Finance", "MD")), "Insufficient permission", 403)
            check(o["step"] >= 8, "Complete Client Confirmation first")
            stage_name = save_po_stage(plan, form)
            decision = "PO " + stage_name + " saved"
        elif action in ("order", "po"):
            check(any(permitted(user, r) for r in ("Sales", "Finance", "MD")), "Insufficient permission", 403)
            if action == "po":
                check(o["step"] >= 8, "Complete Client Confirmation first")
                value(form, "po", 80, True)
                value(form, "poDate", 10, True)
            updated_details = details(form)
            for key in ("team", "financeIncharge", "paymentTerms", "timeDeadline"):
                if form.get(key) is None:
                    updated_details[key] = plan.get(key, "")
            plan.update(updated_details)
            decision = "PO saved" if action == "po" else "Order details updated"
        else:
            check(any(permitted(user, r) for r in ("Production", "Assembly", "Mechanical", "Electrical")),
                  "Insufficient permission", 403)
            check(o["step"] == 12 and stage < 7, "Order unavailable")
            check(action in ("progress", "complete"))
            try:
                percent = int(form.get("percent", 0))
            except (ValueError, TypeError):
                raise AppError("Invalid progress")
            check(0 <= percent < 100)
            plan["station"] = stage + int(action == "complete")
            plan["percent"] = 0 if action == "complete" else percent
            stations = ["Fabrication", "Powder coating", "Busbar", "Assembly", "Wiring",
                        "Testing / FAT", "Packing & dispatch"]
            decision = stations[stage] + (" completed" if action == "complete" else f" · {percent}%")
        go_to_design = action == "po" and o["step"] == 8
        next_step = 10 if go_to_design else o["step"]
        notes = str(form.get("notes") or "")[:2000]
        updated, snapshot = now(), json.dumps(plan)
        count = q("UPDATE Projects SET planData=@snapshot,updated=@updated,step=@next,versionNo=versionNo+1 "
                  "WHERE id=@id AND versionNo=@version",
                  {"snapshot": snapshot, "updated": updated, "next": next_step, "id": project_id, "version": o["versionNo"]})
        check(count == 1, "Refresh and retry", 409)
        if action in ("order", "po"):
            from .incoming import register_project
            register_project(q, project_id, plan, o["step"])
        q("INSERT INTO Events(project,versionNo,actor,actedAs,fromStep,toStep,decision,notes,created,snapshot,processDate) "
          "VALUES(@id,@ver,@actor,@role,@step,@next,@decision,@notes,@updated,@snapshot,@date)",
          {"id": project_id, "ver": o["versionNo"] + 1, "actor": user["id"], "role": user["roles"][0],
           "step": o["step"], "next": next_step, "decision": decision, "notes": notes, "updated": updated, "snapshot": snapshot,
           "date": process_date(form, updated)})
    return {"id": project_id, "goToDesign": go_to_design}


def supply(user, form):
    check(any(r in user["roles"] for r in ("Admin", "Purchase", "Stores")),
          "Purchase or Stores access required", 403)
    action, po = form.get("action"), value(form, "po", 64, True)
    raw = str(form.get("qty") or "")
    check(re.fullmatch(r"\d{1,8}", raw) and 0 < int(raw) <= 10000000)
    qty = int(raw)
    with store.transaction() as q:
        if action == "receive":
            rows = q("SELECT * FROM SupplyOrders WHERE po=@po", {"po": po})
            check(rows and rows[0]["remaining"] >= qty, "Invalid receipt quantity")
            order = rows[0]
            count = q("UPDATE SupplyOrders SET remaining=remaining-@qty WHERE po=@po AND remaining>=@qty",
                      {"qty": qty, "po": po})
            check(count == 1, "Reopen the order", 409)
            q("UPDATE Inventory SET quantity=COALESCE(quantity,0)+@qty WHERE itemCode=@code",
              {"qty": qty, "code": order["itemCode"]})
        else:
            code, vendor, eta = value(form, "itemCode", 32, True), value(form, "vendor", 150, True), value(form, "eta", 10, True)
            try:
                check(action == "buy" and date.fromisoformat(eta).isoformat() == eta, "Vendor and ETA required")
            except ValueError:
                raise AppError("Invalid ETA")
            check(q("SELECT serialNo FROM Inventory WHERE itemCode=@itemCode", {"itemCode": code}),
                  "Select a valid item code")
            q("INSERT INTO SupplyOrders(po,itemCode,vendor,qty,remaining,eta) "
              "VALUES(@po,@itemCode,@vendor,@qty,@qty,@eta)",
              {"po": po, "itemCode": code, "vendor": vendor, "qty": qty, "eta": eta})
    return {"po": po}
