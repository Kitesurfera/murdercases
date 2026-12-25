/** ¿Se piden las partidas con llamada anónima (fase 86)? `mc:duo=0` la quita, como «Prueba y manual» (pruebas automáticas). */
export function callsOn(): boolean {
  try {
    return localStorage.getItem('mc:duo') !== '0';
  } catch {
    return true;
  }
}
