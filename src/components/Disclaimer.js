import React, { useState } from 'react';
import './Disclaimer.css';

const Disclaimer = ({ onAccept }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [hasRead, setHasRead] = useState(false);

  return (
    <div className="disclaimer-overlay">
      <div className="disclaimer-modal">
        <div className="disclaimer-header">
          <h2>⚠️ Aviso Legal y Términos de Uso</h2>
        </div>
        
        <div className="disclaimer-content">
          <div className="disclaimer-summary">
            <h3>📋 Resumen Importante</h3>
            <ul>
              <li>✅ <strong>Debe notificar</strong> a todos los participantes antes de grabar</li>
              <li>✅ <strong>Debe obtener consentimiento explícito</strong> de todos los participantes</li>
              <li>✅ <strong>Debe informar</strong> que se usa una herramienta de terceros</li>
              <li>✅ <strong>Debe cumplir</strong> con todas las leyes locales sobre grabación</li>
              <li>⚠️ <strong>Uso bajo su propia responsabilidad</strong></li>
            </ul>
          </div>

          <div className="disclaimer-toggle">
            <button
              className="btn btn-secondary"
              onClick={() => setIsExpanded(!isExpanded)}
            >
              {isExpanded ? '📖 Ocultar' : '📖 Leer Disclaimer Completo'}
            </button>
          </div>

          {isExpanded && (
            <div className="disclaimer-full">
              <div className="disclaimer-section">
                <h4>1. Consentimiento y Notificación</h4>
                <p>
                  <strong>ANTES DE GRABAR:</strong> Debe notificar explícitamente a todos los participantes 
                  que la reunión está siendo grabada y obtener su consentimiento explícito. Debe informar 
                  que se está utilizando una herramienta de terceros para la grabación y transcripción.
                </p>
                <p className="warning-text">
                  ⚠️ En muchas jurisdicciones, grabar sin consentimiento es ILEGAL y puede resultar en 
                  sanciones penales, demandas civiles y responsabilidad por violación de privacidad.
                </p>
              </div>

              <div className="disclaimer-section">
                <h4>2. Privacidad y Protección de Datos</h4>
                <p>
                  Usted es responsable de proteger adecuadamente los archivos grabados. No comparta 
                  grabaciones sin el consentimiento explícito de todos los participantes. Cumpla con 
                  regulaciones de protección de datos (GDPR, CCPA, etc.) según corresponda.
                </p>
              </div>

              <div className="disclaimer-section">
                <h4>3. Herramientas de Terceros</h4>
                <p>
                  Esta aplicación utiliza ffmpeg, Whisper (OpenAI) y Electron. Usted es responsable 
                  de verificar que estas herramientas cumplan con sus requisitos de seguridad y que 
                  el uso cumpla con las políticas de estas herramientas.
                </p>
              </div>

              <div className="disclaimer-section">
                <h4>4. Limitación de Responsabilidad</h4>
                <p>
                  Los desarrolladores no serán responsables por daños directos, indirectos, pérdida de 
                  datos, problemas legales, violaciones de privacidad o cualquier otro daño relacionado 
                  con el uso de este software.
                </p>
              </div>

              <div className="disclaimer-section">
                <h4>5. Sin Garantías</h4>
                <p>
                  Este software se proporciona sin garantías de funcionamiento ininterrumpido, seguridad 
                  de datos, precisión de transcripciones o cumplimiento con requisitos legales específicos.
                </p>
              </div>

              <div className="disclaimer-section">
                <h4>6. Aceptación de Términos</h4>
                <p>
                  Al usar este software, acepta haber leído y entendido este disclaimer, asumir toda 
                  la responsabilidad por el uso, cumplir con todas las leyes aplicables, notificar y 
                  obtener consentimiento de todos los participantes, y eximir a los desarrolladores 
                  de cualquier responsabilidad.
                </p>
              </div>
            </div>
          )}

          <div className="disclaimer-checkbox">
            <label>
              <input
                type="checkbox"
                checked={hasRead}
                onChange={(e) => setHasRead(e.target.checked)}
              />
              <span>
                He leído y entendido el disclaimer. Acepto usar esta herramienta bajo mi propia 
                responsabilidad y me comprometo a notificar y obtener consentimiento de todos 
                los participantes antes de grabar cualquier reunión.
              </span>
            </label>
          </div>
        </div>

        <div className="disclaimer-footer">
          <button
            className="btn btn-primary"
            onClick={onAccept}
            disabled={!hasRead}
          >
            Aceptar y Continuar
          </button>
          <p className="disclaimer-note">
            Si no acepta estos términos, cierre la aplicación.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Disclaimer;

