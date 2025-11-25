const { app, BrowserWindow, ipcMain, dialog, desktopCapturer } = require('electron');
const path = require('path');
const fs = require('fs').promises;
const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);

let mainWindow;

function createWindow() {
  const preloadPath = path.join(__dirname, 'preload.js');
  console.log('[ELECTRON] Preload path:', preloadPath);
  
  // Verificar que el archivo existe
  const fsSync = require('fs');
  if (!fsSync.existsSync(preloadPath)) {
    console.error('[ELECTRON] ERROR: Preload file no existe en:', preloadPath);
  } else {
    console.log('[ELECTRON] ✓ Preload file existe');
  }

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: preloadPath,
      // En desarrollo, deshabilitar webSecurity para permitir getDisplayMedia
      // Esto es necesario porque getDisplayMedia requiere un origen seguro
      webSecurity: false,
      enableRemoteModule: false,
      allowRunningInsecureContent: true,
      // Habilitar características experimentales para mejor soporte de captura
      experimentalFeatures: true
    }
  });

  // Listener para cuando el preload se carga
  mainWindow.webContents.on('did-finish-load', () => {
    console.log('[ELECTRON] Contenido de la página cargado');
    
    // Verificar que electronAPI esté disponible ejecutando código en el contexto de la página
    mainWindow.webContents.executeJavaScript(`
      if (typeof window.electronAPI !== 'undefined') {
        console.log('[PAGE] ✓ window.electronAPI está disponible');
      } else {
        console.error('[PAGE] ✗ window.electronAPI NO está disponible');
      }
    `).catch(err => console.error('[ELECTRON] Error al ejecutar código en la página:', err));
  });
  
  // Solicitar permisos de medios - Permitir todos los permisos de captura
  mainWindow.webContents.session.setPermissionRequestHandler((webContents, permission, callback, details) => {
    console.log('[ELECTRON] Solicitud de permiso:', permission, details);
    
    // Permitir todos los permisos relacionados con captura de pantalla y audio
    const allowedPermissions = [
      'desktopCapture', 
      'audioCapture', 
      'microphone', 
      'display-capture', 
      'audio-capture',
      'media',
      'notifications',
      'camera',
      'fullscreen'
    ];
    
    // Permitir si está en la lista o si es una solicitud desde localhost
    if (allowedPermissions.includes(permission) || 
        (details.requestingUrl && (details.requestingUrl.includes('localhost') || details.requestingUrl.includes('127.0.0.1')))) {
      console.log('[ELECTRON] ✓ Permiso otorgado:', permission);
      callback(true); // Permitir el permiso
    } else {
      console.log('[ELECTRON] ✗ Permiso denegado:', permission);
      callback(false); // Denegar otros permisos
    }
  });
  
  // Permitir captura de pantalla explícitamente - Permitir siempre para localhost
  mainWindow.webContents.session.setPermissionCheckHandler((webContents, permission, requestingOrigin, details) => {
    const allowedPermissions = [
      'desktopCapture', 
      'audioCapture', 
      'microphone', 
      'display-capture', 
      'audio-capture',
      'media',
      'camera'
    ];
    
    // Permitir si está en la lista o si es desde localhost
    if (allowedPermissions.includes(permission) || 
        (requestingOrigin && (requestingOrigin.includes('localhost') || requestingOrigin.includes('127.0.0.1')))) {
      console.log('[ELECTRON] Verificación de permiso permitida:', permission);
      return true;
    }
    
    return false;
  });

  // En desarrollo, carga desde localhost
  // Esperar a que React esté listo antes de cargar
  if (process.env.NODE_ENV === 'development' || !process.env.NODE_ENV) {
    // Esperar a que React esté corriendo
    mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
      if (errorCode === -102 || errorCode === -105) {
        // Connection refused - React aún no está listo
        console.log('[ELECTRON] Esperando a que React esté listo...');
        setTimeout(() => {
          mainWindow.loadURL('http://localhost:3000');
        }, 1000);
      }
    });
    
    // Cargar la URL
    mainWindow.loadURL('http://localhost:3000').catch(err => {
      console.error('[ELECTRON] Error al cargar URL:', err);
      // Reintentar después de un segundo
      setTimeout(() => {
        mainWindow.loadURL('http://localhost:3000');
      }, 1000);
    });
    
    mainWindow.webContents.openDevTools();
    
    // Verificar después de cargar que el preload funcionó
    mainWindow.webContents.on('dom-ready', () => {
      console.log('[ELECTRON] DOM listo, verificando preload...');
      mainWindow.webContents.executeJavaScript(`
        console.log('[PAGE] window.electronAPI:', typeof window.electronAPI !== 'undefined' ? '✓ Disponible' : '✗ No disponible');
        if (typeof window.electronAPI === 'undefined') {
          console.error('[PAGE] El preload script no se cargó. Esto puede ser un problema de seguridad.');
        }
      `);
    });
  } else {
    // En producción, carga desde build
    mainWindow.loadFile(path.join(__dirname, '../build/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// IPC Handlers

// Guardar archivo de video
ipcMain.handle('save-video', async (event, buffer, filename, saveFolder) => {
  try {
    let targetFolder;
    
    console.log('[ELECTRON] save-video llamado con:');
    console.log('  - filename:', filename);
    console.log('  - saveFolder:', saveFolder);
    console.log('  - buffer size:', buffer ? buffer.length : 'null');
    
    // Si se proporciona una carpeta predefinida, usarla
    if (saveFolder && saveFolder.trim() !== '') {
      targetFolder = saveFolder.trim();
      console.log('[ELECTRON] ✓ Usando carpeta seleccionada:', targetFolder);
    } else {
      // Si no, usar la carpeta por defecto
      const documentsPath = app.getPath('documents');
      targetFolder = path.join(documentsPath, 'MeetingRecordings');
      console.log('[ELECTRON] Usando carpeta por defecto:', targetFolder);
    }
    
    // Crear carpeta si no existe
    try {
      await fs.mkdir(targetFolder, { recursive: true });
      console.log('[ELECTRON] ✓ Carpeta creada/verificada:', targetFolder);
    } catch (mkdirError) {
      // La carpeta ya existe o no se pudo crear
      console.log('[ELECTRON] Carpeta de grabaciones:', mkdirError.message);
    }
    
    // Usar el nombre de archivo proporcionado o generar uno con timestamp
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').replace('T', '_').split('.')[0];
    const finalFilename = filename || `recording-${timestamp}.mp4`;
    const finalPath = path.join(targetFolder, finalFilename);
    
    // Crear nombre único para el archivo temporal WebM
    const tempWebmPath = path.join(targetFolder, `temp-${timestamp}.webm`);
    
    // Convertir el buffer recibido (puede ser Array, Uint8Array, o Buffer) a Buffer de Node.js
    let nodeBuffer;
    if (Buffer.isBuffer(buffer)) {
      // Ya es un Buffer
      nodeBuffer = buffer;
    } else if (buffer instanceof Uint8Array) {
      // Es un Uint8Array (viene del renderer)
      nodeBuffer = Buffer.from(buffer);
    } else if (Array.isArray(buffer)) {
      // Es un array regular
      nodeBuffer = Buffer.from(buffer);
    } else {
      // Intentar convertir de cualquier forma
      nodeBuffer = Buffer.from(buffer);
    }
    
    console.log('[ELECTRON] Escribiendo archivo temporal WebM, tamaño:', nodeBuffer.length, 'bytes');
    await fs.writeFile(tempWebmPath, nodeBuffer);
    
    // Si el archivo final debe ser MP4, convertir
    if (path.extname(finalPath).toLowerCase() === '.mp4') {
      console.log('[ELECTRON] Archivo final será MP4, iniciando conversión...');
      console.log('[ELECTRON] Convirtiendo WebM a MP4...');
      
      // Verificar si ffmpeg está disponible usando el PATH actualizado
      let systemPath = process.env.PATH;
      if (process.platform === 'win32') {
        try {
          const { stdout } = await execAsync(
            'powershell -Command "[System.Environment]::GetEnvironmentVariable(\'Path\', \'Machine\') + \';\' + [System.Environment]::GetEnvironmentVariable(\'Path\', \'User\')"',
            { timeout: 3000 }
          );
          if (stdout && stdout.trim()) {
            systemPath = stdout.trim().replace(/\r?\n/g, '');
          }
        } catch (pathError) {
          console.log('[ELECTRON] Usando PATH del proceso para ffmpeg');
        }
      }
      
      const env = process.platform === 'win32' ? { ...process.env, PATH: systemPath } : process.env;
      
      try {
        await execAsync('ffmpeg -version', { env, timeout: 3000 });
      } catch {
        // Si ffmpeg no está disponible, guardar como WebM y avisar
        const webmPath = finalPath.replace(/\.mp4$/i, '.webm');
        await fs.rename(tempWebmPath, webmPath);
        // Intentar eliminar el temporal por si acaso
        try {
          await fs.unlink(tempWebmPath);
        } catch {}
        const result = { 
          success: true, 
          path: String(webmPath),
          warning: String('Video guardado como WebM. Para convertir a MP4, instala ffmpeg.')
        };
        // Validar serialización
        try {
          return JSON.parse(JSON.stringify(result));
        } catch {
          return result;
        }
      }
      
       // Convertir WebM a MP4 usando ffmpeg con compresión agresiva para reducir tamaño
       try {
         console.log('[ELECTRON] Convirtiendo WebM a MP4 con compresión optimizada...');
         // CRF 28 = mayor compresión, menor tamaño de archivo (calidad aceptable)
         // preset fast = conversión más rápida
         // -maxrate y -bufsize limitan el bitrate máximo para evitar picos
         await execAsync(
           `ffmpeg -i "${tempWebmPath}" -c:v libx264 -preset fast -crf 28 -maxrate 1M -bufsize 2M -c:a aac -b:a 96k "${finalPath}" -y`,
           { env, timeout: 120000 } // 120 segundos de timeout para conversión
         );
        
        console.log('[ELECTRON] ✓ Video convertido a MP4 exitosamente');
        
        // Eliminar el archivo temporal WebM siempre después de la conversión
        try {
          await fs.unlink(tempWebmPath);
          console.log('[ELECTRON] Archivo temporal WebM eliminado');
        } catch (unlinkError) {
          console.warn('[ELECTRON] No se pudo eliminar el archivo temporal WebM:', unlinkError.message);
        }
        
        const result = { 
          success: true, 
          path: String(finalPath), 
          converted: true 
        };
        // Validar serialización
        try {
          return JSON.parse(JSON.stringify(result));
        } catch {
          return result;
        }
      } catch (convertError) {
        console.error('[ELECTRON] Error al convertir video:', convertError);
        // Si la conversión falla, mantener el WebM y renombrar
        const webmPath = finalPath.replace(/\.mp4$/i, '.webm');
        await fs.rename(tempWebmPath, webmPath);
        const result = { 
          success: true, 
          path: String(webmPath),
          warning: String('No se pudo convertir a MP4. Video guardado como WebM.')
        };
        // Validar serialización
        try {
          return JSON.parse(JSON.stringify(result));
        } catch {
          return result;
        }
      }
    } else {
      // Si el archivo debe ser WebM, renombrar el temporal
      await fs.rename(tempWebmPath, finalPath);
      const result = { 
        success: true, 
        path: String(finalPath) 
      };
      // Validar serialización
      try {
        return JSON.parse(JSON.stringify(result));
      } catch {
        return result;
      }
    }
  } catch (error) {
    const errorResult = { 
      success: false, 
      message: String(error?.message || 'Error desconocido al guardar video')
    };
    // Validar serialización
    try {
      return JSON.parse(JSON.stringify(errorResult));
    } catch {
      return errorResult;
    }
  }
});

// Guardar archivo de texto
ipcMain.handle('save-text', async (event, text, filename) => {
  try {
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Guardar transcripción',
      defaultPath: filename || 'transcription.txt',
      filters: [
        { name: 'Texto', extensions: ['txt'] }
      ]
    });

    if (canceled) {
      return { success: false, message: 'Operación cancelada' };
    }

    await fs.writeFile(filePath, text, 'utf-8');
    return { success: true, path: filePath };
  } catch (error) {
    return { success: false, message: error.message };
  }
});

// Obtener ruta por defecto para guardar archivos
ipcMain.handle('get-default-path', async () => {
  return path.join(app.getPath('documents'), 'MeetingRecordings');
});

// Seleccionar carpeta de destino para guardar videos
ipcMain.handle('select-save-folder', async () => {
  try {
    console.log('IPC: select-save-folder llamado');
    
    if (!mainWindow) {
      console.error('mainWindow no está disponible');
      return { success: false, message: 'Ventana principal no disponible' };
    }
    
    const defaultPath = path.join(app.getPath('documents'), 'MeetingRecordings');
    console.log('Ruta por defecto:', defaultPath);
    
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Seleccionar carpeta donde guardar los videos',
      defaultPath: defaultPath,
      properties: ['openDirectory']
    });

    console.log('Resultado del diálogo:', result);

    if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
      console.log('Usuario canceló la selección');
      return { success: false, message: 'Operación cancelada' };
    }

    const selectedPath = result.filePaths[0];
    console.log('Carpeta seleccionada:', selectedPath);

    // Crear la carpeta si no existe
    try {
      await fs.mkdir(selectedPath, { recursive: true });
      console.log('Carpeta creada/verificada:', selectedPath);
    } catch (mkdirError) {
      // La carpeta ya existe o no se pudo crear (pero está bien)
      console.log('Info sobre carpeta:', mkdirError.message);
    }

    return { success: true, path: selectedPath };
  } catch (error) {
    console.error('Error en select-save-folder:', error);
    return { success: false, message: error.message };
  }
});

