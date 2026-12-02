import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/special-elite/latin.css';
import '@fontsource/bebas-neue/latin.css';
import '@fontsource/bebas-neue/latin-ext.css';
import '@fontsource/courier-prime/latin.css';
import '@fontsource/permanent-marker/latin.css';
import './styles.css';
import { App } from './App';
import { startAccountSync } from './lib/account';
import { purgeDrafts } from './lib/draft';
import { purgeNotes } from './lib/notes';
import { purgeLocalRooms } from './lib/localRoom';
import { installAudioUnlock } from './lib/sfx';

installAudioUnlock();
startAccountSync();
purgeDrafts();
purgeNotes();
purgeLocalRooms();

// Modo sin conexión: el service worker guarda la app en el móvil (solo en la versión compilada).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
