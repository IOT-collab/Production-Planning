# Panel Shop Planner

This standalone project serves the dashboard previously opened at
http://127.0.0.1:8921/. Its backend uses Python and FastAPI. The existing
dashboard HTML, CSS and JavaScript are preserved in index.html.

## Run locally

From this folder in PowerShell, use the existing environment or create one.

    python -m venv .venv
    .\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
    .\run-python.ps1

Open http://127.0.0.1:8921/. The SQLite database and files live in data/.
This folder contains a copy of the previous sample workspace. Changes here
are independent of the main ERP database.

## Tests

    .\.venv\Scripts\python.exe -m unittest discover -s tests_python -v

Tests use a temporary database. The main ERP project remains in
../Vertex-Cloud and runs separately on port 8920.