// Extraer audio del video usando ffmpeg
ipcMain.handle('extract-audio', async (event, videoPath) => {
  // Asegurar que videoPath sea un string
  const videoPathStr = String(videoPath || '');
  try {
    console.log('[ELECTRON] extract-audio llamado con videoPath:', videoPath);
    
    // Verificar que el archivo de video existe
    try {
      await fs.access(videoPath);
      console.log('[ELECTRON] ✓ Archivo de video encontrado');
    } catch {
      return {
        success: false,
        message: `El archivo de video no existe: ${videoPath}`
      };
    }
    
    const audioPath = videoPath.replace(/\.[^/.]+$/, '.wav');
    console.log('[ELECTRON] Ruta de audio resultante:', audioPath);
    
    // Obtener PATH actualizado del sistema en Windows
    let systemPath = process.env.PATH;
    if (process.platform === 'win32') {
      try {
        const { stdout } = await execAsync(
          'powershell -Command "[System.Environment]::GetEnvironmentVariable(\'Path\', \'Machine\') + \';\' + [System.Environment]::GetEnvironmentVariable(\'Path\', \'User\')"',
          { timeout: 3000 }
        );
        if (stdout && stdout.trim()) {
          systemPath = stdout.trim().replace(/\r?\n/g, '');
        }
      } catch (pathError) {
        console.log('[ELECTRON] Usando PATH del proceso para ffmpeg');
      }
    }
    
    const env = process.platform === 'win32' ? { ...process.env, PATH: systemPath } : process.env;
    
    // Verificar si ffmpeg está disponible usando el PATH actualizado
    try {
      await execAsync('ffmpeg -version', { env, timeout: 3000 });
      console.log('[ELECTRON] ✓ ffmpeg encontrado');
    } catch {
      return {
        success: false,
        message: 'ffmpeg no está instalado. Por favor instálalo desde https://ffmpeg.org/'
      };
    }

    // Extraer audio a formato WAV 16kHz mono (ideal para Whisper)
    console.log('[ELECTRON] Extrayendo audio del video...');
    await execAsync(
      `ffmpeg -i "${videoPath}" -ac 1 -ar 16000 "${audioPath}" -y`,
      { env, timeout: 60000 } // 60 segundos de timeout
    );
    
    console.log('[ELECTRON] ✓ Audio extraído exitosamente a:', audioPath);

    // Asegurar que audioPath sea un string serializable
    const result = { 
      success: true, 
      audioPath: String(audioPath || '')
    };
    
    // Validar serialización antes de retornar
    try {
      const serialized = JSON.stringify(result);
      return JSON.parse(serialized);
    } catch (e) {
      console.error('[ELECTRON] Error al serializar resultado de extract-audio:', e);
      return {
        success: true,
        audioPath: String(audioPath || '')
      };
    }
  } catch (error) {
    console.error('[ELECTRON] Error al extraer audio:', error);
    
    // Asegurar que todos los valores sean serializables
    let errorMessage = 'Error desconocido al extraer audio';
    let errorDetails = null;
    
    try {
      if (error && typeof error === 'object') {
        errorMessage = String(error.message || errorMessage);
        if (error.stderr) {
          errorDetails = typeof error.stderr === 'string' ? error.stderr : String(error.stderr || '');
          // Limitar tamaño
          if (errorDetails.length > 5000) {
            errorDetails = errorDetails.substring(0, 5000) + '... [truncado]';
          }
        } else if (error.stdout) {
          errorDetails = typeof error.stdout === 'string' ? error.stdout : String(error.stdout || '');
          if (errorDetails.length > 5000) {
            errorDetails = errorDetails.substring(0, 5000) + '... [truncado]';
          }
        }
      } else if (error) {
        errorMessage = String(error);
      }
    } catch (parseError) {
      console.error('[ELECTRON] Error al parsear objeto de error:', parseError);
    }
    
    const errorResult = { 
      success: false, 
      message: String(errorMessage),
      details: errorDetails ? String(errorDetails) : null
    };
    
    // Validar serialización antes de retornar
    try {
      const serialized = JSON.stringify(errorResult);
      return JSON.parse(serialized);
    } catch (e) {
      console.error('[ELECTRON] Error al serializar error en extract-audio:', e);
      return {
        success: false,
        message: String(errorMessage),
        details: null
      };
    }
  }
});

