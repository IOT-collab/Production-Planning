"""Enquiries, document revisions, approvals and team handoffs."""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, timezone
import hashlib
import json
import math
import re
from uuid import uuid4

from .store import store
from .review_flow import event_review_results, review_state

TEAMS = {"Purchase": [5], "Mechanical": [1, 2, 0, 3, 4], "Assembly": [3, 4, 1, 2, 0, 5]}
ROLES = ["Sales", "Design", "PlantHead", "MD", "Sales", "Sales", "Design", "Sales",
         "Sales", "Design", "Electrical", "Mechanical"]
DECISIONS = ["Enquiry created", "Technical specification submitted", "Plant Head review", "MD Sir review",
             "", "Client review recorded", "Final proposal saved", "Client confirmed",
             "Client accepted", "Revision submitted", "Electrical design", "Released"]
ALL = list(range(6))
UPLOADS = {9: ALL, 10: [3, 4], 11: [0, 1, 2, 5]}
FINAL_ACTIONS = {
    "spec": ("Design", "Final proposal saved"),
    "plant": ("PlantHead", "Final proposal Plant Head reviewed"),
    "md": ("MD", "Final proposal MD Sir reviewed"),
}
CLIENT_REVIEWS = ("Client review recorded", "Client review 2 recorded", "Client review 3 recorded")
def final_review(events):
    review = {"spec": None, "plant": None, "md": None}
    decisions = {decision: key for key, (_, decision) in FINAL_ACTIONS.items()}
    for event in events:
        if event["fromStep"] != 6:
            continue
        action = decisions.get(event["decision"])
        if action == "spec":
            review = {"spec": event["processDate"], "plant": None, "md": None}
        elif action:
            review[action] = event["processDate"]
    return review


class AppError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def check(condition, message="Invalid input", status=400):
    if not condition:
        raise AppError(message, status)


@dataclass
class Upload:
    name: str
    data: bytes


class Form:
    def __init__(self, pairs=()):
        self.values = {}
        for key, value in pairs:
            self.values.setdefault(key, []).append(value)

    def get(self, key, default=None):
        values = self.values.get(key, [])
        return values[-1] if values else default

    def getlist(self, key):
        return self.values.get(key, [])

    def items(self):
        return ((k, v) for k, values in self.values.items() for v in values)


def now():
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def process_date(form, stamp=None):
    raw = value(form, "processDate", 10) or (stamp or now())[:10]
    try:
        check(date.fromisoformat(raw).isoformat() == raw, "Invalid process date")
    except ValueError:
        raise AppError("Invalid process date")
    return raw


def route_removed_approval(q):
    for p in q("SELECT id,versionNo,step FROM Projects WHERE step=4"):
        stamp, version = now(), p["versionNo"] + 1
        count = q("UPDATE Projects SET step=5,versionNo=@version,updated=@stamp "
                  "WHERE id=@id AND step=@step AND versionNo=@old",
                  {"version": version, "stamp": stamp, "id": p["id"], "old": p["versionNo"], "step": p["step"]})
        check(count == 1, "Project changed. Reopen it.", 409)
        q("INSERT INTO Events(project,versionNo,actor,actedAs,fromStep,toStep,decision,notes,created,snapshot) "
          "VALUES(@id,@version,'system','System',@step,5,'Routed to Client review','',@stamp,'{}')",
          {"id": p["id"], "version": version, "stamp": stamp, "step": p["step"]})


def permitted(user, role):
    return role in user["roles"] or "Admin" in user["roles"]


def visible(user, project):
    roles, step = user["roles"], project["step"]
    return (any(r in roles for r in ("Admin", "Design", "Sales", "MD", "PlantHead", "Purchase"))
            or "Electrical" in roles and step == 10
            or "Mechanical" in roles and step in (11, 12)
            or any(r in roles for r in ("Production", "Assembly")) and step == 12)


def allowed(user, project):
    if (permitted(user, "Purchase") and
            not any(r in user["roles"] for r in ("Admin", "Design", "Sales", "MD", "PlantHead", "Mechanical"))):
        return [5]
    if (permitted(user, "Finance") and
            not any(r in user["roles"] for r in ("Admin", "Design", "Sales", "MD", "PlantHead"))
            and project["step"] == 7):
        return [5]
    return ALL


