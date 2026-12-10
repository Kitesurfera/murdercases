// Quién instruye cada caso: el membrete del parte inicial (fase 36, realismo).
// En España investiga la Policía Nacional en las ciudades, la Guardia Civil en el campo, la costa y los trenes,
// y los Mossos d'Esquadra en Cataluña. Los capítulos de 1929 y los del extranjero tienen su propio cuerpo.
// Va aparte de los casos para no tocar sus textos (ni sus traducciones ni los casos generados).
import type { Case } from './types.js';

export type AgencyId = 'pn' | 'gc' | 'me' | 'b29' | 'fr' | 'itpf' | 'ch' | 'at';

const BY_CASE: Record<string, AgencyId> = {
  // Guardia Civil: pueblos, monte, costa, islas y trenes de largo recorrido.
  'belenista-2': 'gc',
  'compana-1': 'gc',
  'compana-2': 'gc',
  'compana-3': 'gc',
  'compana-4': 'gc',
  'europa-1': 'gc',
  'ultimo-tren': 'gc',
  ventisca: 'gc',
  'viento-levante': 'gc',
  'vhs-1987': 'gc',
  'punta-negra': 'gc',
  // Mossos d'Esquadra: Barcelona de hoy.
  'belenista-3': 'me',
  'cupido-2': 'me',
  'codigo-medianoche': 'me',
  // Barcelona, 1929: la Brigada de Investigación Criminal del Cuerpo de Vigilancia.
  'barcelona-1': 'b29',
  'barcelona-2': 'b29',
  'barcelona-3': 'b29',
  'barcelona-4': 'b29',
  'barcelona-5': 'b29',
  // Fuera de España.
  'europa-2': 'fr',
  'europa-3': 'itpf',
  'europa-4': 'ch',
  'europa-5': 'at',
};

export function agencyOf(c: Pick<Case, 'id'>): AgencyId {
  return BY_CASE[c.id] ?? 'pn';
}

/** Número de diligencias, fijo para cada caso (cuatro cifras). */
export function fileNo(c: Pick<Case, 'id'>): string {
  let h = 2166136261;
  for (const ch of c.id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return String(1000 + (h % 9000));
}
