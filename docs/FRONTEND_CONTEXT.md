# Frontend context and backend handover

Inspected baseline: 2026-12-25. This document describes the source in this folder, not the separate `../Vertex-Cloud` ERP project. The active API surface is catalogued in [`API_CONTRACT.md`](API_CONTRACT.md).

## A. Project overview

### Name and purpose

**Panel Shop Planner** is a Vertex Power and Automation order-workflow and panel-shop planning application. It tracks enquiries, incoming-order details, technical specifications and reviews, PO information, BOMs, design distribution, shop-floor updates, quality inspection, schedule/capacity forecasts, inventory and dispatch handoffs.

### Current status

- The project has a single-page HTML frontend and a Python FastAPI backend in this folder.
- The active browser pages call the local API paths in `docs/API_CONTRACT.md`; workflow records and files are persisted by the backend.
- Local SQLite mode and an Azure SQL plus Azure Blob Storage mode are implemented in source. Azure hosting and identity/storage/database configuration still need an environment-specific deployment and integration check; this document does not claim that cloud deployment is complete.
- The app contains sample-workspace / demo-flow code alongside the operational API-connected pages. Do not treat sample records or generated sample files as real company records.
- No application files were changed as part of this documentation baseline.

### Technology

| Area | Current implementation |
|---|---|
| Frontend | Plain HTML, CSS and browser JavaScript in `index.html`; no React, TypeScript, bundler, or frontend package manifest is present. |
| Backend | Python 3, FastAPI, Starlette request/response handling, Uvicorn. |
| Local database | SQLite via Python `sqlite3`. |
| Azure database | SQL Server / Azure SQL via `pyodbc` and ODBC Driver 18. Azure access token is obtained through `azure-identity`; SQL username/password are not used by this code path. |
| File storage | Local files under the configured data directory, or Azure Blob Storage through `azure-storage-blob`. |
| Browser API | Same-origin `fetch()` calls to `/api/...`; file forms use `FormData` and a required `X-Vertex: 1` header. |
| Python dependencies | `requirements.txt`; Azure additions in `requirements-azure.txt`; test-only `httpx` in `requirements-dev.txt`. |

### Relevant project structure

```text
Panel-Shop-Planner-Python/
├── AGENTS.md                         # Codex development and documentation rules
├── index.html                        # Runtime frontend: embedded CSS, JS, workflow iframe source
├── panel_backend/
│   ├── app.py                        # FastAPI app, routes, auth, request parsing and headers
│   ├── __init__.py                   # Backend package marker
│   ├── workflow.py                   # Projects, workflow transitions, files, events, packets
│   ├── planning.py                   # PO/order details, PO sections, progress, supplier receipts
│   ├── incoming.py                   # Incoming Orders register
│   ├── timing.py                     # Standard / non-standard enquiry deadlines
│   ├── bom.py                        # BOM rows and revisions
│   ├── design_reviews.py             # Client review 1/2/3 notes and GA/IGA/general-note files
│   ├── design_distribution.py        # Mechanical / Assembly copies and direct company entries
│   ├── production.py                 # Daily production updates and process photos
│   ├── quality.py                    # Quality review 1/2/3 per production stage
│   ├── capacity.py                   # Capacity staffing settings
│   ├── imported_jobs.py              # Imported/current-job records
│   ├── store.py                      # SQLite/Azure SQL and local/Azure Blob adapter
│   └── migrate.py                    # Explicit schema/inventory initialization or upgrade
├── schema.sql                        # Core SQL schema (Projects, files, events, roles, etc.)
├── incoming-orders.sql               # IncomingOrders table and index
├── specifications.sql                # Specification file metadata
├── inventory.sql                     # Inventory schema
├── items.json                        # 5,450 ordered inventory catalog seed rows
├── import_open_jobs.py               # Excel/open-job import utility
├── run-python.ps1                    # Local operational app launcher, port 8921
├── run-sample.ps1                    # Sample workspace launcher, port 8920
├── requirements*.txt                 # Python dependencies by environment
├── source-reference/
│   ├── README.md                     # Explains runtime source/reference-copy relationship
│   ├── dashboard.js / dashboard.css  # Reference copies of inline blocks in index.html
│   ├── process-date-ui.js            # Process-date UI reference snippet
│   ├── incoming-orders-ui.js         # Incoming-order UI reference snippet
│   ├── enquiry-timer-ui.js           # Enquiry timer UI reference snippet
│   └── sqlite-schema.sql             # Schema snapshot without rows
├── tests_python/test_backend.py      # Python backend tests
├── data/                             # Ignored runtime databases and uploaded files; do not commit
└── logs/                             # Runtime logs; do not commit
```

`source-reference/README.md` states that `dashboard.js` and `dashboard.css` are copies of inline blocks from `index.html`; the server loads `index.html` directly. Root SQL files and backend Python are the schema/runtime sources. `source-reference/sqlite-schema.sql` is a schema snapshot without data rows.

## B. Modules and functionality

The current primary navigation order in `boardPages` is:

