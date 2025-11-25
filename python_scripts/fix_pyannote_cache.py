#!/usr/bin/env python3
"""
Script de utilidad para limpiar la caché de HuggingFace y forzar la re-descarga del modelo de pyannote.
"""

import sys
import json

def main():
    results = {
        "success": False,
        "message": "",
        "cache_cleared": False,
        "model_downloaded": False
    }
    
    try:
        print("=== Limpieza de caché de HuggingFace para pyannote.audio ===\n", file=sys.stderr)
        
        # Paso 1: Intentar limpiar el caché
        try:
            from huggingface_hub import scan_cache_dir, delete_revisions
            print("1. Escaneando caché de HuggingFace...", file=sys.stderr)
            cache_info = scan_cache_dir()
            
            if cache_info and cache_info.revisions:
                print(f"   Encontradas {len(cache_info.revisions)} revisiones en caché.", file=sys.stderr)
                
                # Buscar revisiones relacionadas con pyannote
                pyannote_revisions = [r for r in cache_info.revisions if 'pyannote' in str(r).lower()]
                
                if pyannote_revisions:
                    print(f"   Encontradas {len(pyannote_revisions)} revisiones relacionadas con pyannote.", file=sys.stderr)
                    print("   Eliminando revisiones de pyannote...", file=sys.stderr)
                    delete_revisions(pyannote_revisions)
                    results["cache_cleared"] = True
                    print("   ✓ Caché de pyannote limpiado.", file=sys.stderr)
                else:
                    print("   No se encontraron revisiones de pyannote en caché.", file=sys.stderr)
                    
                # Opción para limpiar todo el caché (más agresivo)
                print("\n2. ¿Deseas limpiar TODO el caché de HuggingFace? (Esto forzará la re-descarga de todos los modelos)", file=sys.stderr)
                print("   Para hacerlo, ejecuta este script con --clear-all", file=sys.stderr)
                
                if '--clear-all' in sys.argv:
                    print("   Eliminando TODO el caché...", file=sys.stderr)
                    delete_revisions(cache_info.revisions)
                    results["cache_cleared"] = True
                    print("   ✓ Todo el caché limpiado.", file=sys.stderr)
            else:
                print("   No se encontró caché para limpiar.", file=sys.stderr)
                
        except ImportError:
            print("   ✗ huggingface_hub no está instalado.", file=sys.stderr)
            print("   Instálalo con: pip install huggingface-hub", file=sys.stderr)
            results["message"] = "huggingface_hub no está instalado"
            print(json.dumps(results))
            sys.exit(1)
        except Exception as e:
            print(f"   ✗ Error al limpiar caché: {str(e)}", file=sys.stderr)
            results["message"] = f"Error al limpiar caché: {str(e)}"
        
        # Paso 2: Intentar descargar el modelo manualmente
        if results["cache_cleared"]:
            print("\n3. Intentando descargar el modelo de pyannote.audio...", file=sys.stderr)
            try:
                from huggingface_hub import snapshot_download
                import os
                
                # Token de HuggingFace (leer desde variable de entorno)
                import os
                HF_TOKEN = os.environ.get("HF_TOKEN") or os.environ.get("HUGGING_FACE_HUB_TOKEN") or None
                
                print("   Descargando pyannote/speaker-diarization...", file=sys.stderr)
                local_dir = snapshot_download(
                    repo_id="pyannote/speaker-diarization",
                    token=HF_TOKEN,
                    cache_dir=None  # Usar caché por defecto
                )
                
                results["model_downloaded"] = True
                results["model_path"] = local_dir
                print(f"   ✓ Modelo descargado en: {local_dir}", file=sys.stderr)
                
            except Exception as e:
                print(f"   ✗ Error al descargar modelo: {str(e)}", file=sys.stderr)
                results["message"] = f"Caché limpiado pero error al descargar: {str(e)}"
        
        if results["cache_cleared"] or results["model_downloaded"]:
            results["success"] = True
            results["message"] = "Caché limpiado correctamente. Vuelve a intentar la transcripción."
        else:
            results["message"] = "No se pudo limpiar el caché. Revisa los errores arriba."
        
        print(f"\n=== Resultado: {results['message']} ===\n", file=sys.stderr)
        print(json.dumps(results))
        
    except Exception as e:
        results["message"] = f"Error general: {str(e)}"
        print(f"Error: {str(e)}", file=sys.stderr)
        print(json.dumps(results))
        sys.exit(1)

if __name__ == "__main__":
    main()

