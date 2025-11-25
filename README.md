# 🎬 Meeting Tool

Herramienta de escritorio para grabación de reuniones con transcripción automática usando React + Electron.

## ⚠️ IMPORTANTE - AVISO LEGAL

**ANTES DE USAR ESTA HERRAMIENTA, DEBE LEER Y ACEPTAR EL [DISCLAIMER COMPLETO](DISCLAIMER.md).**

**Resumen:**
- ✅ Debe notificar a todos los participantes antes de grabar
- ✅ Debe obtener consentimiento explícito de todos los participantes
- ✅ Debe informar que se usa una herramienta de terceros
- ✅ Debe cumplir con todas las leyes locales sobre grabación
- ⚠️ **Uso bajo su propia responsabilidad**

**En muchas jurisdicciones, grabar conversaciones sin consentimiento es ILEGAL.**

## ✨ Características

- 🎥 **Grabación de pantalla y audio**: Graba tu pantalla completa o ventanas específicas con audio
- 🎤 **Transcripción automática**: Usa Whisper para transcribir automáticamente el audio
- 💾 **Guardado de archivos**: Guarda videos (.webm) y transcripciones (.txt)
- 🖥️ **Aplicación de escritorio**: Funciona como app nativa en Windows, Mac y Linux
- 🌍 **Múltiples idiomas**: Soporte para español, inglés, francés, alemán, italiano y portugués
- ⚡ **Modelos configurables**: Elige entre diferentes modelos de Whisper según tu necesidad (velocidad vs calidad)

## 📋 Requisitos Previos

### Gestor de Paquetes

Este proyecto usa **pnpm** como gestor de paquetes. Si no lo tienes instalado:

```bash
npm install -g pnpm
```

