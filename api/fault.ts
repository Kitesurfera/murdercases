// Función de Vercel: el buzón de «Algo va mal» (Fase 84), en server/fault.ts.
import { handleFault } from '../server/fault.js';

export default {
  fetch(request: Request) {
    return handleFault(request);
  },
};
