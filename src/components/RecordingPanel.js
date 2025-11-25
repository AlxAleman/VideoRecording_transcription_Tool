import React, { useState, useEffect } from 'react';
import './RecordingPanel.css';
import useScreenRecording from '../hooks/useScreenRecording';
import TranscriptionDisplay from './TranscriptionDisplay';
import SourceSelector from './SourceSelector';

const RecordingPanel = () => {
  const {
    isRecording,
    isPaused,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    recordingBlob,
    error
  } = useScreenRecording();

  const [transcription, setTranscription] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStep, setProcessingStep] = useState('');
  const [videoPath, setVideoPath] = useState(null);
  const [toolsStatus, setToolsStatus] = useState({ ffmpeg: false, whisper: false, pyannote: false });
  const [toolsInstalling, setToolsInstalling] = useState({ ffmpeg: false, whisper: false, pyannote: false });
  const [whisperModel, setWhisperModel] = useState('base');
  const [language, setLanguage] = useState('es');
  const [autoDetectLanguage, setAutoDetectLanguage] = useState(true);
  const [enableDiarization, setEnableDiarization] = useState(false);
  const [saveFolder, setSaveFolder] = useState(null);
  const [saveFolderDisplay, setSaveFolderDisplay] = useState('');
  const [notification, setNotification] = useState(null);
  const [showSourceSelector, setShowSourceSelector] = useState(false);
  const [selectedSource, setSelectedSource] = useState(null);
  const [isConvertingVideo, setIsConvertingVideo] = useState(false);
  const [videoName, setVideoName] = useState('');
  const [videoNameError, setVideoNameError] = useState('');

  // Verificar herramientas al cargar
  useEffect(() => {
    checkToolsAvailability();
    loadDefaultFolder();
  }, []);

  const loadDefaultFolder = async () => {
    // Esperar un momento para que el preload se cargue completamente
    await new Promise(resolve => setTimeout(resolve, 500));
    
    console.log('[REACT] Verificando window.electronAPI:', typeof window.electronAPI);
    console.log('[REACT] window completo:', Object.keys(window).filter(k => k.includes('electron')));
    
    if (window.electronAPI) {
      try {
        const defaultPath = await window.electronAPI.getDefaultPath();
        setSaveFolder(defaultPath);
        setSaveFolderDisplay(defaultPath);
        console.log('[REACT] Carpeta por defecto cargada:', defaultPath);
      } catch (err) {
        console.error('[REACT] Error al cargar carpeta por defecto:', err);
      }
    } else {
      console.error('[REACT] ✗ window.electronAPI no está disponible después de esperar');
      console.error('[REACT] Esto significa que el preload script no se cargó correctamente');
      showNotification('⚠️ Electron API no disponible. Verifica la consola de Electron.', 'warning');
    }
  };

  const showNotification = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 5000); // Ocultar después de 5 segundos
  };

  const handleSelectFolder = async () => {
    console.log('handleSelectFolder llamado');
    
    if (!window.electronAPI) {
      console.error('window.electronAPI no está disponible');
      showNotification('Error: La API de Electron no está disponible. Reinicia la aplicación.', 'error');
      return;
    }

    console.log('Llamando a selectSaveFolder...');
    
    try {
      const result = await window.electronAPI.selectSaveFolder();
      console.log('Resultado de selectSaveFolder:', result);
      
      if (result && result.success) {
        setSaveFolder(result.path);
        setSaveFolderDisplay(result.path);
        showNotification(`✅ Carpeta seleccionada: ${result.path}`, 'success');
      } else {
        if (result && result.message !== 'Operación cancelada') {
          showNotification(`❌ Error al seleccionar carpeta: ${result.message || 'Error desconocido'}`, 'error');
        } else {
          console.log('Usuario canceló la selección de carpeta');
        }
      }
    } catch (err) {
      console.error('Error al seleccionar carpeta:', err);
      showNotification(`Error al seleccionar la carpeta: ${err.message}`, 'error');
    }
  };

  const checkToolsAvailability = async () => {
    if (window.electronAPI) {
      try {
        const status = await window.electronAPI.checkTools();
        console.log('[REACT] Estado de herramientas:', status);
        setToolsStatus(status);
        
        // Mostrar mensajes informativos
        if (!status.ffmpeg) {
          console.warn('[REACT] ⚠️ ffmpeg no está instalado. Necesario para convertir videos a MP4 y extraer audio.');
        } else {
          console.log('[REACT] ✓ ffmpeg disponible:', status.ffmpegVersion || 'versión desconocida');
        }
        
        if (!status.whisper) {
          console.warn('[REACT] ⚠️ Whisper no está instalado. Necesario para transcripción de audio.');
        } else {
          console.log('[REACT] ✓ Whisper disponible:', status.whisperVersion || 'instalado');
        }
        
        if (!status.pyannote) {
          console.warn('[REACT] ⚠️ pyannote.audio no está instalado. Necesario para diarización de hablantes.');
        } else {
          console.log('[REACT] ✓ pyannote.audio disponible:', status.pyannoteVersion || 'instalado');
        }
      } catch (err) {
        console.error('[REACT] Error al verificar herramientas:', err);
      }
    }
  };

  const handleInstallTool = async (toolName) => {
    if (!window.electronAPI) {
      showNotification('Error: La API de Electron no está disponible.', 'error');
      return;
    }

    // Actualizar estado de instalación
    setToolsInstalling(prev => ({ ...prev, [toolName]: true }));
    
    try {
      console.log(`[REACT] Instalando herramienta: ${toolName}`);
      showNotification(`Instalando ${toolName}... Esto puede tardar varios minutos.`, 'info');
      
      const result = await window.electronAPI.installTool(toolName);
      
      if (result.success) {
        showNotification(`✅ ${toolName} instalado exitosamente. Verificando...`, 'success');
        
        // Esperar un momento y verificar de nuevo
        setTimeout(async () => {
          await checkToolsAvailability();
          showNotification(`✅ ${toolName} instalado y verificado correctamente.`, 'success');
        }, 3000);
      } else {
        showNotification(`❌ Error al instalar ${toolName}: ${result.message}`, 'error');
      }
    } catch (err) {
      console.error(`[REACT] Error al instalar ${toolName}:`, err);
      showNotification(`❌ Error al instalar ${toolName}: ${err.message}`, 'error');
    } finally {
      // Actualizar estado de instalación
      setToolsInstalling(prev => ({ ...prev, [toolName]: false }));
    }
  };

  const handleStartRecording = async () => {
    // Limpiar el nombre del video al iniciar una nueva grabación
    setVideoName('');
    setVideoNameError('');
    // Mostrar selector de fuente antes de grabar
    setShowSourceSelector(true);
  };

  const handleSourceSelected = async (source) => {
    console.log('Fuente seleccionada:', source);
    setSelectedSource(source);
    setShowSourceSelector(false);
    
    // Iniciar grabación con la fuente seleccionada
    try {
      await startRecording(source.id);
    } catch (err) {
      console.error('Error al iniciar grabación:', err);
      showNotification(`Error al iniciar grabación: ${err.message}`, 'error');
    }
  };

  const handleSourceSelectorCancel = () => {
    setShowSourceSelector(false);
  };

  const handleStopRecording = async () => {
    try {
      await stopRecording();
      // Generar un nombre por defecto cuando se detiene la grabación si no hay nombre
      if (!videoName) {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').replace('T', '_').split('.')[0];
        setVideoName(`recording-${timestamp}`);
      }
    } catch (err) {
      console.error('Error al detener grabación:', err);
    }
  };

  // Función para validar el nombre del video
  const validateVideoName = (name) => {
    if (!name || name.trim() === '') {
      return { valid: false, error: 'El nombre del video no puede estar vacío' };
    }

    // Permitir solo letras, números, guiones y guiones bajos
    // No permitir espacios, caracteres especiales ni caracteres que puedan causar problemas
    const validPattern = /^[a-zA-Z0-9_-]+$/;
    
    if (!validPattern.test(name)) {
      return { 
        valid: false, 
        error: 'El nombre solo puede contener letras, números, guiones (-) y guiones bajos (_). No se permiten espacios ni caracteres especiales.' 
      };
    }

    // Verificar longitud (máximo 100 caracteres para evitar problemas)
    if (name.length > 100) {
      return { valid: false, error: 'El nombre no puede tener más de 100 caracteres' };
    }

    // Verificar que no empiece o termine con guión o guion bajo
    if (name.match(/^[-_]|[-_]$/)) {
      return { valid: false, error: 'El nombre no puede empezar o terminar con guión (-) o guion bajo (_)' };
    }

    return { valid: true, error: '' };
  };

  const handleVideoNameChange = (e) => {
    const value = e.target.value;
    setVideoName(value);
    
    // Validar en tiempo real
    const validation = validateVideoName(value);
    setVideoNameError(validation.error);
  };

  const handleSaveVideo = async () => {
    if (!recordingBlob || !window.electronAPI) return;

    // Validar el nombre antes de guardar
    const validation = validateVideoName(videoName.trim());
    if (!validation.valid) {
      setVideoNameError(validation.error);
      showNotification(`❌ ${validation.error}`, 'error');
      return;
    }

    try {
      setIsConvertingVideo(true);
      showNotification('💾 Guardando video...', 'info');
      
      // Convertir el Blob a ArrayBuffer
      const arrayBuffer = await recordingBlob.arrayBuffer();
      const uint8Array = new Uint8Array(arrayBuffer);
      
      const videoSizeMB = (uint8Array.length / 1024 / 1024).toFixed(2);
      console.log('[REACT] Tamaño del video:', uint8Array.length, 'bytes (', videoSizeMB, 'MB)');
      
      // Verificar límites de tamaño
      const MAX_BUFFER_SIZE = 2 * 1024 * 1024 * 1024; // 2GB límite práctico
      const WARNING_SIZE = 500 * 1024 * 1024; // 500MB para mostrar advertencia
      
      if (uint8Array.length > MAX_BUFFER_SIZE) {
        throw new Error(`El video es demasiado grande (${videoSizeMB} MB). El límite máximo es ${(MAX_BUFFER_SIZE / 1024 / 1024).toFixed(0)} MB. Por favor graba un video más corto.`);
      }
      
      // Mostrar advertencia para videos grandes pero manejables
      if (uint8Array.length > WARNING_SIZE) {
        console.warn(`[REACT] Video grande (${videoSizeMB} MB), el proceso puede tardar varios segundos...`);
        showNotification(`⚠️ Video grande (${videoSizeMB} MB). Procesando... Esto puede tardar un momento.`, 'warning');
      }
      
      // Pasar el Uint8Array directamente - Electron IPC puede manejarlo
      // No necesitamos convertirlo a array regular, lo cual causaba problemas con videos grandes
      console.log('[REACT] Preparando buffer para enviar (', videoSizeMB, 'MB)...');
      
      // Usar el nombre proporcionado por el usuario
      const cleanName = videoName.trim();
      const filename = `${cleanName}.mp4`;

      console.log('[REACT] Guardando video con nombre:', filename);
      console.log('[REACT] Guardando video en carpeta:', saveFolder || 'por defecto');
      console.log('[REACT] Enviando Uint8Array directamente (', uint8Array.length, 'bytes)');
      
      // Pasar el Uint8Array directamente - Electron lo serializará automáticamente
      const result = await window.electronAPI.saveVideo(uint8Array, filename, saveFolder);
      
      if (result.success) {
        setVideoPath(result.path);
        
        let message = `✅ Video guardado exitosamente en: ${result.path}`;
        if (result.converted) {
          message += '\n🎬 Video convertido a MP4 (compatible con Windows)';
        } else if (result.warning) {
          message += `\n⚠️ ${result.warning}`;
        }
        
        showNotification(message, result.warning ? 'warning' : 'success');
        console.log('Video guardado en:', result.path);
      } else {
        showNotification(`❌ Error al guardar: ${result.message}`, 'error');
      }
    } catch (err) {
      console.error('Error al guardar video:', err);
      showNotification('Error al guardar el video', 'error');
    } finally {
      setIsConvertingVideo(false);
    }
  };

  const handleSelectVideoFile = async () => {
    if (!window.electronAPI) {
      showNotification('Error: La API de Electron no está disponible.', 'error');
      return;
    }

    try {
      const result = await window.electronAPI.selectVideoFile();
      
      if (result.success) {
        setVideoPath(result.path);
        // Limpiar el blob de grabación si existe, ya que ahora estamos trabajando con un video diferente
        // (aunque esto no afecta directamente, es mejor tener estado limpio)
        showNotification(`✅ Video seleccionado: ${result.path.split('\\').pop() || result.path.split('/').pop()}`, 'success');
      } else if (!result.canceled) {
        showNotification(`❌ Error al seleccionar video: ${result.message}`, 'error');
      }
    } catch (err) {
      console.error('Error al seleccionar video:', err);
      showNotification('Error al seleccionar el video', 'error');
    }
  };

  const handleTranscribe = async (customVideoPath = null) => {
    // Si se pasa un evento de React (objeto con propiedades de evento), ignorarlo
    if (customVideoPath && typeof customVideoPath === 'object' && 
        (customVideoPath.nativeEvent || customVideoPath._reactName || customVideoPath.type)) {
      console.warn('[REACT] Evento de React recibido en handleTranscribe, ignorando...');
      customVideoPath = null;
    }
    
    const videoToTranscribe = customVideoPath || videoPath;
    
    if (!videoToTranscribe || !window.electronAPI) {
      showNotification('Primero debes guardar o seleccionar un video', 'warning');
      console.warn('[REACT] No se puede transcribir: videoPath o electronAPI no disponible');
      return;
    }
    
    // Validar que videoToTranscribe sea un string (ruta de archivo válida)
    if (typeof videoToTranscribe !== 'string' || videoToTranscribe.trim() === '') {
      showNotification('Ruta de video inválida. Por favor selecciona un video válido.', 'error');
      console.error('[REACT] videoToTranscribe no es un string válido:', typeof videoToTranscribe, videoToTranscribe);
      return;
    }

    console.log('[REACT] Iniciando transcripción para video:', videoToTranscribe);

    if (!toolsStatus.ffmpeg) {
      showNotification('ffmpeg no está instalado. Por favor instálalo desde https://ffmpeg.org/', 'warning');
      return;
    }

    if (!toolsStatus.whisper) {
      showNotification('Whisper no está instalado. Por favor instálalo siguiendo las instrucciones en el README.', 'warning');
      return;
    }

    setIsProcessing(true);
    setProcessingStep('Extrayendo audio del video...');
    setTranscription('');

    try {
      console.log('[REACT] Paso 1: Extrayendo audio del video:', videoToTranscribe);
      // Paso 1: Extraer audio
      const audioResult = await window.electronAPI.extractAudio(videoToTranscribe);
      
      console.log('[REACT] Resultado de extracción de audio:', audioResult);
      
      if (!audioResult.success) {
        throw new Error(audioResult.message || 'Error al extraer audio del video');
      }

      console.log('[REACT] ✓ Audio extraído exitosamente:', audioResult.audioPath);
      
      // Paso 1.5: Detectar idioma si está habilitado
      let finalLanguage = language;
      let detectedLanguageInfo = null;
      
      if (autoDetectLanguage) {
        setProcessingStep('Detectando idioma del audio...');
        console.log('[REACT] Detectando idioma automáticamente...');
        
        try {
          const detectResult = await window.electronAPI.detectLanguage(audioResult.audioPath);
          console.log('[REACT] Resultado de detección de idioma:', detectResult);
          
          if (detectResult.success) {
            finalLanguage = detectResult.language;
            detectedLanguageInfo = detectResult.detectedLanguage;
            
            // Mapear códigos de idioma a nombres legibles
            const languageNames = {
              'en': 'Inglés',
              'es': 'Español',
              'fr': 'Francés',
              'de': 'Alemán',
              'it': 'Italiano',
              'pt': 'Portugués',
              'ja': 'Japonés',
              'zh': 'Chino',
              'ko': 'Coreano',
              'ru': 'Ruso'
            };
            
            const languageName = languageNames[finalLanguage] || finalLanguage;
            setProcessingStep(`Idioma detectado: ${languageName}. Transcribiendo...`);
            showNotification(`🌍 Idioma detectado: ${languageName}`, 'info');
            
            // Actualizar el selector de idioma si está disponible
            if (languageNames[finalLanguage]) {
              setLanguage(finalLanguage);
            }
          } else {
            console.warn('[REACT] No se pudo detectar el idioma, usando idioma especificado:', language);
            setProcessingStep('No se pudo detectar idioma, usando idioma especificado. Transcribiendo...');
          }
        } catch (detectError) {
          console.warn('[REACT] Error al detectar idioma:', detectError);
          setProcessingStep('Usando idioma especificado. Transcribiendo...');
        }
      } else {
        setProcessingStep('Transcribiendo audio con Whisper...');
      }

      console.log('[REACT] Paso 2: Transcribiendo audio con modelo:', whisperModel, 'idioma:', finalLanguage, 'diarización:', enableDiarization);
      
      // Paso 2: Transcribir (con o sin diarización)
      let transcribeResult;
      
      if (enableDiarization && toolsStatus.pyannote) {
        setProcessingStep(enableDiarization ? 'Transcribiendo y diarizando audio... (esto puede tardar más)' : 'Transcribiendo audio con Whisper...');
        
        // Transcribir con diarización
        transcribeResult = await window.electronAPI.transcribeWithDiarization(
          audioResult.audioPath,
          {
            model: whisperModel,
            language: finalLanguage || null
          }
        );
      } else {
        setProcessingStep('Transcribiendo audio con Whisper...');
        
        // Transcribir sin diarización (método normal)
        transcribeResult = await window.electronAPI.transcribeAudio(
          audioResult.audioPath,
          {
            model: whisperModel,
            language: finalLanguage,
            autoDetectLanguage: false // Ya detectamos el idioma arriba
          }
        );
      }

      console.log('[REACT] Resultado de transcripción:', {
        success: transcribeResult.success,
        transcriptionLength: transcribeResult.transcription ? transcribeResult.transcription.length : 0,
        outputPath: transcribeResult.outputPath
      });

      if (!transcribeResult.success) {
        throw new Error(transcribeResult.message || 'Error al transcribir audio');
      }

      // La transcripción ya está guardada en el archivo, leerla desde allí
      if (transcribeResult.outputPath) {
        setProcessingStep('Leyendo transcripción desde archivo...');
        console.log('[REACT] Leyendo transcripción desde:', transcribeResult.outputPath);
        
        try {
          const fileContentResult = await window.electronAPI.readTextFile(transcribeResult.outputPath);
          
          if (fileContentResult.success && fileContentResult.content) {
            setTranscription(fileContentResult.content);
            console.log('[REACT] ✓ Transcripción leída, longitud:', fileContentResult.content.length, 'caracteres');
            
            // Si el contenido fue truncado, mostrar advertencia
            if (fileContentResult.contentTruncated) {
              showNotification('⚠️ La transcripción es muy grande y se ha truncado. El archivo completo está guardado en disco.', 'warning');
            }
          } else {
            console.warn('[REACT] No se pudo leer el archivo de transcripción:', fileContentResult?.message);
            // Si no se puede leer, informar al usuario pero no fallar completamente
            setTranscription('⚠️ La transcripción se guardó correctamente pero no se pudo cargar para mostrar.\n\nRuta del archivo: ' + transcribeResult.outputPath);
            showNotification('✅ Transcripción guardada. El archivo está disponible en: ' + transcribeResult.outputPath, 'success');
          }
        } catch (readError) {
          console.error('[REACT] Error al leer archivo de transcripción:', readError);
          // No fallar completamente, solo informar
          setTranscription('⚠️ La transcripción se guardó correctamente pero hubo un problema al cargarla.\n\nRuta del archivo: ' + transcribeResult.outputPath + '\n\nError: ' + (readError.message || 'Error desconocido'));
          showNotification('✅ Transcripción guardada en: ' + transcribeResult.outputPath, 'success');
        }
      } else if (transcribeResult.transcription) {
        // Fallback: usar transcripción directamente si está disponible
        setTranscription(transcribeResult.transcription);
      } else {
        throw new Error('No se encontró la transcripción en el resultado');
      }

      setProcessingStep('¡Transcripción completada!');
      
      // Mostrar mensaje con idioma usado
      let successMessage = '✅ Transcripción completada exitosamente';
      if (transcribeResult.detectedLanguage || transcribeResult.languageUsed) {
        const languageUsed = transcribeResult.languageUsed || finalLanguage;
        const languageNames = {
          'en': 'Inglés', 'es': 'Español', 'fr': 'Francés', 'de': 'Alemán',
          'it': 'Italiano', 'pt': 'Portugués', 'ja': 'Japonés', 'zh': 'Chino',
          'ko': 'Coreano', 'ru': 'Ruso'
        };
        const languageName = languageNames[languageUsed] || languageUsed;
        successMessage += `\n🌍 Idioma usado: ${languageName}`;
      }
      
      showNotification(successMessage, 'success');
      
      setTimeout(() => {
        setProcessingStep('');
      }, 2000);
    } catch (err) {
      console.error('[REACT] Error en transcripción:', err);
      console.error('[REACT] Detalles del error:', {
        message: err.message,
        stack: err.stack,
        details: err.details
      });
      showNotification(`Error en transcripción: ${err.message}`, 'error');
      setProcessingStep('');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSaveTranscription = async () => {
    if (!transcription || !window.electronAPI) return;

    try {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `transcription-${timestamp}.txt`;

      const result = await window.electronAPI.saveText(transcription, filename);
      
      if (result.success) {
        showNotification(`✅ Transcripción guardada en: ${result.path}`, 'success');
      } else {
        showNotification(`Error al guardar: ${result.message}`, 'error');
      }
    } catch (err) {
      console.error('Error al guardar transcripción:', err);
      showNotification('Error al guardar la transcripción', 'error');
    }
  };

  return (
    <div className="recording-panel">
      <div className="panel-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--spacing-md)' }}>
          <h2 style={{ margin: 0 }}>🎬 Control de Grabación</h2>
          <button
            className="btn btn-secondary"
            onClick={() => {
              localStorage.removeItem('disclaimerAccepted');
              window.location.reload();
            }}
            style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
            title="Ver disclaimer nuevamente"
          >
            ⚠️ Ver Disclaimer
          </button>
        </div>
        
        {/* Paso 0: Verificación de Herramientas */}
        <div className="step-section">
          <div className="step-number">0</div>
          <h3>Verificar Herramientas Requeridas</h3>
          <p className="step-description">
            Asegúrate de que ffmpeg y Whisper estén instalados antes de comenzar.
          </p>
          
          <div className="tools-status-container">
            <div className="tools-status-header">
              <h3>Estado de Instalación</h3>
              <button 
                className="btn btn-secondary" 
                onClick={checkToolsAvailability}
                style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}
                title="Refrescar verificación de herramientas"
              >
                🔄 Refrescar
              </button>
            </div>
        <div className="tools-status">
          <div className={`tool-status ${toolsStatus.ffmpeg ? 'available' : 'missing'} ${toolsInstalling.ffmpeg ? 'installing' : ''}`}>
            <span>ffmpeg:</span>
            <strong>
              {toolsInstalling.ffmpeg ? (
                <>
                  <span className="tool-loading-spinner"></span> Instalando...
                </>
              ) : toolsStatus.ffmpeg ? (
                <>✓ Disponible{toolsStatus.ffmpegVersion ? ` (v${toolsStatus.ffmpegVersion})` : ' (versión desconocida)'}</>
              ) : (
                <>
                  ✗ No instalado
                  <a 
                    href="https://ffmpeg.org/download.html" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    style={{ marginLeft: '0.5rem', fontSize: '0.85rem', textDecoration: 'underline' }}
                  >
                    Instalar manualmente
                  </a>
                </>
              )}
            </strong>
          </div>
          <div className={`tool-status ${toolsStatus.whisper ? 'available' : 'missing'} ${toolsInstalling.whisper ? 'installing' : ''}`}>
            <span>Whisper:</span>
            <strong>
              {toolsInstalling.whisper ? (
                <>
                  <span className="tool-loading-spinner"></span> Instalando...
                </>
              ) : toolsStatus.whisper ? (
                (() => {
                  // Solo mostrar versión si es un número de versión válido (no "instalado" o "disponible")
                  const version = toolsStatus.whisperVersion;
                  const showVersion = version && 
                    version !== 'instalado' && 
                    version !== 'disponible' &&
                    !version.toLowerCase().includes('instalado');
                  
                  return (
                    <>
                      ✓ Disponible{showVersion ? ` (v${version})` : ''}
                    </>
                  );
                })()
              ) : (
                <>
                  ✗ No instalado
                  <button
                    onClick={() => handleInstallTool('whisper')}
                    disabled={toolsInstalling.whisper}
                    className="btn-install-tool"
                    style={{ marginLeft: '0.5rem', fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}
                  >
                    📦 Instalar
                  </button>
                </>
              )}
            </strong>
          </div>
          <div className={`tool-status ${toolsStatus.pyannote ? 'available' : 'missing'} ${toolsInstalling.pyannote ? 'installing' : ''}`}>
            <span>pyannote.audio:</span>
            <strong>
              {toolsInstalling.pyannote ? (
                <>
                  <span className="tool-loading-spinner"></span> Instalando...
                </>
              ) : toolsStatus.pyannote ? (
                <>✓ Disponible (diarización activa)</>
              ) : (
                <>
                  ✗ No instalado
                  <button
                    onClick={() => handleInstallTool('pyannote')}
                    disabled={toolsInstalling.pyannote}
                    className="btn-install-tool"
                    style={{ marginLeft: '0.5rem', fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}
                  >
                    📦 Instalar
                  </button>
                </>
              )}
            </strong>
          </div>
        </div>
        
            {(!toolsStatus.ffmpeg || !toolsStatus.whisper || (!toolsStatus.pyannote && enableDiarization)) && (
              <div className="tools-warning">
                <strong>⚠️ Instrucciones de instalación:</strong>
                <ul>
                  {!toolsStatus.ffmpeg && (
                    <li>
                      <strong>ffmpeg:</strong> Descarga desde{' '}
                      <a href="https://ffmpeg.org/download.html" target="_blank" rel="noopener noreferrer">
                        https://ffmpeg.org/download.html
                      </a>
                      {' '}o usa Chocolatey: <code>choco install ffmpeg</code>
                    </li>
                  )}
                  {!toolsStatus.whisper && (
                    <li>
                      <strong>Whisper:</strong> Ejecuta <code>pip install openai-whisper</code> en la terminal
                    </li>
                  )}
                  {!toolsStatus.pyannote && (
                    <li>
                      <strong>pyannote.audio:</strong> Ejecuta <code>pip install pyannote.audio</code> en la terminal.
                      {' '}Ver <a href="INSTALACION_DIARIZACION.md" target="_blank" rel="noopener noreferrer">instrucciones detalladas</a>
                    </li>
                  )}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Paso 1: Configuración */}
        <div className="step-section">
          <div className="step-number">1</div>
          <h3>Configurar Opciones</h3>
          <p className="step-description">
            Selecciona dónde guardar los videos y configura las opciones de transcripción.
          </p>

          {/* Selección de carpeta de destino */}
          <div className="save-folder-section">
          <div className="save-folder-header">
            <label htmlFor="save-folder">📁 Carpeta de Destino:</label>
            <button
              className="btn btn-secondary"
              onClick={(e) => {
                e.preventDefault();
                console.log('Botón Elegir Carpeta clickeado');
                handleSelectFolder();
              }}
              disabled={isRecording || isProcessing}
              title="Seleccionar carpeta donde guardar los videos"
            >
              📂 Elegir Carpeta
            </button>
          </div>
          <div className="save-folder-display">
            {saveFolderDisplay ? (
              <p className="folder-path" title={saveFolderDisplay}>
                {saveFolderDisplay}
              </p>
            ) : (
              <p className="folder-path-placeholder">No se ha seleccionado una carpeta</p>
            )}
          </div>
        </div>

            <div className="transcription-options">
              <div className="option-group">
                <label htmlFor="whisper-model">Modelo Whisper:</label>
                <select
                  id="whisper-model"
                  value={whisperModel}
                  onChange={(e) => setWhisperModel(e.target.value)}
                  disabled={isRecording || isProcessing}
                >
                  <option value="tiny">Tiny (más rápido)</option>
                  <option value="base">Base (recomendado)</option>
                  <option value="small">Small (mejor calidad)</option>
                  <option value="medium">Medium (muy buena calidad)</option>
                  <option value="large">Large (mejor calidad, más lento)</option>
                </select>
              </div>
              <div className="option-group">
                <label htmlFor="language">Idioma:</label>
                <select
                  id="language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  disabled={isRecording || isProcessing || autoDetectLanguage}
                  style={{
                    opacity: autoDetectLanguage ? 0.6 : 1,
                    cursor: autoDetectLanguage ? 'not-allowed' : 'pointer'
                  }}
                >
                  <option value="es">Español</option>
                  <option value="en">Inglés</option>
                  <option value="fr">Francés</option>
                  <option value="de">Alemán</option>
                  <option value="it">Italiano</option>
                  <option value="pt">Portugués</option>
                </select>
              </div>
            </div>
            
            {/* Opción de detección automática de idioma */}
            <div className="checkbox-group">
              <input
                type="checkbox"
                id="auto-detect-language"
                checked={autoDetectLanguage}
                onChange={(e) => setAutoDetectLanguage(e.target.checked)}
                disabled={isRecording || isProcessing}
              />
              <label htmlFor="auto-detect-language">
                🌍 Detectar idioma automáticamente
              </label>
              {autoDetectLanguage && (
                <span style={{ 
                  fontSize: '0.85rem', 
                  color: '#6c757d', 
                  fontStyle: 'italic'
                }}>
                  (El idioma del video se detectará antes de transcribir)
                </span>
              )}
            </div>
            
            {/* Opción de diarización de hablantes */}
            <div className="checkbox-group">
              <input
                type="checkbox"
                id="enable-diarization"
                checked={enableDiarization}
                onChange={(e) => setEnableDiarization(e.target.checked)}
                disabled={isRecording || isProcessing || !toolsStatus.pyannote}
                style={{
                  opacity: (!toolsStatus.pyannote) ? 0.6 : 1,
                  cursor: (!toolsStatus.pyannote) ? 'not-allowed' : 'pointer'
                }}
              />
              <label htmlFor="enable-diarization" style={{
                opacity: (!toolsStatus.pyannote) ? 0.6 : 1
              }}>
                👥 Identificar hablantes (diarización)
              </label>
              {!toolsStatus.pyannote && (
                <div style={{ 
                  fontSize: '0.75rem', 
                  color: '#856404',
                  marginTop: '0.25rem',
                  padding: '0.25rem',
                  background: '#fff3cd',
                  borderRadius: '4px',
                  border: '1px solid #ffc107'
                }}>
                  ⚠️ <strong>Limitación:</strong> pyannote.audio ya no ofrece modelos gratuitos desde 2024.
                  Requiere Python 3.10-3.11 o token PRO de HuggingFace.
                  <a href="LIMITACIONES_DIARIZACION.md" target="_blank" rel="noopener noreferrer" style={{ marginLeft: '0.25rem', textDecoration: 'underline' }}>
                    Ver detalles
                  </a>
                </div>
              )}
              {enableDiarization && toolsStatus.pyannote && (
                <span style={{ 
                  fontSize: '0.85rem', 
                  color: '#6c757d', 
                  fontStyle: 'italic'
                }}>
                  (La transcripción incluirá quién habla en cada momento - proceso más lento)
                </span>
              )}
            </div>
          </div>

          {/* Paso 2: Grabación */}
          <div className="step-section">
            <div className="step-number">2</div>
            <h3>Grabar Video</h3>
            <p className="step-description">
              Inicia la grabación de tu pantalla o ventana. Puedes pausar y reanudar en cualquier momento.
            </p>

            {/* Botón para seleccionar video manualmente */}
            <div style={{ marginBottom: '1rem' }}>
              <button
                className="btn btn-secondary"
                onClick={handleSelectVideoFile}
                disabled={isRecording || isProcessing}
                style={{ width: '100%' }}
                title="Seleccionar un video existente para transcribir"
              >
                📁 Seleccionar Video para Transcribir
              </button>
          {videoPath && !recordingBlob && (
            <div style={{ 
              marginTop: '0.75rem', 
              padding: '1rem', 
              background: '#e7f3ff', 
              borderRadius: '8px',
              border: '2px solid #0066cc'
            }}>
              <div style={{ 
                fontSize: '0.9rem',
                color: '#0066cc',
                marginBottom: '0.75rem',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}>
                <span>📹</span>
                <span>Video seleccionado: {videoPath.split('\\').pop() || videoPath.split('/').pop()}</span>
              </div>
              <button
                className="btn btn-info"
                onClick={() => handleTranscribe(videoPath)}
                disabled={isProcessing || isRecording || !toolsStatus.ffmpeg || !toolsStatus.whisper}
                style={{ 
                  width: '100%', 
                  padding: '0.75rem',
                  fontSize: '1rem',
                  fontWeight: 600
                }}
                title={!toolsStatus.ffmpeg || !toolsStatus.whisper ? 'Asegúrate de que ffmpeg y Whisper estén instalados' : 'Transcribir el video seleccionado'}
              >
                {isProcessing ? (
                  <>
                    <div className="spinner-small"></div>
                    <span>Transcribiendo...</span>
                  </>
                ) : (
                  '🎤 Transcribir este Video'
                )}
              </button>
              {(!toolsStatus.ffmpeg || !toolsStatus.whisper) && (
                <div style={{
                  marginTop: '0.75rem',
                  padding: '0.75rem',
                  background: '#fff3cd',
                  borderRadius: '4px',
                  fontSize: '0.85rem',
                  color: '#856404',
                  border: '1px solid #ffc107'
                }}>
                  ⚠️ <strong>Herramientas requeridas:</strong> Necesitas tener instalado ffmpeg y Whisper para transcribir. Usa el botón "🔄 Refrescar" para verificar.
                </div>
              )}
            </div>
          )}
        </div>

            {/* Botones de control */}
            <div className="control-buttons">
              {!isRecording ? (
                <button
                  className="btn btn-primary btn-large"
                  onClick={handleStartRecording}
                  disabled={isProcessing}
                  title={saveFolder ? `Grabar video (se guardará en: ${saveFolderDisplay})` : 'Grabar video'}
                >
                  🎬 Iniciar Grabación
                </button>
              ) : (
                <>
                  {!isPaused ? (
                    <button
                      className="btn btn-warning"
                      onClick={pauseRecording}
                    >
                      ⏸ Pausar
                    </button>
                  ) : (
                    <button
                      className="btn btn-primary"
                      onClick={resumeRecording}
                    >
                      ▶ Reanudar
                    </button>
                  )}
                  <button
                    className="btn btn-danger btn-large"
                    onClick={handleStopRecording}
                  >
                    ⏹ Detener Grabación
                  </button>
                </>
              )}
            </div>

            {/* Indicador de grabación */}
            {isRecording && (
              <div className="recording-indicator">
                <span className="recording-dot"></span>
                <span>Grabando...</span>
              </div>
            )}

            {/* Mensajes de error */}
            {error && (
              <div className="error-message">
                <strong>Error:</strong> {error}
              </div>
            )}

            {/* Procesamiento */}
            {isProcessing && (
              <div className="processing-message">
                <div className="spinner"></div>
                <span>{processingStep}</span>
              </div>
            )}
          </div>

          {/* Paso 3: Guardar y Transcribir */}
          {recordingBlob && !isRecording && (
            <div className="step-section">
              <div className="step-number">3</div>
              <h3>Guardar y Transcribir</h3>
              <p className="step-description">
                Asigna un nombre a tu video y guárdalo. Luego podrás transcribirlo si lo deseas.
              </p>
              
              <div className="post-recording-actions">
            <div className="recording-info">
              <p>✅ Video grabado: {(recordingBlob.size / 1024 / 1024).toFixed(2)} MB</p>
            </div>
            
            {/* Campo de nombre del video */}
            <div className="video-name-input-group" style={{ marginBottom: '1rem', width: '100%' }}>
              <label htmlFor="video-name" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600, color: '#333' }}>
                Nombre del video:
              </label>
              <input
                id="video-name"
                type="text"
                value={videoName}
                onChange={handleVideoNameChange}
                placeholder="ejemplo: reunion-2024-01-15"
                disabled={isProcessing || isConvertingVideo}
                maxLength={100}
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  border: `2px solid ${videoNameError ? '#dc3545' : '#ddd'}`,
                  borderRadius: '8px',
                  fontSize: '1rem',
                  fontFamily: 'monospace',
                  transition: 'border-color 0.3s'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = videoNameError ? '#dc3545' : '#667eea';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = videoNameError ? '#dc3545' : '#ddd';
                }}
              />
              {videoNameError && (
                <p style={{ 
                  marginTop: '0.5rem', 
                  color: '#dc3545', 
                  fontSize: '0.85rem',
                  marginBottom: 0
                }}>
                  ⚠️ {videoNameError}
                </p>
              )}
              {!videoNameError && videoName.trim() && (
                <p style={{ 
                  marginTop: '0.5rem', 
                  color: '#28a745', 
                  fontSize: '0.85rem',
                  marginBottom: 0
                }}>
                  ✓ Nombre válido: <strong>{videoName.trim()}.mp4</strong>
                </p>
              )}
              {!videoName.trim() && (
                <p style={{ 
                  marginTop: '0.5rem', 
                  color: '#6c757d', 
                  fontSize: '0.85rem',
                  marginBottom: 0,
                  fontStyle: 'italic'
                }}>
                  💡 Ejemplos válidos: <code>mi-reunion</code>, <code>reunion-2024-01-15</code>, <code>video_grabacion_01</code>
                </p>
              )}
            </div>
            
            <button
              className="btn btn-success"
              onClick={handleSaveVideo}
              disabled={isProcessing || isConvertingVideo || !videoName.trim() || !!videoNameError}
              style={{ width: '100%' }}
            >
              {isConvertingVideo ? (
                <>
                  <div className="spinner-small"></div>
                  <span>Convirtiendo a MP4...</span>
                </>
              ) : (
                '💾 Guardar Video'
              )}
            </button>
            
            {/* Indicador de conversión */}
            {isConvertingVideo && (
              <div className="converting-message" style={{
                marginTop: '1rem',
                padding: '1rem',
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                borderRadius: '8px',
                color: 'white',
                display: 'flex',
                alignItems: 'center',
                gap: '1rem',
                animation: 'pulse 2s infinite'
              }}>
                <div className="spinner-white"></div>
                <div>
                  <strong>🔄 Convirtiendo video a MP4...</strong>
                  <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.9rem', opacity: 0.9 }}>
                    Esto puede tardar unos momentos dependiendo del tamaño del video
                  </p>
                </div>
              </div>
            )}
            {videoPath && (
              <button
                className="btn btn-info"
                onClick={() => handleTranscribe()}
                disabled={isProcessing || !toolsStatus.ffmpeg || !toolsStatus.whisper}
              >
                🎤 Transcribir Audio
              </button>
              )}
            </div>
          </div>
          )}

        {/* Notificaciones */}
        {notification && (
          <div className={`notification notification-${notification.type}`}>
            <span>{notification.message}</span>
            <button 
              className="notification-close"
              onClick={() => setNotification(null)}
            >
              ×
            </button>
          </div>
        )}
      </div>

      {/* Panel de transcripción */}
      <TranscriptionDisplay
        transcription={transcription}
        onSave={handleSaveTranscription}
        isLoading={isProcessing}
      />

      {/* Selector de fuente */}
      <SourceSelector
        isOpen={showSourceSelector}
        onSelect={handleSourceSelected}
        onCancel={handleSourceSelectorCancel}
      />
    </div>
  );
};

export default RecordingPanel;

