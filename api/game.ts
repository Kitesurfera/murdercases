// Función de Vercel: todo el servidor del juego vive en server/handler.ts.
import { handleGame } from '../server/handler.js';

export default {
  fetch(request: Request) {
    return handleGame(request);
  },
};