1. **Dashboard** — order register, quick filters, attention indicators, stage counts / process funnel, due-date and forecast view, and production/capacity summaries.
2. **Enquiries** — embedded workflow view for enquiry creation, technical specification, Plant Head and MD Sir reviews, three client review rounds, final proposal, client confirmation, client diagram review/revision, and electrical/mechanical design steps. A standard/non-standard timer is persisted against the enquiry.
3. **PO Creation** — heading “PO Creation-Finance”; base PO fields and separate Payment Terms, Time Deadline, Review 1/2/3 and Finance Approval sections.
4. **Design** — the embedded project workflow/design view. It includes design-related fields and its client review notes/files where applicable.
5. **BOM - Purchase Department** — project BOM register, material rows, purchaser name, process date and optional `.xlsx` / `.csv` upload.
6. **Inventory** — the 5,450-item stock list, client-side search and 50-row pagination. Quantity can be blank if no stock quantity has been recorded.
7. **Drawing Certification from Client** — separate client drawing review chain with Review 1/2/3, Approved/Failed outcome, process date/time, client/in-charge name and optional drawing/certification upload. Approval closes later rounds; failure opens the next round.
8. **Design Distribution** — Mechanical Design Copy and Assembly Design Copy, each with in-charge, process date and file upload; includes a direct “Add New Company Design” path.
9. **Production** — daily update register for Laser Cutting, Bending Machine, Welding Work, Grinding, Surfacing, Treatment Plant, Paint Shop, Assembly, Filter, Bush, Wiring and Full Body Assembly.
10. **Quality Inspection** — the same 12 production stages, each with Review 1/2/3, process date, inspection time, inspection in-charge and optional inspection file.
11. **Schedule** — date-based production forecast and order schedule.
12. **Client Inspection** — overview of drawing certification status, latest review date/time and in-charge; replaces the former Resource Pulse tab label/view.
13. **Compliance Closure** — closeout-readiness overview derived from client drawing certification; opens the Client Inspection view to review or resolve the recorded client status.
14. **Dispatch** — dispatch-facing workflow view.

The removed Materials & POs, Activity, and Setup tabs are not in the current `boardPages` list. Some legacy functions and code paths for these concepts remain in `index.html`; treat them as legacy until explicitly reconnected. The backend still has supplier PO / receipt API functions.

### Important controls and API-connected actions

- Dashboard and planner pages: search by PO, client, job or item; due-date/time filters; refresh; open project; order register; forecasts and stage summaries.
- Enquiries workflow: create/update forms, stage navigation, process dates, person-in-charge, technical-specification uploads, review notes, client response, revision/cost impact and BOM material fields. Browser validation improves usability; backend validation is authoritative.
- Incoming Orders: serial number, costing person, status, order type, priority, process date. The UI/API can create a new row or update a row selected by serial number.
- PO Creation: edit PO number/date/due date, panel quantity/value, finance in-charge and notes; save each payment/deadline/review/finance-approval section separately.
- BOM: add/remove material rows; search project/client/material; attach the optional BOM spreadsheet.
- Production: attach a required daily photo and record date, worker, supervisor, completed quantity, downtime and reason.
- Quality: record review number, stage, process date/time and in-charge; inspection attachment is optional.
- Drawing Certification from Client: record only the active review round, its Approved/Failed result, local process date/time, client/in-charge name and optional PDF/DWG/DXF/image file. The Client Inspection tab summarizes the saved round state and opens the certification workflow.
- Compliance Closure: read-only closeout readiness counts and project register based on the client drawing certification state; links back to Client Inspection. It does not save a separate compliance sign-off or checklist.
- Design distribution: project-linked or direct company entry; separate Mechanical and Assembly file copies.
- Schedule: capacity forecast and night-shift scenario math are calculated in frontend JavaScript, with saved crew values read/written through `/api/capacity`; the former Capacity navigation key now renders the Client Inspection overview.

### Implemented vs partial vs pending

- **Implemented in source:** the endpoints and validations listed in `API_CONTRACT.md`; local storage adapter; Azure storage/database adapter; project/workflow persistence; inventory catalog; uploads; review and production records; schedule/capacity rendering.
- **Partially integrated / needs end-to-end confirmation:** cloud credentials, Azure SQL schema, Blob permissions, App Service Authentication headers, assigned `UserRoles`, deployment configuration, and branch-to-branch handoff with the separate backend developer.
- **Legacy / not a supported active API contract:** the old frontend `api()` code that refers to `/api` and session tokens. The current FastAPI app does not register a catch-all `/api` endpoint. Active feature code uses explicit routes listed in `API_CONTRACT.md`.
- **Not confirmed by this inspection:** production hosting health, cross-user concurrency under real Azure load, and company-approved role mapping / workflow policy.

## C. User roles and permissions

### Roles present in backend code

`Admin`, `Sales`, `Design`, `PlantHead`, `MD`, `Purchase`, `Finance`, `Stores`, `Electrical`, `Mechanical`, `Assembly`, `Production`, and `Quality`.

### Existing backend rules (summary)

| Role | Implemented responsibilities / access observed |
|---|---|
| Admin | Local default identity; general role bypass through `permitted`; capacity settings save is explicitly Admin-only. |
| Sales | Enquiry create/classification; incoming-order edits; client-review workflow; PO/order actions; distribution management. |
| Design | Technical/design workflow; final proposal; design reviews; BOM; design distribution. |
| PlantHead | Plant Head workflow review; design review/distribution; production and quality access where checked. |
| MD | MD review/final proposal; selected PO and design management actions. |
| Finance | Incoming-order edits and PO actions; limited document visibility for Finance at relevant workflow stage. |
| Purchase | BOM and purchase packet access; supplier orders/receipts. |
| Stores | Supplier order receipt access. |
| Electrical | Electrical-design workflow at its stage; production-plan operations as allowed by planning code. |
| Mechanical | Mechanical design / received package and production-update permissions. |
| Assembly | Assembly package and production-update permissions. |
| Production | Daily production updates and production-plan updates. |
| Quality | Quality inspection records. |

