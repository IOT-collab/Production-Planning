# API contract — Panel Shop Planner

Inspected baseline: 2026-12-25. This is the contract implemented by `panel_backend/app.py` and the imported domain modules at inspection time. “Proposed” items are suggestions only and are not registered routes. Keep this file synchronized with frontend and backend work.

## 1. Conventions applying to existing routes

### Host and authentication

- The frontend and API are same-origin. Use the Python app URL, not a direct `file://` URL.
- `GET /health` is the only registered route without the `employee()` check.
- Local mode (`VERTEX_LOCAL=1`, no `WEBSITE_SITE_NAME`, and `NODE_ENV` not `production`) identifies every request as `{id: "local", roles: ["Admin"]}`.
- Azure mode expects App Service Authentication to supply `x-ms-client-principal-id` (36-character UUID-like value) and `x-ms-client-principal-idp: aad`. A matching role must exist in `UserRoles`; otherwise the response is 401 or 403.
- Route permissions are enforced by backend modules. Primary-navigation visibility is not an access-control check.
- Most domain checks use the shared Admin role override; some handlers spell out Admin in their allow-list. The endpoint table lists the ordinary operation roles; the exact visibility caveat for Finance and Quality is recorded below.

### Request formats

- All multipart write endpoints require `X-Vertex: 1` and `Content-Type: multipart/form-data; boundary=...`. Browser clients should pass `FormData` and allow the browser to set the content type and boundary.
- The whole multipart request must declare a size greater than 0 and at most 64 MiB. The parser accepts at most 6 file parts and 2,100 fields. Individual domain file uploads are generally capped at 10 MiB; endpoint-specific extensions are below.
- `POST /api/capacity` is the exception: it requires `X-Vertex: 1` and `Content-Type: application/json`.
- Date-only values are `YYYY-MM-DD`. Time is `HH:MM`. Deadline datetime-local values are `YYYY-MM-DDTHH:MM`. Server event timestamps are UTC ISO-8601 strings.
- Endpoints that accept `versionNo` require the current integer project version; stale writes return 409 and clients should reload/reopen. Production and quality endpoints increment the stored version server-side and do not accept a `versionNo` form field.

### Responses and errors

