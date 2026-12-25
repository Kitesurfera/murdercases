// Cómo fue el ataque, sacado de los datos del caso (la autopsia, el arma, la hora). Lo usan la reconstrucción 3D
// (src/ar/recon.ts) y la recreación que monta el equipo (theory.ts). Vale para cualquier caso, escrito o generado.
import type { BodyMark, Case, SearchTask } from './types.js';

/** Cómo fue el ataque, tal y como se verá: el golpe, la puñalada, el disparo… o sin el culpable delante. */
export type AttackKind = 'blow' | 'stab' | 'shot' | 'strangle' | 'smother' | 'push' | 'poison' | 'absent';
export interface Attack {
  kind: AttackKind;
  /** Por la espalda (la víctima no lo ve venir). */
  back: boolean;
}

/**
 * Casos escritos cuya autopsia no basta para saber cómo se vería: el gas y el humo (el culpable no está cuando
 * muere), la alergia en el café (es un veneno) y la almohada mientras dormía.
 */
const ATTACK: Record<string, Attack> = {
  'codigo-medianoche': { kind: 'absent', back: false },
  'relojero-2': { kind: 'absent', back: false },
  'viento-levante': { kind: 'absent', back: false },
  'europa-2': { kind: 'poison', back: false },
  'europa-5': { kind: 'smother', back: false },
};

/** El ataque, de las heridas de la autopsia (las mismas que dibuja el cadáver) o, sin autopsia, del arma. */
export function attackOf(c: Pick<Case, 'id' | 'tasks' | 'solution'>): Attack {
  if (ATTACK[c.id]) return ATTACK[c.id];
  const body = c.tasks.find((t) => t.kind === 'body');
  const marks: BodyMark[] = body?.kind === 'body' ? (body.marks ?? []) : [];
  const m = (k: BodyMark['kind']) => marks.find((x) => x.kind === k);
  const gun = m('gunshot');
  if (gun) return { kind: 'shot', back: !!gun.back };
  const stab = m('stab');
  if (stab) return { kind: 'stab', back: !!stab.back };
  // Con lazo, casi siempre por detrás; a mano, de frente (salvo que la autopsia diga otra cosa).
  if (m('ligature')) return { kind: 'strangle', back: true };
  const thr = m('throttle');
  if (thr) return { kind: 'strangle', back: !!thr.back };
  if (m('chemical')) return { kind: 'poison', back: false };
  if (m('fracture')) return { kind: 'push', back: false };
  const blow = marks.find((x) => x.kind === 'contusion' && x.zone === 'head');
  if (blow) return { kind: 'blow', back: !!blow.back };
  if (m('hypoxia')) return { kind: 'absent', back: false };
  const id = c.solution.methodId;
  if (/shot|gun|bullet/.test(id)) return { kind: 'shot', back: false };
  if (/stab|knife|sword|awl|arrow/.test(id)) return { kind: 'stab', back: false };
  if (/strang|cord|cable|scarf/.test(id)) return { kind: 'strangle', back: true };
  if (/poison|cyan|aconite|almond/.test(id)) return { kind: 'poison', back: false };
  if (/push|fall/.test(id)) return { kind: 'push', back: false };
  return { kind: 'blow', back: false };
}

/** Casos con más de una búsqueda: cuál es la de la habitación de la maqueta (por defecto, la primera). */
const SCENE_SEARCH: Record<string, number> = { ventisca: 1 };

/** La búsqueda de la científica en la habitación de la maqueta: sus pruebas van junto a los marcadores. */
export function sceneSearch(c: Pick<Case, 'id' | 'tasks'>): SearchTask | undefined {
  const searches = c.tasks.filter((t): t is SearchTask => t.kind === 'search');
  return searches[SCENE_SEARCH[c.id] ?? 0] ?? searches[0];
}

/** La hora del crimen: la de la pista de la hora de la muerte (el centro del intervalo si lo hay). */
export function crimeMinutes(c: Pick<Case, 'clues'>): number | undefined {
  const tod = Object.values(c.clues).find((x) => x.tod && x.time != null);
  if (!tod || tod.time == null) return undefined;
  const t = tod.until != null ? (tod.time + tod.until) / 2 : tod.time;
  return ((Math.round(t) % 1440) + 1440) % 1440;
}

/** De pie a pie (m), con la distancia que da el tatuaje de pólvora («contact», «d35»… o «distant») más el brazo. */
export function standoffOf(range?: string): number {
  if (range === 'contact') return 0.55;
  const cm = range ? /^d(\d+)$/.exec(range) : null;
  return cm ? Math.min(2, Number(cm[1]) / 100 + 0.55) : 2.1;
}