The frontend does not constitute an authorization boundary. FastAPI checks identity and role for API operations. `/api/projects` filters visible projects/files; `/api/packets` filters handoff packets by their team. Some permissions are represented in response booleans such as `canManageDesignDistribution`.

**Visibility mismatch to resolve before relying on isolated roles:** Quality is accepted by the quality-inspection write handler, but the shared project visibility predicate does not include that role. A Quality-only principal may therefore receive no projects or a 404 when attempting an inspection. Finance can pass several PO/incoming write checks, but Finance-only is also absent from project visibility, which can prevent loading the project list used by the PO screen. Confirm intended role visibility and update the contract/backend and tests together when authorized.

### Authentication and management decisions

- In local mode, `employee()` returns `{id: "local", roles: ["Admin"]}`.
- In Azure mode, the code expects App Service Authentication to provide `x-ms-client-principal-id` and `x-ms-client-principal-idp: aad`; the principal must have a matching row in `UserRoles`. No role-assignment API is registered in this FastAPI app.
- Management must confirm which real employees map to the backend role names, who assigns/removes roles, and whether Finance, Purchase, Quality, production and design actions should have the currently coded visibility.
- Client review behavior is now explicit: proceed to the next review only after a failure; any approval ends the chain; Review 3 failure leaves it on hold. Management may still define the operational release path for held records.

## D. Data requirements and current models

There are no TypeScript interfaces or frontend model files. Browser data is plain JavaScript objects returned from the API. The backend validates persisted values. Dates submitted as `processDate` are ISO dates (`YYYY-MM-DD`); created/updated timestamps are UTC ISO strings ending in `Z`; timer deadlines are persisted timestamps.

### Main fields by workflow area

| Area | Current fields / types | Requiredness and validation observed |
|---|---|---|
| New enquiry (`POST /api/projects`) | `customer` string; `source` enum; `detail` string; `panel` string; `costingIncharge` string; `orderClass` enum; `processDate` date; `versionNo` integer; optional `personIncharge`; optional starting order details `po`, `poDate`, `due`, `team`, `financeIncharge`, `paymentTerms`, `timeDeadline`, `qtyPlan`, `value`. | `customer`, `source`, `orderClass`, and write `versionNo` required. Customer max 150; source is Tender / Key Client / MD Sir / Sales Person / Others; panel max 100; source details max 500; costing in-charge max 150. `orderClass` is Standard or Non-standard; deadline is created at submission. Process date defaults server date when omitted. |
| Enquiry classification (`POST /api/enquiry-classification`) | `id`, `orderClass`, `processDate`. | Sales role; only if classification is not already set; Standard = 1 elapsed hour; Non-standard = 72 elapsed hours. |
| Incoming Orders | `serialNo` positive integer (optional on create, required to update); `costingPerson`; `orderStatus`; `orderType`; `priority`; `processDate`. | Costing person/status/type/priority required. Status: Pending, In progress, On hold, Completed, Cancelled. Type: New order, Repeat order, Service order, Other. Priority: Low, Medium, High, Urgent. |
| Project workflow (`POST /api/projects`) | `id`, `versionNo`, `processDate`, `personIncharge`, `notes` or `clientRemark`, required `reviewResult` (`Approved` / `Failed`) at each Client review, `workflowAction`, `specification` upload, `f0`…`f5` uploads, `item[]`, `qty[]`, and diagram fields `shared`, `response`, `change`, `impact`, `amount`; field set depends on current step. | Updates use optimistic `versionNo`; files max 10 MB each, filename max 240, allowed extensions vary by kind/stage. BOM material rows max 1,000; item max 200 characters; quantity positive whole number. Client Review 1 approval advances and closes the chain; failure opens Review 2; Review 2 failure opens Review 3; Review 3 failure puts the project on hold. |
| Final proposal | `workflowAction` = `spec`, `plant`, or `md`; `specification`; process date and notes/person in-charge. | Final specification must be saved before Plant Head review; Plant Head review before MD review. MD action advances to Client Confirmation. |
| Design-area client reviews | `id`, `versionNo`, `review` integer 1/2/3, required `reviewResult` (`Approved` / `Failed`), `processDate`, `personIncharge`, `notes`, optional `generalNotes`, `ga`, `iga` files. | Only the active review can be recorded. Approval closes the chain; failure opens the next review; Review 3 failure leaves it on hold. At least a note or file; each file max 10 MB and permitted extension is PDF/DOCX/DWG/DXF/PNG/JPG/JPEG/XLSX. |
| BOM | `id`, `versionNo`, `processDate`, `purchaserName`, `materials` JSON list (`item`, `qty`), optional `bomFile`. | Up to 1,000 material rows; item max 200; positive whole-number quantity; BOM file `.xlsx` or `.csv`, max 10 MB. |
| PO/order | `id`, `versionNo`, `action`, `po`, `poDate`, `due`, `team`, `financeIncharge`, `paymentTerms`, `timeDeadline`, `qtyPlan`, `value`, `notes`, `processDate`; section-specific `poStage`, `reviewResult`, `paymentFile`. | PO number/date required for `action=po`; dates ISO; due must not be before PO date; quantity integer 1–10,000; value 0 to below 1e12. PO reviews run in order and require Approved/Failed; a review approval closes the chain, a failure opens the next review, and Review 3 failure leaves it on hold. Finance Head approval is available after a review is approved. |
| Design distribution | `id` or `entryId`; for new direct entries `customer`, `panel`; `copyType`; `personIncharge`; `processDate`; required `designFile`; project flow also `versionNo`. | `copyType`: mechanical or assembly. In-charge max 150; file max 10 MB, PDF/DWG/DXF/PNG/JPG/JPEG/XLSX. |
| Production daily update | `id`, `stageKey`, `processDate`, `workerName`, `supervisorName`, `completedQty`, `downtimeHours`, `delayReason`, required `processPhoto`. | Worker and supervisor required; quantity 0–10,000; downtime 0–24; delay reason max 1,000; photo JPG/PNG/WEBP max 10 MB. Stage is one of the 12 production keys. |
| Quality inspection | `id`, `stageKey`, `reviewNo` 1/2/3, required `reviewResult` (`Approved` / `Failed`), `processDate`, `inspectionTime` HH:MM, `inspectionIncharge`, optional `inspectionFile`. | Each production process has an independent review chain. Only the active review is accepted; approval closes that process's chain, a failure opens the next review, and Review 3 failure leaves the process on hold. Inspection is accepted after project workflow reaches release/production step. File max 10 MB and PDF/image/spreadsheet/Word/DWG/DXF. |
| Client drawing certification | `id`, `versionNo`, `reviewNo` 1/2/3, required `reviewResult` (`Approved` / `Failed`), `processDate`, `processTime` HH:MM, `personIncharge`, optional `certificationFile`. | Available from stored project step 10 onward. Only the active review can be recorded; approval closes the chain and skips later rounds, failure opens the next, and Review 3 failure leaves it on hold. File max 10 MB and PDF/DWG/DXF/PNG/JPG/JPEG. |
| Capacity | JSON `stations`: exactly seven `{stationKey, crew}` entries. | Admin only; station keys SMF, PC, BB, ASM, WIR, TST, DSP; crew integer 0–99. UI config includes 8 shift hours and 85% efficiency defaults; backend response provides those constants. |
| Supplier PO / receipt | `action`, `po`, `qty`; on buy also `itemCode`, `vendor`, `eta`. | Purchase/Stores/Admin role; positive quantity; buy needs a known item code, vendor, ISO ETA; receipt cannot exceed remaining supplier quantity. |

