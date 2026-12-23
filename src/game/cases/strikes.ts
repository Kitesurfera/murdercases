// Dónde cuenta el narrador el golpe en la historia de cada caso escrito: qué párrafo y por dónde va (0–1). En la tele, la
// reconstrucción 3D hace caer el golpe justo entonces (lib/storyTime). La fracción sale del texto en español (al lado,
// la frase) y vale para los demás idiomas, que cuentan lo mismo en el mismo orden.
export const STRIKES: Record<string, [number, number]> = {
  'ascensor-7': [1, 0.53], // lo golpeó de frente
  'ultimo-brindis': [2, 0.97], // cayó
  'chef-cocina': [1, 0.38], // le golpeó en la nuca
  'funcion-continuar': [2, 0.58], // Daniel apretó el gatillo
  'sala-12': [1, 0.43], // la estranguló
  carnaval: [2, 0.11], // el abrecartas le alcanzó
  'punta-negra': [2, 0.67], // Bieito lo empujó
  'codigo-medianoche': [2, 0.68], // hasta las 00:12
  'vhs-1987': [1, 0.87], // él la estranguló
  'ultimo-tren': [1, 0.77], // le golpeó en la nuca
  'jaque-mate': [2, 0.41], // cayó sobre el tablero
  'viento-levante': [2, 0.71], // Murió contra las rocas
  ventisca: [1, 0.85], // le golpeó en la nuca
  'relojero-1': [2, 0.31], // golpeó a Vicente
  'relojero-2': [2, 0.13], // Manuela murió dormida
  'relojero-3': [1, 0.85], // lo atravesó
  'relojero-4': [2, 0.28], // disparó
  'relojero-5': [1, 0.76], // lo golpeó con la pesa
  'belenista-1': [2, 0.56], // lo estranguló
  'belenista-2': [2, 0.61], // don Álvaro murió
  'belenista-3': [2, 0.74], // Murió hacia
  'belenista-4': [1, 0.84], // lo apuñaló
  'cupido-1': [2, 0.32], // la golpeó en la nuca
  'cupido-2': [2, 0.40], // lo empujó por la barandilla
  'cupido-3': [2, 0.30], // le clavó por la espalda
  'compana-1': [2, 0.40], // Damián lo mató
  'compana-2': [2, 0.56], // la estranguló
  'compana-3': [2, 0.50], // Marta lo mató
  'compana-4': [2, 0.75], // Inés le disparó
  'europa-1': [2, 0.29], // golpeó a Lucas en la sien
  'europa-2': [2, 0.81], // estaba muerto
  'europa-3': [1, 0.73], // estranguló a Giulia
  'europa-4': [2, 0.31], // lo apuñaló
  'europa-5': [2, 0.13], // lo asfixió
  'barcelona-1': [2, 0.08], // lo empujó al agua
  'barcelona-2': [2, 0.20], // el pelotón disparó
  'barcelona-3': [2, 0.00], // Lo apuñaló
  'barcelona-4': [2, 0.06], // lo empujó por encima
  'barcelona-5': [2, 0.00], // Lo estranguló
};
