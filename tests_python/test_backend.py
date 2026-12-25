import os
from datetime import datetime, timedelta
from pathlib import Path
import tempfile
import unittest

_temp = tempfile.TemporaryDirectory(prefix="vertex-python-test-")
os.environ["VERTEX_LOCAL"] = "1"
os.environ["DATA_DIR"] = _temp.name
os.environ["PORT"] = "19283"

from fastapi.testclient import TestClient
from panel_backend.app import app


class BackendTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)
        cls.client.__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.client.__exit__(None, None, None)
        _temp.cleanup()

    def post(self, route, fields, documents=()):
        parts = [(k, (None, str(v))) for k, v in fields]
        parts.extend(("specification" if k == "specification" else "f" + str(k),
                      ("BOM.csv" if k == 5 else "drawing.pdf", b"sample"))
                     for k in documents)
        return self.client.post(route, files=parts, headers={"X-Vertex": "1"})

    def test_incoming_register(self):
        route = "/api/incoming-orders"
        before = self.client.get(route).json()
        fields = [("costingPerson", "Samar"), ("orderStatus", "Pending"),
                  ("orderType", "New order"), ("priority", "High"), ("processDate", "2026-12-21")]
        self.assertEqual(self.post(route, fields).status_code, 200)
        rows = self.client.get(route).json()
        self.assertEqual(len(rows), len(before) + 1)
        self.assertEqual(rows[-1]["processDate"], "2026-12-21")
        self.assertEqual(self.post(route, [(k, "2026-02-30" if k == "processDate" else v)
                                          for k, v in fields]).status_code, 400)
        serial = rows[-1]["serialNo"]
        self.assertEqual(serial, before[-1]["serialNo"] + 1 if before else 1)
        changed = [(k, "In progress" if k == "orderStatus" else v) for k, v in fields]
        self.assertEqual(self.post(route, [("serialNo", serial), *changed]).status_code, 200)
        self.assertEqual(self.client.get(route).json()[-1]["orderStatus"], "In progress")
        invalid = [(k, "Invalid" if k == "priority" else v) for k, v in fields]
        self.assertEqual(self.post(route, invalid).status_code, 400)

    def test_workflow(self):
        self.assertIn("Panel Shop Planner", self.client.get("/").text)
        inventory = self.client.get("/api/inventory").json()
        self.assertEqual(len(inventory), 5450)
        self.assertEqual(inventory[0]["itemCode"], "0007978")
        response = self.post("/api/projects", [("id", ""), ("versionNo", 0),
            ("source", "Tender"), ("customer", "Test client"), ("panel", "MCC"),
            ("orderClass", "Standard"),
            ("po", "PO-101"), ("poDate", "2026-12-01"), ("due", "2026-12-30"), ("qtyPlan", 2)])
        self.assertEqual(response.status_code, 200, response.text)
        p = response.json()
        project = next(x for x in self.client.get("/api/projects").json() if x["id"] == p["id"])
        incoming = project["incoming"]
        self.assertEqual(incoming["readyForProposal"], 0)
        blocked = self.post("/api/projects", [("id", p["id"]), ("versionNo", p["versionNo"])])
        self.assertEqual(blocked.status_code, 409)
        completed = self.post("/api/incoming-orders", [
            ("serialNo", incoming["serialNo"]), ("costingPerson", "Samar"),
            ("orderStatus", "Pending"), ("orderType", "New order"), ("priority", "High")])
        self.assertEqual(completed.status_code, 200, completed.text)
        project = next(x for x in self.client.get("/api/projects").json() if x["id"] == p["id"])
        self.assertEqual(project["incoming"]["readyForProposal"], 1)
        def advance(step, fields=(), files=()):
            nonlocal p
            response = self.post("/api/projects", [("id", p["id"]), ("versionNo", p["versionNo"]),
                                 *fields], files)
            self.assertEqual(response.status_code, 200, response.text)
            p = response.json()
            self.assertEqual(p["step"], step)

        missing = self.post("/api/projects", [("id", p["id"]), ("versionNo", p["versionNo"])])
        self.assertEqual(missing.status_code, 400)
        advance(2, [("processDate", "2026-12-20"), ("personIncharge", "Priyanshu")], files=["specification"])
        spec = next(x for x in self.client.get("/api/projects").json() if x["id"] == p["id"])["specification"]
        self.assertEqual(self.client.get(spec["url"]).content, b"sample")
        project = next(x for x in self.client.get("/api/projects").json() if x["id"] == p["id"])
        self.assertEqual(project["events"][-1]["processDate"], "2026-12-20")
        self.assertEqual(project["events"][-1]["personIncharge"], "Priyanshu")
        advance(3)
        advance(5)
        missing_review = self.post("/api/projects", [("id", p["id"]), ("versionNo", p["versionNo"])])
        self.assertEqual(missing_review.status_code, 400)
        advance(5, [("clientRemark", "Specification accepted"), ("processDate", "2026-12-20")],
                ["specification"])
        advance(5, [("clientRemark", "Second review"), ("processDate", "2026-12-21")],
                ["specification"])
        advance(6, [("clientRemark", "Third review"), ("processDate", "2026-12-22")],
                ["specification"])
        project = next(x for x in self.client.get("/api/projects").json() if x["id"] == p["id"])
        self.assertEqual(project["clientReviewRemark"], "Specification accepted")
        self.assertEqual(project["events"][-1]["processDate"], "2026-12-22")
        self.assertIsNotNone(project["clientReviewSpecification"])
        self.assertEqual(project["clientRounds"]["2"]["remark"], "Second review")
        self.assertEqual(project["clientRounds"]["3"]["date"], "2026-12-22")
        self.assertNotEqual(project["clientRounds"]["2"]["specification"]["url"],
                            project["clientRounds"]["3"]["specification"]["url"])
        missing_final = self.post("/api/projects", [("id", p["id"]), ("versionNo", p["versionNo"]),
                                                     ("workflowAction", "md")])
        self.assertEqual(missing_final.status_code, 400)
        advance(6, [("workflowAction", "spec"), ("processDate", "2026-12-21")], ["specification"])
        premature = self.post("/api/projects", [("id", p["id"]), ("versionNo", p["versionNo"]),
                                                 ("workflowAction", "md")])
        self.assertEqual(premature.status_code, 400)
        from panel_backend.workflow import AppError, Form, save
        with self.assertRaises(AppError) as denied:
            save({"id": "designer", "roles": ["Design"]},
                 Form([("id", p["id"]), ("versionNo", str(p["versionNo"])), ("workflowAction", "plant")]))
        self.assertEqual(denied.exception.status, 403)
        advance(6, [("workflowAction", "plant"), ("processDate", "2026-12-22")])
        advance(7, [("workflowAction", "md"), ("processDate", "2026-12-23")])
        project = next(x for x in self.client.get("/api/projects").json() if x["id"] == p["id"])
        self.assertNotEqual(project["specification"]["url"], project["finalSpecification"]["url"])
        self.assertEqual(project["finalReview"], {"spec": "2026-12-21", "plant": "2026-12-22",
                                                  "md": "2026-12-23"})
        advance(8, [("processDate", "2026-12-24")], ["specification"])
        project = next(x for x in self.client.get("/api/projects").json() if x["id"] == p["id"])
        self.assertNotEqual(project["clientSpecification"]["url"], project["finalSpecification"]["url"])
        self.assertEqual(project["events"][-1]["processDate"], "2026-12-24")
        po = self.post("/api/plan", [("id", p["id"]), ("versionNo", p["versionNo"]),
            ("action", "po"), ("po", "PO-101"), ("poDate", "2026-12-24"),
            ("financeIncharge", "Samar"), ("paymentTerms", "30 days"),
            ("timeDeadline", "2026-12-30T17:30")])
        self.assertEqual(po.status_code, 200, po.text)
        p["versionNo"] += 1
        project = next(x for x in self.client.get("/api/projects").json() if x["id"] == p["id"])
        self.assertEqual(project["plan"]["financeIncharge"], "Samar")
        self.assertEqual(project["plan"]["paymentTerms"], "30 days")
        self.assertEqual(project["plan"]["timeDeadline"], "2026-12-30T17:30")
        parts = [(k, (None, str(v))) for k, v in [
            ("id", p["id"]), ("versionNo", p["versionNo"]), ("action", "po-stage"),
            ("poStage", "payment"), ("paymentTerms", "Net 45"), ("processDate", "2026-12-24")]]
        parts.append(("paymentFile", ("terms.pdf", b"payment terms")))
        saved = self.client.post("/api/plan", files=parts, headers={"X-Vertex": "1"})
        self.assertEqual(saved.status_code, 200, saved.text)
        p["versionNo"] += 1
        project = next(x for x in self.client.get("/api/projects").json() if x["id"] == p["id"])
        payment = project["plan"]["poStages"]["payment"]
        file_id = payment["files"][0]["id"]
        self.assertEqual(self.client.get(f"/api/po-files/{p['id']}/{file_id}").content, b"payment terms")
        for section, fields in (("deadline", [("timeDeadline", "2026-12-31T16:00")]),
                                ("review1", [("notes", "Checked")]), ("review2", []), ("review3", [])):
            saved = self.post("/api/plan", [("id", p["id"]), ("versionNo", p["versionNo"]),
                              ("action", "po-stage"), ("poStage", section),
                              ("processDate", "2026-12-25"), *fields])
            self.assertEqual(saved.status_code, 200, saved.text)
            p["versionNo"] += 1
        project = next(x for x in self.client.get("/api/projects").json() if x["id"] == p["id"])
        self.assertEqual(project["plan"]["timeDeadline"], "2026-12-31T16:00")
        self.assertEqual(project["plan"]["poStages"]["review1"]["notes"], "Checked")
        approval = [(k, (None, str(v))) for k, v in [
            ("id", p["id"]), ("versionNo", p["versionNo"]), ("action", "po-stage"),
            ("poStage", "financeApproval"), ("financeIncharge", "Samar"), ("processDate", "2026-12-26")]]
        approval.append(("paymentFile", ("payment.pdf", b"approval payment")))
        saved = self.client.post("/api/plan", files=approval, headers={"X-Vertex": "1"})
        self.assertEqual(saved.status_code, 200, saved.text)
        p["versionNo"] += 1
        project = next(x for x in self.client.get("/api/projects").json() if x["id"] == p["id"])
        finance = project["plan"]["poStages"]["financeApproval"]
        self.assertEqual(finance["date"], "2026-12-26")
        self.assertEqual(project["plan"]["financeIncharge"], "Samar")
        self.assertEqual(self.client.get(f"/api/po-files/{p['id']}/{finance['files'][0]['id']}").content,
                         b"approval payment")
        advance(9, [("shared", 1), ("response", "Changes requested"),
                    ("change", "Update label"), ("impact", "Extra charge"), ("amount", "450.25")])
        advance(8, [("item", "Motor"), ("qty", 3)], [4, 5])
        advance(10, [("shared", 1), ("response", "Accepted")])
        advance(11, files=[3, 4])
        advance(12, files=[0, 1, 2, 5])
        packets = self.client.get("/api/packets").json()
        self.assertEqual(sorted(len(p["files"]) for p in packets), [1, 5, 6])
        bom = next(p for p in packets if p["team"] == "Purchase")["files"][0]
        self.assertEqual(bom["rev"], 2)
        self.assertEqual(self.client.get(bom["url"]).content, b"sample")
        project = self.client.get("/api/projects").json()[0]
        self.assertEqual(project["bom"][0]["qty"], 3)
        self.assertEqual(len(project["history"]), project["versionNo"])

        response = self.post("/api/plan", [("id", p["id"]), ("versionNo", p["versionNo"]),
                                            ("action", "complete"), ("percent", 70)])
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(self.client.get("/api/projects").json()[0]["plan"]["station"], 1)

        code = inventory[0]["itemCode"]
        response = self.post("/api/supply", [("action", "buy"), ("po", "SUP-101"), ("itemCode", code),
                                            ("vendor", "Test supplier"), ("qty", 10), ("eta", "2026-12-29")])
        self.assertEqual(response.status_code, 200, response.text)
        response = self.post("/api/supply", [("action", "receive"), ("po", "SUP-101"), ("qty", 4)])
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(self.client.get("/api/inventory").json()[0]["quantity"], 4)


    def test_z_minimal_enquiry(self):
        response = self.post("/api/projects", [
            ("id", ""), ("versionNo", 0), ("source", "Tender"),
            ("detail", "Sample tender"), ("customer", "Sample client"),
            ("costingIncharge", "Priyanshu"),
            ("orderClass", "Non-standard"),
        ])
        self.assertEqual(response.status_code, 200, response.text)
        project = next(p for p in self.client.get("/api/projects").json()
                       if p["id"] == response.json()["id"])
        self.assertEqual(project["customer"], "Sample client")
        self.assertEqual(project["panel"], "")
        self.assertEqual(project["source"], "Tender")
        self.assertEqual(project["costingIncharge"], "Priyanshu")
        self.assertEqual(project["orderClass"], "Non-standard")
        start = datetime.fromisoformat(project["created"].replace("Z", "+00:00"))
        deadline = datetime.fromisoformat(project["enquiryDeadline"].replace("Z", "+00:00"))
        self.assertEqual(deadline - start, timedelta(hours=72))

    def test_timer_classification(self):
        from panel_backend.store import store
        from panel_backend.timing import deadline_for
        stamp = "2026-12-21T10:00:00.000Z"
        self.assertEqual(deadline_for("Standard", stamp), "2026-12-21T11:00:00.000Z")
        response = self.post("/api/projects", [("versionNo", 0), ("source", "Tender"),
                             ("customer", "Legacy"), ("orderClass", "Standard")])
        self.assertEqual(response.status_code, 200, response.text)
        project = response.json()["id"]
        with store.transaction() as q:
            q("UPDATE Projects SET orderClass=NULL,enquiryDeadline=NULL WHERE id=@id", {"id": project})
        fields = [("id", project), ("orderClass", "Standard")]
        self.assertEqual(self.post("/api/enquiry-classification", fields).status_code, 200)
        self.assertEqual(self.post("/api/enquiry-classification", fields).status_code, 409)
        self.assertIn("now", self.client.get("/api/time").json())

    def test_removed_approval_routes_legacy_project(self):
        from panel_backend.store import store
        from panel_backend.workflow import route_removed_approval
        for removed_step in (4,):
            response = self.post("/api/projects", [("versionNo", 0), ("source", "Tender"),
                                 ("customer", "Legacy approval"), ("orderClass", "Standard")])
            self.assertEqual(response.status_code, 200, response.text)
            project = response.json()["id"]
            with store.transaction() as q:
                q("UPDATE Projects SET step=@step WHERE id=@id", {"id": project, "step": removed_step})
                route_removed_approval(q)
                route_removed_approval(q)
            row = next(p for p in self.client.get("/api/projects").json() if p["id"] == project)
            self.assertEqual(row["step"], 5)
            self.assertEqual(row["versionNo"], 2)
            self.assertEqual(row["events"][-1]["decision"], "Routed to Client review")

if __name__ == "__main__":
    unittest.main()