// Detectar idioma del audio usando Whisper
ipcMain.handle('detect-language', async (event, audioPath) => {
  try {
    console.log('[ELECTRON] detect-language llamado con audioPath:', audioPath);
    
    // Verificar que el archivo de audio existe
    try {
      await fs.access(audioPath);
      console.log('[ELECTRON] ✓ Archivo de audio encontrado para detección de idioma');
    } catch {
      return {
        success: false,
        message: `El archivo de audio no existe: ${audioPath}`
      };
    }
    
    // Obtener PATH actualizado del sistema en Windows
    let systemPath = process.env.PATH;
    if (process.platform === 'win32') {
      try {
        const { stdout } = await execAsync(
          'powershell -Command "[System.Environment]::GetEnvironmentVariable(\'Path\', \'Machine\') + \';\' + [System.Environment]::GetEnvironmentVariable(\'Path\', \'User\')"',
          { timeout: 3000 }
        );
        if (stdout && stdout.trim()) {
          systemPath = stdout.trim().replace(/\r?\n/g, '');
        }
      } catch (pathError) {
        console.log('[ELECTRON] Usando PATH del proceso para Whisper');
      }
    }
    
    const env = process.platform === 'win32' ? { ...process.env, PATH: systemPath } : process.env;

    // Verificar si whisper está disponible
    let whisperCommand = 'python -m whisper';
    const pythonCheckCommand = process.platform === 'win32' 
      ? 'python -c "import whisper; print(1)"'
      : "python -c 'import whisper; print(1)'";
    
    try {
      const { stdout, stderr } = await execAsync(pythonCheckCommand, { env, timeout: 5000 });
      if (stderr && (stderr.includes('ModuleNotFoundError') || stderr.includes('ImportError'))) {
        throw new Error('Whisper no disponible');
      }
      console.log('[ELECTRON] ✓ Whisper encontrado (Python) para detección de idioma');
    } catch (pythonError) {
      return {
        success: false,
        message: 'Whisper no está instalado. Por favor instálalo ejecutando: pip install openai-whisper'
      };
    }

    // Detectar idioma usando Python directamente (más confiable)
    console.log('[ELECTRON] Detectando idioma del audio...');
    const detectCommand = process.platform === 'win32'
      ? `python -c "import whisper; model = whisper.load_model('tiny'); result = model.transcribe(r'${audioPath.replace(/\\/g, '\\\\')}', task='transcribe', language=None, verbose=False); print(result['language'])"`
      : `python -c "import whisper; model = whisper.load_model('tiny'); result = model.transcribe('${audioPath}', task='transcribe', language=None, verbose=False); print(result['language'])"`;
    
    try {
      const { stdout, stderr } = await execAsync(detectCommand, { env, timeout: 120000 }); // 2 minutos de timeout
      
      if (stderr && stderr.includes('Error')) {
        throw new Error(stderr);
      }
      
      // Extraer solo el código de idioma (puede venir con espacios o texto adicional)
      let detectedLanguage = stdout.trim().toLowerCase();
      
      // Limpiar cualquier texto adicional (warnings, mensajes, etc.)
      const lines = detectedLanguage.split(/\r?\n/).filter(line => line.trim());
      detectedLanguage = lines[lines.length - 1].trim();
      
      // Remover cualquier prefijo como "detected language:", "language:", etc.
      detectedLanguage = detectedLanguage.replace(/^.*?(?:detected|language|lang)[:\s]*/i, '');
      detectedLanguage = detectedLanguage.replace(/[:\s].*$/, '');
      detectedLanguage = detectedLanguage.trim();
      
      console.log('[ELECTRON] ✓ Idioma crudo detectado:', detectedLanguage);
      
      // Mapear códigos de idioma de Whisper a códigos ISO más comunes
      const languageMap = {
        'en': 'en', 'english': 'en',
        'es': 'es', 'spanish': 'es',
        'fr': 'fr', 'french': 'fr',
        'de': 'de', 'german': 'de',
        'it': 'it', 'italian': 'it',
        'pt': 'pt', 'portuguese': 'pt',
        'ja': 'ja', 'japanese': 'ja',
        'zh': 'zh', 'chinese': 'zh',
        'ko': 'ko', 'korean': 'ko',
        'ru': 'ru', 'russian': 'ru'
      };
      
      // Normalizar el código de idioma
      let normalizedLanguage = languageMap[detectedLanguage];
      if (!normalizedLanguage && detectedLanguage.length > 2) {
        // Si no está en el mapa y tiene más de 2 letras, intentar extraer solo las primeras 2
        normalizedLanguage = detectedLanguage.substring(0, 2);
      } else if (!normalizedLanguage) {
        normalizedLanguage = detectedLanguage;
      }
      
      // Asegurar que sea un código de 2 letras válido
      if (!normalizedLanguage || normalizedLanguage.length !== 2 || !/^[a-z]{2}$/.test(normalizedLanguage)) {
        console.warn('[ELECTRON] Código de idioma inválido después de normalización:', normalizedLanguage);
        return {
          success: false,
          message: `No se pudo determinar un código de idioma válido a partir de: ${detectedLanguage}`
        };
      }
      
      console.log('[ELECTRON] ✓ Idioma normalizado:', normalizedLanguage, '(original:', detectedLanguage, ')');
      
      // Asegurar que todos los valores sean strings serializables
      const result = {
        success: true,
        language: String(normalizedLanguage),
        detectedLanguage: String(detectedLanguage || normalizedLanguage)
      };
      
      // Forzar serialización/deserialización para asegurar que sea completamente clonable por IPC
      try {
        const serialized = JSON.stringify(result);
        const validated = JSON.parse(serialized);
        console.log('[ELECTRON] ✓ Resultado de detect-language validado como serializable');
        return validated;
      } catch (e) {
        console.error('[ELECTRON] Error al serializar resultado de detect-language:', e);
        // Si falla, retornar objeto mínimo pero seguro
        return {
          success: true,
          language: String(normalizedLanguage),
          detectedLanguage: String(normalizedLanguage)
        };
      }
    } catch (error) {
      console.error('[ELECTRON] Error al detectar idioma:', error);
      
      // Asegurar serialización
      let errorMessage = 'Error al detectar el idioma del audio';
      let errorDetails = null;
      
      try {
        if (error && typeof error === 'object') {
          errorMessage = String(error.message || errorMessage);
          if (error.stderr) {
            const stderrStr = typeof error.stderr === 'string' ? error.stderr : String(error.stderr || '');
            errorDetails = stderrStr.length > 5000 ? stderrStr.substring(0, 5000) + '... [truncado]' : stderrStr;
          } else if (error.stdout) {
            const stdoutStr = typeof error.stdout === 'string' ? error.stdout : String(error.stdout || '');
            errorDetails = stdoutStr.length > 5000 ? stdoutStr.substring(0, 5000) + '... [truncado]' : stdoutStr;
          }
        } else if (error) {
          errorMessage = String(error);
        }
      } catch (parseError) {
        console.error('[ELECTRON] Error al parsear objeto de error:', parseError);
      }
      
      const errorResult = {
        success: false,
        message: String(errorMessage),
        details: errorDetails ? String(errorDetails) : null
      };
      
      // Validar serialización antes de retornar
      try {
        const serialized = JSON.stringify(errorResult);
        return JSON.parse(serialized);
      } catch (e) {
        console.error('[ELECTRON] Error al serializar error en detect-language:', e);
        return {
          success: false,
          message: String(errorMessage),
          details: null
        };
      }
    }
  } catch (error) {
    console.error('[ELECTRON] Error en detect-language:', error);
    
    let errorMessage = 'Error desconocido al detectar idioma';
    try {
      if (error && typeof error === 'object') {
        errorMessage = String(error.message || errorMessage);
      } else if (error) {
        errorMessage = String(error);
      }
    } catch (parseError) {
      console.error('[ELECTRON] Error al parsear objeto de error:', parseError);
    }
    
    // Asegurar que details sea serializable
    let errorDetails = null;
    try {
      if (error && typeof error === 'object') {
        if (error.stderr) {
          const stderrStr = typeof error.stderr === 'string' ? error.stderr : String(error.stderr || '');
          errorDetails = stderrStr.length > 5000 ? stderrStr.substring(0, 5000) + '... [truncado]' : stderrStr;
        } else if (error.stdout) {
          const stdoutStr = typeof error.stdout === 'string' ? error.stdout : String(error.stdout || '');
          errorDetails = stdoutStr.length > 5000 ? stdoutStr.substring(0, 5000) + '... [truncado]' : stdoutStr;
        }
      }
    } catch (parseError) {
      console.error('[ELECTRON] Error al parsear detalles del error:', parseError);
    }
    
    const errorResult = {
      success: false,
      message: String(errorMessage),
      details: errorDetails ? String(errorDetails) : null
    };
    
    // Validar serialización antes de retornar
    try {
      const serialized = JSON.stringify(errorResult);
      return JSON.parse(serialized);
    } catch (e) {
      console.error('[ELECTRON] Error al serializar error en detect-language (catch externo):', e);
      return {
        success: false,
        message: String(errorMessage),
        details: null
      };
    }
  }
});

// Función auxiliar para obtener la duración de un archivo de audio/video usando ffprobe
async function getAudioDuration(audioPath, env) {
  try {
    // Usar ffprobe para obtener la duración del archivo
    const ffprobeCommand = `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${audioPath}"`;
    const { stdout } = await execAsync(ffprobeCommand, { env, timeout: 10000 });
    
    const duration = parseFloat(stdout.trim());
    if (isNaN(duration) || duration <= 0) {
      console.warn('[ELECTRON] No se pudo obtener duración del audio, usando timeout por defecto');
      return null;
    }
    
    console.log('[ELECTRON] Duración del audio detectada:', duration, 'segundos (', (duration / 60).toFixed(1), 'minutos)');
    return duration;
  } catch (error) {
    console.warn('[ELECTRON] Error al obtener duración del audio:', error.message);
    return null;
  }
}

// Función auxiliar para calcular el timeout de transcripción basado en duración y modelo
function calculateTranscriptionTimeout(durationSeconds, model) {
  // Multiplicadores aproximados para cada modelo (tiempo de procesamiento relativo a duración del audio)
  const modelMultipliers = {
    'tiny': 0.5,      // Muy rápido: 0.5x la duración
    'base': 1.0,      // Rápido: 1x la duración
    'small': 1.5,     // Medio: 1.5x la duración
    'medium': 2.5,    // Lento: 2.5x la duración
    'large': 4.0      // Muy lento: 4x la duración
  };
  
  const multiplier = modelMultipliers[model] || modelMultipliers['base'];
  
  // Calcular tiempo base: duración * multiplicador del modelo
  const baseTime = durationSeconds * multiplier;
  
  // Agregar margen de seguridad del 50% para variaciones y overhead
  const safetyMargin = baseTime * 0.5;
  
  // Tiempo mínimo: 5 minutos (300 segundos) para transcripciones cortas
  const minTimeout = 300000; // 5 minutos en ms
  
  // Tiempo máximo razonable: 12 horas (43200 segundos) para evitar timeouts extremos
  const maxTimeout = 43200000; // 12 horas en ms
  
  const calculatedTimeout = (baseTime + safetyMargin) * 1000; // Convertir a milisegundos
  const finalTimeout = Math.max(minTimeout, Math.min(calculatedTimeout, maxTimeout));
  
  // Redondear a entero (Node.js requiere entero sin signo para timeout)
  const roundedTimeout = Math.round(finalTimeout);
  
  // Asegurar que no exceda el máximo seguro (2^31 - 1 = 2147483647 ms ≈ 24 días)
  const MAX_SAFE_TIMEOUT = 2147483647; // Máximo entero seguro de 32 bits
  const safeTimeout = roundedTimeout > MAX_SAFE_TIMEOUT ? MAX_SAFE_TIMEOUT : roundedTimeout;
  
  console.log('[ELECTRON] Timeout calculado:', (safeTimeout / 1000 / 60).toFixed(1), 'minutos');
  
  return safeTimeout;
}

