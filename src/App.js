import React from 'react';
import './App.css';
import RecordingPanel from './components/RecordingPanel';

function App() {
  return (
    <div className="App">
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