- JSON endpoints return JSON. File endpoints return an attachment with `Content-Disposition` and `application/octet-stream`.
- Application errors use `{ "error": "message" }`. Common statuses: 400 invalid input, 401 sign-in missing, 403 invalid request/role, 404 unavailable project/file, 409 stale version/duplicate/incompatible state, and 413 request too large.
- SQLite integrity errors are mapped to 409 with `{"error":"Duplicate job number or project"}`. Do not assume an error body is a successful data object.
- Responses receive `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, and `X-Frame-Options: SAMEORIGIN`.

## 2. Existing endpoint index

| Method and path | Auth | Request | Success shape |
|---|---|---|---|
| `GET /health` | None | None | `{ "status": "up" }` |
| `GET /` and `GET /index.html` | Employee | None | HTML frontend with local/demo constants substituted by server. |
| `GET /api/time` | Employee | None | `{ "now": "<UTC ISO timestamp>" }` |
| `GET /api/projects` | Employee | None | Array of role-visible project objects (shape below). |
| `GET /api/packets` | Employee | None | Array of team-authorized released handoff packets. |
| `GET /api/inventory` | Employee | None | Array of inventory rows ordered by `serialNo`. |
| `GET /api/supply` | Employee | None | Array of supplier PO rows ordered by ETA. |
| `GET /api/files/{blob_id}` | Employee plus resource role check | UUID-like blob ID | Binary attachment. |
| `GET /api/po-files/{project_id}/{blob_id}` | Employee plus project/file visibility | Project ID and blob ID | Binary attachment. |
| `POST /api/enquiry-classification` | Sales (Admin bypass supported) | Multipart | `{ "id": "..." }` |
| `POST /api/projects` | Per current workflow step | Multipart | `{ "id": "...", "step": 1, "versionNo": 1 }` on create; step/version reflect update. |
| `POST /api/imported-job` | Sales, Design, MD or PlantHead | Multipart | `{ "id": "...", "versionNo": n }` |
| `POST /api/bom` | Purchase, Design or Mechanical (Admin bypass supported) | Multipart | `{ "id": "..." }` |
| `POST /api/design-reviews` | Design, Sales, MD or PlantHead | Multipart | `{ "id": "...", "versionNo": n }` |
| `POST /api/design-distribution` | Design, Sales, MD or PlantHead | Multipart | `{ "id": "...", "copyType": "mechanical", "versionNo": n }` |
| `GET /api/direct-design-distributions` | Employee; copies filtered by manager/recipient role | None | `{ "canManage": bool, "entries": [...] }` |
| `POST /api/direct-design-distribution` | Design, Sales, MD or PlantHead | Multipart | `{ "entryId": "...", "copyType": "assembly", "revision": n }` |
| `POST /api/production-updates` | Production, Assembly, Mechanical or PlantHead (Admin bypass supported) | Multipart | `{ "id": "...", "updateId": "...", "stageKey": "laser-cutting" }` |
| `GET /api/capacity` | Employee | None | `{ "shiftHours": 8, "efficiency": 85, "stations": [...] }` |
| `POST /api/capacity` | Admin | JSON | Same capacity shape as GET after save. |
| `POST /api/quality-inspections` | Quality, Production, Assembly, PlantHead, Design, MD or Sales (Admin bypass supported) | Multipart | `{ "id": "...", "inspectionId": "...", "stageKey": "laser-cutting", "reviewNo": 1 }` |
| `POST /api/client-certifications` | Sales, Design, PlantHead or MD (Admin bypass supported) | Multipart | `{ "id": "...", "versionNo": n, "certificationId": "...", "reviewNo": 1, "reviewResult": "Approved", "clientCertificationState": {...} }` |
| `GET /api/incoming-orders` | Employee | None | Array of incoming order rows. |
| `POST /api/incoming-orders` | Sales, Finance, MD or Admin | Multipart | `{ "status": "saved" }` |
| `POST /api/plan` | Varies by `action` | Multipart | `{ "id": "...", "goToDesign": bool }` |
| `POST /api/supply` | Admin, Purchase or Stores | Multipart | `{ "po": "..." }` |

## 3. Existing request details

### Project and workflow — `POST /api/projects`

The request is `FormData`; fields depend on create/current step. On every write, `versionNo` must match the current project version. A new project uses an empty/missing `id` and version 0.

**Create fields:**

- `customer` (required, max 150 chars)
- `source` (required enum: `Tender`, `Key Client`, `MD Sir`, `Sales Person`, `Others`)
- `detail` (optional source detail, max 500)
- `panel` (optional, max 100)
- `costingIncharge` (optional, max 150)
- `orderClass` (required: `Standard` or `Non-standard`; timer starts at creation)
- `processDate` (optional valid ISO date; defaults to server date)
- `versionNo` (required integer form field; initial expected value 0)
- Optional initial plan keys parsed by `planning.details`: `po`, `poDate`, `due`, `team`, `financeIncharge`, `paymentTerms`, `timeDeadline`, `qtyPlan`, `value`.

**Workflow fields used depending on step:** `id`, `versionNo`, `processDate`, optional `personIncharge`, `notes` (or `clientRemark` at client-review step); `reviewResult=Approved|Failed` is required at each top-level Client review; `specification` for technical-specification upload; `f0`–`f5` for document kinds; repeated `item` and `qty` values for BOM rows; `workflowAction=spec|plant|md` at Final Proposal; `shared=1`, `response=Accepted|Changes requested`, and for requested changes `change`, `impact=Within budget|Extra charge`, `amount` when extra cost applies. Step-specific authorization, transitions, required files and file extensions are enforced in `workflow.save()`.

Client review is a sequential approval chain. Review 1 is active first; `Approved` advances to Final Proposal and closes the chain. `Failed` opens Review 2; Review 2 approval closes the chain and Review 2 failure opens Review 3. Review 3 failure leaves the project at Client review on hold. The backend rejects a request for a review other than the active round. Existing review rows without an outcome remain visible and are treated as the currently open round until a result is recorded.

Document kinds are 0 General Notes, 1 GA, 2 IGA, 3 SLD, 4 Schematic diagram, 5 BOM. Technical specifications are stored separately in `Specifications` and uploaded using `specification`.

Common minimal success response:

```json
{"id":"PR-<uuid>","step":1,"versionNo":1}
```

`GET /api/projects` returns an array. A representative subset of a project object is:

```json
{
  "id":"PR-<uuid>","customer":"Example Client","panel":"MCC",
  "source":"Tender","detail":"Tender reference","costingIncharge":"Name",
  "step":1,"versionNo":1,"orderClass":"Standard",
  "enquiryDeadline":"2026-12-25T08:03:00.000Z",
  "plan":{"po":"","qty":1},
  "incoming":{"serialNo":1,"costingPerson":"Name","orderStatus":"Pending",
    "orderType":"New order","priority":"High","readyForProposal":0,"processDate":null},
  "bom":[],"files":{},"events":[],"documentHistory":[],
  "productionUpdates":[],"qualityInspections":[],"qualityReviewStates":{},"clientCertifications":[],
  "clientCertificationState":{"activeReview":1,"approvedAt":null,"onHold":false,"failedAt":null},"designReviews":[],
  "designReviewState":{"activeReview":1,"approvedAt":null,"onHold":false,"failedAt":null},
  "clientReviewState":{"activeReview":1,"approvedAt":null,"onHold":false,"failedAt":null},
  "poReviewState":{"activeReview":1,"approvedAt":null,"onHold":false,"failedAt":null},
  "designDistribution":{},"finalReview":{"spec":null,"plant":null,"md":null}
}
```

The sample is illustrative, not a promise that every optional property is populated. The endpoint filters projects and file metadata according to role.

### Enquiry timer — `POST /api/enquiry-classification`

Form fields: `id`, `orderClass` (`Standard` / `Non-standard`), optional `processDate`. One classification only; second attempt returns 409. Standard adds 1 hour; Non-standard adds 72 elapsed hours. Response: `{ "id": "..." }`.

### Incoming Orders — `GET/POST /api/incoming-orders`

GET row shape: `serialNo`, nullable `project`, `costingPerson`, `orderStatus`, `orderType`, `priority`, integer `readyForProposal`, nullable `processDate`.

POST fields: `costingPerson` (required, max 150), `orderStatus` (required allowed status), `orderType` (required allowed type), `priority` (required allowed priority), optional `serialNo` (positive integer; update that row if supplied), optional `processDate`. Without a serial, create a new unlinked/manual row. Updating a project-linked row also marks it ready for proposal. New project registration initially creates a Pending linked row with blank type/priority and `readyForProposal=0`; this gate must be completed before step 1 can be submitted.

### BOM — `POST /api/bom`

Fields: `id`, `versionNo`, `processDate`, optional `purchaserName`, `materials` (JSON string array of `{item, qty}`), optional `bomFile`. Up to 1,000 rows; item 1–200 chars; `qty` positive whole integer. File extension `.xlsx` or `.csv`, max 10 MiB. Saves rows, optional revision and event; response `{ "id": "..." }`.

### Design reviews — `POST /api/design-reviews`

Fields: `id`, `versionNo`, `review` (`1`, `2`, `3`), required `reviewResult` (`Approved` or `Failed`), `processDate`, optional `personIncharge`, `notes` (max 2,000), optional files `generalNotes`, `ga`, `iga`. A note or at least one file is required. Only the active review can be saved. Approval closes the chain; failure opens the next round; Review 3 failure puts the chain on hold. Allowed file extensions: PDF, DOCX, DWG, DXF, PNG/JPG/JPEG, XLSX; each max 10 MiB. Response includes `id`, `versionNo`, `review` and `reviewResult`. `GET /api/projects` includes `designReviewState`.

### Design distribution

`POST /api/design-distribution`: fields `id`, `versionNo`, `copyType` (`mechanical` or `assembly`), required `personIncharge`, required `processDate`, required `designFile`. File extensions PDF/DWG/DXF/PNG/JPG/JPEG/XLSX, max 10 MiB. Response includes project id, copy type and incremented version.

`POST /api/direct-design-distribution`: same copy fields; for a new entry include `customer` and `panel`; to append a copy to an existing entry send `entryId`. `GET /api/direct-design-distributions` returns `{canManage, entries}`; entries contain id/customer/panel, only authorized copies, process date/in-charge/revision and file URL.

### Production updates — `POST /api/production-updates`

Fields: `id`, `stageKey`, `processDate`, `workerName`, `supervisorName`, `completedQty`, `downtimeHours`, optional `delayReason`, required `processPhoto`. `stageKey` enum: `laser-cutting`, `bending-machine`, `welding-work`, `grinding`, `surfacing`, `treatment-plant`, `paint-shop`, `assembly`, `filter`, `bush`, `wiring`, `full-body-assembly`. Quantity 0–10,000; downtime 0–24 hours; JPG/PNG/WEBP photo max 10 MiB. Response includes id, updateId, stageKey.

### Quality inspections — `POST /api/quality-inspections`

Fields: `id`, `stageKey` (same enum as production), `reviewNo` 1/2/3, required `reviewResult` (`Approved` or `Failed`), `processDate`, `inspectionTime` (24-hour HH:MM), `inspectionIncharge`, optional `inspectionFile`. Available only when the project is at stored step 12. Each production stage has its own sequential review chain: approval closes that stage's chain, failure opens the next round, and Review 3 failure leaves that stage on hold. The backend rejects non-active rounds. Attachment can be PDF, image, XLS/XLSX, DOC/DOCX, DWG or DXF, max 10 MiB. Response includes id, inspectionId, stageKey, integer reviewNo and reviewResult. Project responses include per-stage `qualityReviewStates`.

### Client drawing certification — `POST /api/client-certifications`

This separate client drawing-certification chain does not change the main project step. The UI makes projects available once their stored step is 10 or higher (Electrical Design prepared). A project must also pass the normal role visibility check.

Multipart fields: `id`, `versionNo`, `reviewNo` (`1`, `2`, `3`), required `reviewResult` (`Approved` or `Failed`), required `processDate` (`YYYY-MM-DD`), required `processTime` (`HH:MM`, entered in the user's local time), required `personIncharge` (max 150 chars), and optional `certificationFile`. Attachments must be PDF, DWG, DXF, PNG, JPG or JPEG and no larger than 10 MiB. Each project can have one stored result per review number. Only the currently active review is accepted; approval at any round closes the chain and skips later reviews, failure opens the next round, and Review 3 failure leaves it on hold. The endpoint increments the project version and appends an event. Stale version or inactive-round writes return 409. Response includes project id, new version, certification id, round/result, and `clientCertificationState`.

`GET /api/projects` adds `clientCertifications[]`, newest first. Each record has `id`, `reviewNo`, `reviewResult`, `processDate`, `processTime`, `personIncharge`, `created`, `actor`, and nullable `file: {name,url}`. `clientCertificationState` follows the shared review-state shape shown above. The Client Inspection tab is a frontend overview derived from these fields; it does not add a separate read endpoint. File URLs use the existing `GET /api/files/{blob_id}` authorization path.

### Capacity — `GET/POST /api/capacity`

GET returns `shiftHours: 8`, `efficiency: 85`, and exactly seven stations, each `{stationKey, crew}`. Keys: `SMF`, `PC`, `BB`, `ASM`, `WIR`, `TST`, `DSP`. POST JSON body:

```json
{"stations":[
  {"stationKey":"SMF","crew":6},{"stationKey":"PC","crew":3},
  {"stationKey":"BB","crew":3},{"stationKey":"ASM","crew":7},
  {"stationKey":"WIR","crew":7},{"stationKey":"TST","crew":3},
  {"stationKey":"DSP","crew":2}
]}
```

Exactly one entry per station; crew is integer 0–99. Admin role required. No separate API persists calculated night-shift forecasts; those are frontend calculations.

### PO/order and production planning — `POST /api/plan`

Shared fields: `id`, `versionNo`, `action`, optional `processDate`, `notes`.

- `action=order`: save order details; fields parsed by `planning.details`: `po`, `poDate`, `due`, `team`, `financeIncharge`, `paymentTerms`, `timeDeadline`, `qtyPlan`, `value`.
- `action=po`: same details, but `po` and `poDate` required; allowed at stored step >= 8. If current step is 8, response is `{id, goToDesign:true}` and server advances stored step to 10.
- `action=design-incharge`: optional `designIncharge`; Design/PlantHead/MD permission.
- `action=po-stage`: `poStage` enum `payment`, `deadline`, `review1`, `review2`, `review3`, `financeApproval`; `processDate`; optional `notes`. Payment stage accepts `paymentTerms` plus optional `paymentFile`; deadline requires `timeDeadline`; financeApproval accepts required `financeIncharge` plus optional `paymentFile` and is available only after a PO review is approved. Review stages require `reviewResult=Approved|Failed` plus optional notes. Only the active review can be saved; approval ends the chain, failure opens the next round, and Review 3 failure leaves the chain on hold. Payment files: PDF/DOCX/XLSX/CSV/PNG/JPG/JPEG, max 10 MiB. PO-stage writes are allowed at or after step 8 for Sales/Finance/MD.
- `action=progress` or `complete`: production/assembly/mechanical/electrical permission; project at step 12; `percent` required for progress and must be 0–99. Updates planner station and percentage.

Base PO `details` validation: ISO `poDate`/`due`, due not earlier than PO date; `timeDeadline` must be `YYYY-MM-DDTHH:MM`; `qtyPlan` positive integer up to 10,000; `value` finite from 0 to below 1e12. Response: `{ "id": "...", "goToDesign": false }` for ordinary update.

### Supplier orders and receipts — `GET/POST /api/supply`

GET array fields: `po`, `itemCode`, `vendor`, `qty`, `remaining`, `eta`.

POST fields: `action=buy|receive`, `po`, positive `qty`. Buy additionally requires valid `itemCode`, `vendor`, ISO `eta`; it creates a supplier order. Receive requires existing PO and quantity not above remaining; inventory quantity is incremented. Response `{ "po": "..." }`.

### Project packets and file downloads

`GET /api/packets` returns an array of released handoffs with `id`, `customer`, `panel`, `released`, `team`, `files[]`, `due`. Only packets whose `team` role is present are included. File objects use `{k, rev, name, url}`. Use the returned URL to download; backend rechecks role access.

`GET /api/files/{blob_id}` resolves project documents/specifications, distribution copies, production photos and quality attachments while checking role visibility. `GET /api/po-files/{project_id}/{blob_id}` resolves files listed in PO Payment or Finance Approval sections and checks project visibility. Unknown or unauthorized file IDs return 404.

## 4. Existing frontend/API caveats

- Active API calls are embedded in `index.html`; there is no API client module or OpenAPI document. FastAPI disables its automatic docs and OpenAPI endpoints (`docs_url=None`, `redoc_url=None`, `openapi_url=None`).
- Older frontend code in `index.html` references `POST /api` with a token/session model, but that helper returns the sample object before reaching the fetch statement and the FastAPI application does not register `/api`. It is not an existing server contract.
- Inventory pagination is currently in the browser after loading the inventory array; the existing route has no paging query parameters. Do not assume `page`, `limit`, or `offset` query support.
- Role visibility needs review: the quality write handler allows Quality, but the shared project visibility check excludes Quality, so a Quality-only user may not be able to load or mutate a project. Finance-only users can pass selected PO/incoming write checks, but Finance is also excluded by the shared visibility check and may not be able to load the project list used by the PO screen. Treat write-role lists and project visibility together; do not promise these isolated-role flows as working until resolved.
- No CORS configuration is registered. The supported current setup is same-origin.
- Current direct design entries are stored separately from Projects. Existing response semantics do not join those records into the main project list.

## 5. Proposed contracts (not implemented)

No new API endpoint is required to describe the current frontend baseline. If a future task proposes any of the following, first agree request/response shapes and update this section before implementation:

- Server-side inventory pagination/search, such as `GET /api/inventory?query=&offset=&limit=`; currently unsupported.
- Read endpoints for normalized PO stage details or a dedicated dashboard aggregate endpoint; current UI derives summaries from `GET /api/projects`, `/api/inventory`, `/api/supply` and capacity data.
- Role assignment / employee administration endpoints; current FastAPI has a `UserRoles` table but no role CRUD endpoint.
- Explicit approval decision or rejection actions beyond the workflow transitions listed above.

These are proposals only. Do not implement them or promise their response schemas without user/backend-owner agreement.

## 6. Change policy

For every API-affecting change:

1. Identify existing callers in `index.html` and tests in `tests_python/test_backend.py`.
2. State whether the change is backward compatible. A renamed/removed route, renamed field, changed enum, changed response shape, changed role requirement, or changed workflow transition is breaking unless compatibility is preserved.
3. Document the new and old behavior here and in `FRONTEND_CONTEXT.md` before or with implementation.
4. Coordinate DB schema/migration changes for both SQLite and Azure SQL, plus Azure Blob behavior for file changes.
5. Record only checks that actually ran in the changelog.
