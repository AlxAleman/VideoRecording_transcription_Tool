# ⚠️ Limitaciones de Diarización (Identificación de Hablantes)

## ❌ Situación Actual (2024-2025)

**pyannote.audio ya NO ofrece modelos gratuitos para diarización desde 2024.**

### Problemas:

1. **pyannote.audio 3.x**
   - ❌ Todos los modelos requieren token PRO de HuggingFace (de pago)
   - ❌ No hay opción gratuita disponible

2. **pyannote.audio 2.1.1** (versión gratuita antigua)
   - ✅ Es gratis
   - ❌ NO funciona con Python 3.13
   - ❌ Requiere Python 3.10 o 3.11
   - ❌ Requiere versiones antiguas de torch/torchaudio

## ✅ Soluciones Disponibles

### Opción 1: Usar Python 3.10/3.11 en Entorno Virtual (RECOMENDADO)

Esta es la única forma gratuita de usar diarización actualmente.

**Método Rápido (Windows):**

1. **Instalar Python 3.11:**
   - Descarga desde: https://www.python.org/downloads/release/python-3119/
   - Durante la instalación, marca "Add Python 3.11 to PATH"

2. **Ejecutar el script de configuración automática:**
   ```powershell
   cd python_scripts
   .\setup_pyannote_env.bat
   ```
   Este script creará automáticamente el entorno virtual e instalará todas las dependencias.

3. **Usar el entorno virtual:**
   - Cada vez que quieras usar diarización, ejecuta primero:
   ```powershell
   venv_pyannote\Scripts\activate
   ```
   - Luego ejecuta la aplicación normalmente

**Método Manual:**

1. **Instalar Python 3.10 o 3.11:**
   - Descarga desde: https://www.python.org/downloads/
   - Instala Python 3.10 o 3.11 (NO 3.13)

2. **Crear entorno virtual con Python 3.10/3.11:**
   ```powershell
   # Windows - usando Python 3.11
   py -3.11 -m venv venv_pyannote
   venv_pyannote\Scripts\activate
   
   # Linux/Mac
   python3.11 -m venv venv_pyannote
   source venv_pyannote/bin/activate
   ```

3. **Instalar dependencias:**
   ```bash
   pip install pyannote.audio==2.1.1
   pip install openai-whisper
   pip install einops librosa
   ```

4. **Configurar la aplicación:**
   - La aplicación buscará `python` en el PATH
   - Con el entorno virtual activado, usará la versión correcta

### Opción 2: Obtener Token PRO de HuggingFace (DE PAGO)

1. Visita: https://huggingface.co/pricing
2. Obtén un token PRO
3. Usa pyannote.audio 3.x con el token

### Opción 3: Desactivar Diarización (GRATIS)

La aplicación funciona perfectamente sin diarización:
- ✅ Transcripción completa con Whisper
- ✅ Múltiples idiomas
- ✅ Timestamps en párrafos
- ❌ Sin identificación de hablantes (diarización)

## 📝 Configuración Actual

Si estás usando **Python 3.13**, la diarización automáticamente:
- ❌ NO funcionará
- ✅ Mostrará un mensaje claro explicando el problema
- ✅ La transcripción (sin diarización) seguirá funcionando normalmente

## 🔄 Flujo de Trabajo Recomendado

1. **Para transcripción básica:** Usa Python 3.13 normalmente (sin diarización)
2. **Para diarización:** Crea entorno virtual con Python 3.11 y pyannote 2.1.1
3. **Alternativa:** Usa solo transcripción de Whisper (funciona perfectamente sin diarización)

## ⚡ Alternativas Futuras

Estamos monitoreando:
- Nuevas versiones gratuitas de pyannote.audio
- Alternativas open-source a pyannote.audio
- Soluciones nativas que no requieran Python

## 🔧 Mejoras en el Algoritmo de Detección

El algoritmo de combinación ha sido mejorado para mayor precisión:

1. **Solapamiento temporal mejorado**: Calcula el solapamiento exacto entre segmentos de Whisper y segmentos de diarización (resolución sub-segundo)
2. **Umbral de confianza**: Solo asigna un hablante si el solapamiento es al menos 30% del segmento
3. **Fallback inteligente**: Si no hay solapamiento suficiente, busca el hablante más cercano temporalmente
4. **Filtrado de ruido**: Ignora segmentos con muy poco solapamiento para evitar asignaciones incorrectas

## 💡 Nota Importante

La **transcripción de Whisper funciona perfectamente sin diarización**. La diarización es una característica adicional que identifica quién habla cuándo, pero la transcripción del texto funciona igual de bien sin ella.

## ✅ Verificación Rápida

Para verificar si la diarización está funcionando:

1. ✅ Marca el checkbox "👥 Identificar hablantes (diarización)"
2. ✅ Verifica que "pyannote.audio" aparezca como "✓ Disponible"
3. ✅ Asegúrate de usar Python 3.10 o 3.11 (NO Python 3.13)

Si todo está correcto, deberías ver "Participante 1", "Participante 2", etc. en la transcripción.

