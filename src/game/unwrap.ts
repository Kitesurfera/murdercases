// Fase 77: cómo se consigue cada papel antes de leerlo. Los documentos que solo se leían (archivo, sobre todo) hay que
// sacarlos del archivador, del sobre, recomponerlos o quitarles el polvo. Se reparte dentro del caso para que no se
// repita la misma maniobra seguida. No cambia el documento ni la solución: solo la forma de llegar a él.
import type { Case, ReadTask, Task } from './types.js';

export type Unwrap = 'drawer' | 'envelope' | 'torn' | 'dust';

const isPaper = (t: Task): t is ReadTask =>
  t.kind === 'read' && (t.role === 'archivist' || t.role === 'analyst') && ['file', 'letter', 'notebook', 'telegram'].includes(t.doc.style);

/** Las maniobras de cada tipo de papel, por orden de turno. */
const TURNS: Record<string, Unwrap[]> = {
  file: ['drawer', 'dust', 'torn'],
  letter: ['envelope', 'torn', 'dust'],
  telegram: ['envelope', 'torn'],
  notebook: ['dust', 'torn'],
};

export function unwrapOf(c: Case, task: Task): Unwrap | null {
  if (c.tutorial || !isPaper(task)) return null;
  const used = new Map<Unwrap, number>();
  for (const t of c.tasks) {
    if (!isPaper(t)) continue;
    const turns = TURNS[t.doc.style];
    // La menos usada hasta aquí; a igualdad, la primera de su turno.
    const u = turns.reduce((a, b) => ((used.get(b) ?? 0) < (used.get(a) ?? 0) ? b : a));
    if (t.id === task.id) return u;
    used.set(u, (used.get(u) ?? 0) + 1);
  }
  return null;
}

/** El rótulo de la carpeta: lo que va tras el punto medio o el título entero. Las personas, por el apellido. */
export function folderName(title: string, people: string[] = []) {
  const name = (title.split(' · ').pop() ?? title).trim();
  const who = people.find((p) => p.toLowerCase() === name.toLowerCase());
  const [first, ...last] = name.split(/\s+/);
  return (who && last.length ? `${last.join(' ')}, ${first}` : name).toUpperCase();
}

/** Los tres cajones del archivador, por inicial. */
export const DRAWERS = ['A – H', 'I – P', 'Q – Z'] as const;
const OTHERS = [
  ['ABAD', 'BERNAL', 'CASTRO', 'DUARTE', 'FERRER', 'GALLEGO', 'HERRERO'],
  ['IBARRA', 'LOZANO', 'MOLINA', 'NAVAS', 'ORTEGA', 'PRIETO'],
  ['QUIROGA', 'RUEDA', 'SALAS', 'TEJADA', 'VIDAL', 'ZAMORA'],
];
export const drawerOf = (name: string) => {
  const ch = name.normalize('NFD').replace(/[^A-Z]/g, '')[0] ?? 'A';
  return ch <= 'H' ? 0 : ch <= 'P' ? 1 : 2;
};
/** Las carpetas de un cajón, en orden alfabético; la buena, solo en el suyo. */
export function foldersIn(drawer: number, name: string): string[] {
  const words = name.split(/[\s,]+/);
  const rest = OTHERS[drawer].filter((x) => !words.includes(x)).slice(0, 5);
  return (drawerOf(name) === drawer ? [...rest, name] : rest).sort((a, b) => a.localeCompare(b));
}
