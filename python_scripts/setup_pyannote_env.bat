@echo off
REM Script para configurar entorno virtual de Python 3.11 para pyannote.audio
REM Este script ayuda a instalar Python 3.11 y configurar el entorno necesario

echo ========================================
echo Configuracion de Entorno para Diarizacion
echo ========================================
echo.
echo Este script configurara Python 3.11 para usar pyannote.audio 2.1.1
echo.

REM Verificar si Python 3.11 esta instalado
where py -3.11 >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo [OK] Python 3.11 encontrado
    set PYTHON_CMD=py -3.11
) else (
    where python3.11 >nul 2>&1
    if %ERRORLEVEL% EQU 0 (
        echo [OK] Python 3.11 encontrado
        set PYTHON_CMD=python3.11
    ) else (
        echo [ERROR] Python 3.11 no encontrado
        echo.
        echo Por favor instala Python 3.11 desde: https://www.python.org/downloads/
        echo.
        echo Puedes instalar Python 3.11 usando:
        echo   1. Descarga desde: https://www.python.org/downloads/release/python-3119/
        echo   2. Durante la instalacion, marca "Add Python 3.11 to PATH"
        echo   3. Ejecuta este script nuevamente
        echo.
        pause
        exit /b 1
    )
)

echo.
echo Creando entorno virtual con Python 3.11...
%PYTHON_CMD% -m venv venv_pyannote

if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] No se pudo crear el entorno virtual
    pause
    exit /b 1
)

echo [OK] Entorno virtual creado
echo.
echo Activando entorno virtual...

call venv_pyannote\Scripts\activate.bat

if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] No se pudo activar el entorno virtual
    pause
    exit /b 1
)

echo [OK] Entorno virtual activado
echo.
echo Instalando dependencias...

python -m pip install --upgrade pip
pip install pyannote.audio==2.1.1
pip install openai-whisper
pip install einops librosa

echo.
echo ========================================
echo Configuracion completada!
echo ========================================
echo.
echo Para usar este entorno en el futuro:
echo   1. Ejecuta: venv_pyannote\Scripts\activate.bat
echo   2. Luego ejecuta la aplicacion normalmente
echo.
echo O configura la aplicacion para usar este Python:
echo   1. En la aplicacion, busca la opcion de configurar ruta de Python
echo   2. Usa: G:\PROJECTS\meeting-tool\venv_pyannote\Scripts\python.exe
echo.
pause

