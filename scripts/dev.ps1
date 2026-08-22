# Sonara dev runner: backend API + Vite dev server
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent

if (-not (Test-Path "$root\.venv")) {
  python -m venv "$root\.venv"
}
& "$root\.venv\Scripts\python.exe" -m pip install -q -r "$root\backend\requirements.txt"

$env:PYTHONPATH = "$root\backend"
$env:SONARA_PORT = "8765"

Write-Host "[dev] starting backend on :8765 and frontend on :5173" -ForegroundColor Cyan

$backend = Start-Process -PassThru -NoNewWindow "$root\.venv\Scripts\python.exe" `
  -ArgumentList "-m","uvicorn","sonara_server.main:app","--reload","--port","8765" `
  -WorkingDirectory "$root\backend"

try {
  Push-Location "$root\frontend"
  npm install
  npm run dev
}
finally {
  Pop-Location
  if ($backend -and -not $backend.HasExited) { Stop-Process -Id $backend.Id -Force }
}
