$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

$python = Join-Path $PSScriptRoot '.venv\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $python)) {
    $python = (Get-Command python -ErrorAction Stop).Source
}

$settings = @{}
foreach ($name in @('VERTEX_LOCAL', 'DATA_DIR', 'DEMO_BOARD', 'PORT')) {
    $settings[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
}
try {
    $env:VERTEX_LOCAL = '1'
    $env:DATA_DIR = Join-Path $PSScriptRoot 'data/current'
    $env:DEMO_BOARD = '0'
    $env:PORT = '8921'
    & $python -m uvicorn panel_backend.app:app --host 127.0.0.1 --port 8921
} finally {
    foreach ($name in $settings.Keys) {
        if ($null -eq $settings[$name]) {
            Remove-Item -LiteralPath "Env:$name" -ErrorAction SilentlyContinue
        } else {
            Set-Item -LiteralPath "Env:$name" -Value $settings[$name]
        }
    }
}