Inventory row fields are `serialNo` integer, `itemName`, `itemCode`, `hsnCode`, `unitName`, and nullable `quantity`. The initial catalog is 5,450 serial-ordered rows in `items.json`; quantity is nullable in schema.

## E. API requirements and contracts

All currently registered routes, request formats, response examples, permissions, error behavior and proposed extensions are documented in [`API_CONTRACT.md`](API_CONTRACT.md). That file separates **implemented** routes from **proposed** routes. The browser uses same-origin URLs. Multipart writes require `X-Vertex: 1`; capacity writes are JSON and also require that header.

Primary frontend integration is inline in `index.html`: pages call `fetch()` directly, create `FormData` for form/upload operations, inspect `response.ok`, and display JSON `{error: ...}` messages. There is not a separate API client/service module today.

## F. Database requirements

### Existing database architecture (implemented, not a suggestion)

`panel_backend/store.py` selects a data adapter. Local mode uses SQLite at `{DATA_DIR}/vertex.sqlite`; the same data root has a `files/` directory for blobs. Azure mode uses SQL Server/Azure SQL with ODBC Driver 18 and Azure identity, and an Azure Blob container for file contents.

| Existing table | Main responsibility / keys |
|---|---|
| `Projects` | Project/enquiry main row; primary key `id`; current `step`, `versionNo`, job/customer/panel/source, timer, date, change-cost fields. `planData` is added by initialization/migration and stores a JSON order/PO plan. |
| `IncomingOrders` | Incoming order serial and project link; `serialNo` primary key; optional project link is unique when present. |
| `Materials` | Project BOM rows; project FK plus `itemIndex` composite primary key. |
| `Documents` | Versioned project document metadata; composite key `(project, kind, rev)`; actual bytes are outside the DB. |
| `Specifications` | Versioned technical-specification metadata, project FK and `(project, rev)` key. |
| `Events` | Append-style workflow/event log; `(project, versionNo)` primary key; includes actor/role, from/to step, decision, notes, date and snapshot. |
| `Deliveries` | Per-project/team document release references to a specific `Documents` revision. |
| `Inventory` | Item catalog/stock; serial primary key and unique item code; nullable quantity. |
| `SupplyOrders` | Vendor PO, item code, quantities remaining and ETA; item code FK to inventory. |
| `DesignDistributions` | Revisioned project mechanical/assembly distribution file metadata. |
| `DirectDesignEntries`, `DirectDesignCopies` | Standalone customer/panel design distribution and its revisioned file copies. |
| `ProductionUpdates` | Daily process, worker/supervisor, quantity/downtime/reason and photo metadata. |
| `QualityInspections` | Project/process/review/result/date/time/in-charge and optional attachment metadata. `reviewResult` is nullable for older records; existing rows are treated as the active round until an outcome is saved. |
| `ClientCertifications` | Project/client drawing review number/result/date/time/in-charge and optional attachment metadata; unique per project and review round. |
| `CapacitySettings` | Station key and crew count. |
| `UserRoles` | Azure/App Service principal ID to role-name mapping. |

