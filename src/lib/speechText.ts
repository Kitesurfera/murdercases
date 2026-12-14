// Texto para leer en voz alta: lo usan la voz del sistema (lib/voice) y las grabaciones (lib/voiceKey, tools/voices).

/** Texto apto para leer en voz alta: sin emojis, comillas ni separadores visuales. */
export function cleanForSpeech(text: string): string {
  return text
    .replace(/\p{Extended_Pictographic}|️|‍/gu, '')
    .replace(/\s+·\s+/g, '. ')
    .replace(/\s+[—–]\s+/g, ', ')
    .replace(/[«»“”„"]/g, '')
    .replace(/(^|[\s(])[‘‚']|[‘’'](?=[\s).,;:!?]|$)/g, '$1')
    .replace(/…/g, '...')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Trocea en frases (y las muy largas, por comas) de como mucho `max` caracteres. */
export function splitForSpeech(text: string, max = 200): string[] {
  const clean = cleanForSpeech(text);
  if (!clean) return [];
  const sentences = clean.match(/[^.!?…]+(?:[.!?…]+|$)/g)?.map((x) => x.trim()).filter(Boolean) ?? [clean];
  const out: string[] = [];
  const push = (piece: string) => {
    const last = out[out.length - 1];
    if (last && last.length + 1 + piece.length <= max) out[out.length - 1] = `${last} ${piece}`;
    else out.push(piece);
  };
  for (const sen of sentences) {
    if (sen.length <= max) {
      push(sen);
      continue;
    }
    let cur = '';
    for (const part of sen.split(/(?<=[,;:])\s+/)) {
      if (cur && cur.length + 1 + part.length > max) {
        out.push(cur);
        cur = part;
      } else cur = cur ? `${cur} ${part}` : part;
    }
    if (cur) out.push(cur);
  }
  return out;
}

/** Comillas de apertura y su cierre: «…» (es, fr, pt, it, de), “…” (en), „…“ y »…« (de). */
const QUOTES: Record<string, string> = { '«': '»', '“': '”', '„': '“', '»': '«', '"': '"' };

export interface StagePart {
  text: string;
  /** Acotación: la cuenta el narrador, no el personaje. */
  aside: boolean;
}

/**
 * Una réplica con acotación detrás: «…no subí a la sala 12, se lo juro.» Se sube el cuello de la bata…
 * Lo que va entre las comillas lo dice el personaje; lo de después, el narrador. Una réplica sin acotación es
 * toda del personaje (las comillas de dentro, «a revisar la linterna», no cuentan: se busca el último cierre).
 */
export function splitStage(text: string): StagePart[] {
  const t = text.trim();
  if (!t) return [];
  const close = QUOTES[t[0]];
  const end = close ? t.lastIndexOf(close) : -1;
  const rest = end > 0 ? t.slice(end + 1) : '';
  const aside = rest.replace(/^[\s.,;:!?…]+/, '').trim();
  if (!/\p{L}/u.test(aside)) return [{ text: t, aside: false }];
  // La frase dicha acaba en punto aunque el punto se quede fuera de las comillas («…no había nadie».).
  const said = t.slice(0, end + 1) + (/[.!?…]\s*$/.test(t.slice(1, end)) ? '' : '.');
  return [
    { text: said, aside: false },
    { text: aside, aside: true },
  ];
}
