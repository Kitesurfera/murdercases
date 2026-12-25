// Fase 84: «Algo va mal». Un aviso de fallo: qué pasa, dónde y en qué estado estaba la partida, sin datos de nadie.
export const FAULT_KINDS = ['stuck', 'read', 'text', 'sound', 'lost', 'other'] as const;
export type FaultKind = (typeof FAULT_KINDS)[number] | 'crash';
export type FaultWhere = 'phone' | 'tv';

export const FAULT_TEXT_MAX = 400;

/** Lo que la app apunta sola. Va en claro en la lista de avisos: aquí no entra nada personal. */
export interface FaultInfo {
  screen: string;
  lang?: string;
  caseId?: string;
  task?: string;
  kind?: string;
  tab?: string;
  role?: string;
  /** Tareas ya resueltas y minuto de la partida. */
  solved?: string[];
  minute?: number;
  players?: number;
  remote?: boolean;
  tv?: boolean;
  view?: string;
  device?: string;
  app?: string;
  online?: boolean;
  errors?: string[];
}

export interface FaultReport {
  kind: FaultKind;
  where: FaultWhere;
  info: FaultInfo;
  /** Lo que escribió quien avisa y lo que se leía en su pantalla: solo se ven con el código del aviso. */
  text?: string;
  seen?: string;
}

const str = (v: unknown, n: number) => (typeof v === 'string' && v.trim() ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').trim().slice(0, n) : undefined);
const list = (v: unknown, n: number, len: number) => (Array.isArray(v) ? v.map((x) => str(x, len)).filter((x): x is string => !!x).slice(0, n) : undefined);
const num = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : undefined);

/** Deja solo lo esperado, con tope de tamaño. Null si no es un aviso. */
export function cleanFault(raw: unknown): FaultReport | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, any>;
  if (r.kind !== 'crash' && !(FAULT_KINDS as readonly string[]).includes(r.kind)) return null;
  const i = r.info && typeof r.info === 'object' ? r.info : {};
  const out: FaultReport = {
    kind: r.kind,
    where: r.where === 'tv' ? 'tv' : 'phone',
    info: {
      screen: str(i.screen, 40) ?? '?',
      lang: str(i.lang, 5),
      caseId: str(i.caseId, 80),
      task: str(i.task, 60),
      kind: str(i.kind, 30),
      tab: str(i.tab, 20),
      role: str(i.role, 30),
      solved: list(i.solved, 60, 60),
      minute: num(i.minute, 100_000),
      players: num(i.players, 9),
      remote: i.remote === true || undefined,
      tv: i.tv === true || undefined,
      view: str(i.view, 40),
      device: str(i.device, 220),
      app: str(i.app, 60),
      online: typeof i.online === 'boolean' ? i.online : undefined,
      errors: list(i.errors, 5, 400),
    },
    text: str(r.text, FAULT_TEXT_MAX),
    seen: str(r.seen, 1500),
  };
  return JSON.parse(JSON.stringify(out));
}

/** Tacha los nombres del equipo (y el código de la sala) de un texto. */
export function scrub(text: string, words: string[]): string {
  for (const w of [...words].filter((w) => w.trim().length > 1).sort((a, b) => b.length - a.length)) text = text.split(w).join('▮');
  return text;
}
