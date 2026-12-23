// MPL broadcast score graphics for OBS (Browser Source, 1920×1080, transparent).
//   /youtube-score/?matchId=<id>   one match
//   /youtube-score/                the match currently in play
// Read-only: GET requests and Socket.IO subscriptions only.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from '@cricket/client';
import App from './App.jsx';
import './styles/broadcast.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* A render error shows nothing on air and reloads the source after 5 s. */}
    <ErrorBoundary autoReloadMs={5000} fallback={() => null}>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