Expected relationships: `Projects` 1-to-many `Materials`, `Documents`, `Specifications`, `Events`, `ProductionUpdates`, `QualityInspections`, `ClientCertifications`, and `DesignDistributions`; `Projects` 0/1-to-1 `IncomingOrders` by unique nullable project reference; `Deliveries` refers to project plus a document revision; `SupplyOrders.itemCode` refers to `Inventory.itemCode`; direct design entries 1-to-many direct design copies. SQL definitions are in the root `.sql` files and DDL constants in `store.py`.

### Proposed database requirements (not finalized architecture)

- Existing core tables are the implemented baseline. Do not recreate or rename them based only on this handover.
- If normalized PO reporting or audit becomes a management requirement, a future proposal could split `planData.poStages` into `PurchaseOrders` and `PurchaseOrderStages` tables with project FK, stage key, process date, finance in-charge, terms, deadline, review notes and file references. This is **not implemented** and must be agreed with both developers before any migration.
- Consider a formal schema migration/version table and documented recovery/backup policy before cloud operation. `panel_backend/migrate.py` currently initializes/upgrades known tables when run explicitly; it is not a deployment pipeline by itself.
- Keep uploaded file bytes in the configured file/blob service; keep metadata, hashes and references in database rows. Never put secrets in documentation or source control.

## G. Business logic and workflow

### Current project transition model

The `Projects.step` workflow in `workflow.py` uses integer steps. The UI includes an Enquiry entry view, while stored project step 1 is the Technical specification action. Incoming Orders readiness gates the first technical-specification submission.

| Stored step | Current label / action | Main rule and next step |
|---:|---|---|
| 1 | Technical specification | Requires Incoming Orders `readyForProposal`; attach or reuse a specification; successful save advances to step 2. |
| 2 | Plant Head review | PlantHead role; forward to step 3; a supported back action routes to step 1. |
| 3 | MD Sir review | MD role; forward to Client review at step 5; supported back action routes to step 1. |
| 4 | Removed legacy approval slot | Not a normal current action. `route_removed_approval()` moves legacy step-4 rows to step 5 when initialization/migration runs. |
| 5 | Client review | Sales role; requires a Technical Specification upload and Approved/Failed result for each active round; records client remark/date/person in charge. Approval at any round advances to step 6 immediately. Failure opens the next round. Review 3 failure remains at step 5 on hold. |
| 6 | Final proposal | Three separate actions: save final technical specification (`spec`), Plant Head review (`plant`), MD Sir review (`md`). Plant and MD actions require prior records; MD advances to step 7. |
| 7 | Client Confirmation | Client confirmation action advances to step 8. This workflow stage remains in code even though it is not a separate top navigation tab. |
| 8 | Client diagram review | Requires confirmation diagram was shared. Accepted goes to step 10; Changes requested requires change text and impact (Within budget / Extra charge, with positive amount for extra charge) and goes to step 9. PO creation is also permitted after step 8. |
| 9 | Design revision | Requires revised file(s); returns to step 8 for another client diagram review. |
| 10 | Electrical design | Requires the electrical document kinds configured by `UPLOADS`; advances to step 11. |
| 11 | Mechanical design / release | Must have the configured existing design files; advancing to step 12 releases latest documents to Purchase, Mechanical and Assembly delivery records. |
| 12 | Released / production | Production updates, quality inspections, schedule and downstream handoff data are recorded. Shop-floor `stageKey` values are separate from this top-level step. |

Additional workflow rules:

- Every update uses `versionNo` optimistic concurrency; stale edits return 409 and the client should reload the project.
- Enquiry classification timer is elapsed wall-clock time: Standard 1 hour; Non-standard 72 hours. It is not implemented as working hours.
- PO data is stored inside `Projects.planData` JSON. `/api/plan` permits PO sections only at or after client confirmation step 8. Saving the base PO from step 8 currently sets `goToDesign` and moves the project to step 10; confirm this behavior with management/backend owner before changing it.
- `POST /api/bom`, design reviews/distributions, production and quality writes increment project version and append an event, but not every such write advances the main workflow step.
- Production UI has 12 process keys; Quality uses those same keys with review number 1–3. Each process has an independent sequential approval chain: Approved ends it, Failed opens the next review, and Review 3 failure leaves it on hold. Production photo is required; quality file is optional.
- PO Finance reviews and Design-area Client reviews use the same sequential outcome rule. The backend is the source of truth and rejects attempts to submit a later review early. PO Finance approval is available after a review approval.
- Final release creates `Deliveries` based on document kinds: Purchase receives BOM kind 5; Mechanical receives kinds 1,2,0,3,4; Assembly receives kinds 3,4,1,2,0,5.

### Frontend vs backend responsibilities

