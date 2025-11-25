# Instalación de Diarización de Audio (pyannote.audio)

Esta guía te ayudará a instalar y configurar pyannote.audio para habilitar la funcionalidad de diarización (identificación de hablantes) en la aplicación.

## 📋 Requisitos Previos

1. **Python 3.9 - 3.11** (recomendado)
   - Verifica tu versión: `python --version`
   - Descarga desde: https://www.python.org/downloads/

2. **Cuenta de HuggingFace** (gratuita)
   - Crea una cuenta en: https://huggingface.co/join
   - Obtén tu token en: https://huggingface.co/settings/tokens

3. **ffmpeg** (ya deberías tenerlo instalado para Whisper)
   - Verifica: `ffmpeg -version`

## 🔧 Pasos de Instalación

### Paso 1: Crear ambiente virtual de Python

**Windows:**
```powershell
python -m venv venv
venv\Scripts\activate
```

**Linux/Mac:**
```bash
python -m venv venv
source venv/bin/activate
```

### Paso 2: Instalar dependencias

Con el ambiente virtual activado:

```bash
pip install -r python_scripts/requirements.txt
```

O instalar individualmente:
```bash
pip install openai-whisper>=20231117
pip install pyannote.audio>=3.1.0
pip install torch>=2.0.0
pip install torchaudio>=2.0.0
```

### Paso 3: Configurar token de HuggingFace

El token ya está configurado en los scripts, pero si necesitas cambiarlo:

1. Edita `python_scripts/diarize.py` y `python_scripts/process_audio.py`
2. Busca la línea: `HF_TOKEN = "tu_token_aqui"`
3. Reemplaza con tu token personal de HuggingFace

**Nota:** El token actual es válido, pero si prefieres usar el tuyo propio, puedes generarlo en: https://huggingface.co/settings/tokens

### Paso 4: (Opcional) Descargar modelo localmente

Para usar el modelo sin conexión a internet:

```bash
# Instalar huggingface-hub si no está instalado
pip install huggingface-hub

# Descargar el modelo
huggingface-cli download pyannote/speaker-diarization --local-dir python_scripts/diarization_model
```

Luego, cuando uses los scripts, puedes especificar la ruta del modelo local.

## ✅ Verificar Instalación

### Prueba 1: Verificar pyannote.audio

```bash
python -c "from pyannote.audio import Pipeline; print('✓ pyannote.audio instalado correctamente')"
```

### Prueba 2: Probar diarización con un audio de prueba

```bash
python python_scripts/diarize.py audio_prueba.wav
```

Deberías obtener un JSON con los segmentos de hablantes.

### Prueba 3: Probar procesamiento completo (Whisper + Diarización)

```bash
python python_scripts/process_audio.py audio_prueba.wav base es
```

## 🎯 Uso en la Aplicación

Una vez instalado correctamente, la aplicación detectará automáticamente pyannote.audio y habilitará la opción de diarización en la interfaz.

### Flujo de trabajo:

1. Graba o selecciona un video
2. Extrae el audio (automático)
3. Selecciona "Incluir diarización de hablantes" en las opciones de transcripción
4. La aplicación ejecutará:
   - Whisper para la transcripción
   - pyannote.audio para la diarización
   - Combinará ambos resultados

## 🔍 Solución de Problemas

### Error: "pyannote.audio no está instalado"

**Solución:** Asegúrate de que:
- El ambiente virtual esté activado
- Hayas ejecutado `pip install pyannote.audio`
- Python esté en el PATH del sistema

### Error: "Authentication required" o "Invalid token"

**Solución:**
- Verifica que tu token de HuggingFace sea válido
- Acepta los términos de uso del modelo en: https://huggingface.co/pyannote/speaker-diarization
- Actualiza el token en los scripts si es necesario

### Error: "ModuleNotFoundError: No module named 'torch'"

**Solución:**
```bash
pip install torch torchaudio
```

### Error: "CUDA out of memory"

**Solución:**
- El modelo por defecto usa CPU. Si tienes GPU, puedes optimizar el uso.
- Para usar CPU exclusivamente (más lento pero funciona): el script ya está configurado para CPU por defecto.

### El proceso es muy lento

**Causa:** pyannote.audio requiere más recursos que Whisper.

**Soluciones:**
- Usa audios más cortos para pruebas
- El proceso completo (Whisper + Diarización) tomará más tiempo que solo Whisper
- Para producción, considera usar GPU si está disponible

## 📝 Notas Importantes

1. **Primera ejecución:** La primera vez que uses pyannote.audio, descargará los modelos de HuggingFace (varios GB). Esto puede tardar varios minutos.

2. **Modelos descargados:** Los modelos se guardan en:
   - Windows: `C:\Users\<usuario>\.cache\huggingface\`
   - Linux/Mac: `~/.cache/huggingface/`

3. **Espacio en disco:** Asegúrate de tener al menos 2-3 GB libres para los modelos.

4. **Conexión a internet:** Necesaria solo la primera vez (para descargar modelos). Después, si descargaste el modelo localmente, puedes trabajar offline.

## 🚀 Próximos Pasos

Una vez instalado, puedes:
- Probar con un audio corto (30 segundos - 1 minuto)
- Verificar que los hablantes se identifiquen correctamente
- Ajustar la configuración si es necesario

## 💡 Recomendaciones

- **Para pruebas:** Usa audios cortos (1-2 minutos) para verificar que todo funciona
- **Para producción:** El procesamiento completo puede tardar 5-10x el tiempo de duración del audio
- **Mejor calidad:** Asegúrate de que el audio tenga buena calidad y poca superposición de hablantes

