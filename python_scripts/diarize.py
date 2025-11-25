#!/usr/bin/env python3
"""
Script para diarización de audio usando pyannote.audio 2.1.1
Recibe un archivo de audio y devuelve JSON con segmentos de hablantes.

ACTUALIZADO: Usa pyannote.audio 2.1.1 (versión gratuita estable).
"""

import sys
import json
import os
from pathlib import Path

def main():
    if len(sys.argv) < 2:
        print(json.dumps({
            "success": False,
            "error": "Uso: python diarize.py <audio_file>"
        }), file=sys.stderr)
        sys.exit(1)
    
    audio_file = sys.argv[1]
    
    # Verificar que el archivo existe
    if not os.path.exists(audio_file):
        print(json.dumps({
            "success": False,
            "error": f"El archivo de audio no existe: {audio_file}"
        }), file=sys.stderr)
        sys.exit(1)
    
    try:
        # Usar pyannote 2.1.1 que tiene acceso gratuito al pipeline
        from pyannote.audio import Pipeline
        
        print("[OK] Cargando pipeline gratuito pyannote/speaker-diarization...", file=sys.stderr)
        print("(Este pipeline es gratuito y no requiere token de autenticacion)", file=sys.stderr)
        
        # Cargar el pipeline gratuito de pyannote 2.1
        pipeline = Pipeline.from_pretrained(
            "pyannote/speaker-diarization",
            use_auth_token=False
        )
        
        if pipeline is None:
            raise Exception("El pipeline no se pudo cargar (None)")
        
        print("[OK] Pipeline cargado exitosamente", file=sys.stderr)
        
        print(f"Procesando diarización de: {audio_file}", file=sys.stderr)
        diarization = pipeline(audio_file)
        
        if diarization is None:
            raise Exception("La diarizacion devolvio None")
        
        results = []
        for turn, _, speaker in diarization.itertracks(yield_label=True):
            results.append({
                "speaker": speaker,
                "start": float(turn.start),
                "end": float(turn.end)
            })
        
        # Devolver resultados como JSON
        output = {
            "success": True,
            "segments": results,
            "total_speakers": len(set(seg["speaker"] for seg in results))
        }
        
        print(json.dumps(output))
        
    except ImportError as e:
        error_msg = f"Error: pyannote.audio no está instalado o versión incorrecta. Ejecuta: pip uninstall pyannote.audio -y && pip install pyannote.audio==2.1.1 einops librosa"
        print(json.dumps({
            "success": False,
            "error": error_msg,
            "details": str(e)
        }), file=sys.stderr)
        sys.exit(1)
    except Exception as e:
        error_msg = f"Error durante la diarización: {str(e)}"
        print(json.dumps({
            "success": False,
            "error": error_msg,
            "details": str(e)
        }), file=sys.stderr)
        sys.exit(1)

if __name__ == "__main__":
    main()