- Frontend: page navigation/rendering, search/filter, visual charts, timer display, schedule and capacity scenario calculations, form construction, immediate usability checks, and success/error display.
- Backend: authentication and role checks, workflow step validation, date/file/quantity validation, optimistic concurrency, document revisioning, database writes, file storage and delivery filtering. Do not implement security or critical transition rules only in JavaScript.

### Rules needing management confirmation

Confirm: whether 3 client rounds are always required; whether Plant Head / MD review return paths should go to technical spec; whether the `Client Confirmation` workflow stage is correct after removing its top tab; whether recording a PO should advance to Electrical Design; process-date timezone and backdating policy; and whether an additional-charge decision needs a formal client acceptance state.

## H. Current data handling

- `items.json` supplies the ordered 5,450-item inventory catalog; `store.initialize_local()` checks serial order and seeds missing inventory item codes. It is not a live feed from another ERP in this code.
- Sample/demo UI content and a demo workflow are embedded in `index.html`. Local `DEMO_BOARD` controls the sample banner/workspace mode; `run-python.ps1` sets it to `0`, while `run-sample.ps1` sets it to `1`.
- The operational app stores projects, events, incoming orders, BOM rows and file metadata in the configured database. Uploaded file bytes are stored in local `files/` or Azure Blob Storage.
- There is no active `localStorage`-based project persistence found. `sessionStorage.vpSession` occurs in an older frontend block whose API helper returns a sample object before its `/api` fetch code; treat that block as legacy, not as current authentication.
- Current API-powered screens load server state with `fetch()` when opened and post mutations immediately. The backend project list returns role-filtered data; it is not guaranteed to be a global register for every identity.
- Search, page selection, charts, schedule and forecast calculations are browser-rendered. Capacity crew settings persist through API; scenario/forecast calculations are not themselves a separate server calculation endpoint.

## I. Backend integration guide

### Files to coordinate

- `index.html`: runtime UI and API calls. There is no separate frontend API client file.
- `panel_backend/app.py`: routes, form parser, auth and middleware.
- `panel_backend/workflow.py`, `planning.py`, and domain modules: validation and persistence.
- `.sql` files, `panel_backend/store.py`, `panel_backend/migrate.py`: DB schema/runtime/migration behavior.
- `docs/API_CONTRACT.md`: agreed implemented baseline and proposal space.

### Environment variables found in source

Documented names, with no secret values:

| Variable | Purpose |
|---|---|
| `VERTEX_LOCAL` | Enables local mode when `1`, subject to code checks for App Service and production Node environment. |
| `DATA_DIR` | Root for local DB/files; local DB path is `${DATA_DIR}/vertex.sqlite`. |
| `PORT` | Uvicorn port; launcher scripts set 8921 or 8920. |
| `DEMO_BOARD` | Local demo/sample board toggle. |
| `WEBSITE_SITE_NAME` | App Service indicator; causes local mode to be disabled and is checked for Azure-auth principal headers. |
| `NODE_ENV` | `production` disables the local-mode condition. |
| `BLOB_ACCOUNT`, `BLOB_CONTAINER` | Azure Blob account and container names. |
| `SQL_SERVER`, `SQL_DATABASE` | Azure SQL server/database names. Managed identity token is used for SQL auth. |
| `MIGRATION_CLI` | Allows Azure CLI credential for an explicit non-App-Service migration path; otherwise managed identity is used. |

Azure packages are in `requirements-azure.txt`. Cloud identity needs appropriate Azure SQL database access and Blob container data permissions, plus App Service Authentication configured for Microsoft Entra ID. Exact role assignment and storage authorization are deployment tasks and were not tested here.

### Compatibility risks / handover points

- Keep frontend requests same-origin unless CORS is deliberately added; no CORS middleware is registered in `app.py`.
- Do not point new UI code at the old `/api` JSON action route: FastAPI does not register that route. Use an existing explicit route or agree a new route first.
- Preserve `X-Vertex: 1` and multipart encoding for current upload forms. Do not set multipart `Content-Type` manually in browser fetch; let the browser set its boundary.
- Keep file downloads on `/api/files/{blob_id}` or `/api/po-files/{project_id}/{blob_id}` so role checks are applied.
- Align client timezone assumptions: backend event timestamps are UTC; process dates are date-only; UI often renders Asia/Kolkata dates.
- Schema is shared by SQLite and Azure SQL but has dialect-specific initialization in `store.py` / `migrate.py`; any schema change must cover both and maintain existing data.
- `index.html` and `source-reference/dashboard.js` / `dashboard.css` are not independent deployable frontend bundles. The server directly reads `index.html`; update reference copies only if the task asks to keep them synchronized.

## J. Build and testing

### Commands documented by the project

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\run-python.ps1
```

Open `http://127.0.0.1:8921/` while the process is running. `run-python.ps1` sets `VERTEX_LOCAL=1`, `DATA_DIR=data/current`, `DEMO_BOARD=0`, `PORT=8921`, and starts `panel_backend.app:app` bound to `127.0.0.1`.

Sample workspace launcher: `.\run-sample.ps1` (sets `DATA_DIR=data`, `DEMO_BOARD=1`, port 8920). This is a separate local workspace/data directory from the operational launcher.

