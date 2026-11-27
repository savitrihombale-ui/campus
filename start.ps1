# ============================================================
# Hospital Campus Navigator - Windows Startup Script
# Run from: C:\Users\Hp\OneDrive\Desktop\Campus
# Usage: Right-click > Run with PowerShell  OR  .\start.ps1
# ============================================================

$ROOT = Split-Path -Parent $MyInvocation.MyCommand.Path
$BACKEND = "$ROOT\backend"
$FRONTEND = "$ROOT\frontend"

Write-Host ""
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "  Hospital Campus Navigator" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host ""

# --- Check MongoDB ---
$mongo = Get-Service -Name "MongoDB" -ErrorAction SilentlyContinue
if ($mongo -and $mongo.Status -eq "Running") {
    Write-Host "[OK] MongoDB is running" -ForegroundColor Green
} else {
    Write-Host "[WARN] MongoDB service not found or not running." -ForegroundColor Yellow
    Write-Host "       Start MongoDB manually or install it from https://www.mongodb.com" -ForegroundColor Yellow
}

# --- Check Node.js ---
$node = Get-Command node -ErrorAction SilentlyContinue
if ($node) {
    $ver = & node --version
    Write-Host "[OK] Node.js $ver found" -ForegroundColor Green
} else {
    Write-Host "[ERROR] Node.js not found. Install from https://nodejs.org" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

# --- Install deps if needed ---
if (-not (Test-Path "$BACKEND\node_modules")) {
    Write-Host ""
    Write-Host "Installing backend dependencies..." -ForegroundColor Yellow
    Push-Location $BACKEND; npm install; Pop-Location
}
if (-not (Test-Path "$FRONTEND\node_modules")) {
    Write-Host ""
    Write-Host "Installing frontend dependencies..." -ForegroundColor Yellow
    Push-Location $FRONTEND; npm install; Pop-Location
}

# --- Seed on first run ---
$seedFlag = "$ROOT\.seeded"
if (-not (Test-Path $seedFlag)) {
    Write-Host ""
    Write-Host "Seeding database (first run)..." -ForegroundColor Yellow
    Push-Location $BACKEND
    node seed/seedData.js
    Pop-Location
    New-Item -ItemType File -Path $seedFlag | Out-Null
    Write-Host "[OK] Database seeded" -ForegroundColor Green
    Write-Host "     Admin:  admin@hospital.com / Admin@123" -ForegroundColor Cyan
    Write-Host "     User:   john@example.com  / Patient@123" -ForegroundColor Cyan
}

Write-Host ""
Write-Host "Starting servers..." -ForegroundColor Yellow
Write-Host ""

# --- Start backend in new window ---
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$BACKEND'; Write-Host 'BACKEND SERVER' -ForegroundColor Cyan; node server.js"

Start-Sleep -Seconds 2

# --- Start frontend in new window ---
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$FRONTEND'; Write-Host 'FRONTEND SERVER' -ForegroundColor Cyan; npm run dev"

Start-Sleep -Seconds 3

Write-Host "==========================================" -ForegroundColor Green
Write-Host "  Servers started!" -ForegroundColor Green
Write-Host "==========================================" -ForegroundColor Green
Write-Host ""
Write-Host "  Frontend:  http://localhost:5173" -ForegroundColor Cyan
Write-Host "  Backend:   http://localhost:5000" -ForegroundColor Cyan
Write-Host "  API Docs:  http://localhost:5000/api/health" -ForegroundColor Cyan
Write-Host ""
Write-Host "  Admin:     admin@hospital.com / Admin@123" -ForegroundColor Yellow
Write-Host "  User:      john@example.com / Patient@123" -ForegroundColor Yellow
Write-Host ""

# Open browser
Start-Sleep -Seconds 2
Start-Process "http://localhost:5173"

Read-Host "Press Enter to close this window (servers keep running)"
