const { contextBridge, ipcRenderer } = require('electron');

console.log('[PRELOAD] Preload script cargado');

// Verificar que contextBridge esté disponible
if (!contextBridge || !ipcRenderer) {
  console.error('[PRELOAD] ERROR: contextBridge o ipcRenderer no están disponibles');
}

// Exponer APIs seguras al proceso de renderizado
try {
  contextBridge.exposeInMainWorld('electronAPI', {
  // Guardar archivo de video
  saveVideo: (buffer, filename, saveFolder) => 
    ipcRenderer.invoke('save-video', buffer, filename, saveFolder),

  // Guardar archivo de texto
  saveText: (text, filename) => 
    ipcRenderer.invoke('save-text', text, filename),

  // Obtener ruta por defecto
  getDefaultPath: () => 
    ipcRenderer.invoke('get-default-path'),

  // Extraer audio del video
  extractAudio: (videoPath) => 
    ipcRenderer.invoke('extract-audio', videoPath),

  // Transcribir audio
  transcribeAudio: (audioPath, options) => 
    ipcRenderer.invoke('transcribe-audio', audioPath, options),

  // Transcribir audio con diarización (Whisper + pyannote.audio)
  transcribeWithDiarization: (audioPath, options) => 
    ipcRenderer.invoke('transcribe-with-diarization', audioPath, options),

  // Detectar idioma del audio
  detectLanguage: (audioPath) => 
    ipcRenderer.invoke('detect-language', audioPath),

  // Verificar herramientas disponibles
  checkTools: () => 
    ipcRenderer.invoke('check-tools'),

  // Instalar herramienta
  installTool: (toolName) =>
    ipcRenderer.invoke('install-tool', toolName),

  // Seleccionar carpeta de destino
  selectSaveFolder: () => 
    ipcRenderer.invoke('select-save-folder'),

  // Obtener fuentes de captura de pantalla usando desktopCapturer
  getDesktopSources: (options) =>
    ipcRenderer.invoke('get-desktop-sources', options),

  // Seleccionar archivo de video para transcribir
  selectVideoFile: () =>
    ipcRenderer.invoke('select-video-file'),

  // Leer contenido de un archivo de texto
  readTextFile: (filePath) =>
    ipcRenderer.invoke('read-text-file', filePath)
  });

  console.log('[PRELOAD] ✓ electronAPI expuesto correctamente en window');
} catch (error) {
  console.error('[PRELOAD] ERROR al exponer electronAPI:', error);
}

