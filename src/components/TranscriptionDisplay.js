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
              {transcription.split('\n').map((line, index) => (
                <p key={index}>{line || '\u00A0'}</p>
              ))}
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

