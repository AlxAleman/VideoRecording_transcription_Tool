# 📋 Limitaciones del Sistema

Este documento describe todas las limitaciones técnicas del sistema de grabación y transcripción.

## 🎥 Grabación de Video

### Tamaño Máximo de Video
- **Límite máximo**: **2 GB** (2,147,483,648 bytes)
- **Advertencia**: Se muestra una advertencia para videos mayores a **500 MB**
- **Nota**: Si el video excede 2GB, la aplicación mostrará un error y no permitirá guardarlo

### Tiempo de Grabación
- **No hay límite de tiempo** técnicamente impuesto por la aplicación
- **Límite práctico**: Depende del tamaño del archivo resultante:
  - Con la calidad actual (1 Mbps video + 96 kbps audio), aproximadamente **~4 horas** antes de alcanzar 2 GB
  - Cálculo aproximado: `2 GB ÷ 1.096 Mbps ≈ 4 horas y 40 minutos`

### Calidad de Grabación
- **Video bitrate**: 1 Mbps (1,000,000 bits por segundo)
- **Audio bitrate**: 96 kbps (96,000 bits por segundo)
- **Formato de grabación**: WebM con codecs VP9 y Opus
- **Formato de salida**: MP4 con codec H.264 (convertido con ffmpeg)

### Compresión del Video
Al convertir WebM a MP4, se aplica compresión adicional:
- **CRF**: 28 (Control Rate Factor - mayor compresión, menor tamaño)
- **Preset**: fast (conversión rápida)
- **Max bitrate**: 1 Mbps
- **Buffer size**: 2 Mbps
- **Audio codec**: AAC a 96 kbps

**Resultado**: El video final puede ser significativamente más pequeño que el WebM original.

---

## 🎤 Transcripción de Audio

### ✅ ¿Puedo transcribir videos largos?
**¡Sí!** Puedes transcribir videos de hasta 4 horas o más. El sistema calcula automáticamente el tiempo necesario basándose en:
- La duración del audio
- El modelo de Whisper seleccionado
- Un margen de seguridad adicional del 50%

### Tiempo de Procesamiento
- **Detección de idioma**: Máximo **2 minutos** de timeout (120,000 ms)
- **Transcripción completa**: **Timeout dinámico** calculado automáticamente:
  - **Mínimo**: 5 minutos (para audios cortos)
  - **Máximo**: 12 horas (para videos muy largos)
  - **Cálculo**: Duración del audio × Multiplicador del modelo × 1.5 (margen de seguridad)

### Modelos de Whisper Disponibles
Los modelos tienen diferentes tiempos de procesamiento aproximados:
- **tiny**: ~0.5x la duración del audio (muy rápido)
  - Ejemplo: Audio de 4 horas → ~2 horas de transcripción
- **base**: ~1x la duración del audio (rápido) ⭐ **Recomendado**
  - Ejemplo: Audio de 4 horas → ~4 horas de transcripción
- **small**: ~1.5x la duración del audio (medio)
  - Ejemplo: Audio de 4 horas → ~6 horas de transcripción
- **medium**: ~2.5x la duración del audio (lento)
  - Ejemplo: Audio de 4 horas → ~10 horas de transcripción
- **large**: ~4x la duración del audio (muy lento)
  - Ejemplo: Audio de 4 horas → ~16 horas de transcripción

### Ejemplos Prácticos
- **Video de 30 minutos con modelo "base"**:
  - Tiempo de transcripción: ~30-45 minutos
  - Timeout configurado: ~1 hora
  
- **Video de 4 horas con modelo "base"**:
  - Tiempo de transcripción: ~4-6 horas
  - Timeout configurado: ~9 horas (con margen de seguridad)
  
- **Video de 1 hora con modelo "tiny"**:
  - Tiempo de transcripción: ~30 minutos
  - Timeout configurado: ~1 hora

### Tamaño de Transcripción
- **Límite para mostrar en la UI**: **5 MB** de texto
- **Si la transcripción es mayor**: Solo se mostrarán las primeras 1,000 líneas como vista previa
- **Archivo completo**: Siempre se guarda en disco completo, independientemente del tamaño

---

## 🔄 Conversión de Video

