# Script para solucionar problemas de instalacion de Electron con pnpm
# Ejecuta este script si Electron no funciona correctamente

Write-Host "Solucionando instalacion de Electron..." -ForegroundColor Cyan

# Paso 1: Encontrar y ejecutar el instalador de Electron
Write-Host ""
Write-Host "Paso 1: Buscando instalador de Electron..." -ForegroundColor Yellow
$electronDirs = Get-ChildItem -Path "node_modules\.pnpm" -Recurse -Directory | Where-Object { $_.FullName -like "*electron@*node_modules\electron" }

if ($electronDirs.Count -gt 0) {
    $electronDir = $electronDirs[0]
    Write-Host "Instalador encontrado en: $($electronDir.FullName)" -ForegroundColor Green
    Push-Location $electronDir.FullName
    Write-Host "Ejecutando instalador..." -ForegroundColor Yellow
    node install.js
    if ($LASTEXITCODE -eq 0) {
        Write-Host "Instalador ejecutado correctamente" -ForegroundColor Green
    } else {
        Write-Host "Error al ejecutar instalador" -ForegroundColor Red
    }
    Pop-Location
} else {
    Write-Host "No se encontro el instalador de Electron" -ForegroundColor Red
    Write-Host "Intentando reinstalar Electron..." -ForegroundColor Yellow
    
    # Reinstalar Electron
    pnpm remove electron
    pnpm add -D electron@^28.0.0
}

# Paso 2: Verificar que Electron funcione
Write-Host ""
Write-Host "Paso 2: Verificando instalacion de Electron..." -ForegroundColor Yellow
try {
    $result = pnpm exec electron --version 2>&1
    if ($LASTEXITCODE -eq 0) {
        Write-Host "Electron instalado correctamente. Version: $result" -ForegroundColor Green
        Write-Host ""
        Write-Host "Electron esta funcionando correctamente!" -ForegroundColor Green
    } else {
        Write-Host "Electron aun no funciona correctamente" -ForegroundColor Red
        Write-Host ""
        Write-Host "Intenta lo siguiente:" -ForegroundColor Yellow
        Write-Host "   1. Elimina node_modules: Remove-Item -Recurse -Force node_modules" -ForegroundColor White
        Write-Host "   2. Elimina pnpm-lock.yaml: Remove-Item -Force pnpm-lock.yaml" -ForegroundColor White
        Write-Host "   3. Reinstala: pnpm install" -ForegroundColor White
    }
} catch {
    Write-Host "Error al verificar Electron: $_" -ForegroundColor Red
}

Write-Host ""
Write-Host "Proceso completado" -ForegroundColor Cyan