// Transcribir audio usando Whisper
ipcMain.handle('transcribe-audio', async (event, audioPath, options = {}) => {
  try {
    console.log('[ELECTRON] transcribe-audio llamado con audioPath:', audioPath);
    console.log('[ELECTRON] Opciones:', options);
    
    // Verificar que el archivo de audio existe
    try {
      await fs.access(audioPath);
      console.log('[ELECTRON] ✓ Archivo de audio encontrado');
    } catch {
      return {
        success: false,
        message: `El archivo de audio no existe: ${audioPath}`
      };
    }
    
    const {
      model = 'base',
      language = 'es',
      autoDetectLanguage = false
    } = options;

    // Obtener PATH actualizado del sistema en Windows
    let systemPath = process.env.PATH;
    if (process.platform === 'win32') {
      try {
        const { stdout } = await execAsync(
          'powershell -Command "[System.Environment]::GetEnvironmentVariable(\'Path\', \'Machine\') + \';\' + [System.Environment]::GetEnvironmentVariable(\'Path\', \'User\')"',
          { timeout: 3000 }
        );
        if (stdout && stdout.trim()) {
          systemPath = stdout.trim().replace(/\r?\n/g, '');
        }
      } catch (pathError) {
        console.log('[ELECTRON] Usando PATH del proceso para Whisper');
      }
    }
    
    const env = process.platform === 'win32' ? { ...process.env, PATH: systemPath } : process.env;

    // Verificar si whisper está disponible usando Python (método más confiable)
    let whisperCommand = 'python -m whisper';
    const pythonCheckCommand = process.platform === 'win32' 
      ? 'python -c "import whisper; print(1)"'
      : "python -c 'import whisper; print(1)'";
    
    try {
      const { stdout, stderr } = await execAsync(pythonCheckCommand, { env, timeout: 5000 });
      if (stderr && (stderr.includes('ModuleNotFoundError') || stderr.includes('ImportError'))) {
        throw new Error('Whisper no disponible');
      }
      console.log('[ELECTRON] ✓ Whisper encontrado (Python)');
    } catch (pythonError) {
      console.log('[ELECTRON] Whisper no encontrado con Python, intentando método directo...');
      // Intentar con 'whisper' directo como fallback
      whisperCommand = 'whisper';
      try {
        const { stdout } = await execAsync('whisper --help', { env, timeout: 5000 });
        if (!stdout || (!stdout.includes('whisper') && !stdout.includes('Usage:'))) {
          throw new Error('Whisper no disponible');
        }
        console.log('[ELECTRON] ✓ Whisper encontrado (directo)');
      } catch (whisperError) {
        return {
          success: false,
          message: 'Whisper no está instalado. Por favor instálalo ejecutando: pip install openai-whisper'
        };
      }
    }

    // Si se solicita detección automática, detectar el idioma primero
    let finalLanguage = language;
    let detectedLanguage = null;
    
    if (autoDetectLanguage) {
      console.log('[ELECTRON] Detección automática de idioma habilitada...');
      
      try {
        console.log('[ELECTRON] Detectando idioma del audio...');
        const detectCommand = process.platform === 'win32'
          ? `python -c "import whisper; model = whisper.load_model('tiny'); result = model.transcribe(r'${audioPath.replace(/\\/g, '\\\\')}', task='transcribe', language=None, verbose=False); print(result['language'])"`
          : `python -c "import whisper; model = whisper.load_model('tiny'); result = model.transcribe('${audioPath}', task='transcribe', language=None, verbose=False); print(result['language'])"`;
        
        const { stdout, stderr } = await execAsync(detectCommand, { env, timeout: 120000 });
        
        console.log('[ELECTRON] Salida de detección de idioma - stdout:', JSON.stringify(stdout));
        console.log('[ELECTRON] Salida de detección de idioma - stderr:', JSON.stringify(stderr));
        
        if (stdout && stdout.trim()) {
          // Limpiar la salida: puede tener líneas adicionales, warnings, etc.
          const lines = stdout.trim().split(/\r?\n/).filter(line => line.trim());
          
          // Buscar la línea que contiene solo el código de idioma (generalmente es la última línea válida)
          // El comando Python debería imprimir solo el código (ej: "english" o "en")
          let rawLanguage = lines[lines.length - 1].trim().toLowerCase();
          
          // Limpiar cualquier texto adicional que pueda venir antes o después del código
          // Remover prefijos comunes como "detected language:", "language:", etc.
          rawLanguage = rawLanguage.replace(/^.*?(?:detected\s+)?language[:\s]*/i, '');
          rawLanguage = rawLanguage.replace(/[:\s].*$/, '');
          rawLanguage = rawLanguage.trim();
          
          // Si aún tiene espacios o caracteres especiales, extraer solo palabras
          if (rawLanguage.includes(' ')) {
            const words = rawLanguage.split(/\s+/);
            rawLanguage = words[words.length - 1]; // Tomar la última palabra
          }
          
          detectedLanguage = rawLanguage;
          console.log('[ELECTRON] Idioma crudo extraído:', detectedLanguage);
          
          // Mapear códigos de idioma de Whisper a códigos ISO estándar
          const languageMap = {
            'en': 'en', 'english': 'en',
            'es': 'es', 'spanish': 'es', 'castilian': 'es',
            'fr': 'fr', 'french': 'fr',
            'de': 'de', 'german': 'de',
            'it': 'it', 'italian': 'it',
            'pt': 'pt', 'portuguese': 'pt',
            'ja': 'ja', 'japanese': 'ja',
            'zh': 'zh', 'chinese': 'zh',
            'ko': 'ko', 'korean': 'ko',
            'ru': 'ru', 'russian': 'ru'
          };
          
          // Limpiar el código detectado
          const cleanDetected = detectedLanguage.trim().toLowerCase();
          finalLanguage = languageMap[cleanDetected] || cleanDetected;
          
          // Asegurar que finalLanguage sea un código ISO válido de 2 letras
          // Si el mapeo no funcionó y el código tiene más de 2 letras, usar solo las primeras 2
          if (finalLanguage && finalLanguage.length > 2 && !languageMap[finalLanguage]) {
            // Intentar extraer solo las primeras 2 letras como fallback
            finalLanguage = cleanDetected.substring(0, 2);
            console.log('[ELECTRON] Idioma mapeado a código de 2 letras:', finalLanguage);
          }
          
          // Validar que el código final sea válido (solo letras, máximo 2 caracteres)
          if (!finalLanguage || !/^[a-z]{2}$/.test(finalLanguage)) {
            console.warn('[ELECTRON] Código de idioma inválido después de limpieza:', finalLanguage, '→ usando idioma por defecto:', language);
            finalLanguage = language;
          }
          
          console.log('[ELECTRON] ✓ Idioma detectado:', detectedLanguage, '→ usando:', finalLanguage);
        } else {
          console.warn('[ELECTRON] No se recibió salida de detección de idioma');
        }
      } catch (detectError) {
        console.warn('[ELECTRON] No se pudo detectar el idioma automáticamente, usando idioma especificado:', language);
        console.warn('[ELECTRON] Error de detección:', detectError.message);
      }
    }

    // Ejecutar transcripción - definir outputPath desde el inicio
    const outputPath = audioPath.replace(/\.[^/.]+$/, '.txt');
    console.log('[ELECTRON] Iniciando transcripción con Whisper...');
    console.log('[ELECTRON] Archivo de salida TXT:', outputPath);
    // Validar y limpiar finalLanguage antes de usarlo
    // Asegurarse de que solo contenga un código de idioma válido (2 letras)
    if (finalLanguage && typeof finalLanguage === 'string') {
      // Limpiar cualquier texto adicional que pueda haber
      finalLanguage = finalLanguage.trim().toLowerCase();
      
      // Remover cualquier prefijo/sufijo que no sea parte del código
      finalLanguage = finalLanguage.replace(/^.*?(?:detected|language|lang)[:\s]*/i, '');
      finalLanguage = finalLanguage.replace(/[:\s].*$/, '');
      finalLanguage = finalLanguage.trim();
      
      // Si tiene más de 2 letras, intentar extraer solo las primeras 2
      if (finalLanguage.length > 2) {
        // Verificar si es un nombre de idioma conocido
        const languageMap = {
          'english': 'en', 'spanish': 'es', 'french': 'fr', 'german': 'de',
          'italian': 'it', 'portuguese': 'pt', 'japanese': 'ja', 'chinese': 'zh',
          'korean': 'ko', 'russian': 'ru'
        };
        
        if (languageMap[finalLanguage]) {
          finalLanguage = languageMap[finalLanguage];
        } else {
          // Extraer solo las primeras 2 letras
          finalLanguage = finalLanguage.substring(0, 2);
        }
      }
      
      // Validar que sea un código válido (solo 2 letras)
      const validLanguageCodes = ['af', 'am', 'ar', 'as', 'az', 'ba', 'be', 'bg', 'bn', 'bo', 'br', 'bs', 'ca', 'cs', 'cy', 'da', 'de', 'el', 'en', 'es', 'et', 'eu', 'fa', 'fi', 'fo', 'fr', 'gl', 'gu', 'ha', 'haw', 'he', 'hi', 'hr', 'ht', 'hu', 'hy', 'id', 'is', 'it', 'ja', 'jw', 'ka', 'kk', 'km', 'kn', 'ko', 'la', 'lb', 'ln', 'lo', 'lt', 'lv', 'mg', 'mi', 'mk', 'ml', 'mn', 'mr', 'ms', 'mt', 'my', 'ne', 'nl', 'nn', 'no', 'oc', 'pa', 'pl', 'ps', 'pt', 'ro', 'ru', 'sa', 'sd', 'si', 'sk', 'sl', 'sn', 'so', 'sq', 'sr', 'su', 'sv', 'sw', 'ta', 'te', 'tg', 'th', 'tk', 'tl', 'tr', 'tt', 'uk', 'ur', 'uz', 'vi', 'yi', 'yo', 'yue', 'zh'];
      
      if (!validLanguageCodes.includes(finalLanguage) || finalLanguage.length !== 2) {
        console.warn('[ELECTRON] Código de idioma inválido después de limpieza:', finalLanguage, '→ usando idioma por defecto:', language);
        finalLanguage = language;
      }
    } else {
      console.warn('[ELECTRON] finalLanguage no es válido:', finalLanguage, '→ usando idioma por defecto:', language);
      finalLanguage = language;
    }
    
    console.log('[ELECTRON] Modelo:', model, '| Idioma final:', finalLanguage, autoDetectLanguage && detectedLanguage ? `(detectado: ${detectedLanguage})` : '');
    
    // Obtener la duración del audio para calcular el timeout dinámico
    console.log('[ELECTRON] Obteniendo duración del audio para calcular timeout...');
    const audioDuration = await getAudioDuration(audioPath, env);
    
    // Calcular timeout dinámico basado en duración y modelo
    let transcriptionTimeout;
    if (audioDuration && audioDuration > 0) {
      // Multiplicadores aproximados para cada modelo (tiempo de procesamiento relativo a duración del audio)
      const modelMultipliers = {
        'tiny': 0.5,      // Muy rápido: 0.5x la duración
        'base': 1.0,      // Rápido: 1x la duración
        'small': 1.5,     // Medio: 1.5x la duración
        'medium': 2.5,    // Lento: 2.5x la duración
        'large': 4.0      // Muy lento: 4x la duración
      };
      
      const multiplier = modelMultipliers[model] || modelMultipliers['base'];
      
      // Calcular tiempo base: duración * multiplicador del modelo
      const baseTimeSeconds = audioDuration * multiplier;
      
      // Agregar margen de seguridad del 50% para variaciones y overhead
      const safetyMarginSeconds = baseTimeSeconds * 0.5;
      
      // Tiempo mínimo: 5 minutos (300 segundos) para transcripciones cortas
      const minTimeoutSeconds = 300;
      
      // Tiempo máximo razonable: 12 horas (43200 segundos) para evitar timeouts extremos
      const maxTimeoutSeconds = 43200;
      
      const calculatedTimeoutSeconds = baseTimeSeconds + safetyMarginSeconds;
      const finalTimeoutSeconds = Math.max(minTimeoutSeconds, Math.min(calculatedTimeoutSeconds, maxTimeoutSeconds));
      
      transcriptionTimeout = finalTimeoutSeconds * 1000; // Convertir a milisegundos
      
      console.log('[ELECTRON] Duración del audio:', (audioDuration / 60).toFixed(1), 'minutos');
      console.log('[ELECTRON] Multiplicador del modelo', model, ':', multiplier);
      console.log('[ELECTRON] Timeout calculado:', (transcriptionTimeout / 1000 / 60).toFixed(1), 'minutos');
    } else {
      // Si no se pudo obtener la duración, usar timeout por defecto basado en modelo
      const defaultTimeouts = {
        'tiny': 600000,      // 10 minutos
        'base': 1800000,     // 30 minutos
        'small': 3600000,    // 1 hora
        'medium': 7200000,   // 2 horas
        'large': 14400000    // 4 horas
      };
      transcriptionTimeout = defaultTimeouts[model] || defaultTimeouts['base'];
      console.log('[ELECTRON] No se pudo obtener duración, usando timeout por defecto para', model, ':', (transcriptionTimeout / 1000 / 60).toFixed(0), 'minutos');
    }
    
    // Usar JSON para obtener timestamps, luego formatearemos la salida
    const jsonOutputPath = audioPath.replace(/\.[^/.]+$/, '.json');
    console.log('[ELECTRON] Archivo JSON de salida:', jsonOutputPath);
    
    // Construir el comando para generar JSON con timestamps
    const command = `${whisperCommand} "${audioPath}" --model ${model} --language ${finalLanguage} --output_format json --output_dir "${path.dirname(audioPath)}"`;
    console.log('[ELECTRON] Comando de transcripción:', command);
    
    const { stdout, stderr } = await execAsync(
      command,
      { env, timeout: transcriptionTimeout }
    );
    
    console.log('[ELECTRON] ✓ Transcripción completada');

    // Leer el archivo JSON generado
    const jsonData = await fs.readFile(jsonOutputPath, 'utf-8');
    
    // Limpiar el JSON parseado para asegurar que solo contenga datos primitivos
    let transcriptionData;
    try {
      const parsed = JSON.parse(jsonData);
      // Asegurarse de que solo extraemos valores primitivos del objeto parseado
      transcriptionData = {
        segments: parsed.segments ? parsed.segments.map(seg => ({
          start: typeof seg.start === 'number' ? seg.start : parseFloat(seg.start) || 0,
          end: typeof seg.end === 'number' ? seg.end : parseFloat(seg.end) || 0,
          text: typeof seg.text === 'string' ? seg.text : String(seg.text || '')
        })) : [],
        text: typeof parsed.text === 'string' ? parsed.text : String(parsed.text || '')
      };
    } catch (parseError) {
      console.error('[ELECTRON] Error al parsear JSON de transcripción:', parseError);
      throw new Error('Error al procesar el archivo de transcripción JSON');
    }
    
    console.log('[ELECTRON] ✓ Transcripción JSON leída, segmentos:', transcriptionData.segments?.length || 0);
    
    // Función auxiliar para formatear tiempo
    function formatTime(seconds) {
      const numSeconds = typeof seconds === 'number' ? seconds : parseFloat(seconds) || 0;
      const hours = Math.floor(numSeconds / 3600);
      const minutes = Math.floor((numSeconds % 3600) / 60);
      const secs = Math.floor(numSeconds % 60);
      const ms = Math.floor((numSeconds % 1) * 1000);
      if (hours > 0) {
        return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
      }
      return `${minutes}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
    }
    
    // Formatear transcripción con timestamps
    let transcription = '';
    if (transcriptionData.segments && Array.isArray(transcriptionData.segments) && transcriptionData.segments.length > 0) {
      for (let i = 0; i < transcriptionData.segments.length; i++) {
        const segment = transcriptionData.segments[i];
        const startTime = formatTime(segment.start);
        const endTime = formatTime(segment.end);
        const text = typeof segment.text === 'string' ? segment.text.trim() : String(segment.text || '').trim();
        
        if (text) {
          // Formato: [MM:SS.mmm - MM:SS.mmm] Texto del segmento
          transcription += `[${startTime} - ${endTime}] ${text}\n\n`;
        }
      }
      
      // Eliminar el último salto de línea extra
      transcription = transcription.trim();
    } else {
      // Fallback: usar el texto completo si no hay segmentos
      transcription = typeof transcriptionData.text === 'string' ? transcriptionData.text : String(transcriptionData.text || '');
    }
    
    // Guardar también el archivo .txt con timestamps
    await fs.writeFile(outputPath, transcription, 'utf-8');
    console.log('[ELECTRON] ✓ Archivo .txt guardado en:', outputPath);
    
    console.log('[ELECTRON] ✓ Transcripción formateada con timestamps, longitud:', transcription.length, 'caracteres');
    
    console.log('[ELECTRON] Transcripción guardada en:', outputPath);
    console.log('[ELECTRON] Retornando solo metadatos (sin contenido) para evitar problemas de clonación IPC');
    
    // Para evitar problemas de clonación con transcripciones grandes,
    // NO retornamos la transcripción aquí. El contenido se leerá después usando read-text-file
    // Convertir explícitamente todos los valores a strings para asegurar serialización
    const metadataResult = {
      success: true,
      outputPath: String(outputPath || ''),
      detectedLanguage: detectedLanguage ? String(detectedLanguage) : null,
      languageUsed: String(finalLanguage || 'es')
    };
    
    // Validar que el resultado es completamente serializable (sin transcripción)
    // Hacer validación estricta con JSON.stringify/parse para forzar serialización
    try {
      const serialized = JSON.stringify(metadataResult);
      const validated = JSON.parse(serialized);
      console.log('[ELECTRON] ✓ Metadatos validados como serializables');
      return validated;
    } catch (e) {
      console.error('[ELECTRON] Error al validar metadatos:', e);
      // Si falla, retornar un objeto mínimo garantizado como serializable
      return {
        success: true,
        outputPath: String(outputPath || ''),
        detectedLanguage: null,
        languageUsed: String(finalLanguage || 'es')
      };
    }
  } catch (error) {
    console.error('[ELECTRON] Error al transcribir audio:', error);
    
    // Asegurar que todos los valores en el error sean serializables
    // Convertir explícitamente a strings para evitar problemas de clonación
    let errorMessage = 'Error desconocido al transcribir audio';
    let errorDetails = null;
    
    try {
      if (error && typeof error === 'object') {
        if (error.message) {
          errorMessage = String(error.message || 'Error desconocido');
        }
        if (error.stderr) {
          const stderrStr = String(error.stderr || '');
          // Limitar tamaño del error también
          errorDetails = stderrStr.length > 5000 ? stderrStr.substring(0, 5000) + '... [truncado]' : stderrStr;
        } else if (error.stdout) {
          const stdoutStr = String(error.stdout || '');
          errorDetails = stdoutStr.length > 5000 ? stdoutStr.substring(0, 5000) + '... [truncado]' : stdoutStr;
        }
      } else if (error) {
        errorMessage = String(error);
      }
    } catch (parseError) {
      console.error('[ELECTRON] Error al parsear objeto de error:', parseError);
      errorMessage = 'Error al procesar el error original';
    }
    
    // Crear objeto de error completamente serializable
    const errorResult = {
      success: false,
      message: String(errorMessage || 'Error desconocido'),
      details: errorDetails ? String(errorDetails) : null
    };
    
    // Validar que el error también sea serializable
    try {
      JSON.stringify(errorResult);
    } catch (errorSerializeError) {
      console.error('[ELECTRON] Error al serializar objeto de error:', errorSerializeError);
      // Si falla, retornar un objeto mínimo
      return {
        success: false,
        message: 'Error al transcribir audio (error de serialización)',
        details: null
      };
    }
    
    return errorResult;
  }
});

// Obtener fuentes de captura de pantalla usando desktopCapturer
ipcMain.handle('get-desktop-sources', async (event, options = {}) => {
  try {
    const { types = ['window', 'screen'] } = options;
    
    const sources = await desktopCapturer.getSources({
      types: types,
      thumbnailSize: { width: 200, height: 200 }
    });

    console.log('[ELECTRON] Fuentes de captura encontradas:', sources.length);
    
    return {
      success: true,
      sources: sources.map(source => ({
        id: source.id,
        name: source.name,
        thumbnail: source.thumbnail.toDataURL()
      }))
    };
  } catch (error) {
    console.error('[ELECTRON] Error al obtener fuentes de captura:', error);
    return {
      success: false,
      message: error.message
    };
  }
});

// Verificar disponibilidad de herramientas
ipcMain.handle('check-tools', async () => {
  const results = {
    ffmpeg: false,
    whisper: false,
    pyannote: false,
    ffmpegVersion: null,
    whisperVersion: null,
    pyannoteVersion: null
  };

  // En Windows, obtener el PATH actualizado del sistema
  let systemPath = process.env.PATH;
  if (process.platform === 'win32') {
    try {
      // Obtener PATH del sistema desde el registro de Windows
      const { stdout } = await execAsync(
        'powershell -Command "[System.Environment]::GetEnvironmentVariable(\'Path\', \'Machine\') + \';\' + [System.Environment]::GetEnvironmentVariable(\'Path\', \'User\')"',
        { timeout: 3000 }
      );
      if (stdout && stdout.trim()) {
        // Limpiar el PATH: remover espacios en blanco y saltos de línea
        systemPath = stdout.trim().replace(/\r?\n/g, '');
        console.log('[ELECTRON] PATH actualizado obtenido del sistema (longitud:', systemPath.length, 'caracteres)');
      }
    } catch (pathError) {
      console.log('[ELECTRON] No se pudo obtener PATH del sistema, usando PATH del proceso:', pathError.message);
    }
  }

  // Verificar ffmpeg usando el PATH actualizado
  try {
    const env = process.platform === 'win32' ? { ...process.env, PATH: systemPath } : process.env;
    const { stdout } = await execAsync('ffmpeg -version', { timeout: 5000, env });
    if (stdout && stdout.includes('ffmpeg version')) {
      results.ffmpeg = true;
      // Extraer versión
      const versionMatch = stdout.match(/ffmpeg version ([^\s]+)/);
      if (versionMatch) {
        results.ffmpegVersion = versionMatch[1];
      }
      console.log('[ELECTRON] ✓ ffmpeg encontrado:', results.ffmpegVersion);
    }
  } catch (error) {
    console.log('[ELECTRON] ✗ ffmpeg no encontrado:', error.message);
    results.ffmpeg = false;
  }

  // Verificar Whisper usando el PATH actualizado
  try {
    // Intentar verificar con Python directamente (método más confiable)
    // Usar un enfoque más simple que evite problemas con comillas escapadas
    const pythonCheckCommand = process.platform === 'win32' 
      ? 'python -c "import whisper; print(1)"'
      : "python -c 'import whisper; print(1)'";
    
    try {
      const env = process.platform === 'win32' ? { ...process.env, PATH: systemPath } : process.env;
      const { stdout, stderr } = await execAsync(pythonCheckCommand, { timeout: 5000, env });
      // Si no hay error y hay salida (o no hay stderr con error), está instalado
      if (!stderr || (!stderr.includes('ModuleNotFoundError') && !stderr.includes('ImportError'))) {
        results.whisper = true;
        results.whisperVersion = 'instalado';
        
        // Intentar obtener la versión (opcional)
        try {
          const versionCommand = process.platform === 'win32'
            ? 'python -c "import whisper; v = getattr(whisper, \\\'__version__\\\', None); print(v if v else \\\'instalado\\\')"'
            : "python -c 'import whisper; v = getattr(whisper, \"__version__\", None); print(v if v else \"instalado\")'";
          
          const env = process.platform === 'win32' ? { ...process.env, PATH: systemPath } : process.env;
          const versionResult = await execAsync(versionCommand, { timeout: 5000, env });
          if (versionResult.stdout && versionResult.stdout.trim() && versionResult.stdout.trim() !== 'None') {
            results.whisperVersion = versionResult.stdout.trim();
          }
        } catch (versionError) {
          // Ignorar error al obtener versión
          console.log('[ELECTRON] No se pudo obtener versión de Whisper, pero está instalado');
        }
        
        console.log('[ELECTRON] ✓ Whisper encontrado (Python) - Versión:', results.whisperVersion);
      } else {
        throw new Error('Whisper no disponible');
      }
    } catch (pythonError) {
      console.log('[ELECTRON] Whisper no encontrado con Python, intentando método directo...');
      // Si Python falla, intentar con 'whisper' directo
      try {
        const env = process.platform === 'win32' ? { ...process.env, PATH: systemPath } : process.env;
        const { stdout } = await execAsync('whisper --help', { timeout: 5000, env });
        if (stdout && (stdout.includes('whisper') || stdout.includes('Usage:'))) {
          results.whisper = true;
          results.whisperVersion = 'disponible';
          console.log('[ELECTRON] ✓ Whisper encontrado (directo)');
        } else {
          results.whisper = false;
          console.log('[ELECTRON] ✗ Whisper no encontrado');
        }
      } catch (whisperError) {
        console.log('[ELECTRON] ✗ Whisper no encontrado');
        results.whisper = false;
      }
    }
  } catch (error) {
    console.log('[ELECTRON] Error verificando Whisper:', error.message);
    results.whisper = false;
  }

  // Verificar pyannote.audio 2.1.1 (versión gratuita estable)
  try {
    // Verificar con la API de pyannote 2.1.1
    const pythonCheckPyannoteCommand = process.platform === 'win32' 
      ? 'python -c "from pyannote.audio import Pipeline; print(1)"'
      : "python -c 'from pyannote.audio import Pipeline; print(1)'";
    
    try {
      const env = process.platform === 'win32' ? { ...process.env, PATH: systemPath } : process.env;
      const { stdout, stderr } = await execAsync(pythonCheckPyannoteCommand, { timeout: 10000, env });
      if (!stderr || (!stderr.includes('ModuleNotFoundError') && !stderr.includes('ImportError'))) {
        results.pyannote = true;
        results.pyannoteVersion = 'instalado';
        console.log('[ELECTRON] ✓ pyannote.audio encontrado (versión 3.1.1+)');
      } else {
        throw new Error('pyannote.audio no disponible');
      }
    } catch (pyannoteError) {
      console.log('[ELECTRON] ✗ pyannote.audio no encontrado:', pyannoteError.message);
      results.pyannote = false;
    }
  } catch (error) {
    console.log('[ELECTRON] Error verificando pyannote.audio:', error.message);
    results.pyannote = false;
  }

  console.log('[ELECTRON] Estado final de herramientas:', results);
  return results;
});

// Instalar herramienta
ipcMain.handle('install-tool', async (event, toolName) => {
  try {
    console.log(`[ELECTRON] Instalando herramienta: ${toolName}`);
    
    // Obtener PATH actualizado del sistema en Windows
    let systemPath = process.env.PATH;
    if (process.platform === 'win32') {
      try {
        const { stdout } = await execAsync(
          'powershell -Command "[System.Environment]::GetEnvironmentVariable(\'Path\', \'Machine\') + \';\' + [System.Environment]::GetEnvironmentVariable(\'Path\', \'User\')"',
          { timeout: 3000 }
        );
        if (stdout && stdout.trim()) {
          systemPath = stdout.trim().replace(/\r?\n/g, '');
        }
      } catch (pathError) {
        console.log('[ELECTRON] Usando PATH del proceso para instalación');
      }
    }
    
    const env = process.platform === 'win32' ? { ...process.env, PATH: systemPath } : process.env;
    
    let installCommand = null;
    let installMessage = '';
    
    if (toolName === 'whisper') {
      installCommand = 'pip install openai-whisper';
      installMessage = 'Instalando Whisper...';
    } else if (toolName === 'pyannote') {
      installCommand = 'pip uninstall pyannote.audio -y && pip install "pyannote.audio>=3.1.1,<4.0.0" einops librosa';
      installMessage = 'Instalando pyannote.audio 3.1.1 (compatible con torch 2.8) y dependencias...';
    } else if (toolName === 'ffmpeg') {
      // ffmpeg requiere instalación manual o gestor de paquetes
      return {
        success: false,
        message: 'ffmpeg requiere instalación manual. Descarga desde https://ffmpeg.org/download.html o usa: choco install ffmpeg'
      };
    } else {
      return {
        success: false,
        message: `Herramienta desconocida: ${toolName}`
      };
    }
    
    console.log(`[ELECTRON] ${installMessage}`);
    console.log(`[ELECTRON] Comando: ${installCommand}`);
    
    // Ejecutar instalación con timeout más largo (10 minutos)
    const { stdout, stderr } = await execAsync(
      installCommand,
      { env, timeout: 600000, maxBuffer: 10 * 1024 * 1024 } // 10 minutos, 10MB buffer
    );
    
    console.log(`[ELECTRON] ✓ ${toolName} instalado exitosamente`);
    
    // Verificar que se instaló correctamente
    const verifyResult = await new Promise((resolve) => {
      // Esperar un momento y luego verificar
      setTimeout(async () => {
        try {
          // Verificar manualmente
          if (toolName === 'whisper') {
            const pythonCheckCommand = process.platform === 'win32' 
              ? 'python -c "import whisper; print(1)"'
              : "python -c 'import whisper; print(1)'";
            
            const { stdout, stderr } = await execAsync(pythonCheckCommand, { env, timeout: 5000 });
            if (!stderr || (!stderr.includes('ModuleNotFoundError') && !stderr.includes('ImportError'))) {
              resolve({ success: true, installed: true });
            } else {
              resolve({ success: true, installed: false, message: 'Instalación completada pero verificación falló' });
            }
          } else if (toolName === 'pyannote') {
            const pythonCheckCommand = process.platform === 'win32' 
              ? 'python -c "from pyannote.audio import Pipeline; print(1)"'
              : "python -c 'from pyannote.audio import Pipeline; print(1)'";
            
            const { stdout, stderr } = await execAsync(pythonCheckCommand, { env, timeout: 10000 });
            if (!stderr || (!stderr.includes('ModuleNotFoundError') && !stderr.includes('ImportError'))) {
              resolve({ success: true, installed: true });
            } else {
              resolve({ success: true, installed: false, message: 'Instalación completada pero verificación falló' });
            }
          } else {
            resolve({ success: true, installed: true });
          }
        } catch (error) {
          resolve({ success: true, installed: false, message: error.message });
        }
      }, 2000); // Esperar 2 segundos antes de verificar
    });
    
    return {
      success: true,
      message: `${toolName} instalado exitosamente`,
      installed: verifyResult.installed !== false
    };
    
  } catch (error) {
    console.error(`[ELECTRON] Error al instalar ${toolName}:`, error);
    
    let errorMessage = `Error al instalar ${toolName}: ${error.message || 'Error desconocido'}`;
    
    // Mensajes de error más útiles
    if (error.stderr) {
      const stderrStr = String(error.stderr || '');
      if (stderrStr.includes('Permission denied') || stderrStr.includes('access denied')) {
        errorMessage = `Error de permisos. Intenta ejecutar: ${toolName === 'whisper' ? 'pip install openai-whisper' : 'pip install pyannote.audio einops librosa'} como administrador`;
      } else if (stderrStr.length > 0 && stderrStr.length < 500) {
        errorMessage += `\nDetalles: ${stderrStr.substring(0, 500)}`;
      }
    }
    
    return {
      success: false,
      message: errorMessage,
      details: error.stderr ? String(error.stderr).substring(0, 1000) : null
    };
  }
});

// Transcribir audio con diarización (Whisper + pyannote.audio)
ipcMain.handle('transcribe-with-diarization', async (event, audioPath, options = {}) => {
  try {
    console.log('[ELECTRON] transcribe-with-diarization llamado con audioPath:', audioPath);
    console.log('[ELECTRON] Opciones:', options);
    
    // Verificar que el archivo de audio existe
    try {
      await fs.access(audioPath);
      console.log('[ELECTRON] ✓ Archivo de audio encontrado');
    } catch {
      return {
        success: false,
        message: `El archivo de audio no existe: ${audioPath}`
      };
    }
    
    const {
      model = 'base',
      language = null,
      diarizationModelPath = null
    } = options;

    // Obtener PATH actualizado del sistema en Windows
    let systemPath = process.env.PATH;
    if (process.platform === 'win32') {
      try {
        const { stdout } = await execAsync(
          'powershell -Command "[System.Environment]::GetEnvironmentVariable(\'Path\', \'Machine\') + \';\' + [System.Environment]::GetEnvironmentVariable(\'Path\', \'User\')"',
          { timeout: 3000 }
        );
        if (stdout && stdout.trim()) {
          systemPath = stdout.trim().replace(/\r?\n/g, '');
        }
      } catch (pathError) {
        console.log('[ELECTRON] Usando PATH del proceso para Python');
      }
    }
    
    const env = process.platform === 'win32' ? { ...process.env, PATH: systemPath } : process.env;

    // Verificar que pyannote.audio está disponible (opcional)
    // NO fallar si no está instalado, dejar que el script de Python maneje eso
    const pythonCheckPyannoteCommand = process.platform === 'win32' 
      ? 'python -c "from pyannote.audio import Pipeline; print(1)"'
      : "python -c 'from pyannote.audio import Pipeline; print(1)'";
    
    let pyannoteAvailable = false;
    try {
      const { stdout, stderr } = await execAsync(pythonCheckPyannoteCommand, { env, timeout: 10000 });
      if (!stderr || (!stderr.includes('ModuleNotFoundError') && !stderr.includes('ImportError'))) {
        pyannoteAvailable = true;
        console.log('[ELECTRON] ✓ pyannote.audio encontrado');
      } else {
        console.log('[ELECTRON] ⚠️ pyannote.audio no encontrado, continuando sin diarización');
      }
    } catch (pyannoteError) {
      console.log('[ELECTRON] ⚠️ pyannote.audio no disponible, continuando sin diarización');
      // NO retornar error, continuar para que el script de Python intente y falle graciosamente
    }

    // Verificar que el script de procesamiento existe
    const scriptPath = path.join(__dirname, '..', 'python_scripts', 'process_audio.py');
    try {
      await fs.access(scriptPath);
      console.log('[ELECTRON] ✓ Script de procesamiento encontrado:', scriptPath);
    } catch {
      return {
        success: false,
        message: `El script de procesamiento no existe: ${scriptPath}`
      };
    }

    // Obtener la duración del audio para calcular el timeout dinámico
    console.log('[ELECTRON] Obteniendo duración del audio para calcular timeout...');
    const audioDuration = await getAudioDuration(audioPath, env);
    
    // Calcular timeout dinámico (más tiempo para diarización)
    let processingTimeout;
    if (audioDuration && audioDuration > 0) {
      // Multiplicadores más altos para diarización (proceso más lento)
      const modelMultipliers = {
        'tiny': 2.0,      // Diarización: 2x la duración
        'base': 3.0,      // Diarización: 3x la duración
        'small': 4.0,     // Diarización: 4x la duración
        'medium': 6.0,    // Diarización: 6x la duración
        'large': 8.0      // Diarización: 8x la duración
      };
      
      const multiplier = modelMultipliers[model] || modelMultipliers['base'];
      const baseTimeSeconds = audioDuration * multiplier;
      const safetyMarginSeconds = baseTimeSeconds * 0.5;
      const minTimeoutSeconds = 600; // 10 minutos mínimo
      const maxTimeoutSeconds = 43200; // 12 horas máximo
      
      const calculatedTimeoutSeconds = baseTimeSeconds + safetyMarginSeconds;
      // Convertir a milisegundos y redondear a entero (Node.js requiere entero sin signo)
      const timeoutMs = Math.max(minTimeoutSeconds, Math.min(calculatedTimeoutSeconds, maxTimeoutSeconds)) * 1000;
      processingTimeout = Math.round(timeoutMs); // Redondear a entero
      
      // Asegurar que no exceda el máximo seguro (2^31 - 1 = 2147483647 ms ≈ 24 días)
      const MAX_SAFE_TIMEOUT = 2147483647; // Máximo entero seguro de 32 bits
      if (processingTimeout > MAX_SAFE_TIMEOUT) {
        console.warn('[ELECTRON] Timeout calculado excede el máximo seguro, limitando a', MAX_SAFE_TIMEOUT, 'ms');
        processingTimeout = MAX_SAFE_TIMEOUT;
      }
      
      console.log('[ELECTRON] Duración del audio:', (audioDuration / 60).toFixed(1), 'minutos');
      console.log('[ELECTRON] Timeout calculado para diarización:', (processingTimeout / 1000 / 60).toFixed(1), 'minutos');
    } else {
      // Timeout por defecto más largo para diarización
      const defaultTimeouts = {
        'tiny': 1800000,      // 30 minutos
        'base': 3600000,      // 1 hora
        'small': 7200000,     // 2 horas
        'medium': 14400000,   // 4 horas
        'large': 28800000     // 8 horas
      };
      processingTimeout = defaultTimeouts[model] || defaultTimeouts['base'];
      console.log('[ELECTRON] No se pudo obtener duración, usando timeout por defecto:', (processingTimeout / 1000 / 60).toFixed(0), 'minutos');
    }

    // Construir comando para ejecutar el script de procesamiento
    // Usar comillas adecuadas para Windows y otros sistemas
    const escapedScriptPath = process.platform === 'win32' 
      ? scriptPath.replace(/\\/g, '\\\\')
      : scriptPath;
    const escapedAudioPath = process.platform === 'win32'
      ? audioPath.replace(/\\/g, '\\\\')
      : audioPath;
    
    // Construir argumentos del comando
    let command;
    if (process.platform === 'win32') {
      // Windows: usar comillas dobles y escapar rutas
      command = `python "${escapedScriptPath}" "${escapedAudioPath}" ${model}`;
      if (language) {
        command += ` ${language}`;
        if (diarizationModelPath) {
          command += ` "${diarizationModelPath.replace(/\\/g, '\\\\')}"`;
        }
      } else if (diarizationModelPath) {
        command += ` null "${diarizationModelPath.replace(/\\/g, '\\\\')}"`;
      }
    } else {
      // Linux/Mac: usar comillas simples y simples rutas
      command = `python '${scriptPath}' '${audioPath}' ${model}`;
      if (language) {
        command += ` ${language}`;
        if (diarizationModelPath) {
          command += ` '${diarizationModelPath}'`;
        }
      } else if (diarizationModelPath) {
        command += ` null '${diarizationModelPath}'`;
      }
    }
    
    console.log('[ELECTRON] Ejecutando comando:', command);
    
    // Ejecutar el script
    const { stdout, stderr } = await execAsync(
      command,
      { env, timeout: processingTimeout, maxBuffer: 10 * 1024 * 1024 } // 10MB buffer para salida
    );
    
    // Parsear la salida JSON
    let output;
    try {
      // La salida JSON puede estar mezclada con mensajes de stderr, buscar el JSON válido
      const lines = stdout.trim().split('\n');
      let jsonLine = null;
      
      // Buscar la línea que contiene el JSON (generalmente la última línea)
      for (let i = lines.length - 1; i >= 0; i--) {
        const line = lines[i].trim();
        if (line.startsWith('{') && line.includes('"success"')) {
          jsonLine = line;
          break;
        }
      }
      
      if (!jsonLine) {
        // Intentar parsear toda la salida
        jsonLine = stdout.trim();
      }
      
      output = JSON.parse(jsonLine);
    } catch (parseError) {
      console.error('[ELECTRON] Error al parsear salida del script:', parseError);
      console.error('[ELECTRON] Salida completa:', stdout);
      console.error('[ELECTRON] Errores:', stderr);
      throw new Error(`Error al procesar la salida del script: ${parseError.message}`);
    }
    
    if (!output.success) {
      return {
        success: false,
        message: output.error || 'Error desconocido durante el procesamiento',
        details: output.details || null
      };
    }
    
    // El script genera un JSON con los segmentos combinados
    // Guardar en un archivo .json para referencia
    const jsonOutputPath = audioPath.replace(/\.[^/.]+$/, '_diarized.json');
    await fs.writeFile(jsonOutputPath, JSON.stringify(output, null, 2), 'utf-8');
    console.log('[ELECTRON] ✓ Resultado guardado en:', jsonOutputPath);
    
    // Formatear transcripción con hablantes
    const segments = output.segments || [];
    let transcription = '';
    
    // Función auxiliar para formatear tiempo
    function formatTime(seconds) {
      const numSeconds = typeof seconds === 'number' ? seconds : parseFloat(seconds) || 0;
      const hours = Math.floor(numSeconds / 3600);
      const minutes = Math.floor((numSeconds % 3600) / 60);
      const secs = Math.floor(numSeconds % 60);
      const ms = Math.floor((numSeconds % 1) * 1000);
      if (hours > 0) {
        return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
      }
      return `${minutes}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
    }
    
    // Función para formatear nombre de hablante
    function formatSpeakerName(speaker) {
      // Si no hay speaker (null, undefined, None), retornar null
      if (!speaker || speaker === 'None' || speaker === null || speaker === undefined) {
        return null;
      }
      
      if (speaker.startsWith('SPEAKER_')) {
        try {
          const speakerNum = parseInt(speaker.replace('SPEAKER_', ''));
          return `Participante ${speakerNum + 1}`;
        } catch {
          return speaker;
        }
      }
      return speaker;
    }
    
    // Verificar si la diarización estaba disponible
    const diarizationAvailable = output.diarization_available === true;
    
    // Generar transcripción formateada con hablantes y timestamps (solo si hay diarización)
    for (const segment of segments) {
      const speaker = formatSpeakerName(segment.speaker);
      const startTime = formatTime(segment.start);
      const endTime = formatTime(segment.end);
      const text = segment.text || '';
      
      if (text.trim()) {
        // Si hay diarización y speaker identificado, mostrar con formato de hablante
        if (diarizationAvailable && speaker) {
          transcription += `[${startTime} - ${endTime}] ${speaker}: ${text.trim()}\n`;
        } else {
          // Si no hay diarización, mostrar solo timestamp y texto
          transcription += `[${startTime} - ${endTime}] ${text.trim()}\n`;
        }
      }
    }
    
    // Guardar archivo .txt con transcripción formateada
    const txtOutputPath = audioPath.replace(/\.[^/.]+$/, '_diarized.txt');
    await fs.writeFile(txtOutputPath, transcription.trim(), 'utf-8');
    console.log('[ELECTRON] ✓ Transcripción con diarización guardada en:', txtOutputPath);
    
    // Retornar solo metadatos (el contenido se leerá después con read-text-file)
    const metadataResult = {
      success: true,
      outputPath: String(txtOutputPath || ''),
      jsonOutputPath: String(jsonOutputPath || ''),
      detectedLanguage: output.language ? String(output.language) : null,
      totalSpeakers: typeof output.total_speakers === 'number' ? output.total_speakers : 0
    };
    
    // Validar serialización
    try {
      const serialized = JSON.stringify(metadataResult);
      return JSON.parse(serialized);
    } catch (e) {
      console.error('[ELECTRON] Error al validar metadatos:', e);
      return {
        success: true,
        outputPath: String(txtOutputPath || ''),
        jsonOutputPath: String(jsonOutputPath || ''),
        detectedLanguage: null,
        totalSpeakers: 0
      };
    }
  } catch (error) {
    console.error('[ELECTRON] Error al transcribir con diarización:', error);
    
    let errorMessage = 'Error desconocido al transcribir con diarización';
    let errorDetails = null;
    
    try {
      if (error && typeof error === 'object') {
        if (error.message) {
          errorMessage = String(error.message || 'Error desconocido');
        }
        if (error.stderr) {
          const stderrStr = String(error.stderr || '');
          errorDetails = stderrStr.length > 5000 ? stderrStr.substring(0, 5000) + '... [truncado]' : stderrStr;
        } else if (error.stdout) {
          const stdoutStr = String(error.stdout || '');
          errorDetails = stdoutStr.length > 5000 ? stdoutStr.substring(0, 5000) + '... [truncado]' : stdoutStr;
        }
      } else if (error) {
        errorMessage = String(error);
      }
    } catch (parseError) {
      console.error('[ELECTRON] Error al parsear objeto de error:', parseError);
    }
    
    const errorResult = {
      success: false,
      message: String(errorMessage || 'Error desconocido'),
      details: errorDetails ? String(errorDetails) : null
    };
    
    try {
      JSON.stringify(errorResult);
      return errorResult;
    } catch (errorSerializeError) {
      return {
        success: false,
        message: 'Error al transcribir con diarización (error de serialización)',
        details: null
      };
    }
  }
});

