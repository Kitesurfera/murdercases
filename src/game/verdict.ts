// El dictamen (fase 64): qué instrumento le toca a cada pregunta de elegir. Sale del propio enunciado, así que vale para
// los casos escritos, los generados y los que vengan: si las respuestas son horas, un reloj; si son sospechosos, sus
// retratos; si se pregunta por la mano, el golpe visto desde arriba; y si no, el informe.
import type { Case, ChoiceTask } from './types';

export type Hand = 'R' | 'L' | 'X';
export type Tool =
  | { kind: 'clock'; at: Record<string, number> }
  | { kind: 'faces'; who: Record<string, string> }
  | { kind: 'hand'; hand: Record<string, Hand> }
  | { kind: 'cause' }
  | { kind: 'note' };

const NIGHT = /medianoche|midnight|minuit|meia-noite|mezzanotte|mitternacht/i;

/** La primera hora que nombra un texto, en minutos (con a. m./p. m. si las lleva); null si no nombra ninguna. */
export function clockOf(text: string): number | null {
  const m = /(\d{1,2})\s?[:.h]\s?(\d{2})(?:\s?([ap])\.?\s?m)?/i.exec(text);
  if (!m) return NIGHT.test(text) ? 0 : null;
  let h = Number(m[1]);
  if (h > 24 || Number(m[2]) > 59) return null;
  if (m[3]) h = (h % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0);
  return (h % 24) * 60 + Number(m[2]);
}

const HANDS: Record<string, Hand> = { R: 'R', L: 'L', X: 'X', 'o-right': 'R', 'o-left': 'L', 'o-unknown': 'X' };

export function toolOf(c: Pick<Case, 'suspects'>, task: Pick<ChoiceTask, 'options' | 'icon' | 'role'>): Tool {
  const all = <T>(f: (o: { id: string; label: string }) => T | null | undefined): Record<string, T> | null => {
    const out: Record<string, T> = {};
    for (const o of task.options) {
      const v = f(o);
      if (v === null || v === undefined) return null;
      out[o.id] = v;
    }
    return out;
  };
  const hand = all((o) => HANDS[o.id]);
  if (hand && task.options.length === 3) return { kind: 'hand', hand };
  const who = all((o) => c.suspects.find((x) => x.name === o.label)?.id);
  if (who) return { kind: 'faces', who };
  const at = all((o) => clockOf(o.label));
  if (at && new Set(Object.values(at)).size === task.options.length) return { kind: 'clock', at };
  return { kind: task.role === 'forensic' && task.icon === '💀' ? 'cause' : 'note' };
}

/** Dónde cae un golpe: de frente, la derecha de quien pega da en la izquierda de quien lo recibe; por detrás, en el mismo lado. */
export const sideHit = (hand: 'R' | 'L', front: boolean): 'R' | 'L' => (front ? (hand === 'R' ? 'L' : 'R') : hand);
