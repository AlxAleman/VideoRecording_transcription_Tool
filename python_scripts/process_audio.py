#!/usr/bin/env python3
"""
Script combinado para procesar audio: Whisper (transcripción) + pyannote (diarización)
Combina ambos resultados para obtener transcripción con identificación de hablantes.

ACTUALIZADO: Usa pyannote.audio 2.1.1 (versión gratuita estable).
"""

import sys
import json
import os
import whisper
from pathlib import Path

# Token de HuggingFace para pyannote (opcional - leer desde variable de entorno)
# Por defecto, no se requiere token para pyannote.audio 2.1.1
# Para usar token, configurar variable de entorno: export HF_TOKEN=tu_token
HF_TOKEN = os.environ.get("HF_TOKEN") or os.environ.get("HUGGING_FACE_HUB_TOKEN") or None

def setup_huggingface_auth():
    """Configura la autenticación de HuggingFace (opcional para el nuevo modelo)"""
    try:
        import os as os_module
        # Configurar token en variables de entorno
        os_module.environ['HF_TOKEN'] = HF_TOKEN
        os_module.environ['HUGGING_FACE_HUB_TOKEN'] = HF_TOKEN
        
        # Intentar usar huggingface_hub para autenticación
        try:
            from huggingface_hub import login
            login(token=HF_TOKEN, add_to_git_credential=False)
            print("✓ Autenticación con HuggingFace configurada", file=sys.stderr)
            return True
        except ImportError:
            # huggingface_hub no está instalado, continuar sin él
            print("Advertencia: huggingface_hub no está instalado. Continuando sin autenticación explícita.", file=sys.stderr)
            return False
        except Exception as e:
            print(f"Advertencia: No se pudo autenticar con huggingface_hub: {str(e)}", file=sys.stderr)
            return False
    except Exception as e:
        print(f"Advertencia: Error al configurar autenticación: {str(e)}", file=sys.stderr)
        return False

