import { describe, expect, it } from 'vitest';
import { cleanForSpeech, pickVoice, splitForSpeech, voiceGender, type VoiceLike } from '../src/lib/voice';
import { briefingSpeech, clueSpeech, resultSpeech } from '../src/lib/narration';
import { buildCase } from '../src/game/catalog';
import { STRINGS } from '../src/i18n/strings';

const V = (name: string, lang: string, localService = true): VoiceLike => ({ name, lang, localService });

// Voces típicas de un iPhone en español, más alguna de otro idioma y una de red.
const IPHONE: VoiceLike[] = [
  V('Mónica', 'es-ES'),
  V('Jorge', 'es-ES'),
  V('Paulina', 'es-MX'),
  V('Juan', 'es-MX'),
  V('Samantha', 'en-US'),
  V('Daniel', 'en-GB'),
  V('Google español', 'es-ES', false),
];

describe('voz: sexo de las voces', () => {
  it('reconoce nombres de Apple, Google y Microsoft', () => {
    expect(voiceGender('Mónica')).toBe('f');
    expect(voiceGender('Jorge')).toBe('m');
    expect(voiceGender('Google UK English Male')).toBe('m');
    expect(voiceGender('Google UK English Female')).toBe('f');
    expect(voiceGender('Microsoft Pablo - Spanish (Spain)')).toBe('m');
    expect(voiceGender('Amélie')).toBe('f');
    expect(voiceGender('Google español')).toBeUndefined();
  });
});

describe('voz: elegir la voz de un personaje', () => {
  it('usa la variante regional del texto y el sexo del personaje', () => {
    const m = pickVoice(IPHONE, 'es', { gender: 'm', seed: 'Damián Couceiro' });
    expect(m.voice?.name).toBe('Jorge');
    const f = pickVoice(IPHONE, 'es', { gender: 'f', seed: 'Elvira Mendívil' });
    expect(f.voice?.name).toBe('Mónica');
    expect(f.lang).toBe('es-ES');
  });

  it('es estable: el mismo personaje suena igual en todos los móviles', () => {
    const a = pickVoice(IPHONE, 'es', { gender: 'f', seed: 'Cristina Valle' });
    const b = pickVoice([...IPHONE].reverse(), 'es', { gender: 'f', seed: 'Cristina Valle' });
    expect(a.voice?.name).toBe(b.voice?.name);
    expect(a.pitch).toBe(b.pitch);
    expect(a.rate).toBe(b.rate);
  });

  it('personajes distintos suenan distinto aunque compartan voz', () => {
    const seeds = ['Rafa Mollà', 'Andrés Peinado', 'Benito Lázaro', 'Xoán Barreiro', 'Lisardo Pazos', 'Ricardo Ibáñez'];
    const sounds = new Set(seeds.map((seed) => JSON.stringify(pickVoice(IPHONE, 'es', { gender: 'm', seed }))));
    expect(sounds.size).toBeGreaterThan(3);
  });

  it('sin voz de su sexo, corrige el tono', () => {
    const onlyFemale = [V('Amélie', 'fr-FR')];
    const man = pickVoice(onlyFemale, 'fr', { gender: 'm', seed: 'Ignacio' });
    const woman = pickVoice(onlyFemale, 'fr', { gender: 'f', seed: 'Ignacio' });
    expect(man.voice?.name).toBe('Amélie');
    expect(man.pitch).toBeLessThan(woman.pitch);
  });

  it('prefiere las voces locales a las de red', () => {
    const p = pickVoice([V('Google português de Portugal', 'pt-PT', false), V('Joana', 'pt-PT')], 'pt', { seed: 'x' });
    expect(p.voice?.name).toBe('Joana');
  });

  it('sin voces del idioma no elige ninguna (el navegador usa la suya) y marca el idioma', () => {
    const p = pickVoice(IPHONE, 'de', { gender: 'm', seed: 'Markus' });
    expect(p.voice).toBeNull();
    expect(p.lang).toBe('de-DE');
  });

  it('el narrador va más lento y grave', () => {
    const n = pickVoice(IPHONE, 'es', { narrator: true, seed: 'narrador' });
    expect(n.rate).toBeLessThan(1);
    expect(n.pitch).toBeLessThanOrEqual(0.95);
    expect(n.voice?.name).toBe('Jorge');
  });
});

describe('voz: preparar el texto', () => {
  it('quita emojis, comillas y separadores', () => {
    expect(cleanForSpeech('📌 «Esta noche viene uno de los chicos» · 22:30')).toBe('Esta noche viene uno de los chicos. 22:30');
    expect(cleanForSpeech('“I’ll never forgive myself.” — Elvira')).toBe('I’ll never forgive myself., Elvira');
    expect(cleanForSpeech("All'una e mezza, dell'ora")).toBe("All'una e mezza, dell'ora");
  });

  it('trocea por frases y no pasa del máximo', () => {
    const text = 'Primera frase. ¿Segunda? ¡Tercera! ' + 'Una frase muy larga, con comas, '.repeat(12) + 'y fin.';
    const parts = splitForSpeech(text, 120);
    expect(parts.length).toBeGreaterThan(2);
    expect(parts.every((p) => p.length <= 120)).toBe(true);
    expect(parts.join(' ').replace(/\s+/g, ' ')).toBe(cleanForSpeech(text));
  });

  it('un texto vacío no dice nada', () => {
    expect(splitForSpeech(' 🕰️ ')).toEqual([]);
  });
});

describe('voz: lo que lee el narrador', () => {
  const c = buildCase({ id: 'relojero-5' }, 'es')!;
  const s = STRINGS.es;

  it('el parte: título, lugar y la introducción', () => {
    const t = briefingSpeech(c, s).join(' ');
    expect(t).toContain(c.title);
    expect(t).toContain(c.place);
    for (const p of c.intro) expect(t).toContain(p);
  });

  it('las pistas nuevas', () => {
    const clue = Object.values(c.clues)[0];
    expect(clueSpeech(clue.text, s)).toContain(clue.text);
  });

  it('el desenlace: el sello y la historia', () => {
    const win = resultSpeech(c, true, s).join(' ');
    expect(win).toContain(s.result.solved);
    for (const p of c.solution.story) expect(win).toContain(p);
    expect(resultSpeech(c, false, s)[0]).toContain(s.result.failed);
  });

  it('en los seis idiomas', () => {
    for (const lang of ['es', 'en', 'fr', 'pt', 'it', 'de'] as const) {
      expect(STRINGS[lang].voice.newClue).toContain('{text}');
      expect(STRINGS[lang].settings.voice.length).toBeGreaterThan(2);
    }
  });
});
