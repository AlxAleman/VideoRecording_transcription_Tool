import React from 'react';
import './TranscriptionDisplay.css';

const TranscriptionDisplay = ({ transcription, onSave, isLoading }) => {
  return (
    <div className="transcription-panel">
      <div className="panel-card">
        <div className="transcription-header">
          <h2>📄 Transcripción</h2>
          {transcription && (
            <button
              className="btn btn-success"
              onClick={onSave}
              disabled={isLoading}
            >
              💾 Guardar como .txt
            </button>
          )}
        </div>
        <div className="transcription-content">
          {isLoading ? (
            <div className="loading-state">
              <div className="spinner"></div>
              <p>Procesando transcripción...</p>
            </div>
          ) : transcription ? (
            <div className="transcription-text">
              {transcription.split('\n').map((line, index) => {
                if (!line || !line.trim()) {
                  return <p key={index}>{"\u00A0"}</p>;
                }
                
                // Detectar si la línea contiene formato de diarización: [timestamp] Participante X: texto
                // O formato sin speaker: [timestamp] texto (cuando no hay diarización)
                const diarizationMatch = line.match(/^(\[.*?\])\s*(Participante\s+\d+|SPEAKER_\d+):\s*(.+)$/i);
                const timestampOnlyMatch = line.match(/^(\[.*?\])\s+(.+)$/);
                
                if (diarizationMatch) {
                  // Formato con speaker identificado
                  const [, timestamp, speaker, text] = diarizationMatch;
                  // Extraer número de participante para asignar color
                  const speakerNumMatch = speaker.match(/\d+/);
                  const speakerNum = speakerNumMatch ? parseInt(speakerNumMatch[0]) : 0;
                  
                  // Colores para diferentes hablantes (usar colores suaves)
                  const speakerColors = [
                    '#0066cc', // Azul para Participante 1
                    '#cc6600', // Naranja para Participante 2
                    '#006600', // Verde para Participante 3
                    '#6600cc', // Morado para Participante 4
                    '#cc0066', // Rosa para Participante 5
                    '#0066cc'  // Volver a azul si hay más
                  ];
                  
                  const speakerColor = speakerColors[(speakerNum - 1) % speakerColors.length];
                  
                  return (
                    <p key={index} className="transcription-line-with-speaker">
                      <span className="transcription-timestamp">{timestamp}</span>{' '}
                      <span className="transcription-speaker" style={{ color: speakerColor, fontWeight: '600' }}>
                        {speaker}:
                      </span>{' '}
                      <span className="transcription-text-content">{text}</span>
                    </p>
                  );
                } else if (timestampOnlyMatch) {
                  // Formato sin speaker (solo timestamp y texto) - cuando no hay diarización
                  const [, timestamp, text] = timestampOnlyMatch;
                  return (
                    <p key={index} className="transcription-line-with-speaker">
                      <span className="transcription-timestamp">{timestamp}</span>{' '}
                      <span className="transcription-text-content">{text}</span>
                    </p>
                  );
                }
                
                // Línea normal (sin formato de timestamp)
                return <p key={index}>{line}</p>;
              })}
            </div>
          ) : (
            <div className="empty-state-modern">
              <p>🎤 La transcripción aparecerá aquí</p>
              <small>Graba un video, guárdalo y luego transcríbelo para ver el resultado</small>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TranscriptionDisplay;

