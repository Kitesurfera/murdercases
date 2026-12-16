// Función de Vercel: las voces de Azure de los casos generados (Fase 40), en server/tts.ts.
import { handleVoice } from '../server/tts.js';

export default {
  fetch(request: Request) {
    return handleVoice(request);
  },
};
