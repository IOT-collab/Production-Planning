# Project instructions for Codex

## Read before working

- Read `docs/FRONTEND_CONTEXT.md` and `docs/API_CONTRACT.md` before making frontend or integration changes. Read the relevant implementation files as well; the documentation describes the inspected baseline and is not a substitute for current source.
- Treat `index.html` as the runtime frontend source and `panel_backend/` as the Python/FastAPI backend. `source-reference/` contains reference copies; it is not what the server serves.
- The frontend and backend may be developed on separate branches by different developers. Keep contracts explicit and changes reviewable.

## Preserve the API and workflow

- Preserve existing API paths, methods, request formats, response shapes, validation, and workflow transitions unless the user explicitly authorizes a change.
- Label proposals as proposed in `docs/API_CONTRACT.md`; never silently present a proposed contract as implemented.
- Before implementing a breaking API, data-model, authorization, or workflow change, document the impact in the relevant docs and make the change clear to the user and backend developer.
- Do not edit backend files unless the task explicitly authorizes backend work. Do not change the database, migrations, local data, uploaded files, or deployment settings as incidental work.
- The backend is authoritative for persisted business rules and access checks. Do not rely on hidden navigation or frontend validation as authorization.

## Keep documentation current

- After every frontend task, update the affected sections in `docs/FRONTEND_CONTEXT.md` so they match the actual source.
- When an API request, response, validation rule, permission, or workflow dependency changes, update `docs/API_CONTRACT.md` in the same task.
- Append a dated entry to the `Frontend Changelog` in `docs/FRONTEND_CONTEXT.md`. Preserve all earlier entries. Include files changed, visible behavior, API/data/workflow effects, backend impact, breaking-change status, actual checks and results, and a commit reference if one exists.
- If no checks were run, say so. Never describe a test, build, browser check, migration, or deployment as successful unless it actually ran and the observed result supports that claim.
- The source request supplied for the documentation setup ends mid-sentence at “4. Continuous Documentation Updates … 2. Add a”. Do not guess the missing words; follow the complete requirements that are present in the docs and later explicit user instructions.

## Verification and handover

- Before committing, run the relevant non-destructive build and integration checks when the environment is available. For the Python backend, the documented suite is `.\.venv\Scripts\python.exe -m unittest discover -s tests_python -v`. If a check cannot run, say so and do not claim success. Do not add tests unless requested.
- Report commands that were actually run and any failures or limits. Check `git status` before staging or committing; do not commit unless requested.
- For a frontend change that depends on backend behavior, state what the backend developer needs to implement or verify and link the relevant API contract section.

## Baseline changes recorded

This section records the documentation changes made for the initial frontend/backend handover on 2026-12-25. The detailed chronological entry is in `docs/FRONTEND_CONTEXT.md`.

- Created `docs/FRONTEND_CONTEXT.md`: documented the current HTML/CSS/JavaScript frontend, project structure, screens, roles, form/data fields, existing workflows, local and Azure storage, environment variables, integration risks, pending decisions, and actual verification status.
- Created `docs/API_CONTRACT.md`: inventoried the current FastAPI routes and documented methods, payload formats, response shapes, validation, role checks, file limits, and error conventions. Existing and proposed API requirements are separated.
- Created this `AGENTS.md`: set persistent instructions to read/update the handover docs, preserve contracts and changelog history, identify breaking changes, avoid unauthorized backend/data/deployment edits, and report only checks actually run.
- Recorded implementation findings in the docs: the source text ends at “2. Add a”; legacy `/api` frontend code is not a registered FastAPI contract; Finance-only and Quality-only project visibility need review.
- No frontend/backend application code, database rows, uploaded files, Azure settings, or deployment resources were changed. Build, tests, browser checks, migration, deployment, and Git commit/push were not run for the documentation baseline.

## 2026-12-25 GitHub backend handover