def diarize_audio(audio_file, model_path=None):
    """
    Ejecuta diarización usando pyannote.audio
    
    IMPORTANTE: pyannote.audio 3.x YA NO OFRECE MODELOS GRATUITOS.
    - pyannote 2.1.1 funciona gratis PERO requiere Python 3.10-3.11 (NO funciona con Python 3.13)
    - pyannote 3.x requiere token PRO de HuggingFace
    
    Esta función intentará usar lo que esté disponible, pero puede fallar.
    """
    try:
        # Verificar versión de Python primero
        python_version = sys.version_info
        python_version_str = f"{python_version.major}.{python_version.minor}.{python_version.micro}"
        
        print(f"[INFO] Versión de Python detectada: {python_version_str}", file=sys.stderr)
        
        if python_version.major == 3 and python_version.minor >= 13:
            raise Exception(
                "❌ LIMITACIÓN DE PYTHON 3.13:\n\n"
                "pyannote.audio 2.1.1 (versión gratuita) NO funciona con Python 3.13.\n"
                "pyannote.audio 3.x requiere token PRO de HuggingFace (de pago).\n\n"
                "SOLUCIONES:\n"
                "1. Instalar Python 3.10 o 3.11 en un entorno virtual:\n"
                "   python3.11 -m venv venv_pyannote\n"
                "   venv_pyannote\\Scripts\\activate  (Windows)\n"
                "   source venv_pyannote/bin/activate  (Linux/Mac)\n"
                "   pip install pyannote.audio==2.1.1\n\n"
                "2. Obtener token PRO de HuggingFace y usar pyannote 3.x\n\n"
                "3. Desactivar la diarización y usar solo transcripción de Whisper"
            )
        
        # Intentar importar pyannote
        try:
            from pyannote.audio import Pipeline
        except ImportError as import_err:
            raise ImportError(
                f"pyannote.audio no está instalado.\n"
                f"Para Python {python_version_str}:\n"
                f"- Python 3.10-3.11: pip install pyannote.audio==2.1.1\n"
                f"- Python 3.12+: Requiere token PRO de HuggingFace para pyannote 3.x\n\n"
                f"Error: {str(import_err)}"
            )
        
        print(f"[2/3] Diarizando audio con pyannote.audio...", file=sys.stderr)
        print(f"Verificando archivo de audio: {audio_file}", file=sys.stderr)
        
        if not os.path.exists(audio_file):
            raise FileNotFoundError(f"El archivo de audio no existe: {audio_file}")
        
        try:
            print("[OK] Intentando cargar pipeline pyannote/speaker-diarization...", file=sys.stderr)
            print("[ADVERTENCIA] Los modelos gratuitos pueden no estar disponibles en 2024+", file=sys.stderr)
            
            # Intentar cargar el pipeline antiguo (puede que no funcione)
            try:
                pipeline = Pipeline.from_pretrained(
                    "pyannote/speaker-diarization",
                    use_auth_token=False
                )
                print("[OK] Pipeline cargado exitosamente", file=sys.stderr)
            except Exception as load_err:
                error_str = str(load_err)
                print(f"[ERROR] No se pudo cargar el pipeline: {error_str}", file=sys.stderr)
                
                # Mensaje de error más útil
                if '404' in error_str or 'not found' in error_str.lower() or 'gated' in error_str.lower() or '401' in error_str:
                    raise Exception(
                        "❌ DIARIZACIÓN NO DISPONIBLE GRATIS:\n\n"
                        "pyannote.audio ya no ofrece modelos gratuitos desde 2024.\n\n"
                        "OPCIONES:\n"
                        "1. Instalar Python 3.10-3.11 y usar pyannote.audio 2.1.1 (gratis pero limitado)\n"
                        "2. Obtener token PRO de HuggingFace para pyannote 3.x\n"
                        "3. Desactivar diarización y usar solo transcripción de Whisper\n\n"
                        "Error original: " + error_str
                    )
                raise Exception(f"Error al cargar el pipeline: {error_str}")
            
            if pipeline is None:
                raise Exception("El pipeline no se pudo cargar (None)")
            
        except Exception as load_error:
            error_str = str(load_error)
            # Verificar si falta alguna dependencia
            if 'einops' in error_str.lower() or 'librosa' in error_str.lower():
                raise ImportError(
                    "Faltan dependencias. Ejecuta: pip install einops librosa"
                )
            # Re-lanzar si ya es nuestro error personalizado
            if '❌' in error_str:
                raise
            raise Exception(f"Error al cargar el pipeline de diarizacion: {error_str}")
        
        # Procesar audio
        print(f"[OK] Procesando diarizacion del archivo: {audio_file}", file=sys.stderr)
        try:
            diarization = pipeline(audio_file)
        except Exception as pipeline_exec_error:
            import traceback
            error_trace = traceback.format_exc()
            print(f"Error al ejecutar el pipeline:\n{error_trace}", file=sys.stderr)
            raise Exception(f"Error al ejecutar la diarizacion: {str(pipeline_exec_error)}")
        
        if diarization is None:
            raise Exception("La diarizacion devolvio None")
        
        print(f"[OK] Diarizacion completada. Tipo: {type(diarization)}", file=sys.stderr)
        
        # Convertir los segmentos en un formato utilizable
        results = []
        try:
            print("[OK] Extrayendo segmentos de diarizacion...", file=sys.stderr)
            for turn, _, speaker in diarization.itertracks(yield_label=True):
                results.append({
                    "speaker": speaker,
                    "start": float(turn.start),
                    "end": float(turn.end)
                })
            
            print(f"[OK] Diarizacion completada. {len(results)} segmentos encontrados.", file=sys.stderr)
        except Exception as iter_error:
            import traceback
            error_trace = traceback.format_exc()
            print(f"Error al iterar sobre segmentos:\n{error_trace}", file=sys.stderr)
            raise Exception(f"Error al procesar los segmentos de diarizacion: {str(iter_error)}")
        
        return results
        
    except ImportError as e:
        error_msg = str(e)
        if 'einops' in error_msg.lower() or 'librosa' in error_msg.lower():
            raise ImportError(
                f"Faltan dependencias. Ejecuta: pip install einops librosa. Error: {error_msg}"
            )
        # Re-lanzar nuestro mensaje personalizado si ya lo tiene
        if '❌' in error_msg or 'Python' in error_msg:
            raise
        raise ImportError(
            f"pyannote.audio no esta instalado. "
            f"Error: {error_msg}"
        )
    except Exception as e:
        # Re-lanzar la excepción tal cual (ya tiene el mensaje apropiado)
        raise