### Tiempo de Conversión
- **Timeout máximo**: **120 segundos** (2 minutos)
- **Nota**: Si la conversión tarda más de 2 minutos, se mostrará un error
- **Tiempo real**: Depende del tamaño del video:
  - Videos pequeños (< 100 MB): 10-30 segundos
  - Videos medianos (100-500 MB): 30-90 segundos
  - Videos grandes (500 MB - 2 GB): 90-120+ segundos

### Extracción de Audio
- **Timeout máximo**: **60 segundos** (1 minuto)
- **Tiempo real**: Generalmente 10-30 segundos dependiendo del tamaño del video

---

## 💾 Archivos y Nombres

### Nombre de Video
- **Longitud máxima**: 100 caracteres
- **Caracteres permitidos**: Solo letras (a-z, A-Z), números (0-9), guiones (-) y guiones bajos (_)
- **Restricciones**:
  - No se permiten espacios
  - No se permiten caracteres especiales
  - No puede empezar o terminar con guión o guion bajo
- **Formato final**: El sistema agrega automáticamente la extensión `.mp4`

### Ubicación de Archivos
- **Carpeta por defecto**: `Documents/MeetingRecordings`
  - Windows: `C:\Users\[Usuario]\Documents\MeetingRecordings`
  - Mac/Linux: `~/Documents/MeetingRecordings`
- **Personalizable**: Puedes seleccionar otra carpeta antes de guardar

---

## 🚨 Límites de Memoria y Rendimiento

### Memoria del Navegador
- Los videos grandes (cerca de 2 GB) consumen mucha memoria RAM
- **Recomendación**: Cierra otras aplicaciones si vas a grabar videos muy largos

### Transferencia IPC (Electron)
- **Límite práctico**: ~1-2 GB para transferencias entre procesos
- **Solución implementada**: Los videos se pasan directamente como `Uint8Array` sin conversión a arrays regulares, evitando problemas de memoria

---

## ⚠️ Limitaciones Conocidas

### Sistema Operativo
- El tiempo máximo de grabación puede estar limitado por:
  - Memoria RAM disponible
  - Espacio en disco
  - Capacidades del navegador/Electron

### Hardware
- **CPU**: Videos largos requieren más procesamiento
- **Disco**: Asegúrate de tener al menos 3-4 GB libres por video (considerando temporales)
- **RAM**: Se recomienda mínimo 4-8 GB para videos largos

### Internet
- **No requiere conexión** para grabar
- **No requiere conexión** para transcribir (Whisper es local)
- **Nota**: Solo se requiere conexión para descargar dependencias inicialmente

---

## 📊 Resumen de Límites

| Aspecto | Límite | Notas |
|---------|--------|-------|
| **Tamaño de video** | 2 GB | Límite máximo absoluto |
| **Tiempo de grabación** | ~4.5 horas | Aproximado con calidad actual |
| **Bitrate de video** | 1 Mbps | Fijo |
| **Bitrate de audio** | 96 kbps | Fijo |
| **Conversión a MP4** | 2 minutos | Timeout máximo |
| **Extracción de audio** | 1 minuto | Timeout máximo |
| **Detección de idioma** | 2 minutos | Timeout máximo |
| **Transcripción** | Dinámico (5 min - 12 horas) | Calculado según duración y modelo |
| **Nombre de archivo** | 100 caracteres | Solo alfanuméricos, guiones y guiones bajos |
| **Transcripción en UI** | 5 MB | Se trunca a 1000 líneas si es mayor |

---

## 💡 Recomendaciones

1. **Para videos largos (> 1 hora)**: 
   - Cierra otras aplicaciones
   - Asegúrate de tener suficiente espacio en disco (3-4x el tamaño estimado)
   - Considera pausar y reanudar para crear múltiples archivos más pequeños

2. **Para transcripciones rápidas**:
   - Usa el modelo "tiny" o "base" para mayor velocidad
   - Para mejor calidad, usa "small" o "medium" (más lento)

3. **Para ahorrar espacio**:
   - La calidad actual ya está optimizada para archivos pequeños
   - Los videos se comprimen automáticamente al convertir a MP4

4. **Si encuentras problemas**:
   - Reduce el tiempo de grabación
   - Graba en sesiones más cortas
   - Verifica que tengas suficiente espacio en disco y memoria RAM