// Leer contenido de un archivo de texto
ipcMain.handle('read-text-file', async (event, filePath) => {
  try {
    console.log('[ELECTRON] read-text-file llamado con:', filePath);
    
    // Verificar que el archivo existe
    try {
      await fs.access(filePath);
    } catch {
      return {
        success: false,
        message: `El archivo no existe: ${filePath}`
      };
    }
    
    // Leer el archivo
    let content = await fs.readFile(filePath, 'utf-8');
    
    console.log('[ELECTRON] ✓ Archivo leído, tamaño:', content.length, 'caracteres');
    
    // Asegurar que el contenido sea un string válido
    content = typeof content === 'string' ? content : String(content || '');
    
    // Límite de tamaño muy estricto para IPC (Electron tiene límites muy bajos)
    // Usar 5MB como límite máximo para evitar problemas de clonación
    const MAX_CONTENT_SIZE = 5 * 1024 * 1024; // 5MB (muy conservador)
    let contentTruncated = false;
    
    // Verificar tamaño ANTES de procesar
    if (content.length > MAX_CONTENT_SIZE) {
      console.warn('[ELECTRON] ⚠️ Contenido muy grande (' + content.length + ' chars), limitando a 5MB para IPC...');
      // Solo leer las primeras líneas para vista previa
      const lines = content.split('\n');
      const previewLines = lines.slice(0, Math.min(1000, lines.length)); // Primeras 1000 líneas
      content = previewLines.join('\n') + '\n\n[... archivo truncado para vista previa. Archivo completo disponible en: ' + filePath + ' ...]';
      contentTruncated = true;
      console.log('[ELECTRON] Contenido truncado a', content.length, 'caracteres para vista previa');
    }
    
    // Crear objeto de resultado completamente serializable
    const result = {
      success: true,
      content: content,
      contentTruncated: contentTruncated,
      filePath: String(filePath || '')
    };
    
    // Validar que el resultado sea serializable antes de retornarlo
    try {
      const testSerialization = JSON.stringify(result);
      console.log('[ELECTRON] ✓ Resultado validado como serializable, tamaño total:', testSerialization.length, 'bytes');
      // Limpiar el objeto usando JSON.parse/stringify para asegurar serialización
      const cleaned = JSON.parse(testSerialization);
      return cleaned;
    } catch (serializeError) {
      console.error('[ELECTRON] ⚠️ Error al serializar contenido del archivo:', serializeError.message || serializeError);
      // Si falla, retornar solo una parte del contenido o un error
      if (content.length > 1000000) { // 1MB
        console.warn('[ELECTRON] Truncando contenido a 1MB debido a error de serialización');
        return {
          success: true,
          content: content.substring(0, 1000000) + '\n\n[... contenido truncado debido a error de serialización ...]'
        };
      }
      // Último recurso: retornar error
      return {
        success: false,
        message: 'Error al leer el contenido del archivo: el archivo es demasiado grande o no se puede serializar'
      };
    }
  } catch (error) {
    console.error('[ELECTRON] Error al leer archivo:', error);
    
    // Asegurar que el mensaje de error sea serializable
    let errorMessage = 'Error al leer el archivo';
    try {
      if (error && typeof error === 'object') {
        errorMessage = String(error.message || errorMessage);
      } else if (error) {
        errorMessage = String(error);
      }
    } catch (e) {
      console.error('[ELECTRON] Error al procesar mensaje de error:', e);
    }
    
    const errorResult = {
      success: false,
      message: errorMessage
    };
    
    // Validar serialización del error también
    try {
      JSON.stringify(errorResult);
    } catch (serializeError) {
      return {
        success: false,
        message: 'Error al leer el archivo (error de serialización)'
      };
    }
    
    return errorResult;
  }
});

