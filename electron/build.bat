@echo off
chcp 65001 >nul
title Pizarra Anguilla - Build Script

echo.
echo  ==========================================
echo   PIZARRA ANGUILLA - BUILD AUTOMATICO
echo  ==========================================
echo.

REM Verificar Node.js
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Node.js no encontrado
    echo    Instala desde: https://nodejs.org/
    echo.
    pause
    exit /b 1
)

echo ✅ Node.js encontrado:
node --version

REM Entrar a directorio electron
cd /d "%~dp0"

echo.
echo 📦 Instalando dependencias...
npm install
if %errorlevel% neq 0 (
    echo ❌ Error instalando dependencias
    pause
    exit /b 1
)

echo.
echo 🎨 Creando icono...
node create-icon.js
if %errorlevel% neq 0 (
    echo ⚠️ Advertencia: No se pudo crear icono (continuando...)
)

echo.
echo 📁 Copiando archivos de la app...
set "ROOT=%~dp0.."
set "FILES=index.html nuevologo.png nuevologo2.png anguilla.png logoreal.png lotekalogo.png fondo.png qrtelegram.png"
for %%f in (%FILES%) do (
    if exist "%ROOT%\%%f" (
        copy /Y "%ROOT%\%%f" "." >nul
        echo    ✓ %%f
    ) else (
        echo    ⚠ %%f no encontrado (opcional)
    )
)

echo.
echo 🏗️  Building instalador NSIS...
npm run build:win
if %errorlevel% neq 0 (
    echo ❌ Error en build
    pause
    exit /b 1
)

echo.
echo 📦 Building versión portable...
npm run build:portable
if %errorlevel% neq 0 (
    echo ❌ Error en build portable
    pause
    exit /b 1
)

echo.
echo  ==========================================
echo  ✅ BUILD COMPLETADO EXITOSAMENTE
echo  ==========================================
echo.
echo 📂 Archivos generados en: %~dp0dist\
dir /b "%~dp0dist\*.exe" 2>nul
echo.
echo 🎯 Para instalar: ejecuta el .exe en dist\
echo 📦 Para distribuir: usa el portable o el instalador
echo.
pause