O visita [pnpm.io/installation](https://pnpm.io/installation) para más opciones de instalación.

### Herramientas Necesarias

1. **ffmpeg**: Para extraer audio del video
   - **Windows**: Descarga desde [ffmpeg.org](https://ffmpeg.org/download.html) o usa [chocolatey](https://chocolatey.org/): `choco install ffmpeg`
   - **Mac**: `brew install ffmpeg`
   - **Linux**: `sudo apt install ffmpeg` (Ubuntu/Debian) o `sudo yum install ffmpeg` (Fedora)

2. **Whisper**: Para transcripción de audio
   
   **Opción A - Whisper Python (Recomendado para empezar):**
   ```bash
   pip install openai-whisper
   ```
   
   **Opción B - Whisper.cpp (Más rápido, sin Python):**
   - Descarga desde [whisper.cpp releases](https://github.com/ggerganov/whisper.cpp/releases)
   - Asegúrate de que el ejecutable esté en tu PATH

## 🚀 Instalación

1. **Clona o descarga este repositorio**

2. **Instala las dependencias**:
   ```bash
   pnpm install
   ```

3. **Verifica que las herramientas estén instaladas**:
   ```bash
   ffmpeg -version
   whisper --version  # o python -m whisper --version
   ```

## 🏃 Uso

### Modo Desarrollo

1. **Inicia la aplicación en modo desarrollo**:
   ```bash
   pnpm dev
   ```
   
   Esto iniciará React en `http://localhost:3000` y Electron automáticamente.

2. **Solo React (para desarrollo de UI)**:
   ```bash
   pnpm dev:react
   ```

### Modo Producción

1. **Construye la aplicación**:
   ```bash
   pnpm build
   ```

2. **Ejecuta la app de Electron**:
   ```bash
   pnpm start
   ```

3. **Empaqueta para distribución**:
   ```bash
   pnpm build:electron
   ```

## 📖 Guía de Uso

1. **Iniciar grabación**:
   - Haz clic en "🎬 Iniciar Grabación"
   - Selecciona la pantalla o ventana que deseas grabar
   - Acepta compartir audio si se solicita

2. **Controlar la grabación**:
   - ⏸ **Pausar**: Detiene temporalmente la grabación
   - ▶ **Reanudar**: Continúa la grabación
   - ⏹ **Detener**: Finaliza la grabación

3. **Guardar video**:
   - Después de detener, haz clic en "💾 Guardar Video"
   - Elige la ubicación donde guardar el archivo

4. **Transcribir**:
   - Selecciona el modelo de Whisper (tiny/base/small/medium/large)
   - Selecciona el idioma del audio
   - Haz clic en "🎤 Transcribir Audio"
   - Espera a que se procese (extracción de audio + transcripción)

5. **Guardar transcripción**:
   - Una vez completada, haz clic en "💾 Guardar como .txt"

## 🎛️ Modelos de Whisper

- **tiny**: Más rápido, menor calidad
- **base**: Balance velocidad/calidad (recomendado)
- **small**: Buena calidad
- **medium**: Muy buena calidad
- **large**: Mejor calidad, más lento

## 🔧 Configuración Avanzada

### Personalizar rutas de guardado

Por defecto, los archivos se guardan en:
- **Windows**: `C:\Users\[Usuario]\Documents\MeetingRecordings`
- **Mac/Linux**: `~/Documents/MeetingRecordings`

Puedes cambiar esto modificando `electron/main.js` en la función `get-default-path`.

### Integrar Whisper.cpp directamente

Para empaquetar Whisper.cpp con la aplicación:

1. Descarga los binarios de [whisper.cpp releases](https://github.com/ggerganov/whisper.cpp/releases)
2. Colócalos en `electron/bin/whisper/`
3. Modifica `electron/main.js` para usar la ruta relativa

## 📁 Estructura del Proyecto

```
meeting-tool/
├── electron/
│   ├── main.js          # Proceso principal de Electron
│   └── preload.js       # Script de preload para IPC seguro
├── public/
│   └── index.html       # HTML principal
├── src/
│   ├── components/      # Componentes React
│   │   ├── RecordingPanel.js
│   │   └── TranscriptionDisplay.js
│   ├── hooks/           # Custom hooks
│   │   └── useScreenRecording.js
│   ├── App.js           # Componente principal
│   └── index.js         # Punto de entrada
├── package.json
└── README.md
```

## 🐛 Solución de Problemas

### "ffmpeg no está instalado"
- Instala ffmpeg siguiendo las instrucciones en [Requisitos Previos](#requisitos-previos)
- Asegúrate de que esté en tu PATH

### "Whisper no está instalado"
- Instala Whisper usando `pip install openai-whisper`
- O descarga whisper.cpp y agrégalo a tu PATH

### La grabación no inicia
- Asegúrate de dar permisos de pantalla/audio al navegador
- En Windows/Mac, verifica los permisos del sistema

### La transcripción es lenta
- Usa un modelo más pequeño (tiny o base)
- Asegúrate de tener suficiente RAM disponible

### Error al guardar archivos
- Verifica los permisos de escritura en la carpeta destino
- Asegúrate de tener suficiente espacio en disco

### "Electron failed to install correctly"
Este error es común con pnpm. Solución:

```bash
pnpm rebuild electron
pnpm exec electron-builder install-app-deps
```

Si el problema persiste, consulta [INSTALACION.md](./INSTALACION.md) para más soluciones detalladas.

## 🛠️ Tecnologías Utilizadas

- **React 18**: Interfaz de usuario
- **Electron 28**: Framework de aplicaciones de escritorio
- **MediaRecorder API**: Grabación de pantalla y audio
- **ffmpeg**: Extracción y procesamiento de audio
- **Whisper**: Transcripción automática de voz a texto

## 📝 Notas

- Los videos se guardan en formato `.webm` por defecto (compatible con MediaRecorder)
- El audio se extrae a formato WAV 16kHz mono (ideal para Whisper)
- La transcripción se guarda en formato de texto plano (.txt)

## 🚧 Mejoras Futuras

- [ ] Transcripción en tiempo real
- [ ] Resumen automático de reuniones
- [ ] Exportar a formato .docx o .pdf
- [ ] Integración con Google Drive
- [ ] Envío por email
- [ ] Interfaz para múltiples idiomas de la UI

## 📄 Licencia

MIT

## 🤝 Contribuciones

Las contribuciones son bienvenidas. Por favor:

1. Fork el proyecto
2. Crea una rama para tu feature (`git checkout -b feature/AmazingFeature`)
3. Commit tus cambios (`git commit -m 'Add some AmazingFeature'`)
4. Push a la rama (`git push origin feature/AmazingFeature`)
5. Abre un Pull Request

---

¡Disfruta grabando y transcribiendo tus reuniones! 🎉