def file_info(row):
    return {"k": row["kind"], "rev": row["rev"], "name": row["filename"],
            "url": "/api/files/" + row["blobId"]}


def projects(user):
    with store.transaction() as q:
        all_projects = q("SELECT * FROM Projects ORDER BY updated DESC")
        distribution_rows = q("SELECT * FROM DesignDistributions ORDER BY rev")
        production_rows = q("SELECT updateId,project,stageKey,processDate,workerName,supervisorName,"
                            "completedQty,delayReason,downtimeHours,blobId,filename,created,actor FROM ProductionUpdates "
                            "ORDER BY processDate DESC,created DESC")
        quality_rows = q("SELECT inspectionId,project,stageKey,reviewNo,reviewResult,processDate,inspectionTime,"
                         "inspectionIncharge,blobId,filename,created,actor FROM QualityInspections "
                         "ORDER BY created DESC")
        certification_rows = q("SELECT certificationId,project,reviewNo,reviewResult,processDate,processTime,"
                               "personIncharge,blobId,filename,created,actor FROM ClientCertifications "
                               "ORDER BY created DESC")
        manage_distribution = any(permitted(user, role)
                                  for role in ("Design", "Sales", "MD", "PlantHead"))
        mechanical_ids = {row["project"] for row in distribution_rows
                          if row["copyType"] == "mechanical"} if permitted(user, "Mechanical") else set()
        assembly_ids = {row["project"] for row in distribution_rows
                        if row["copyType"] == "assembly"} if permitted(user, "Assembly") else set()
        result = [p for p in all_projects
                  if visible(user, p) or p["id"] in mechanical_ids or p["id"] in assembly_ids]
        for p in result:
            incoming = q("SELECT serialNo,costingPerson,orderStatus,orderType,priority,readyForProposal,processDate "
                         "FROM IncomingOrders WHERE project=@id", p)
            p["incoming"] = incoming[0] if incoming else None
            p["plan"] = json.loads(p.pop("planData", None) or "{}")
            po_stages = p["plan"].get("poStages") or {}
            p["poReviewState"] = review_state({
                n: (po_stages.get(f"review{n}") or {}).get("reviewResult") for n in (1, 2, 3)
            })
            p["sourceJob"] = p["plan"].get("sourceJob")
            p["stageUnknown"] = bool(p["sourceJob"] and not p["sourceJob"].get("tracking"))
            if p["sourceJob"]:
                p["job"] = p["sourceJob"]["number"]
            p["change"] = p.get("changeText")
            p["bom"] = q("SELECT item,qty FROM Materials WHERE project=@id ORDER BY itemIndex", p)
            p["files"] = {}
            specs = q("SELECT s.*,e.fromStep,e.decision FROM Specifications s LEFT JOIN Events e "
                      "ON e.project=s.project AND e.versionNo=s.versionNo "
                      "WHERE s.project=@id ORDER BY s.rev", p)
            for field, step, decision in (("specification", 1, None),
                                          ("clientReviewSpecification", 5, CLIENT_REVIEWS[0]),
                                          ("finalSpecification", 6, None),
                                          ("clientSpecification", 7, "Client confirmed")):
                matches = [s for s in specs if s["fromStep"] == step and
                           (decision is None or s["decision"] == decision)]
                p[field] = ({"name": matches[-1]["filename"], "rev": matches[-1]["rev"],
                             "url": "/api/files/" + matches[-1]["blobId"]} if matches else None)
            documents = q("SELECT * FROM Documents WHERE project=@id ORDER BY rev", p)
            for f in documents:
                if f["kind"] in allowed(user, p):
                    p["files"][str(f["kind"])] = file_info(f)
            events = q("SELECT versionNo,actor,actedAs,created,decision,notes,fromStep,processDate,personIncharge,snapshot "
                       "FROM Events WHERE project=@id ORDER BY versionNo", p)
            for event in events:
                event["processDate"] = event["processDate"] or event["created"][:10]
            event_by_version = {event["versionNo"]: event for event in events}
            p["documentHistory"] = []
            spec_stages = {1: "Technical specification", 5: "Client review", 6: "Final proposal",
                           7: "Client confirmation"}
            for spec in specs:
                event = event_by_version.get(spec["versionNo"], {})
                stage_name = spec_stages.get(spec.get("fromStep"), "Technical specification")
                if spec.get("fromStep") == 5 and event.get("decision"):
                    stage_name = event["decision"].replace(" recorded", "")
                p["documentHistory"].append({
                    "category": stage_name, "rev": spec["rev"], "versionNo": spec["versionNo"],
                    "name": spec["filename"], "processDate": event.get("processDate"),
                    "created": event.get("created"), "personIncharge": event.get("personIncharge") or "",
                    "url": "/api/files/" + spec["blobId"],
                })
            document_labels = {0: "General Notes", 1: "GA", 2: "IGA", 3: "Electrical Design",
                               4: "Mechanical Design", 5: "BOM"}
            for file in documents:
                if file["kind"] not in allowed(user, p):
                    continue
                event = event_by_version.get(file["versionNo"], {})
                p["documentHistory"].append({
                    "category": document_labels.get(file["kind"], "Project file"), "rev": file["rev"],
                    "versionNo": file["versionNo"], "name": file["filename"],
                    "processDate": event.get("processDate"), "created": event.get("created"),
                    "personIncharge": event.get("personIncharge") or "",
                    "url": "/api/files/" + file["blobId"],
                })
            p["created"] = events[0]["created"] if events else None
            p["events"] = [{key: value for key, value in event.items() if key != "snapshot"}
                           for event in events]
            p["productionUpdates"] = [
                {"id": row["updateId"], "stageKey": row["stageKey"], "processDate": row["processDate"],
                 "workerName": row["workerName"], "supervisorName": row["supervisorName"],
                 "completedQty": row["completedQty"], "delayReason": row["delayReason"],
                 "downtimeHours": row["downtimeHours"], "actor": row["actor"],
                 "photo": {"name": row["filename"], "url": "/api/files/" + row["blobId"]},
                 "created": row["created"]}
                for row in production_rows if row["project"] == p["id"]]
            p["qualityInspections"] = [
                {"id": row["inspectionId"], "stageKey": row["stageKey"], "reviewNo": row["reviewNo"],
                 "reviewResult": row["reviewResult"],
                 "processDate": row["processDate"], "inspectionTime": row["inspectionTime"],
                 "inspectionIncharge": row["inspectionIncharge"], "created": row["created"],
                 "actor": row["actor"], "file": ({"name": row["filename"],
                    "url": "/api/files/" + row["blobId"]} if row["blobId"] else None)}
                for row in quality_rows if row["project"] == p["id"]]
            p["qualityReviewStates"] = {}
            for process_key in {row["stageKey"] for row in p["qualityInspections"]}:
                process_reviews = [row for row in p["qualityInspections"] if row["stageKey"] == process_key]
                p["qualityReviewStates"][process_key] = review_state(
                    {n: next((row["reviewResult"] for row in process_reviews
                              if row["reviewNo"] == n), None) for n in (1, 2, 3)})
            p["clientCertifications"] = [
                {"id": row["certificationId"], "reviewNo": row["reviewNo"],
                 "reviewResult": row["reviewResult"], "processDate": row["processDate"],
                 "processTime": row["processTime"], "personIncharge": row["personIncharge"],
                 "created": row["created"], "actor": row["actor"],
                 "file": ({"name": row["filename"], "url": "/api/files/" + row["blobId"]}
                          if row["blobId"] else None)}
                for row in certification_rows if row["project"] == p["id"]]
            p["clientCertificationState"] = review_state({
                n: next((row["reviewResult"] for row in p["clientCertifications"]
                         if row["reviewNo"] == n), None) for n in (1, 2, 3)})
            for certification in p["clientCertifications"]:
                if certification["file"]:
                    p["documentHistory"].append({
                        "category": "Client drawing certification · Review " + str(certification["reviewNo"]),
                        "rev": None, "versionNo": None, "name": certification["file"]["name"],
                        "processDate": certification["processDate"], "created": certification["created"],
                        "personIncharge": certification["personIncharge"],
                        "url": certification["file"]["url"],
                    })
            quality_labels = {"laser-cutting": "Laser Cutting", "bending-machine": "Bending Machine",
                              "welding-work": "Welding Work", "grinding": "Grinding",
                              "surfacing": "Surfacing", "treatment-plant": "Treatment Plant",
                              "paint-shop": "Paint Shop", "assembly": "Assembly", "filter": "Filter",
                              "bush": "Bush", "wiring": "Wiring", "full-body-assembly": "Full Body Assembly"}
            for inspection in p["qualityInspections"]:
                if inspection["file"]:
                    p["documentHistory"].append({
                        "category": "Quality · " + quality_labels.get(inspection["stageKey"], inspection["stageKey"])
                                    + " · Review " + str(inspection["reviewNo"]),
                        "rev": None, "versionNo": None, "name": inspection["file"]["name"],
                        "processDate": inspection["processDate"], "created": inspection["created"],
                        "personIncharge": inspection["inspectionIncharge"],
                        "url": inspection["file"]["url"],
                    })
            for update in p["productionUpdates"]:
                production_labels = {"laser-cutting": "Laser cutting", "bending-machine": "Bending machine",
                                     "welding-work": "Welding work", "grinding": "Grinding",
                                     "surfacing": "Surfacing", "treatment-plant": "Treatment plant",
                                     "paint-shop": "Paint shop", "assembly": "Assembly", "filter": "Filter",
                                     "bush": "Bush", "wiring": "Wiring", "full-body-assembly": "Full body assembly"}
                p["documentHistory"].append({
                    "category": "Production photo · " + production_labels.get(update["stageKey"], update["stageKey"]), "rev": None,
                    "versionNo": None, "name": update["photo"]["name"],
                    "processDate": update["processDate"], "created": update["created"],
                    "personIncharge": update["workerName"], "url": update["photo"]["url"],
                })
            for section, entry in (p["plan"].get("poStages") or {}).items():
                po_labels = {"payment": "Payment terms", "deadline": "Time deadline", "review1": "Review 1",
                             "review2": "Review 2", "review3": "Review 3", "financeApproval": "Finance approval"}
                for file in entry.get("files", []):
                    p["documentHistory"].append({
                        "category": "PO · " + po_labels.get(section, section), "rev": None, "versionNo": None,
                        "name": file["name"], "processDate": entry.get("date"),
                        "created": None, "personIncharge": p["plan"].get("financeIncharge", ""),
                        "url": "/api/po-files/" + p["id"] + "/" + file["id"],
                    })
            bom_updates = [event for event in events if event["decision"] == "BOM updated"]
            latest_bom = bom_updates[-1] if bom_updates else None
            p["bomProcessDate"] = latest_bom["processDate"] if latest_bom else None
            p["purchaserName"] = latest_bom["personIncharge"] if latest_bom else ""
            distribution = {}
            for row in distribution_rows:
                if row["project"] != p["id"]:
                    continue
                can_receive = (row["copyType"] == "mechanical" and permitted(user, "Mechanical")
                               or row["copyType"] == "assembly" and permitted(user, "Assembly"))
                if manage_distribution or can_receive:
                    distribution[row["copyType"]] = {
                        "processDate": row["processDate"], "personIncharge": row["personIncharge"],
                        "rev": row["rev"], "file": {"name": row["filename"], "rev": row["rev"],
                            "url": "/api/files/" + row["blobId"]},
                    }
                    p["documentHistory"].append({
                        "category": row["copyType"].title() + " design copy", "rev": row["rev"],
                        "versionNo": row["versionNo"], "name": row["filename"],
                        "processDate": row["processDate"], "created": None,
                        "personIncharge": row["personIncharge"],
                        "url": "/api/files/" + row["blobId"],
                    })
            p["designDistribution"] = distribution
            p["canManageDesignDistribution"] = manage_distribution
            reviews = [e for e in events if e["fromStep"] == 5 and e["decision"] == "Client review recorded"]
            p["clientReviewRemark"] = reviews[-1]["notes"] if reviews else ""
            p["clientRounds"] = {}
            client_results = event_review_results(list(reversed(events)),
                                                   {decision: n + 1 for n, decision in enumerate(CLIENT_REVIEWS)})
            p["clientReviewState"] = review_state(client_results)
            for event in events:
                if event["fromStep"] == 5 and event["decision"] in CLIENT_REVIEWS:
                    index = CLIENT_REVIEWS.index(event["decision"]) + 1
                    matching = next((s for s in specs if s["versionNo"] == event["versionNo"]), None)
                    p["clientRounds"][str(index)] = {
                        "date": event["processDate"], "remark": event["notes"], "personIncharge": event["personIncharge"],
                        "reviewResult": json.loads(event.get("snapshot") or "{}").get("reviewResult"),
                        "specification": ({"name": matching["filename"],
                                           "url": "/api/files/" + matching["blobId"]} if matching else None)}
            p["designReviews"] = []
            design_events = [event for event in events
                             if re.fullmatch(r"Design client review ([123])", event["decision"])]
            design_results = event_review_results(list(reversed(design_events)), {
                event["decision"]: int(re.fullmatch(r"Design client review ([123])", event["decision"]).group(1))
                for event in design_events})
            p["designReviewState"] = review_state(design_results)
            for event in events:
                match = re.fullmatch(r"Design client review ([123])", event["decision"])
                if not match:
                    continue
                review_files = q("SELECT kind,rev,blobId,filename FROM Documents "
                                 "WHERE project=@id AND versionNo=@version AND kind IN (0,1,2) "
                                 "ORDER BY kind", {"id": p["id"], "version": event["versionNo"]})
                p["designReviews"].append({
                    "review": int(match.group(1)), "date": event["processDate"],
                    "notes": event["notes"], "personIncharge": event["personIncharge"],
                    "reviewResult": json.loads(event.get("snapshot") or "{}").get("reviewResult"),
                    "files": {str(f["kind"]): {"name": f["filename"], "rev": f["rev"],
                              "url": "/api/files/" + f["blobId"]} for f in review_files},
                })
            p["finalReview"] = final_review(events)
            p["history"] = [e["created"] + " · " + e["decision"] + " " + e["notes"] for e in events]
            p["revised"] = any(e["fromStep"] == 9 for e in events)
        return result