- Created the fresh `backend-handover` branch from `main` in `IOT-collab/Production-Planning` and copied the Panel Shop Planner Python source snapshot into the branch working tree. The publication includes the HTML frontend, FastAPI backend, API and frontend handover docs, SQL scripts, inventory source data, and Python tests.
- Excluded `.venv`, runtime `data` and `logs`, Python cache/bytecode, local `.env` files, and the source directory's `.git` metadata. No live database, uploads, secrets, or deployment settings were copied.
- Updated the GitHub handover documentation to name the repository and branch and to record the actual check results. No application behavior, workflow rules, database data, or deployment configuration was changed for this handover.
- **Checks run:** `..\Panel-Shop-Planner-Python\.venv\Scripts\python.exe -m unittest discover -s tests_python -v` from the clone. Five tests ran: four passed and `test_workflow` failed because its design-revision transition omits the revised file required by the current backend (`Missing required files`). This is recorded as a test fixture/workflow expectation mismatch; the backend requirement was not relaxed.
- **Git state:** branch `backend-handover` was committed and pushed to `origin`; source snapshot commit `26f4c95` (`Add Panel Shop Planner backend handover`).

## GitHub workflow for future project changes

- Use `backend-handover` in `IOT-collab/Production-Planning` as the shared frontend/backend integration baseline.
- For work from another laptop or simultaneous backend development, start a separate `backend-dev` branch from the latest `backend-handover` and push the work to GitHub there. Do not have two laptops edit the same branch concurrently. Integrate backend changes after checking the API contract and testing them against the unchanged frontend.
- Before editing, check the remote branch for updates so work from another laptop is preserved. Do not publish these changes to `main` or deploy live unless the user explicitly requests it.
- At the start of each work session, sync first and read the latest `AGENTS.md` and frontend changelog. On the frontend/integration laptop, run `git fetch origin` then `git pull --ff-only origin backend-handover`. On the backend laptop, run `git fetch origin`, switch to `backend-dev`, then run `git merge origin/backend-handover` before editing. Sync again whenever a new frontend change is pushed.
- For backend-only tasks, preserve `index.html` and its existing API calls unless the user authorizes frontend changes. Treat `docs/API_CONTRACT.md` as the shared API agreement, but do not edit that file without the user's explicit prior approval. If a route or payload change appears necessary, explain the proposed contract change and wait for approval before editing the contract or implementing that API change.
- Update this file with a concise record of each change, including files touched, behavior or contract impact, checks and results, and commit reference when available. For frontend work, also append the required entry to `docs/FRONTEND_CONTEXT.md`; update `docs/API_CONTRACT.md` when API behavior changes.
- After committing and pushing, report the branch, commit, changed files, and actual verification results. Do not claim a check passed if it failed or did not run.

## 2026-12-28 Main navigation labels

- **File changed:** `index.html`.
- **Visible change:** main tab labels are now Command Center, Project Intake, Order Gateway, Design Forge, Material Hub, Stock Control, Drawing Release, Shopfloor Flow, Quality Gate, Delivery Roadmap, Resource Pulse, and Dispatch Control.
- **Routing/API/data/workflow:** internal tab keys and navigation behavior were preserved; no API, database, or workflow changes.
- **Checks:** no application tests or browser checks were run. `git diff --check` will be recorded with the publication.
- **GitHub:** publish this update on `backend-handover`; keep `backend-dev` separate for the other laptop.

## 2026-12-28 API contract approval rule

- **Files changed:** `AGENTS.md`, `docs/FRONTEND_CONTEXT.md`.
- **Rule:** do not modify `docs/API_CONTRACT.md` unless the user explicitly approves first. If an API route or payload change is needed, propose it and wait before changing the contract or implementing that API change.
- **API contract file:** not modified.
- **Application behavior / data / workflow:** unchanged.
- **Checks:** documentation-only update; no application tests or browser checks run.

## 2026-12-28 Sequential review approval flow