Documented backend test command:

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests_python -v
```

### Results for this documentation task

- **Build:** not run. This frontend has no separate build script/package manifest; no application build was requested or executed.
- **Tests:** not run during this documentation task. `tests_python/test_backend.py` exists and the command above is from `README.md`; no pass/fail result is claimed.
- **Browser/API integration:** not run during this documentation task.
- **Database migration/deployment:** not run.

Known operational limitation: opening `index.html` directly with a `file://` URL does not provide the FastAPI routes that relative `fetch('/api/...')` calls need. Start the Python server and browse its HTTP URL.

## K. Pending requirements and recommended next steps

1. Backend developer: review `API_CONTRACT.md`, confirm existing endpoint/field behavior, then notify frontend owner before proposing a breaking contract.
2. Management: confirm role assignment, especially the Finance-only and Quality-only project visibility mismatches above; also confirm client review count, process-date/timezone policy, PO-to-design transition, and diagram change/additional-cost approval behavior.
3. Integration owner: configure App Service Authentication, `UserRoles`, Azure SQL, managed identity permissions, Blob account/container, and environment variables; run explicit migration in a controlled environment and verify backup/restore procedures.
4. Frontend/backend developers: agree how to keep database schema changes compatible across SQLite and Azure SQL and how to version migrations.
5. Run the documented backend suite and authorized browser/API checks in a suitable environment before describing the integration as verified.
6. The supplied continuous-documentation request ends at “2. Add a”; its missing remainder is unknown and has not been inferred.

## L. Frontend changelog

### 2026-12-25 — Documentation baseline and handover created

- **Files created:** `AGENTS.md`, `docs/FRONTEND_CONTEXT.md`, `docs/API_CONTRACT.md`.
- **Frontend functionality:** none changed.
- **API contract:** documented existing routes; no endpoint or response contract changed. Proposed API ideas are separately labeled.
- **Data model / workflow:** documentation only; no schema, data, workflow, backend or deployment changes.
- **Backend impact:** none from this documentation-only task; API handover notes identify current integration requirements and open decisions.
- **Breaking changes:** none.
- **Checks:** source and configuration were read; build, tests, browser, migration and deployment were not run.
- **Commit:** unavailable in this inspection; no commit was created.

### 2026-12-25 — GitHub handover preparation

- **Files modified:** `AGENTS.md` (added this baseline change inventory); `docs/FRONTEND_CONTEXT.md` (recorded this documentation update).
- **Frontend functionality / API / data model / workflow:** none changed.
- **Backend impact / breaking changes:** none.
- **Checks:** local folder inspection found no Git repository or remote in this project directory, and no GitHub CLI command was available. No tests, build, browser check, migration, deployment, commit, or push was run.
- **Commit:** pending the user-provided repository URL and target branch.

### 2026-12-25 — Fresh GitHub branch and source handover

- **Repository / branch:** `https://github.com/IOT-collab/Production-Planning`, fresh `backend-handover` branch created from `main`.
- **Files copied:** 40 source files, including `index.html`, `panel_backend/`, `tests_python/`, SQL scripts, inventory source data, project run/dependency files, README, and the handover docs. Runtime `.venv`, `data`, `logs`, Python caches/bytecode, `.env` files, and `.git` metadata were excluded.
- **Frontend functionality / API / data model / workflow:** no application behavior changed during publication. The handover snapshot includes all changes already present in the source directory.
- **Backend impact / breaking changes:** no new backend or API changes in this publication task.
- **Checks:** `..\Panel-Shop-Planner-Python\.venv\Scripts\python.exe -m unittest discover -s tests_python -v` ran in the clone: 5 tests, 4 passed, 1 failed. `test_workflow` expects the design-revision transition to proceed without attaching a revised file; current backend validation rejects that request with `Missing required files`. The application rule was left unchanged. No separate build, browser check, migration, or deployment was run.
- **Git status:** branch `backend-handover` committed and pushed to `origin`; source snapshot commit `26f4c95` (`Add Panel Shop Planner backend handover`). A follow-up documentation-only commit records the completed push status.

### 2026-12-25 — GitHub change workflow recorded

- **Files modified:** `AGENTS.md`, `docs/FRONTEND_CONTEXT.md`.
- **Purpose:** record the user's instruction to push future authorized project changes directly to `backend-handover`, document changes in `AGENTS.md`, and update frontend/API docs when relevant.
- **Frontend functionality / API / data model / workflow:** documentation only; no runtime behavior or contracts changed.
- **Checks:** fetched `origin/backend-handover` and confirmed it matched the local branch before editing. No application tests, build, browser check, migration, or deployment were run for this docs-only update.
- **Commit:** this documentation update is included in the GitHub branch history.

### 2026-12-25 — Parallel backend development handoff

- **Files modified:** `AGENTS.md`, `docs/FRONTEND_CONTEXT.md`.
- **Purpose:** define `backend-handover` as the shared integration baseline and use a separate `backend-dev` branch for concurrent work from another laptop. Backend-only changes must preserve the frontend and follow `docs/API_CONTRACT.md`.
- **Frontend functionality / API / data model / workflow:** documentation only; no runtime behavior or API contract changed.
- **Checks:** confirmed local `backend-handover` matched the fetched GitHub branch before editing. No application tests, build, browser check, migration, or deployment were run for this docs-only update.
- **Branch setup:** `backend-dev` was created from `backend-handover` commit `f9ba86c` and pushed to GitHub.

### 2026-12-25 — Daily branch sync instructions