def transcribe_audio(audio_file, model_name="base", language=None):
    """Ejecuta transcripción usando Whisper"""
    try:
        model = whisper.load_model(model_name)
        
        # Si no se especifica idioma, detectar automáticamente
        transcribe_options = {
            "task": "transcribe",
            "verbose": False
        }
        
        if language:
            transcribe_options["language"] = language
        
        result = model.transcribe(audio_file, **transcribe_options)
        return result
    except Exception as e:
        raise Exception(f"Error en transcripción: {str(e)}")

def combine_results(whisper_result, diarization_results):
    """Combina los resultados de Whisper y pyannote para asignar hablantes a cada segmento
    
    Algoritmo mejorado para mejor precisión:
    - Calcula solapamiento temporal más preciso (sub-segundo)
    - Considera el punto medio del segmento como criterio secundario
    - Filtra hablantes con solapamiento mínimo insuficiente
    """
    combined = []
    
    whisper_segments = whisper_result.get("segments", [])
    
    if not whisper_segments:
        return combined
    
    # Crear un mapa de hablantes con resolución de 0.1 segundos para mayor precisión
    speaker_map = []
    for dseg in diarization_results:
        speaker_map.append({
            "speaker": dseg["speaker"],
            "start": float(dseg["start"]),
            "end": float(dseg["end"])
        })
    
    # Asignar hablante a cada segmento de Whisper
    for wseg in whisper_segments:
        seg_start = float(wseg["start"])
        seg_end = float(wseg["end"])
        seg_text = wseg["text"].strip()
        
        if not seg_text:
            continue
        
        # Calcular solapamiento con cada segmento de diarización
        speaker_overlap = {}
        
        for dseg_info in speaker_map:
            dseg_start = dseg_info["start"]
            dseg_end = dseg_info["end"]
            speaker = dseg_info["speaker"]
            
            # Calcular solapamiento exacto entre segmentos
            overlap_start = max(seg_start, dseg_start)
            overlap_end = min(seg_end, dseg_end)
            
            if overlap_start < overlap_end:  # Hay solapamiento
                overlap_duration = overlap_end - overlap_start
                
                if speaker not in speaker_overlap:
                    speaker_overlap[speaker] = 0.0
                speaker_overlap[speaker] += overlap_duration
        
        # Seleccionar el hablante con mayor solapamiento
        best_speaker = None
        max_overlap = 0.0
        
        if speaker_overlap:
            # Encontrar el hablante con mayor solapamiento
            for speaker, overlap in speaker_overlap.items():
                if overlap > max_overlap:
                    max_overlap = overlap
                    best_speaker = speaker
            
            # Solo asignar si el solapamiento es significativo (al menos 30% del segmento)
            segment_duration = seg_end - seg_start
            overlap_ratio = max_overlap / segment_duration if segment_duration > 0 else 0
            
            if overlap_ratio < 0.3:  # Si el solapamiento es menor al 30%, buscar el más cercano
                best_speaker = None
        
        # Si no hay solapamiento suficiente, buscar el hablante más cercano temporalmente
        if not best_speaker:
            segment_midpoint = (seg_start + seg_end) / 2.0
            min_distance = float('inf')
            
            for dseg_info in speaker_map:
                dseg_midpoint = (dseg_info["start"] + dseg_info["end"]) / 2.0
                distance = abs(segment_midpoint - dseg_midpoint)
                
                # Solo considerar si el segmento de diarización está cerca (dentro de 5 segundos)
                if distance < min_distance and distance < 5.0:
                    min_distance = distance
                    best_speaker = dseg_info["speaker"]
        
        # Agregar segmento con o sin hablante
        combined.append({
            "speaker": best_speaker,
            "start": seg_start,
            "end": seg_end,
            "text": seg_text
        })
    
    return combined

