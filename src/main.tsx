import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/special-elite/latin.css';
import '@fontsource/bebas-neue/latin.css';
import '@fontsource/bebas-neue/latin-ext.css';
import '@fontsource/courier-prime/latin.css';
import '@fontsource/permanent-marker/latin.css';
import './styles.css';
import { App } from './App';
import { installAudioUnlock } from './lib/sfx';

installAudioUnlock();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
