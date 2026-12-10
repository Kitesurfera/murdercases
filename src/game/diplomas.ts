// Academia (fase 38): los cursos de las técnicas difíciles, agrupados por rol, y los diplomas que se ganan al aprobar
// su examen. Puro y ligero: lo usan el cliente, el servidor (sincronización de la cuenta y la sala) y los tests.
import type { Difficulty, RoleId, Task } from './types.js';

export type CourseId = 'blood' | 'gunshot' | 'deathtime' | 'insects' | 'tox' | 'dna' | 'trajectory' | 'microscope' | 'antenna' | 'enf';

export interface Course {
  id: CourseId;
  role: RoleId;
  kind: Task['kind'];
  icon: string;
  /** Nivel del generador con el que salen los ejercicios: «la app hace las cuentas» y «cuentas a mano» (examen). */
  auto: Difficulty;
  manual: Difficulty;
}

/** Los cursos, en el orden en que se enseñan (por rol y, dentro de cada rol, de lo más visual a lo más numérico). */
export const COURSES: Course[] = [
  { id: 'blood', role: 'forensic', kind: 'blood', icon: '🩸', auto: 2, manual: 3 },
  { id: 'gunshot', role: 'forensic', kind: 'gunshot', icon: '🎯', auto: 2, manual: 3 },
  { id: 'deathtime', role: 'forensic', kind: 'deathtime', icon: '🌡️', auto: 3, manual: 4 },
  { id: 'insects', role: 'forensic', kind: 'insects', icon: '🪰', auto: 2, manual: 3 },
  { id: 'tox', role: 'forensic', kind: 'tox', icon: '🧪', auto: 2, manual: 3 },
  { id: 'dna', role: 'forensic', kind: 'dna', icon: '🧬', auto: 2, manual: 3 },
  { id: 'trajectory', role: 'csi', kind: 'trajectory', icon: '📐', auto: 2, manual: 3 },
  { id: 'microscope', role: 'csi', kind: 'microscope', icon: '🔬', auto: 2, manual: 3 },
  { id: 'antenna', role: 'analyst', kind: 'antenna', icon: '📡', auto: 2, manual: 3 },
  { id: 'enf', role: 'analyst', kind: 'enf', icon: '🔌', auto: 2, manual: 3 },
];

export const COURSE_IDS: readonly CourseId[] = COURSES.map((c) => c.id);
export const courseOf = (id: string): Course | undefined => COURSES.find((c) => c.id === id);

/** Ejercicios del examen: todos sin pistas, con las cuentas a mano y una sola respuesta cada uno. */
export const EXAM_SIZE = 3;

/** Experiencia que suma cada diploma al rango del Expediente. */
export const DIPLOMA_XP = 100;

/** Un diploma: el curso y cuándo se aprobó el examen. */
export interface Diploma {
  id: CourseId;
  at: number;
}

const isCourse = (x: unknown): x is CourseId => typeof x === 'string' && (COURSE_IDS as readonly string[]).includes(x);

/** Un diploma por curso, en el orden de los cursos. Si hay dos del mismo, se queda el primero que se ganó. */
export function mergeDiplomas(a: Diploma[] = [], b: Diploma[] = []): Diploma[] {
  const by = new Map<CourseId, Diploma>();
  for (const d of [...a, ...b]) {
    const had = by.get(d.id);
    if (!had || d.at < had.at) by.set(d.id, d);
  }
  return COURSE_IDS.filter((id) => by.has(id)).map((id) => by.get(id)!);
}

/** Valida lo que llega del cliente (el servidor no se fía): solo cursos que existen, con fecha. */
export function sanitizeDiplomas(x: unknown): Diploma[] {
  if (!Array.isArray(x)) return [];
  const ok = x
    .filter((d): d is Diploma => typeof d === 'object' && d !== null && isCourse((d as Diploma).id) && typeof (d as Diploma).at === 'number' && Number.isFinite((d as Diploma).at))
    .map((d) => ({ id: d.id, at: d.at }));
  return mergeDiplomas(ok);
}

/** Los cursos aprobados que un jugador manda a la sala (se muestran junto a su nombre). */
export function cleanDiplomaIds(x: unknown): CourseId[] | undefined {
  if (!Array.isArray(x)) return undefined;
  const ids = COURSE_IDS.filter((id) => x.includes(id));
  return ids.length ? ids : undefined;
}