def format_speaker_name(speaker):
    """Convierte SPEAKER_00 a Participante 1, etc."""
    if speaker.startswith("SPEAKER_"):
        try:
            speaker_num = int(speaker.replace("SPEAKER_", ""))
            return f"Participante {speaker_num + 1}"
        except:
            return speaker
    return speaker

def main():
    if len(sys.argv) < 3:
        print(json.dumps({
            "success": False,
            "error": "Uso: python process_audio.py <audio_file> <whisper_model> [language] [diarization_model_path]"
        }), file=sys.stderr)
        sys.exit(1)
    
    audio_file = sys.argv[1]
    whisper_model = sys.argv[2] if len(sys.argv) > 2 else "base"
    language = sys.argv[3] if len(sys.argv) > 3 else None
    diarization_model_path = sys.argv[4] if len(sys.argv) > 4 else None
    
    # Verificar que el archivo existe
    if not os.path.exists(audio_file):
        print(json.dumps({
            "success": False,
            "error": f"El archivo de audio no existe: {audio_file}"
        }), file=sys.stderr)
        sys.exit(1)
    
    try:
        print(f"[1/2] Transcribiendo audio con Whisper (modelo: {whisper_model})...", file=sys.stderr)
        whisper_result = transcribe_audio(audio_file, whisper_model, language)
        
        # Intentar diarización (opcional - si falla, continuamos sin ella)
        diarization_results = None
        try:
            print(f"[2/2] Intentando diarización con pyannote.audio (opcional)...", file=sys.stderr)
            diarization_results = diarize_audio(audio_file, diarization_model_path)
            if not diarization_results or len(diarization_results) == 0:
                print("Advertencia: La diarización no devolvió resultados. Continuando sin diarización.", file=sys.stderr)
                diarization_results = None
        except Exception as diarize_error:
            error_details = str(diarize_error)
            print(f"⚠️ Diarización no disponible: {error_details}", file=sys.stderr)
            print("ℹ️ Continuando con solo transcripción de Whisper (sin identificación de hablantes).", file=sys.stderr)
            diarization_results = None  # Continuar sin diarización
        
        # Si tenemos diarización, combinar resultados
        if diarization_results and len(diarization_results) > 0:
            print(f"[Combinando] Combinando resultados de Whisper y diarización...", file=sys.stderr)
            combined = combine_results(whisper_result, diarization_results)
            total_speakers = len(set(seg.get("speaker") for seg in combined if seg.get("speaker")))
        else:
            # Si no hay diarización, usar solo los segmentos de Whisper
            print(f"[Formateando] Formateando transcripción sin diarización...", file=sys.stderr)
            combined = []
            for seg in whisper_result.get("segments", []):
                combined.append({
                    "speaker": None,  # Sin identificador de hablante
                    "start": seg.get("start", 0),
                    "end": seg.get("end", 0),
                    "text": seg.get("text", "").strip()
                })
            total_speakers = 0
        
        # Formatear resultado final
        output = {
            "success": True,
            "language": whisper_result.get("language", "unknown"),
            "segments": combined,
            "total_speakers": total_speakers,
            "full_text": whisper_result.get("text", ""),
            "diarization_available": diarization_results is not None and len(diarization_results) > 0
        }
        
        print(json.dumps(output))
        
    except ImportError as e:
        error_msg = f"Error de importación: {str(e)}"
        print(json.dumps({
            "success": False,
            "error": error_msg,
            "details": str(e)
        }), file=sys.stderr)
        sys.exit(1)
    except Exception as e:
        error_msg = f"Error durante el procesamiento: {str(e)}"
        print(json.dumps({
            "success": False,
            "error": error_msg,
            "details": str(e)
        }), file=sys.stderr)
        sys.exit(1)

if __name__ == "__main__":
    main()
