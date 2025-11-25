# 📚 Documentación Completa - Meeting Tool

## 📋 Índice

1. [Descripción General](#descripción-general)
2. [Arquitectura del Sistema](#arquitectura-del-sistema)
3. [Funcionalidades Principales](#funcionalidades-principales)
4. [Componentes y Estructura](#componentes-y-estructura)
5. [Flujos de Trabajo](#flujos-de-trabajo)
6. [APIs y Handlers IPC](#apis-y-handlers-ipc)
7. [Scripts de Python](#scripts-de-python)
8. [Configuración y Personalización](#configuración-y-personalización)
9. [Limitaciones Conocidas](#limitaciones-conocidas)
10. [Troubleshooting](#troubleshooting)

---

## 📖 Descripción General

**Meeting Tool** es una aplicación de escritorio multiplataforma (Windows, macOS, Linux) desarrollada con React y Electron que permite:

- **Grabar reuniones**: Captura de pantalla y audio del sistema
- **Transcribir automáticamente**: Conversión de voz a texto usando Whisper
- **Identificar hablantes**: Diarización de audio para distinguir quién habla (opcional)
- **Guardar y exportar**: Videos y transcripciones en formatos estándar

### Tecnologías Principales

- **Frontend**: React 18 + CSS
- **Backend/Desktop**: Electron 28
- **Grabación**: MediaRecorder API (nativo del navegador)
- **Audio**: ffmpeg (extracción y conversión)
- **Transcripción**: OpenAI Whisper (Python)
- **Diarización**: pyannote.audio 2.1.1 (Python, opcional)

---

## 🏗️ Arquitectura del Sistema

### Arquitectura General

```
┌─────────────────────────────────────────────────────────┐
│                    Electron Main Process                 │
│  - Gestión de ventanas                                  │
│  - IPC Handlers                                         │
│  - Ejecución de comandos externos (ffmpeg, Python)      │
└────────────────────┬────────────────────────────────────┘
                     │ IPC (Inter-Process Communication)
                     │
┌────────────────────▼────────────────────────────────────┐
│                Electron Renderer Process                 │
│  - React Application                                    │
│  - UI Components                                        │
│  - MediaRecorder API                                    │
└─────────────────────────────────────────────────────────┘
                     │
                     │ Ejecuta
                     │
┌────────────────────▼────────────────────────────────────┐
│              Procesos Externos                          │
│  - ffmpeg: Extracción de audio                          │
│  - Python/Whisper: Transcripción                        │
│  - Python/pyannote: Diarización (opcional)              │
└─────────────────────────────────────────────────────────┘
```

### Flujo de Datos

1. **Grabación**:
   - React (MediaRecorder) → Blob de video → IPC → Electron → Guarda archivo

2. **Transcripción**:
   - React solicita transcripción → IPC → Electron ejecuta Python script → Resultado JSON → IPC → React muestra

3. **Diarización**:
   - React solicita diarización → IPC → Electron ejecuta Python script combinado → Resultado JSON con hablantes → IPC → React muestra

---

## ✨ Funcionalidades Principales

### 1. Grabación de Pantalla y Audio

**Características:**
- ✅ Grabación de pantalla completa
- ✅ Grabación de ventanas específicas
- ✅ Captura de audio del sistema
- ✅ Captura de audio del micrófono (fallback)
- ✅ Grabación en formato WebM (alta calidad)
- ✅ Conversión automática a MP4 (con ffmpeg)
- ✅ Compresión de video para reducir tamaño de archivo

**Implementación:**
- Componente: `src/hooks/useScreenRecording.js`
- API: MediaRecorder API (nativo del navegador)
- Formato: WebM (VP8/VP9 video codec, Opus audio codec)

**Controles:**
- ⏺️ Iniciar grabación
- ⏸️ Pausar grabación
- ▶️ Reanudar grabación
- ⏹️ Detener grabación

### 2. Transcripción Automática

**Características:**
- ✅ Transcripción de voz a texto usando Whisper
- ✅ Soporte para múltiples idiomas (ES, EN, FR, DE, IT, PT, JA, ZH, KO, RU)
- ✅ Detección automática de idioma
- ✅ 5 modelos de Whisper (tiny, base, small, medium, large)
- ✅ Timestamps precisos en cada párrafo
- ✅ Guardado automático en archivo .txt

**Proceso:**
1. Extracción de audio del video (ffmpeg) → WAV 16kHz mono
2. Detección de idioma (Whisper tiny model)
3. Transcripción completa (Whisper modelo seleccionado)
4. Formateo con timestamps
5. Guardado en archivo

**Modelos de Whisper:**

| Modelo | Velocidad | Calidad | Uso Recomendado |
|--------|-----------|---------|-----------------|
| tiny   | ⚡⚡⚡⚡⚡ | ⭐⭐     | Pruebas rápidas |
| base   | ⚡⚡⚡⚡   | ⭐⭐⭐   | Uso general |
| small  | ⚡⚡⚡     | ⭐⭐⭐⭐ | Balance calidad/velocidad |
| medium | ⚡⚡       | ⭐⭐⭐⭐⭐ | Alta calidad |
| large  | ⚡         | ⭐⭐⭐⭐⭐ | Máxima precisión |

### 3. Diarización (Identificación de Hablantes)

**Características:**
- ✅ Identificación automática de quién habla cuándo
- ✅ Asignación de etiquetas: "Participante 1", "Participante 2", etc.
- ✅ Combinación inteligente con transcripción de Whisper
- ✅ Colores diferentes por hablante en la UI

**Proceso:**
1. Transcripción con Whisper (obtiene segmentos con timestamps)
2. Diarización con pyannote.audio (identifica hablantes por tiempo)
3. Combinación de ambos resultados (asigna hablante a cada segmento de texto)
4. Formateo final con etiquetas de hablante

**Limitaciones:**
- ❌ Requiere Python 3.10 o 3.11 (NO funciona con Python 3.13)
- ❌ pyannote.audio 3.x requiere token PRO de HuggingFace (de pago)
- ✅ Funciona con pyannote.audio 2.1.1 (gratis) pero solo en Python 3.10-3.11

### 4. Gestión de Archivos

**Características:**
- ✅ Guardado de videos en formato MP4 (compresión optimizada)
- ✅ Guardado de transcripciones en formato TXT
- ✅ Selección de carpeta personalizada
- ✅ Carpeta por defecto: `Documents/MeetingRecordings`
- ✅ Nombres de archivo con timestamp automático
- ✅ Validación de nombres de archivo

**Formatos:**
- Video: `.mp4` (H.264, AAC audio, compresión optimizada)
- Transcripción: `.txt` (texto plano UTF-8)
- Audio temporal: `.wav` (16kHz mono, para procesamiento)

### 5. Interfaz de Usuario

**Características:**
- ✅ Diseño moderno y compacto
- ✅ Interfaz paso a paso guiada
- ✅ Indicadores de estado en tiempo real
- ✅ Notificaciones de éxito/error
- ✅ Verificación automática de herramientas instaladas
- ✅ Instalación automática de herramientas faltantes

**Secciones de la UI:**
1. **Paso 0**: Verificación de herramientas (ffmpeg, Whisper, pyannote.audio)
2. **Paso 1**: Grabación (selección de fuente, controles de grabación)
3. **Paso 2**: Guardado de video
4. **Paso 3**: Transcripción (selección de modelo, idioma, diarización)

---

## 🧩 Componentes y Estructura

### Componentes React

#### 1. `App.js`
- Componente raíz de la aplicación
- Gestiona el estado del disclaimer
- Renderiza `Disclaimer` o `RecordingPanel` según corresponda

#### 2. `RecordingPanel.js`
Componente principal que gestiona todo el flujo de trabajo.

**Estados principales:**
- `isRecording`, `isPaused`: Estado de grabación
- `transcription`: Texto transcrito
- `isProcessing`: Estado de procesamiento
- `toolsStatus`: Estado de herramientas instaladas
- `enableDiarization`: Habilitar/deshabilitar diarización
- `whisperModel`: Modelo de Whisper seleccionado
- `language`: Idioma seleccionado

**Funciones principales:**
- `handleStartRecording()`: Inicia grabación con selección de fuente
- `handleStopRecording()`: Detiene grabación
- `handleSaveVideo()`: Guarda video en formato MP4
- `handleTranscribe()`: Ejecuta transcripción completa
- `checkToolsAvailability()`: Verifica herramientas instaladas
- `handleInstallTool()`: Instala herramientas faltantes

#### 3. `TranscriptionDisplay.js`
Muestra la transcripción formateada.

**Características:**
- Renderiza texto con timestamps
- Resalta hablantes con colores diferentes
- Botón para guardar transcripción

#### 4. `SourceSelector.js`
Selector de fuente de grabación (pantalla completa o ventana).

**Características:**
- Lista de fuentes disponibles
- Vista previa de fuentes
- Selección de tipo (pantalla/ventana)

#### 5. `Disclaimer.js`
Modal de disclaimer legal.

**Características:**
- Aceptación obligatoria antes de usar
- Almacenamiento en localStorage
- Botón para ver disclaimer nuevamente

### Hooks Personalizados

#### `useScreenRecording.js`
Hook personalizado para gestionar la grabación de pantalla.

**Funcionalidad:**
- Inicializa MediaRecorder
- Gestiona estados (grabando, pausado, error)
- Captura chunks de video
- Genera Blob final del video

**Opciones de grabación:**
```javascript
{
  videoBitsPerSecond: 2500000,  // 2.5 Mbps (calidad balanceada)
  audioBitsPerSecond: 128000,   // 128 kbps (calidad de audio)
  mimeType: 'video/webm;codecs=vp9,opus'
}
```

### Proceso Principal de Electron

#### `electron/main.js`

**Funciones principales:**

1. **Gestión de ventanas**
   - `createWindow()`: Crea y configura la ventana principal

2. **IPC Handlers**:
   - `save-video`: Guarda video desde Blob → MP4
   - `extract-audio`: Extrae audio de video → WAV 16kHz mono
   - `transcribe-audio`: Transcripción con Whisper
   - `transcribe-with-diarization`: Transcripción + diarización
   - `detect-language`: Detección automática de idioma
   - `check-tools`: Verifica herramientas instaladas
   - `install-tool`: Instala herramientas faltantes
   - `read-text-file`: Lee archivo de transcripción
   - `save-text`: Guarda texto en archivo
   - `select-video-file`: Selector de archivo de video
   - `get-desktop-sources`: Lista fuentes de captura
   - `get-default-path`: Ruta por defecto para guardar
   - `select-save-folder`: Selector de carpeta

**Seguridad:**
- Validación de serialización de datos IPC
- Timeouts dinámicos para procesos largos
- Manejo robusto de errores

#### `electron/preload.js`
Bridge seguro entre proceso principal y renderer.

**Exposición de APIs:**
- `electronAPI.saveVideo()`
- `electronAPI.extractAudio()`
- `electronAPI.transcribeAudio()`
- `electronAPI.transcribeWithDiarization()`
- `electronAPI.detectLanguage()`
- `electronAPI.checkTools()`
- `electronAPI.installTool()`
- `electronAPI.readTextFile()`
- `electronAPI.saveText()`
- `electronAPI.selectVideoFile()`
- `electronAPI.getDesktopSources()`
- `electronAPI.getDefaultPath()`
- `electronAPI.selectSaveFolder()`

---

## 🔄 Flujos de Trabajo

### Flujo 1: Grabación Básica

```
1. Usuario → Clic "Iniciar Grabación"
2. App → Muestra selector de fuente
3. Usuario → Selecciona pantalla/ventana
4. App → Solicita permisos de captura
5. Sistema → Otorga permisos
6. App → Inicia MediaRecorder
7. Usuario → Controla grabación (pausar/reanudar/detener)
8. App → Genera Blob de video
9. Usuario → Clic "Guardar Video"
10. App → Convierte WebM → MP4 (ffmpeg)
11. App → Guarda archivo MP4
```

### Flujo 2: Transcripción Simple

```
1. Usuario → Tiene video guardado
2. Usuario → Selecciona modelo e idioma
3. Usuario → Clic "Transcribir Audio"
4. App → Extrae audio del video (ffmpeg)
   └─ Video MP4 → Audio WAV 16kHz mono
5. App → Detecta idioma (Whisper tiny)
6. App → Transcribe audio (Whisper modelo seleccionado)
   └─ Audio WAV → Texto con timestamps
7. App → Formatea transcripción
8. App → Guarda en archivo .txt
9. App → Muestra transcripción en UI
```

### Flujo 3: Transcripción con Diarización

```
1. Usuario → Habilita "Identificar hablantes"
2. Usuario → Clic "Transcribir Audio"
3. App → Extrae audio del video (ffmpeg)
4. App → Ejecuta script Python combinado:
   ├─ Transcripción con Whisper
   │  └─ Obtiene segmentos con texto y timestamps
   ├─ Diarización con pyannote.audio
   │  └─ Obtiene segmentos con hablante y timestamps
   └─ Combinación inteligente
      └─ Asigna hablante a cada segmento de texto
5. App → Formatea con etiquetas "Participante 1", "Participante 2"
6. App → Guarda en archivo .txt
7. App → Muestra transcripción con hablantes coloreados
```

---

## 🔌 APIs y Handlers IPC

### Handler: `save-video`

**Función:** Guarda video desde Blob en formato MP4

**Parámetros:**
- `buffer`: Uint8Array con datos del video
- `filename`: Nombre del archivo (opcional)
- `saveFolder`: Carpeta donde guardar (opcional)

**Proceso:**
1. Recibe Blob como Uint8Array
2. Guarda temporalmente como WebM
3. Convierte a MP4 con ffmpeg (compresión optimizada)
4. Elimina archivo temporal
5. Retorna ruta del archivo guardado

**Compresión:**
- Video: H.264, CRF 28, max bitrate 1Mbps
- Audio: AAC, bitrate 96kbps

### Handler: `extract-audio`

**Función:** Extrae audio de video para transcripción

**Parámetros:**
- `videoPath`: Ruta del archivo de video

**Proceso:**
1. Ejecuta ffmpeg: `ffmpeg -i video.mp4 -ac 1 -ar 16000 audio.wav -y`
2. Convierte a WAV 16kHz mono (ideal para Whisper)
3. Retorna ruta del archivo de audio

### Handler: `transcribe-audio`

**Función:** Transcribe audio usando Whisper

**Parámetros:**
- `audioPath`: Ruta del archivo de audio
- `options`: { model, language, autoDetectLanguage }

**Proceso:**
1. Calcula timeout dinámico basado en duración del audio
2. Ejecuta Whisper con parámetros seleccionados
3. Parsea salida de Whisper
4. Formatea transcripción con timestamps
5. Guarda en archivo .txt
6. Retorna metadatos (ruta del archivo, idioma detectado)

**Timeout dinámico:**
- Cálculo: `(duración × multiplicador_modelo × 1.5)`
- Mínimo: 5 minutos
- Máximo: 12 horas

### Handler: `transcribe-with-diarization`

**Función:** Transcribe audio con identificación de hablantes

**Parámetros:**
- `audioPath`: Ruta del archivo de audio
- `options`: { model, language, diarizationModelPath }

**Proceso:**
1. Verifica si pyannote.audio está disponible (no falla si no lo está)
2. Calcula timeout dinámico (más largo para diarización)
3. Ejecuta script Python `process_audio.py`:
   - Transcripción con Whisper
   - Diarización con pyannote.audio (si está disponible)
   - Combinación de resultados
4. Parsea JSON de salida
5. Formatea transcripción con hablantes
6. Guarda en archivo .txt
7. Retorna metadatos

**Timeout para diarización:**
- Multiplicadores más altos (2x-8x según modelo)
- Mínimo: 10 minutos
- Máximo: 12 horas

### Handler: `detect-language`

**Función:** Detecta idioma del audio automáticamente

**Parámetros:**
- `audioPath`: Ruta del archivo de audio

**Proceso:**
1. Carga modelo Whisper "tiny" (rápido para detección)
2. Ejecuta transcripción mínima solo para detectar idioma
3. Retorna código de idioma detectado

### Handler: `check-tools`

**Función:** Verifica qué herramientas están instaladas

**Retorna:**
```javascript
{
  ffmpeg: boolean,
  ffmpegVersion: string,
  whisper: boolean,
  whisperVersion: string,
  pyannote: boolean,
  pyannoteVersion: string
}
```

**Verificación:**
- ffmpeg: `ffmpeg -version`
- whisper: `python -c "import whisper; print(1)"`
- pyannote: `python -c "from pyannote.audio import Pipeline; print(1)"`

### Handler: `install-tool`

**Función:** Instala herramientas faltantes automáticamente

**Parámetros:**
- `toolName`: "whisper" | "pyannote"

**Proceso:**
1. Ejecuta comando de instalación (pip install)
2. Timeout de 10 minutos
3. Verifica instalación exitosa
4. Retorna estado de éxito/fallo

---

## 🐍 Scripts de Python

### `python_scripts/process_audio.py`

Script principal que combina Whisper + pyannote.audio.

**Funcionalidad:**
1. **Transcripción con Whisper**
   - Carga modelo seleccionado
   - Transcribe audio con timestamps
   - Retorna segmentos con texto y tiempos

2. **Diarización con pyannote.audio** (opcional)
   - Detecta versión de Python
   - Intenta cargar pipeline de pyannote
   - Si falla, continúa sin diarización
   - Retorna segmentos con hablantes y tiempos

3. **Combinación de resultados**
   - Calcula solapamiento temporal entre segmentos
   - Asigna hablante a cada segmento de texto
   - Filtra por umbral de confianza (30% solapamiento)

4. **Formateo y salida**
   - Genera JSON estructurado
   - Incluye metadatos (idioma, total de hablantes)
   - Indica si diarización estuvo disponible

**Salida JSON:**
```json
{
  "success": true,
  "language": "es",
  "segments": [
    {
      "speaker": "SPEAKER_00",
      "start": 0.0,
      "end": 5.2,
      "text": "Texto transcrito..."
    }
  ],
  "total_speakers": 2,
  "full_text": "Texto completo...",
  "diarization_available": true
}
```

### `python_scripts/diarize.py`

Script standalone para diarización.

**Uso:**
```bash
python diarize.py audio.wav
```

**Salida:**
- JSON con segmentos de hablantes

### `python_scripts/setup_pyannote_env.bat` / `.sh`

Scripts de configuración automática para pyannote.audio.

**Funcionalidad:**
- Crea entorno virtual con Python 3.11
- Instala pyannote.audio 2.1.1
- Instala dependencias necesarias

---

## ⚙️ Configuración y Personalización

### Variables de Configuración

**Calidad de Video (`useScreenRecording.js`):**
```javascript
videoBitsPerSecond: 2500000,  // 2.5 Mbps
audioBitsPerSecond: 128000,   // 128 kbps
```

**Compresión de Video (`electron/main.js`):**
```javascript
// CRF 28 = compresión balanceada
// maxrate 1M = bitrate máximo
ffmpeg -i input.webm -c:v libx264 -preset fast -crf 28 -maxrate 1M -bufsize 2M -c:a aac -b:a 96k output.mp4
```

**Timeout de Transcripción:**
- Cálculo dinámico basado en duración
- Mínimo: 5 minutos (transcripción normal), 10 minutos (con diarización)
- Máximo: 12 horas

**Ruta por Defecto:**
- Windows: `C:\Users\[Usuario]\Documents\MeetingRecordings`
- Mac/Linux: `~/Documents/MeetingRecordings`

### Personalización

**Cambiar carpeta por defecto:**
Edita `electron/main.js`, función `get-default-path` handler.

**Cambiar calidad de video:**
Edita `src/hooks/useScreenRecording.js`, opciones de MediaRecorder.

**Cambiar timeout máximo:**
Edita `electron/main.js`, función `calculateTranscriptionTimeout`.

---

## ⚠️ Limitaciones Conocidas

### 1. Python 3.13 y Diarización

**Problema:** pyannote.audio 2.1.1 NO funciona con Python 3.13

**Solución:**
- Usar Python 3.10 o 3.11 en entorno virtual
- Ver `LIMITACIONES_DIARIZACION.md` para instrucciones

### 2. Modelos Gratuitos de pyannote.audio

**Problema:** pyannote.audio 3.x requiere token PRO de HuggingFace (de pago)

**Solución:**
- Usar pyannote.audio 2.1.1 en Python 3.10/3.11
- O desactivar diarización (transcripción funciona sin ella)

### 3. Tamaño de Archivos

**Límites prácticos:**
- Videos: Hasta 4 horas de grabación
- Transcripción: Sin límite técnico, pero archivos muy grandes (>5MB) se truncan en la UI
- El archivo completo siempre se guarda en disco

### 4. Timeouts

**Límites:**
- Timeout máximo: 12 horas (2147483647 ms = máximo entero de 32 bits)
- Timeouts se calculan dinámicamente pero nunca exceden el máximo

### 5. Compatibilidad de Formatos

**Video:**
- Entrada: WebM (MediaRecorder)
- Salida: MP4 (H.264, AAC)
- Requiere ffmpeg para conversión

**Audio:**
- Procesamiento: WAV 16kHz mono
- Compatible con Whisper y pyannote.audio

---

## 🔧 Troubleshooting

### Error: "ffmpeg no está instalado"

**Solución:**
1. Instala ffmpeg desde https://ffmpeg.org/
2. Asegúrate de agregarlo al PATH del sistema
3. Verifica: `ffmpeg -version`

### Error: "Whisper no está instalado"

**Solución:**
```bash
pip install openai-whisper
```

O usa el botón "📦 Instalar" en la aplicación.

### Error: "pyannote.audio no está instalado"

**Solución:**
- Si solo quieres transcripción: Ignora el error (funciona sin diarización)
- Si quieres diarización: Ver `LIMITACIONES_DIARIZACION.md`

### Error: "Timeout out of range"

**Causa:** Timeout calculado con decimales

**Solución:** Ya corregido - los timeouts se redondean a enteros

### Error: "Invalid array length" al guardar video

**Causa:** Video demasiado grande

**Solución:** Ya corregido - se pasa Uint8Array directamente sin conversión

### La transcripción es muy lenta

**Soluciones:**
- Usa modelo más pequeño (tiny o base)
- Reduce la duración del audio
- Asegúrate de tener suficiente RAM
- Considera usar GPU si está disponible

### La diarización no funciona

**Causas comunes:**
- Python 3.13 instalado (requiere 3.10/3.11)
- pyannote.audio no instalado
- Modelos no descargados correctamente

**Solución:** Ver `LIMITACIONES_DIARIZACION.md`

---

## 📊 Rendimiento

### Tiempos Estimados de Procesamiento

**Transcripción (tiempo relativo a duración del audio):**
- tiny: 0.5x
- base: 1x
- small: 1.5x
- medium: 2.5x
- large: 4x

**Transcripción + Diarización:**
- tiny: 2x
- base: 3x
- small: 4x
- medium: 6x
- large: 8x

**Ejemplo:** Audio de 10 minutos
- base: ~10 minutos de procesamiento
- base + diarización: ~30 minutos de procesamiento

### Uso de Recursos

**RAM:**
- Grabación: ~100-200 MB
- Transcripción tiny/base: ~500 MB - 1 GB
- Transcripción medium/large: 2-4 GB
- Diarización: +1-2 GB adicionales

**CPU:**
- Grabación: Bajo uso
- Transcripción: Alto uso (100% de un núcleo)
- Diarización: Muy alto uso

---

## 🔐 Seguridad y Privacidad

### Datos Locales

- ✅ Todos los archivos se guardan localmente
- ✅ No se envían datos a servidores externos
- ✅ Whisper funciona completamente offline
- ✅ pyannote.audio funciona offline (después de descargar modelos)

### Permisos Requeridos

- **Grabación de pantalla**: Permiso del sistema operativo
- **Audio del sistema**: Permiso del sistema operativo
- **Escritura de archivos**: Permiso para guardar en carpeta seleccionada

### Disclaimer Legal

⚠️ **IMPORTANTE:** Ver `DISCLAIMER.md` para advertencias legales completas.

**Resumen:**
- Debes notificar a todos los participantes antes de grabar
- Debes obtener consentimiento explícito
- Cumple con las leyes locales sobre grabación
- Uso bajo tu propia responsabilidad

---

## 🚀 Mejoras Futuras

### Planificadas

- [ ] Transcripción en tiempo real
- [ ] Resumen automático de reuniones
- [ ] Exportar a formato .docx o .pdf
- [ ] Integración con Google Drive/Dropbox
- [ ] Envío por email
- [ ] Interfaz en múltiples idiomas
- [ ] Soporte para subtítulos en video
- [ ] Visualización de ondas de audio
- [ ] Edición de transcripción en la UI

### Consideradas

- [ ] Soporte para más formatos de video
- [ ] Compresión mejorada de video
- [ ] Procesamiento en GPU (CUDA)
- [ ] Modo batch (múltiples videos)
- [ ] API REST para integraciones
- [ ] Plugin para navegadores

---

## 📝 Notas Técnicas

### Serialización IPC

Todos los datos pasados por IPC deben ser serializables (JSON). Los objetos complejos o Buffers grandes se manejan de forma especial:
- Videos: Se pasan como Uint8Array directamente
- Transcripciones grandes: Se guardan en archivo y solo se pasa la ruta
- Límite de tamaño: Archivos >5MB se truncan en la UI pero se guardan completos

### Timeouts Dinámicos

Los timeouts se calculan dinámicamente basándose en:
- Duración del audio
- Modelo de Whisper seleccionado
- Si se usa diarización o no

Fórmula base:
```
timeout = duración × multiplicador_modelo × (1 + margen_seguridad)
```

Los timeouts se redondean a enteros y nunca exceden el máximo seguro.

### Manejo de Errores

- Todos los errores se capturan y se muestran al usuario
- Los errores de IPC se validan antes de retornar
- Los procesos externos (ffmpeg, Python) tienen timeouts para evitar bloqueos
- Si la diarización falla, la transcripción continúa normalmente

---

## 📄 Licencia

MIT License - Ver archivo LICENSE para más detalles.

---

## 🤝 Contribuciones

Las contribuciones son bienvenidas. Por favor:

1. Fork el proyecto
2. Crea una rama para tu feature (`git checkout -b feature/AmazingFeature`)
3. Commit tus cambios (`git commit -m 'Add some AmazingFeature'`)
4. Push a la rama (`git push origin feature/AmazingFeature`)
5. Abre un Pull Request

---

**Versión del Documento:** 1.0.0  
**Última Actualización:** 2025-01-25

