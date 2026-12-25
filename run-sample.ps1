$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$env:VERTEX_LOCAL = '1'
$env:DATA_DIR = Join-Path $PSScriptRoot 'data'
$env:DEMO_BOARD = '1'
$env:PORT = '8920'
& (Join-Path $PSScriptRoot '.venv/Scripts/python.exe') -m uvicorn panel_backend.app:app --host 127.0.0.1 --port 8920