- **Files changed:** `index.html`, `panel_backend/review_flow.py`, `panel_backend/workflow.py`, `panel_backend/design_reviews.py`, `panel_backend/planning.py`, `panel_backend/quality.py`, `panel_backend/store.py`, `panel_backend/migrate.py`, `schema.sql`, `docs/API_CONTRACT.md`, and `docs/FRONTEND_CONTEXT.md`.
- **Behavior:** Client review, Design-area client review, PO Finance Review 1/2/3, and every Quality Inspection process now permit only the active review. `Approved` closes that chain; `Failed` opens the next review; a failed Review 3 places that chain on hold. PO Finance Head approval is enabled only after one of the PO reviews is approved. The backend validates these transitions as the source of truth, and the UI displays outcomes, skipped reviews, and hold status.
- **API/data impact:** review writes require `reviewResult=Approved|Failed`. Client and Design review outcomes are saved in `Events.snapshot`; PO outcomes remain in `Projects.planData.poStages`; Quality outcomes are stored in `QualityInspections.reviewResult`. Local SQLite and Azure SQL initialization add the nullable Quality result field for existing databases. Existing quality review rows without an outcome are treated as the active review until a result is recorded. `docs/API_CONTRACT.md` was updated with the user's explicit approval for this feature.
- **Checks run:** Python syntax compilation completed successfully. Node parsed the page's inline scripts and embedded workflow scripts successfully. `git diff --check` completed with no whitespace errors. Application tests and browser checks were not run.
- **Git:** implemented on `backend-handover`; publish to that branch only, keeping `backend-dev` separate for the other laptop.

## 2026-12-28 Client drawing certification and inspection overview

- **Files changed:** `index.html`, `panel_backend/app.py`, `panel_backend/client_certification.py`, `panel_backend/workflow.py`, `panel_backend/store.py`, `panel_backend/migrate.py`, `schema.sql`, `docs/API_CONTRACT.md`, and `docs/FRONTEND_CONTEXT.md`.
- **Visible change:** added a Drawing Certification from Client tab after Drawing Release. It records Review 1/2/3, Approved/Failed, process date/time, in-charge name, and an optional drawing/certification file. Resource Pulse's navigation slot is now Client Inspection, which shows certification state and the latest review details. The Dashboard shortcut label was updated too.
- **Review workflow:** only the active round can be saved. Approval at Review 1 or 2 closes the chain and marks later reviews skipped; a failure opens the next round; Review 3 failure leaves certification on hold. This is independent of the project's main workflow step.
- **API/database impact:** added `POST /api/client-certifications`; project reads include `clientCertifications` and `clientCertificationState`. Added the `ClientCertifications` project child table and local/Azure SQL initialization. Uploaded bytes use the existing file store. API endpoint, fields, permissions, response and chain are documented in the contract after the user's explicit approval.
- **Breaking changes:** no existing API route or field changed. The former Resource Pulse navigation view is replaced by the requested Client Inspection overview; `/api/capacity` remains implemented for existing forecast/settings use.
- **Checks:** Python `py_compile` passed for `app.py`, `client_certification.py`, `workflow.py`, `store.py`, and `migrate.py`. Node parsed the page's inline script. `git diff --check` passed. No application tests, browser/API integration, database migration, or deployment was run.
- **Branch:** `backend-handover`; keep `backend-dev` separate for the other laptop.

## 2026-12-28 Compliance Closure tab

- **Files changed:** `index.html`, `AGENTS.md`, and `docs/FRONTEND_CONTEXT.md`.
- **Visible change:** added Compliance Closure immediately after Client Inspection. The read-only register summarizes client drawing certification as ready for closure, awaiting client review, or on hold and links back to Client Inspection.
- **API/data/workflow:** uses existing `/api/projects` fields; no new endpoint, schema, persisted sign-off, or project transition was added, so `docs/API_CONTRACT.md` was not changed.
- **Checks:** Node parsed the page's inline script; `git diff --check` passed; the local app returned HTTP 200 and included the new tab label. No app tests, DB migration, or deployment was run.
- **Branch:** `backend-handover`; keep `backend-dev` separate for the other laptop.

## 2026-12-29 Drawing Certification / Drawing Release tab order

- **Files changed:** `index.html`, `AGENTS.md`, and `docs/FRONTEND_CONTEXT.md`.
- **Visible change:** swapped the navigation positions of Drawing Certification from Client and Drawing Release. Each name still opens its original page and associated data.
- **Data/API/workflow:** no project data, uploads, database tables, API contract, or workflow transitions changed. Existing client certification records and design distribution copies remain in their original data stores.
- **Checks:** Node parsed the page's inline script and confirmed both original tab routes remain after the order swap; `git diff --check` passed. No app tests or database migration was run.
- **Branch:** `backend-handover`; keep `backend-dev` separate for the other laptop.
