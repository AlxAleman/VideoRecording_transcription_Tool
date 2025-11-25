#!/usr/bin/env python3
"""Script temporal para limpiar el caché de pyannote.audio"""
import os
import shutil
from pathlib import Path

print("Limpiando caché de pyannote.audio...")

# Buscar el caché en ubicaciones comunes
cache_locations = [
    Path.home() / ".cache" / "huggingface" / "hub",
    Path.home() / ".cache" / "huggingface",
]

found_and_deleted = False

for cache_base in cache_locations:
    if not cache_base.exists():
        continue
    
    print(f"Buscando en: {cache_base}")
    
    # Buscar modelos de pyannote
    for item in cache_base.rglob("*pyannote*"):
        if item.is_dir():
            print(f"  Encontrado: {item}")
            try:
                shutil.rmtree(item)
                print(f"  [OK] Eliminado: {item.name}")
                found_and_deleted = True
            except Exception as e:
                print(f"  [ERROR] Error al eliminar {item}: {str(e)}")
    
    # Buscar específicamente el modelo speaker-diarization
    pyannote_models = [
        cache_base / "models--pyannote--speaker-diarization",
        cache_base / "pyannote",
    ]
    
    for model_path in pyannote_models:
        if model_path.exists():
            print(f"  Encontrado modelo especifico: {model_path}")
            try:
                shutil.rmtree(model_path)
                print(f"  [OK] Eliminado: {model_path.name}")
                found_and_deleted = True
            except Exception as e:
                print(f"  [ERROR] Error al eliminar {model_path}: {str(e)}")

if not found_and_deleted:
    print("No se encontro cache especifico de pyannote.")
    print("Limpiando todo el cache de HuggingFace...")
    
    # Limpiar todo el caché
    for cache_base in cache_locations:
        if cache_base.exists():
            try:
                shutil.rmtree(cache_base)
                print(f"[OK] Todo el cache en {cache_base} eliminado!")
                found_and_deleted = True
            except Exception as e:
                print(f"[ERROR] Error al eliminar {cache_base}: {str(e)}")

if found_and_deleted:
    print("\n[OK] Cache limpiado exitosamente!")
else:
    print("\n[ADVERTENCIA] No se pudo limpiar el cache automaticamente.")
    print("Intenta eliminarlo manualmente desde:")
    for loc in cache_locations:
        if loc.exists():
            print(f"  - {loc}")

print("\n[OK] Proceso completado. Ahora puedes volver a intentar la transcripcion con diarizacion.")
print("El modelo se descargara nuevamente cuando lo necesites.")