def packets(user):
    with store.transaction() as q:
        result = {}
        rows = q("SELECT p.id,p.job,p.customer,p.panel,p.planData,p.released,t.team,"
                 "d.kind,d.rev,d.blobId,d.filename FROM Deliveries t "
                 "JOIN Projects p ON p.id=t.project JOIN Documents d ON d.project=t.project "
                 "AND d.rev=t.rev AND d.kind=t.kind ORDER BY p.released DESC,d.kind")
        for row in rows:
            team = row["team"]
            if not permitted(user, team):
                continue
            key = (row["id"], team)
            if key not in result:
                plan = json.loads(row.get("planData") or "{}")
                result[key] = {"id": row["job"] or plan.get("sourceJob", {}).get("number") or row["id"], "customer": row["customer"], "panel": row["panel"],
                               "released": row["released"], "team": team, "files": [],
                               "due": json.loads(row.get("planData") or "{}").get("due") or "—"}
            result[key]["files"].append(file_info(row))
        return list(result.values())


def download(user, blob_id):
    with store.transaction() as q:
        rows = q("SELECT d.*,p.step FROM Documents d JOIN Projects p ON p.id=d.project "
                 "WHERE d.blobId=@blobId", {"blobId": blob_id})
        if not rows:
            distributions = q("SELECT d.*,p.step FROM DesignDistributions d JOIN Projects p "
                              "ON p.id=d.project WHERE d.blobId=@blobId", {"blobId": blob_id})
            if distributions:
                distribution = distributions[0]
                manager = any(permitted(user, role)
                              for role in ("Design", "Sales", "MD", "PlantHead"))
                recipient = (distribution["copyType"] == "mechanical" and permitted(user, "Mechanical")
                             or distribution["copyType"] == "assembly" and permitted(user, "Assembly"))
                check(manager or recipient, "File unavailable", 404)
                return distribution["filename"], store.get(blob_id)
            direct = q("SELECT * FROM DirectDesignCopies WHERE blobId=@blobId", {"blobId": blob_id})
            if direct:
                copy = direct[0]
                manager = any(permitted(user, role)
                              for role in ("Design", "Sales", "MD", "PlantHead"))
                recipient = (copy["copyType"] == "mechanical" and permitted(user, "Mechanical")
                             or copy["copyType"] == "assembly" and permitted(user, "Assembly"))
                check(manager or recipient, "File unavailable", 404)
                return copy["filename"], store.get(blob_id)
            updates = q("SELECT u.*,p.step FROM ProductionUpdates u JOIN Projects p ON p.id=u.project "
                         "WHERE u.blobId=@blobId", {"blobId": blob_id})
            if updates:
                update = updates[0]
                access = visible(user, update) and any(
                    permitted(user, role) for role in ("Production", "Assembly", "Mechanical", "PlantHead"))
                check(access, "File unavailable", 404)
                return update["filename"], store.get(blob_id)
            inspections = q("SELECT i.*,p.step FROM QualityInspections i JOIN Projects p "
                             "ON p.id=i.project WHERE i.blobId=@blobId", {"blobId": blob_id})
            if inspections:
                inspection = inspections[0]
                access = visible(user, inspection) and any(permitted(user, role) for role in
                                                            ("Quality", "Production", "Assembly", "PlantHead",
                                                             "Design", "MD", "Sales"))
                check(access, "File unavailable", 404)
                return inspection["filename"], store.get(blob_id)
            certifications = q("SELECT c.*,p.step FROM ClientCertifications c JOIN Projects p "
                               "ON p.id=c.project WHERE c.blobId=@blobId", {"blobId": blob_id})
            if certifications:
                certification = certifications[0]
                check(visible(user, certification), "File unavailable", 404)
                return certification["filename"], store.get(blob_id)
            specs = q("SELECT s.*,p.step FROM Specifications s JOIN Projects p ON p.id=s.project "
                      "WHERE s.blobId=@blobId", {"blobId": blob_id})
            check(specs and visible(user, specs[0]) and allowed(user, specs[0]) == ALL,
                  "File unavailable", 404)
            return specs[0]["filename"], store.get(blob_id)
        doc = rows[0]
        if not (visible(user, doc) and doc["kind"] in allowed(user, doc)):
            teams = q("SELECT team FROM Deliveries WHERE project=@project AND kind=@kind AND rev=@rev", doc)
            check(any(permitted(user, r["team"]) for r in teams), "File unavailable", 404)
    return doc["filename"], store.get(blob_id)


