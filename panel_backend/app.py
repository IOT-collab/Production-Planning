"""FastAPI entry point. The existing HTML frontend uses the same API paths."""
from contextlib import asynccontextmanager
import os
import re
import sqlite3
from urllib.parse import quote

from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse, JSONResponse, Response
from starlette.concurrency import run_in_threadpool
from starlette.datastructures import UploadFile

from .store import BASE, LOCAL, store
from .workflow import AppError, Form, Upload, check, download, packets, projects, save
from .planning import change_plan, download_po_file, supply
from .incoming import list_orders, save_order
from .imported_jobs import save_imported_job
from .bom import save_bom
from .design_reviews import save_design_review
from .design_distribution import direct_distributions, save_direct_distribution, save_distribution
from .capacity import get_capacity, save_capacity
from .quality import save_inspection
from .client_certification import save_certification
from .timing import classify
from .production import save_daily_update
from .workflow import now

PORT = int(os.environ.get("PORT", "8921"))


@asynccontextmanager
async def lifespan(app):
    await run_in_threadpool(store.initialize_local)
    yield


app = FastAPI(title="Panel Shop Planner", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


@app.exception_handler(AppError)
async def app_error(request, exc):
    return JSONResponse({"error": str(exc)}, status_code=exc.status)


@app.exception_handler(sqlite3.IntegrityError)
async def duplicate(request, exc):
    return JSONResponse({"error": "Duplicate job number or project"}, status_code=409)


def employee(request):
    if LOCAL:
        return {"id": "local", "roles": ["Admin"]}
    principal = request.headers.get("x-ms-client-principal-id", "")
    check(os.environ.get("WEBSITE_SITE_NAME")
          and request.headers.get("x-ms-client-principal-idp") == "aad"
          and re.fullmatch(r"[a-fA-F0-9-]{36}", principal), "Sign in required", 401)
    with store.transaction() as q:
        rows = q("SELECT roleName FROM UserRoles WHERE principal=@id", {"id": principal})
    check(rows, "No ERP role assigned", 403)
    return {"id": principal, "roles": [r["roleName"] for r in rows]}


@app.middleware("http")
async def headers(request, call_next):
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "SAMEORIGIN"
    return response


@app.get("/health")
def health():
    return {"status": "up"}


@app.get("/api/time")
def server_time(request: Request):
    employee(request)
    return {"now": now()}


@app.post("/api/enquiry-classification")
async def classify_enquiry(request: Request):
    user = await run_in_threadpool(employee, request)
    form = await read_form(request)
    return await run_in_threadpool(classify, user, form)


@app.get("/", response_class=HTMLResponse)
@app.get("/index.html", response_class=HTMLResponse)
def home(request: Request):
    employee(request)
    html = (BASE / "index.html").read_text(encoding="utf-8-sig")
    html = html.replace("const demoBoard=false", "const demoBoard=" + str(
        LOCAL and os.environ.get("DEMO_BOARD", "1") == "1").lower())
    return html.replace("const localBoard=false", "const localBoard=" + str(LOCAL).lower())


@app.get("/api/projects")
def get_projects(request: Request):
    return projects(employee(request))


@app.get("/api/packets")
def get_packets(request: Request):
    return packets(employee(request))


@app.get("/api/inventory")
def inventory(request: Request):
    employee(request)
    with store.transaction() as q:
        return q("SELECT * FROM Inventory ORDER BY serialNo")


@app.get("/api/supply")
def get_supply(request: Request):
    employee(request)
    with store.transaction() as q:
        return q("SELECT * FROM SupplyOrders ORDER BY eta")


@app.get("/api/files/{blob_id}")
def get_file(blob_id: str, request: Request):
    check(re.fullmatch(r"[a-f0-9-]{36}", blob_id), "File unavailable", 404)
    name, data = download(employee(request), blob_id)
    return Response(data, media_type="application/octet-stream",
                    headers={"Content-Disposition": "attachment; filename*=UTF-8''" + quote(name, safe="")})


@app.get("/api/po-files/{project_id}/{blob_id}")
def get_po_file(project_id: str, blob_id: str, request: Request):
    check(re.fullmatch(r"[a-f0-9-]{36}", blob_id), "File unavailable", 404)
    name, data = download_po_file(employee(request), project_id, blob_id)
    return Response(data, media_type="application/octet-stream",
                    headers={"Content-Disposition": "attachment; filename*=UTF-8''" + quote(name, safe="")})


async def read_form(request):
    check(request.headers.get("x-vertex") == "1"
          and request.headers.get("content-type", "").startswith("multipart/form-data;"),
          "Invalid form", 403)
    try:
        size = int(request.headers.get("content-length", "0"))
    except ValueError:
        raise AppError("Invalid request size")
    check(0 < size <= 64 * 1024 * 1024, "Request exceeds 64 MB", 413)
    pairs = []
    async with request.form(max_files=6, max_fields=2100) as form:
        for key, item in form.multi_items():
            if isinstance(item, UploadFile):
                item = Upload(item.filename or "", await item.read(10485761))
            pairs.append((key, item))
    return Form(pairs)


@app.post("/api/projects")
async def post_project(request: Request):
    user = await run_in_threadpool(employee, request)
    form = await read_form(request)
    return await run_in_threadpool(save, user, form)


@app.post("/api/imported-job")
async def post_imported_job(request: Request):
    user = await run_in_threadpool(employee, request)
    form = await read_form(request)
    return await run_in_threadpool(save_imported_job, user, form)


@app.post("/api/bom")
async def post_bom(request: Request):
    user = await run_in_threadpool(employee, request)
    form = await read_form(request)
    return await run_in_threadpool(save_bom, user, form)


@app.post("/api/design-reviews")
async def post_design_review(request: Request):
    user = await run_in_threadpool(employee, request)
    form = await read_form(request)
    return await run_in_threadpool(save_design_review, user, form)


@app.post("/api/design-distribution")
async def post_design_distribution(request: Request):
    user = await run_in_threadpool(employee, request)
    form = await read_form(request)
    return await run_in_threadpool(save_distribution, user, form)


@app.get("/api/direct-design-distributions")
def get_direct_design_distributions(request: Request):
    return direct_distributions(employee(request))


@app.post("/api/direct-design-distribution")
async def post_direct_design_distribution(request: Request):
    user = await run_in_threadpool(employee, request)
    form = await read_form(request)
    return await run_in_threadpool(save_direct_distribution, user, form)


@app.post("/api/production-updates")
async def post_production_update(request: Request):
    user = await run_in_threadpool(employee, request)
    form = await read_form(request)
    return await run_in_threadpool(save_daily_update, user, form)


@app.get("/api/capacity")
def get_capacity_settings(request: Request):
    return get_capacity(employee(request))


@app.post("/api/capacity")
async def post_capacity_settings(request: Request):
    user = await run_in_threadpool(employee, request)
    check(request.headers.get("x-vertex") == "1"
          and request.headers.get("content-type", "").startswith("application/json"),
          "Invalid capacity settings", 403)
    try:
        payload = await request.json()
    except Exception:
        raise AppError("Invalid capacity settings")
    return await run_in_threadpool(save_capacity, user, payload)


@app.post("/api/quality-inspections")
async def post_quality_inspection(request: Request):
    user = await run_in_threadpool(employee, request)
    form = await read_form(request)
    return await run_in_threadpool(save_inspection, user, form)


@app.post("/api/client-certifications")
async def post_client_certification(request: Request):
    user = await run_in_threadpool(employee, request)
    form = await read_form(request)
    return await run_in_threadpool(save_certification, user, form)


@app.get("/api/incoming-orders")
def get_incoming_orders(request: Request):
    employee(request)
    return list_orders()


@app.post("/api/incoming-orders")
async def post_incoming_orders(request: Request):
    user = await run_in_threadpool(employee, request)
    form = await read_form(request)
    return await run_in_threadpool(save_order, user, form)


@app.post("/api/plan")
async def post_plan(request: Request):
    user = await run_in_threadpool(employee, request)
    form = await read_form(request)
    return await run_in_threadpool(change_plan, user, form)


@app.post("/api/supply")
async def post_supply(request: Request):
    user = await run_in_threadpool(employee, request)
    form = await read_form(request)
    return await run_in_threadpool(supply, user, form)