// Seleccionar archivo de video para transcribir
ipcMain.handle('select-video-file', async () => {
  try {
    console.log('[ELECTRON] select-video-file llamado');
    
    if (!mainWindow) {
      return {
        success: false,
        message: 'Ventana principal no disponible'
      };
    }

    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Seleccionar video para transcribir',
      filters: [
        { name: 'Videos', extensions: ['mp4', 'webm', 'avi', 'mov', 'mkv', 'wmv', 'flv', 'm4v'] },
        { name: 'Todos los archivos', extensions: ['*'] }
      ],
      properties: ['openFile']
    });

    if (result.canceled) {
      return {
        success: false,
        canceled: true,
        message: 'Selección cancelada por el usuario'
      };
    }

    if (result.filePaths && result.filePaths.length > 0) {
      const videoPath = result.filePaths[0];
      console.log('[ELECTRON] Video seleccionado:', videoPath);
      
      // Verificar que el archivo existe
      try {
        await fs.access(videoPath);
        return {
          success: true,
          path: videoPath
        };
      } catch (error) {
        return {
          success: false,
          message: `El archivo no existe: ${videoPath}`
        };
      }
    }

    return {
      success: false,
      message: 'No se seleccionó ningún archivo'
    };
  } catch (error) {
    console.error('[ELECTRON] Error en select-video-file:', error);
    return {
      success: false,
      message: error.message || 'Error al seleccionar archivo de video'
    };
  }
});

