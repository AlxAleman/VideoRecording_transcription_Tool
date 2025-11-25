import React, { useState, useEffect } from 'react';
import './App.css';
import RecordingPanel from './components/RecordingPanel';
import Disclaimer from './components/Disclaimer';

function App() {
  const [disclaimerAccepted, setDisclaimerAccepted] = useState(false);

  // Verificar si el disclaimer ya fue aceptado (almacenado en localStorage)
  useEffect(() => {
    const accepted = localStorage.getItem('disclaimerAccepted');
    if (accepted === 'true') {
      setDisclaimerAccepted(true);
    }
  }, []);

  const handleAcceptDisclaimer = () => {
    localStorage.setItem('disclaimerAccepted', 'true');
    setDisclaimerAccepted(true);
  };

  return (
    <div className="App">
      {!disclaimerAccepted && (
        <Disclaimer onAccept={handleAcceptDisclaimer} />
      )}
      <header className="App-header">
        <h1>🎬 Meeting Tool</h1>
        <p>Grabación y transcripción automática de reuniones</p>
      </header>
      <main className="App-main">
        <RecordingPanel />
      </main>
    </div>
  );
}

export default App;

