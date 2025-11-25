#!/usr/bin/env python3
"""
Script de diagnóstico para verificar la instalación de pyannote.audio
"""

import sys
import json

# Token de HuggingFace (leer desde variable de entorno)
# Configurar con: export HF_TOKEN=tu_token
import os
HF_TOKEN = os.environ.get("HF_TOKEN") or os.environ.get("HUGGING_FACE_HUB_TOKEN") or None

def main():
    results = {
        "python_version": sys.version,
        "pyannote_available": False,
        "pyannote_version": None,
        "pipeline_loadable": False,
        "error": None,
        "recommendations": []
    }
    
    # Verificar si pyannote.audio está instalado
    try:
        import pyannote.audio
        results["pyannote_available"] = True
        try:
            results["pyannote_version"] = pyannote.audio.__version__
        except:
            results["pyannote_version"] = "versión desconocida"
    except ImportError:
        results["error"] = "pyannote.audio no está instalado"
        results["recommendations"].append("Ejecuta: pip install pyannote.audio")
        print(json.dumps(results, indent=2))
        return
    
    # Verificar si se puede importar Pipeline
    try:
        from pyannote.audio import Pipeline
        print("✓ Pipeline importado correctamente", file=sys.stderr)
    except Exception as e:
        results["error"] = f"No se puede importar Pipeline: {str(e)}"
        results["recommendations"].append("Reinstala pyannote.audio: pip install --upgrade pyannote.audio")
        print(json.dumps(results, indent=2))
        return
    
    # Intentar cargar el modelo
    print("Intentando cargar el modelo...", file=sys.stderr)
    try:
        from pyannote.audio import Pipeline
        
        # Intentar diferentes métodos de autenticación
        pipeline = None
        auth_methods = [
            ("token", lambda: Pipeline.from_pretrained("pyannote/speaker-diarization", token=HF_TOKEN)),
            ("use_auth_token", lambda: Pipeline.from_pretrained("pyannote/speaker-diarization", use_auth_token=HF_TOKEN)),
            ("sin token", lambda: Pipeline.from_pretrained("pyannote/speaker-diarization"))
        ]
        
        last_error = None
        method_used = None
        
        for method_name, method_func in auth_methods:
            try:
                print(f"Intentando con método: {method_name}...", file=sys.stderr)
                pipeline = method_func()
                method_used = method_name
                print(f"✓ Modelo cargado con método: {method_name}", file=sys.stderr)
                break
            except Exception as e:
                last_error = e
                print(f"✗ Método {method_name} falló: {str(e)}", file=sys.stderr)
                continue
        
        if pipeline is None:
            results["error"] = f"No se pudo cargar el modelo. Último error: {str(last_error)}"
            results["recommendations"].append("1. Acepta los términos de uso en: https://huggingface.co/pyannote/speaker-diarization")
            results["recommendations"].append("2. Verifica tu token de HuggingFace")
            results["recommendations"].append("3. Ejecuta: huggingface-cli login")
        else:
            results["pipeline_loadable"] = True
            results["method_used"] = method_used
            
            # Verificar que el pipeline sea callable
            if not callable(pipeline):
                results["error"] = f"El pipeline no es callable. Tipo: {type(pipeline)}"
                results["recommendations"].append("Reinstala pyannote.audio y sus dependencias")
            else:
                print("✓ Pipeline es callable", file=sys.stderr)
                
    except Exception as e:
        import traceback
        results["error"] = f"Error al cargar el modelo: {str(e)}"
        results["traceback"] = traceback.format_exc()
        results["recommendations"].append("Verifica la instalación completa de pyannote.audio")
        results["recommendations"].append("Ejecuta: pip install --upgrade pyannote.audio torch torchaudio")
    
    print(json.dumps(results, indent=2))

if __name__ == "__main__":
    main()

