#!/bin/bash
# Script para configurar entorno virtual de Python 3.11 para pyannote.audio
# Este script ayuda a instalar Python 3.11 y configurar el entorno necesario

echo "========================================"
echo "Configuración de Entorno para Diarización"
echo "========================================"
echo ""
echo "Este script configurará Python 3.11 para usar pyannote.audio 2.1.1"
echo ""

# Verificar si Python 3.11 está instalado
if command -v python3.11 &> /dev/null; then
    echo "[OK] Python 3.11 encontrado"
    PYTHON_CMD=python3.11
elif command -v py -3.11 &> /dev/null; then
    echo "[OK] Python 3.11 encontrado"
    PYTHON_CMD="py -3.11"
else
    echo "[ERROR] Python 3.11 no encontrado"
    echo ""
    echo "Por favor instala Python 3.11:"
    echo "  - Ubuntu/Debian: sudo apt install python3.11 python3.11-venv"
    echo "  - macOS: brew install python@3.11"
    echo "  - O descarga desde: https://www.python.org/downloads/"
    echo ""
    exit 1
fi

echo ""
echo "Creando entorno virtual con Python 3.11..."
$PYTHON_CMD -m venv venv_pyannote

if [ $? -ne 0 ]; then
    echo "[ERROR] No se pudo crear el entorno virtual"
    exit 1
fi

echo "[OK] Entorno virtual creado"
echo ""
echo "Activando entorno virtual..."

source venv_pyannote/bin/activate

if [ $? -ne 0 ]; then
    echo "[ERROR] No se pudo activar el entorno virtual"
    exit 1
fi

echo "[OK] Entorno virtual activado"
echo ""
echo "Instalando dependencias..."

python -m pip install --upgrade pip
pip install pyannote.audio==2.1.1
pip install openai-whisper
pip install einops librosa

echo ""
echo "========================================"
echo "Configuración completada!"
echo "========================================"
echo ""
echo "Para usar este entorno en el futuro:"
echo "  1. Ejecuta: source venv_pyannote/bin/activate"
echo "  2. Luego ejecuta la aplicación normalmente"
echo ""

