import React, { useState, useEffect } from 'react';
import './SourceSelector.css';

const SourceSelector = ({ onSelect, onCancel, isOpen }) => {
  const [sources, setSources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedSource, setSelectedSource] = useState(null);

  useEffect(() => {
    if (isOpen) {
      loadSources();
    }
  }, [isOpen]);

  const loadSources = async () => {
    if (!window.electronAPI || !window.electronAPI.getDesktopSources) {
      setError('La API de Electron no está disponible');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      
      const result = await window.electronAPI.getDesktopSources({
        types: ['window', 'screen']
      });

      if (result.success && result.sources) {
        setSources(result.sources);
      } else {
        setError('No se pudieron obtener las fuentes de captura');
      }
    } catch (err) {
      console.error('Error al cargar fuentes:', err);
      setError('Error al cargar fuentes de captura: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = () => {
    if (selectedSource) {
      onSelect(selectedSource);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="source-selector-overlay">
      <div className="source-selector-modal">
        <div className="source-selector-header">
          <h2>🎬 Seleccionar Ventana o Pantalla</h2>
          <button className="close-button" onClick={onCancel}>×</button>
        </div>

        <div className="source-selector-content">
          {loading && (
            <div className="loading-sources">
              <div className="spinner"></div>
              <p>Cargando ventanas y pantallas disponibles...</p>
            </div>
          )}

          {error && (
            <div className="error-message">
              <strong>Error:</strong> {error}
              <button onClick={loadSources} className="btn-retry">
                Reintentar
              </button>
            </div>
          )}

          {!loading && !error && sources.length === 0 && (
            <div className="no-sources">
              <p>No se encontraron ventanas o pantallas disponibles.</p>
            </div>
          )}

          {!loading && !error && sources.length > 0 && (
            <div className="sources-grid">
              {sources.map((source) => (
                <div
                  key={source.id}
                  className={`source-item ${selectedSource?.id === source.id ? 'selected' : ''}`}
                  onClick={() => setSelectedSource(source)}
                >
                  <div className="source-thumbnail">
                    <img src={source.thumbnail} alt={source.name} />
                  </div>
                  <div className="source-name">{source.name}</div>
                  {selectedSource?.id === source.id && (
                    <div className="selected-indicator">✓</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="source-selector-footer">
          <button className="btn btn-secondary" onClick={onCancel}>
            Cancelar
          </button>
          <button
            className="btn btn-primary"
            onClick={handleSelect}
            disabled={!selectedSource || loading}
          >
            🎬 Grabar Seleccionado
          </button>
        </div>
      </div>
    </div>
  );
};

export default SourceSelector;