- **Files modified:** `AGENTS.md`, `docs/FRONTEND_CONTEXT.md`.
- **Purpose:** require each laptop to sync before starting a work session and whenever frontend changes are pushed. The backend laptop merges `origin/backend-handover` into `backend-dev` before editing, then follows the shared API contract.
- **Frontend functionality / API / data model / workflow:** documentation only; no runtime behavior or API contract changed.
- **Checks:** confirmed GitHub heads for `backend-handover` and `backend-dev` both matched `f9ba86c` before editing. No application tests, build, browser check, migration, or deployment were run for this docs-only update.
- **Branch sync:** the updated instructions will be pushed to both branches while they still share the same baseline; after that, the laptops can work independently.

### 2026-12-28 — Main navigation labels renamed

- **File changed:** `index.html`.
- **Visible change:** Dashboard → Command Center; Enquiries → Project Intake; PO Creation → Order Gateway; Design → Design Forge; BOM - Purchase Department → Material Hub; Inventory → Stock Control; Design Distribution → Drawing Release; Production → Shopfloor Flow; Quality Inspection → Quality Gate; Schedule → Delivery Roadmap; Capacity → Resource Pulse; Dispatch → Dispatch Control.
- **Routing/API/data/workflow:** display labels only. Existing internal tab keys, routes, API calls, database data, and workflow behavior are unchanged.
- **Checks:** no application tests or browser checks were run for this label-only update. A Git whitespace check will be recorded with publication.
- **Branch:** `backend-handover`; backend laptop's `backend-dev` branch remains separate.

### 2026-12-28 — API contract edits require approval

- **Files modified:** `AGENTS.md`, `docs/FRONTEND_CONTEXT.md`.
- **User instruction:** do not change `docs/API_CONTRACT.md` without asking first. Future API contract edits require explicit approval; proposed route/payload changes must be presented before implementation.
- **API contract file:** not changed.
- **Application behavior / data / workflow:** unchanged.
- **Checks:** documentation-only update; no application tests, browser checks, migration, or deployment run.

### 2026-12-28 — Client drawing certification and inspection overview

- **Files modified:** `index.html`, `panel_backend/app.py`, `panel_backend/client_certification.py`, `panel_backend/workflow.py`, `panel_backend/store.py`, `panel_backend/migrate.py`, `schema.sql`, `docs/API_CONTRACT.md`, and `docs/FRONTEND_CONTEXT.md`.
- **Frontend:** added Drawing Certification from Client after Drawing Release. It displays the 3-round client review chain and records active-round result, process date/time, in-charge name and optional drawing/certification file. Replaced the Resource Pulse navigation view with Client Inspection, an overview of the latest certification state and a route back into the review form. Updated the Dashboard shortcut label.
- **API/data/workflow:** added multipart `POST /api/client-certifications`; `/api/projects` now returns `clientCertifications` and derived `clientCertificationState`. Added `ClientCertifications` rows and initialization for SQLite and Azure SQL. Files use the configured local/Azure Blob store. Approval at any round ends the chain; failure opens the next round; Review 3 failure puts it on hold. Only the active review is accepted, and writes use optimistic project version checks. The chain does not change the main project workflow step.
- **Breaking changes:** no existing API route or field changed. The former Resource Pulse tab slot now renders the requested Client Inspection overview. The `/api/capacity` route remains in the backend and capacity calculations remain available to existing planner logic.
- **Checks:** Python `py_compile` passed for `app.py`, `client_certification.py`, `workflow.py`, `store.py`, and `migrate.py`. Node parsed the page's inline script. `git diff --check` passed. No application tests, browser/API integration, database migration, or deployment was run.
- **Git:** publish to `backend-handover`; leave the separate `backend-dev` branch untouched.

### 2026-12-28 — Compliance Closure navigation and readiness overview

- **Files modified:** `index.html`, `AGENTS.md`, and `docs/FRONTEND_CONTEXT.md`.
- **Frontend:** added the Compliance Closure tab directly after Client Inspection. It shows counts and a project register for client certification approved, awaiting review, or on hold, with links back to Client Inspection.
- **API/data/workflow:** read-only UI derived from existing `/api/projects` certification fields; no API contract, database schema, persisted closeout decision, or workflow transition was added.
- **Breaking changes:** none.
- **Checks:** Node parsed the page's inline script; `git diff --check` passed; the local app returned HTTP 200 and included the new tab label. No application tests, database migration, or deployment was run.
- **Git:** publish to `backend-handover`; leave the separate `backend-dev` branch untouched.

### 2026-12-29 — Drawing Certification and Drawing Release tab order swapped

- **Files modified:** `index.html`, `AGENTS.md`, and `docs/FRONTEND_CONTEXT.md`.
- **Frontend:** moved Drawing Certification from Client into the former Drawing Release navigation position; moved Drawing Release to the following position. Each tab keeps its original route and content.
- **Data/API/workflow:** no persisted records, project data, API routes, upload associations, or workflow behavior changed. Existing certification rows remain tied to projects; design distributions and direct company copies remain in their original registers.
- **Breaking changes:** none.
- **Checks:** Node parsed the page's inline script and confirmed both original tab routes remain after the order swap; `git diff --check` passed. No application tests or database migration was run.
- **Git:** publish to `backend-handover`; leave the separate `backend-dev` branch untouched.
