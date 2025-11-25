import { useState, useRef, useCallback } from 'react';

const useScreenRecording = () => {
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [recordingBlob, setRecordingBlob] = useState(null);
  const [error, setError] = useState(null);

  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const streamRef = useRef(null);
  const selectedSourceIdRef = useRef(null);

  const startRecording = useCallback(async (sourceId = null) => {
    try {
      setError(null);
      chunksRef.current = [];

      console.log('[RECORDING] Iniciando proceso de grabación...');
      
      let stream;
      
      // Guardar el sourceId seleccionado
      selectedSourceIdRef.current = sourceId;

      // Verificar que la API esté disponible
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('La API de captura de medios no está disponible.');
      }

      // Obtener el stream usando el sourceId proporcionado
      if (sourceId) {
        // Usar getUserMedia con constraints específicas de Electron para la fuente seleccionada
        console.log('[RECORDING] Usando getUserMedia con desktopCapturer sourceId:', sourceId);
        
        try {
          // Primero intentar capturar video y audio del sistema juntos
          stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              mandatory: {
                chromeMediaSource: 'desktop',
                chromeMediaSourceId: sourceId
              }
            },
            video: {
              mandatory: {
                chromeMediaSource: 'desktop',
                chromeMediaSourceId: sourceId
              }
            }
          });
          console.log('[RECORDING] ✓ Stream obtenido usando desktopCapturer con fuente seleccionada (video + audio del sistema)');
        } catch (getUserMediaError) {
          console.warn('[RECORDING] Error al capturar audio del sistema:', getUserMediaError.message);
          console.log('[RECORDING] Intentando capturar solo video...');
          
          // Si falla con audio, intentar solo con video
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              video: {
                mandatory: {
                  chromeMediaSource: 'desktop',
                  chromeMediaSourceId: sourceId
                }
              }
            });
            console.log('[RECORDING] ✓ Stream obtenido solo con video (audio del sistema no disponible)');
            
            // Intentar agregar audio del micrófono como alternativa
            try {
              const audioStream = await navigator.mediaDevices.getUserMedia({
                audio: {
                  echoCancellation: true,
                  noiseSuppression: true,
                  sampleRate: 48000
                }
              });
              
              // Agregar tracks de audio del micrófono al stream de video
              audioStream.getAudioTracks().forEach(track => {
                stream.addTrack(track);
              });
              console.log('[RECORDING] ✓ Audio del micrófono agregado como alternativa');
              setError('Advertencia: No se pudo capturar audio del sistema. Se está grabando audio del micrófono.');
            } catch (audioError) {
              console.warn('[RECORDING] No se pudo agregar audio del micrófono:', audioError);
              setError('Advertencia: No se está capturando audio. Solo se grabará video.');
            }
          } catch (videoError) {
            console.error('[RECORDING] Error al capturar video:', videoError);
            throw new Error(`Error al capturar la ventana/pantalla seleccionada: ${videoError.message}`);
          }
        }
      } else {
        // Método estándar - esto DEBERÍA mostrar un popup del sistema
        console.log('[RECORDING] Solicitando acceso usando getDisplayMedia...');
        console.log('[RECORDING] Esto DEBERÍA mostrar un diálogo del sistema pidiendo permisos...');
        
        if (!navigator.mediaDevices.getDisplayMedia) {
          throw new Error('getDisplayMedia no está disponible. Verifica tu versión de Electron.');
        }
        
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true
        });
        
        console.log('[RECORDING] ✓ Stream obtenido - usuario permitió el acceso');
      }
      
      // Agregar audio del micrófono si no hay audio del sistema

      // Verificar que el stream tenga tracks de audio
      const audioTracks = stream.getAudioTracks();
      console.log('Audio tracks disponibles:', audioTracks.length);
      
      if (audioTracks.length === 0) {
        console.warn('No se detectaron tracks de audio. Intentando agregar audio del micrófono...');
        
        // Intentar agregar audio del micrófono como fallback
        try {
          const audioStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              sampleRate: 48000
            }
          });
          
          // Agregar tracks de audio al stream de pantalla
          audioStream.getAudioTracks().forEach(track => {
            stream.addTrack(track);
          });
        } catch (audioError) {
          console.warn('No se pudo agregar audio del micrófono:', audioError);
          setError('Advertencia: No se está capturando audio. Solo se grabará video.');
        }
      }

      // Log de información del stream
      console.log('Stream configurado:');
      console.log('  - Video tracks:', stream.getVideoTracks().length);
      console.log('  - Audio tracks:', stream.getAudioTracks().length);
      stream.getAudioTracks().forEach((track, index) => {
        console.log(`  - Audio track ${index}:`, track.label, track.enabled ? '✓' : '✗');
      });

      streamRef.current = stream;

      // Manejar cuando el usuario detiene la compartición desde el navegador
      stream.getVideoTracks()[0].addEventListener('ended', () => {
        stopRecording();
      });

      // Crear MediaRecorder con configuraciones optimizadas para menor tamaño
      const options = {
        mimeType: 'video/webm;codecs=vp9,opus',
        videoBitsPerSecond: 1000000, // 1 Mbps (reducido para archivos más pequeños)
        audioBitsPerSecond: 96000    // 96 kbps para audio (calidad suficiente)
      };

      // Fallback si vp9 no está disponible
      if (!MediaRecorder.isTypeSupported(options.mimeType)) {
        console.log('VP9 no disponible, intentando VP8...');
        options.mimeType = 'video/webm;codecs=vp8,opus';
      }

      if (!MediaRecorder.isTypeSupported(options.mimeType)) {
        console.log('VP8 no disponible, usando formato por defecto...');
        options.mimeType = 'video/webm';
      }

      console.log('Usando formato de grabación:', options.mimeType);
      
      const mediaRecorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = mediaRecorder;

      // Manejar datos de grabación
      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
          console.log('Chunk recibido:', event.data.size, 'bytes');
        } else {
          console.warn('Chunk vacío recibido');
        }
      };

      // Manejar fin de grabación
      mediaRecorder.onstop = () => {
        console.log('Grabación finalizada. Chunks recolectados:', chunksRef.current.length);
        
        // Si no hay chunks, puede ser que no se hayan capturado datos
        if (chunksRef.current.length === 0) {
          console.error('¡Advertencia: No se capturaron chunks de video!');
          setError('No se capturaron datos de video. Por favor intenta de nuevo.');
          return;
        }
        
        // Crear blob con todos los chunks
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        console.log('Blob creado:', blob.size, 'bytes');
        
        if (blob.size === 0) {
          console.error('¡Error: El blob está vacío!');
          setError('El video grabado está vacío. Por favor intenta de nuevo.');
          return;
        }
        
        setRecordingBlob(blob);
        
        // Detener todos los tracks
        if (streamRef.current) {
          streamRef.current.getTracks().forEach(track => {
            track.stop();
            console.log('Track detenido:', track.kind, track.label);
          });
          streamRef.current = null;
        }
      };

      // Manejar errores
      mediaRecorder.onerror = (event) => {
        setError('Error en la grabación: ' + event.error);
        setIsRecording(false);
      };

      // Iniciar grabación
      // Usar timeslice más pequeño para mejor captura de datos
      if (mediaRecorder.state === 'inactive') {
        try {
          mediaRecorder.start(250); // Capturar datos cada 250ms para mejor calidad
          console.log('MediaRecorder.start() llamado');
          
          // Establecer estado inmediatamente
          setIsRecording(true);
          setIsPaused(false);
          
          // Verificar que el estado cambió correctamente después de un momento
          setTimeout(() => {
            if (mediaRecorder.state === 'recording') {
              console.log('✓ Grabación confirmada. Estado:', mediaRecorder.state);
            } else {
              console.error('✗ Error: MediaRecorder no está en estado recording. Estado actual:', mediaRecorder.state);
              setError('Error: No se pudo iniciar la grabación correctamente');
              setIsRecording(false);
              
              // Detener tracks si hay error
              if (streamRef.current) {
                streamRef.current.getTracks().forEach(track => track.stop());
                streamRef.current = null;
              }
            }
          }, 200);
        } catch (startError) {
          console.error('Error al iniciar MediaRecorder:', startError);
          setError('Error al iniciar la grabación: ' + startError.message);
          setIsRecording(false);
          
          // Detener tracks si hay error
          if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
          }
        }
      } else {
        console.warn('MediaRecorder ya está activo. Estado:', mediaRecorder.state);
        setIsRecording(true);
        setIsPaused(false);
      }

    } catch (err) {
      setError('Error al iniciar la grabación: ' + err.message);
      console.error('Error al iniciar grabación:', err);
      
      // Asegurar que los streams se detengan si hay error
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
    }
  }, []);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      console.log('Deteniendo grabación... Estado actual:', mediaRecorderRef.current.state);
      
      // Solicitar datos finales antes de detener
      if (mediaRecorderRef.current.state === 'recording' || mediaRecorderRef.current.state === 'paused') {
        try {
          mediaRecorderRef.current.requestData();
        } catch (e) {
          console.warn('Error al solicitar datos finales:', e);
        }
      }
      
      // Detener después de un breve delay para asegurar que se procesen los datos
      setTimeout(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          try {
            mediaRecorderRef.current.stop();
            console.log('MediaRecorder detenido. Estado:', mediaRecorderRef.current.state);
          } catch (e) {
            console.error('Error al detener MediaRecorder:', e);
          }
        }
      }, 200);
      
      setIsRecording(false);
      setIsPaused(false);
    } else {
      console.warn('MediaRecorder no está activo o no existe');
      setIsRecording(false);
      setIsPaused(false);
    }

    // Asegurar que todos los tracks se detengan después de un delay
    setTimeout(() => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => {
          track.stop();
          console.log('Track detenido:', track.kind, track.label);
        });
        streamRef.current = null;
      }
    }, 1000); // Dar más tiempo para que se procesen los datos finales
  }, []);

  const pauseRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording && !isPaused) {
      mediaRecorderRef.current.pause();
      setIsPaused(true);
    }
  }, [isRecording, isPaused]);

  const resumeRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording && isPaused) {
      mediaRecorderRef.current.resume();
      setIsPaused(false);
    }
  }, [isRecording, isPaused]);

  return {
    isRecording,
    isPaused,
    recordingBlob,
    error,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording
  };
};

export default useScreenRecording;

