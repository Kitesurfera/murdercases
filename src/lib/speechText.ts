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
