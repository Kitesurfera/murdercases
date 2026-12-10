// Época de la escena, para vestir la habitación 3D (suelo, paredes, muebles y lo que hay encima del
// escritorio). Va fuera de los casos: solo cambia el aspecto de la maqueta, no el caso.
import { createContext } from 'react';

export type Era = 'old' | '80s' | 'rustic' | 'modern';

/** Casos escritos que no pasan en la actualidad. Los generados y el resto son de hoy. */
const ERA: Record<string, Era> = {
  // Barcelona, 1929
  'barcelona-1': 'old',
  'barcelona-2': 'old',
  'barcelona-3': 'old',
  'barcelona-4': 'old',
  'barcelona-5': 'old',
  'vhs-1987': '80s',
  // Casas de piedra de Galicia y el refugio de montaña: madera vieja, yeso basto.
  'compana-1': 'rustic',
  'compana-2': 'rustic',
  'compana-3': 'rustic',
  'compana-4': 'rustic',
  'belenista-2': 'rustic',
  ventisca: 'rustic',
};

export function era(caseId?: string | null): Era {
  return (caseId && ERA[caseId]) || 'modern';
}

/** La pantalla de la tarea dice de qué época es la escena (DioramaView la lee). */
export const SceneEra = createContext<Era>('modern');
