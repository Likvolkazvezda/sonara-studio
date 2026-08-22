# Sonara full build: frontend -> backend exe -> NSIS installer
# Requires: Node 20+, Python 3.11+, internet access for deps
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
$ver = (Get-Content "$root\desktop\package.json" | ConvertFrom-Json).version

Write-Host "=== [1/5] Frontend ===" -ForegroundColor Cyan
Push-Location "$root\frontend"
npm ci
npm run build
Pop-Location

New-Item -ItemType Directory -Force -Path "$root\desktop\resources\ui" | Out-Null
Copy-Item -Recurse -Force "$root\frontend\dist\*" "$root\desktop\resources\ui\"

# Serve the built UI from the backend (single origin for the desktop window)
Remove-Item -Recurse -Force "$root\backend\static" -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force -Path "$root\backend\static" | Out-Null
Copy-Item -Recurse -Force "$root\frontend\dist\*" "$root\backend\static\"

Write-Host "=== [2/5] Python env ===" -ForegroundColor Cyan
if (-not (Test-Path "$root\.venv-build")) {
  python -m venv "$root\.venv-build"
}
& "$root\.venv-build\Scripts\python.exe" -m pip install -q --upgrade pip
& "$root\.venv-build\Scripts\python.exe" -m pip install -q -r "$root\backend\requirements.txt" pyinstaller

Write-Host "=== [3/5] PyInstaller sidecar ===" -ForegroundColor Cyan
Push-Location "$root\backend"
& "$root\.venv-build\Scripts\pyinstaller.exe" --noconfirm --clean --onefile `
  --name sonara-server `
  --add-data "..\engine\models.registry.json;." `
  run_server.py
Pop-Location

New-Item -ItemType Directory -Force -Path "$root\desktop\resources\engine\sonara-server" | Out-Null
Copy-Item -Force "$root\backend\dist\sonara-server.exe" "$root\desktop\resources\engine\sonara-server\"

Write-Host "=== [4/5] Engine resources (registry + workflows) ===" -ForegroundColor Cyan
Copy-Item -Force "$root\engine\models.registry.json" "$root\desktop\resources\engine\"
New-Item -ItemType Directory -Force -Path "$root\desktop\resources\engine\workflows" | Out-Null
Copy-Item -Force "$root\engine\workflows\*" "$root\desktop\resources\engine\workflows\"

Write-Host "=== [5/5] Electron NSIS installer ===" -ForegroundColor Cyan
Push-Location "$root\desktop"
npm ci
npx electron-builder --win nsis --publish never
Pop-Location

Write-Host ""
Write-Host "DONE -> desktop\dist\Sonara-Studio-Setup-$ver.exe" -ForegroundColor Green