def value(form, key, limit=2000, required=False):
    v = form.get(key, "") or ""
    check(isinstance(v, str) and len(v) <= limit and (not required or v.strip()), "Check " + key)
    return v.strip()


def save(user, form):
    from .planning import details

    existing = value(form, "id", 48)
    project_id = existing or "PR-" + str(uuid4())
    with store.transaction() as q:
        rows = q("SELECT * FROM Projects WHERE id=@id", {"id": project_id}) if existing else []
    check(not existing or rows, "Unknown project", 404)
    current = rows[0] if rows else {"step": 0, "versionNo": 0}
    if existing:
        source_job = json.loads(current.get("planData") or "{}").get("sourceJob")
        check(not source_job or source_job.get("tracking"), "Record the current stage first", 409)
    n, version = current["step"], current["versionNo"]
    try:
        submitted_version = int(value(form, "versionNo", 12, True))
    except ValueError:
        raise AppError("Invalid version")
    check(n < 12 and version == submitted_version, "Project changed. Reopen it.", 409)
    check(n != 4, "Reopen the project at Client review", 409)
    if n == 1:
        with store.transaction() as q:
            incoming = q("SELECT readyForProposal FROM IncomingOrders WHERE project=@id", {"id": project_id})
        check(incoming and incoming[0]["readyForProposal"], "Complete Incoming Orders before Proposal", 409)
    action = value(form, "workflowAction", 16) if n == 6 else None
    if n == 6:
        check(action in FINAL_ACTIONS, "Choose a final proposal action")
    role = FINAL_ACTIONS[action][0] if n == 6 else ROLES[n]
    check(permitted(user, role), "This action requires " + role, 403)
    back = value(form, "back") == "1"
    check(not back or n in (2, 3))
    next_step, decision = (1, "Changes requested") if back else (5 if n == 3 else n + 1, DECISIONS[n])
    client_review_result = None
    if n == 5:
        client_review_result = value(form, "reviewResult", 16, True)
        check(client_review_result in ("Approved", "Failed"), "Choose Approved or Failed")
        with store.transaction() as q:
            review_events = q("SELECT decision,snapshot FROM Events WHERE project=@id AND fromStep=5 "
                              "ORDER BY versionNo DESC", {"id": project_id})
        state = review_state(event_review_results(review_events,
                          {label: number + 1 for number, label in enumerate(CLIENT_REVIEWS)}))
        pending = state["activeReview"]
        check(pending is not None, "Client review chain is already approved or on hold", 409)
        decision = CLIENT_REVIEWS[pending - 1]
        next_step = 6 if client_review_result == "Approved" else 5
    if n == 6:
        decision = FINAL_ACTIONS[action][1]
        next_step = 7 if action == "md" else 6
        with store.transaction() as q:
            review = final_review(q("SELECT fromStep,decision,processDate FROM Events "
                                    "WHERE project=@id ORDER BY versionNo", {"id": project_id}))
        if action in ("plant", "md"):
            check(review["spec"] and (action != "md" or review["plant"]),
                  "Save the final specification and complete the preceding review first")
            check(not review[action], "This review is already recorded")
    notes = value(form, "clientRemark" if n == 5 else "notes", 2000)
    updated, new_version = now(), version + 1
    dated = process_date(form, updated)
    job, change, impact, amount = (current.get(k) for k in ("job", "changeText", "impact", "amount"))
    customer = current["customer"] if n else value(form, "customer", 150, True)
    costing_incharge = current.get("costingIncharge", "") if n else value(form, "costingIncharge", 150)
    order_class = current.get("orderClass") if n else value(form, "orderClass", 32, True)
    if not n:
        from .timing import deadline_for
        deadline = deadline_for(order_class, updated)
    panel = current["panel"] if n else value(form, "panel", 100)
    source = current["source"] if n else value(form, "source", 32, True)
    detail = current["detail"] if n else value(form, "detail", 500)
    check(n or source in ("Tender", "Key Client", "MD Sir", "Sales Person", "Others"))
    plan = details(form) if not n else None
    if n == 8:
        check(value(form, "shared") == "1", "Confirm diagram shared")
        response = value(form, "response")
        check(response in ("Accepted", "Changes requested"))
        if response == "Accepted":
            next_step = 10
        else:
            decision = response
            change = value(form, "change", 2000, True)
            impact = value(form, "impact")
            check(impact in ("Within budget", "Extra charge"))
            amount = value(form, "amount", 15, True) if impact == "Extra charge" else None
            check(not amount or re.fullmatch(r"\d{1,12}(\.\d{1,2})?", amount) and float(amount) > 0,
                  "Invalid additional cost")
    if n == 9:
        next_step = 8
    files = []
    for key, f in form.items():
        if not isinstance(f, Upload) or not f.data:
            continue
        if key == "specification":
            check(n in (1, 5, 6, 7) and not any(x["kind"] == -1 for x in files))
            check(n != 6 or action == "spec", "Review the saved specification")
            kind = -1
        else:
            check(re.fullmatch(r"f[0-5]", key), "Invalid document")
            kind = int(key[1])
            check(kind in UPLOADS.get(n, []) and not any(x["kind"] == kind for x in files))
        extension = r"\.(xlsx|csv)$" if kind == 5 else r"\.(pdf|png|jpe?g|dwg|dxf|docx)$"
        check(len(f.data) <= 10485760 and len(f.name) <= 240
              and not re.search(r"[\\/\x00-\x1f]", f.name)
              and re.search(extension, f.name, re.IGNORECASE), "Invalid document type or over 10 MB")
        files.append({"data": f.data, "kind": kind, "blobId": str(uuid4()), "filename": f.name,
                      "bytes": len(f.data), "sha256": hashlib.sha256(f.data).hexdigest()})
    if n == 6 and action == "spec":
        check(files, "Attach the Final Technical Specification")
    if n == 5:
        check(files, "Attach the Technical Specification for this client review")
    if n in (1, 7) and not files:
        with store.transaction() as q:
            check(q("SELECT s.rev FROM Specifications s JOIN Events e ON e.project=s.project "
                    "AND e.versionNo=s.versionNo WHERE s.project=@id AND e.fromStep=@step",
                    {"id": project_id, "step": n}), "Attach the Technical Specification")
    if n == 10:
        check(len(files) == len(UPLOADS[n]), "Missing required files")
    if n == 11:
        with store.transaction() as q:
            existing_kinds = {r["kind"] for r in q("SELECT kind FROM Documents WHERE project=@id", {"id": project_id})}
        check(set(UPLOADS[n]) <= existing_kinds | {f["kind"] for f in files}, "Missing required files")
    if n == 9:
        check(files, "Attach revised file")
    items, quantities = form.getlist("item"), form.getlist("qty")
    check(len(items) == len(quantities) and len(items) <= 1000)
    materials = []
    for item, qty in zip(items, quantities):
        check(isinstance(item, str) and item.strip() and len(item) <= 200
              and isinstance(qty, str) and re.fullmatch(r"\d{1,9}", qty) and int(qty) > 0, "Invalid BOM row")
        materials.append({"item": item.strip(), "qty": int(qty)})
    for f in files:
        store.put(f["blobId"], f["data"])
    with store.transaction() as q:
        if not n:
            q("INSERT INTO Projects(id,customer,panel,source,detail,costingIncharge,orderClass,enquiryDeadline,step,versionNo,updated,planData) "
              "VALUES (@id,@customer,@panel,@source,@detail,@costingIncharge,@orderClass,@deadline,1,1,@updated,@plan)",
              {"id": project_id, "customer": customer, "panel": panel, "source": source, "detail": detail,
               "costingIncharge": costing_incharge, "orderClass": order_class, "deadline": deadline,
               "updated": updated, "plan": json.dumps(plan)})
        else:
            count = q("UPDATE Projects SET step=@next,versionNo=@versionNo,job=@job,updated=@updated,"
                      "released=@released,changeText=@changeText,impact=@impact,amount=@amount "
                      "WHERE id=@id AND versionNo=@version",
                      {"next": next_step, "versionNo": new_version, "job": job, "updated": updated,
                       "released": updated if next_step == 12 else None, "changeText": change,
                       "impact": impact, "amount": amount, "id": project_id, "version": version})
            check(count == 1, "Project changed. Reopen it.", 409)
        if n in (9, 11) and materials:
            q("DELETE FROM Materials WHERE project=@id", {"id": project_id})
            for index, material in enumerate(materials):
                q("INSERT INTO Materials(project,itemIndex,item,qty) VALUES (@id,@index,@item,@qty)",
                  {"id": project_id, "index": index, **material})
        for f in files:
            if f["kind"] == -1:
                q("INSERT INTO Specifications(project,rev,blobId,filename,bytes,sha256,versionNo) "
                  "SELECT @id,COALESCE(MAX(rev),0)+1,@blobId,@filename,@bytes,@sha256,@versionNo "
                  "FROM Specifications WHERE project=@id",
                  {"id": project_id, "versionNo": new_version, **{k: v for k, v in f.items() if k not in ("data", "kind")}})
                continue
            q("INSERT INTO Documents(project,kind,rev,blobId,filename,bytes,sha256,versionNo) "
              "SELECT @id,@kind,COALESCE(MAX(rev),0)+1,@blobId,@filename,@bytes,@sha256,@versionNo "
              "FROM Documents WHERE project=@id AND kind=@kind",
              {"id": project_id, "versionNo": new_version, **{k: v for k, v in f.items() if k != "data"}})
        if next_step == 12:
            for team, kinds in TEAMS.items():
                for kind in kinds:
                    q("INSERT INTO Deliveries(project,team,kind,rev) SELECT @id,@team,@kind,MAX(rev) "
                      "FROM Documents WHERE project=@id AND kind=@kind",
                      {"id": project_id, "team": team, "kind": kind})
        if not n:
            from .incoming import register_project
            register_project(q, project_id, plan, 1, costing_incharge)
        snapshot = json.dumps({"customer": customer, "panel": panel, "source": source, "detail": detail,
                               "costingIncharge": costing_incharge, "orderClass": order_class,
                               "job": job, "changeText": change, "impact": impact,
                               "amount": str(amount) if amount is not None else None, "materials": materials,
                               "files": [f["blobId"] for f in files],
                               "reviewResult": client_review_result if n == 5 else None}, ensure_ascii=False)
        q("INSERT INTO Events(project,versionNo,actor,actedAs,fromStep,toStep,decision,notes,created,snapshot,processDate,personIncharge) "
          "VALUES (@id,@versionNo,@actor,@role,@n,@next,@decision,@notes,@updated,@snapshot,@date,@person)",
          {"id": project_id, "versionNo": new_version, "actor": user["id"], "role": role, "n": n,
           "next": next_step, "decision": decision, "notes": notes, "updated": updated, "snapshot": snapshot,
           "date": dated, "person": value(form, "personIncharge", 150)})
    return {"id": project_id, "step": next_step, "versionNo": new_version}
