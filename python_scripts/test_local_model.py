#!/usr/bin/env python3
"""Probar si el modelo local funciona"""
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

print("Probando carga del modelo local...")

try:
    from pyannote.audio import Pipeline
    
    # Ruta del modelo local
    script_dir = os.path.dirname(os.path.abspath(__file__))
    local_model_path = os.path.join(script_dir, "diarization_model")
    
    if os.path.exists(local_model_path):
        print(f"Modelo local encontrado en: {local_model_path}")
        print("Intentando cargar desde ruta local...")
        
        try:
            pipeline = Pipeline.from_pretrained(local_model_path)
            print("[OK] Pipeline cargado exitosamente desde ruta local!")
            print(f"Tipo de pipeline: {type(pipeline)}")
            
            # Verificar que es callable
            if callable(pipeline):
                print("[OK] Pipeline es callable")
            else:
                print("[ERROR] Pipeline no es callable")
                
        except Exception as e:
            print(f"[ERROR] Error al cargar desde ruta local: {str(e)}")
            import traceback
            print(f"Traceback: {traceback.format_exc()}")
            
            print("\nIntentando cargar desde HuggingFace con token...")
            try:
                pipeline = Pipeline.from_pretrained(
                    "pyannote/speaker-diarization",
                    use_auth_token=HF_TOKEN
                )
                print("[OK] Pipeline cargado exitosamente desde HuggingFace!")
            except Exception as e2:
                print(f"[ERROR] Error al cargar desde HuggingFace: {str(e2)}")
                import traceback
                print(f"Traceback: {traceback.format_exc()}")
    else:
        print(f"Modelo local no encontrado en: {local_model_path}")
        print("Intentando cargar desde HuggingFace...")
        
        try:
            pipeline = Pipeline.from_pretrained(
                "pyannote/speaker-diarization",
                use_auth_token=HF_TOKEN
            )
            print("[OK] Pipeline cargado exitosamente desde HuggingFace!")
        except Exception as e:
            print(f"[ERROR] Error: {str(e)}")
            import traceback
            print(f"Traceback: {traceback.format_exc()}")
            
except Exception as e:
    print(f"[ERROR] Error general: {str(e)}")
    import traceback
    print(f"Traceback completo: {traceback.format_exc()}")

