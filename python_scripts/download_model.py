#!/usr/bin/env python3
"""Descargar el modelo de pyannote.audio manualmente"""
import sys
import os

# Configurar encoding para Windows
if sys.platform == 'win32':
    import codecs
    sys.stdout = codecs.getwriter('utf-8')(sys.stdout.buffer, 'strict')
    sys.stderr = codecs.getwriter('utf-8')(sys.stderr.buffer, 'strict')

# Token de HuggingFace (leer desde variable de entorno)
# Configurar con: export HF_TOKEN=tu_token
HF_TOKEN = os.environ.get("HF_TOKEN") or os.environ.get("HUGGING_FACE_HUB_TOKEN") or None

try:
    from huggingface_hub import snapshot_download
    
    print("Descargando modelo pyannote/speaker-diarization...")
    print("Esto puede tardar varios minutos...")
    
    local_dir = "python_scripts/diarization_model"
    
    # Asegurar que el directorio existe
    os.makedirs(local_dir, exist_ok=True)
    
    # Descargar el modelo
    model_path = snapshot_download(
        repo_id="pyannote/speaker-diarization",
        token=HF_TOKEN,
        local_dir=local_dir,
        local_dir_use_symlinks=False
    )
    
    print(f"[OK] Modelo descargado exitosamente en: {model_path}")
    print("\nAhora puedes usar el modelo local para la diarizacion.")
    
except Exception as e:
    import traceback
    print(f"[ERROR] Error al descargar modelo: {str(e)}")
    print(f"Traceback: {traceback.format_exc()}")
    sys.exit(1)

