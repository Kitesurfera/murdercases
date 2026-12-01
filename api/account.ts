// Función de Vercel: cuentas de detective (registro, inicio de sesión y progreso guardado).
import { handleAccount } from '../server/account.js';

export default {
  fetch(request: Request) {
    return handleAccount(request);
  },
};
