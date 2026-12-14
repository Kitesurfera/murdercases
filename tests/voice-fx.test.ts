// Fase 39B: interpretación y ambiente de las voces (acotaciones, nervios, sala, cinta y veredicto).
import { describe, expect, it } from 'vitest';
import { buildCase } from '../src/game/catalog';
import { STRINGS } from '../src/i18n/strings';
import { splitStage } from '../src/lib/speechText';
import { nervesLevel, nervesRate, roomImpulse, ttsTone } from '../src/lib/voiceFx';
import { caseVoiceLines, commonVoiceLines } from '../src/lib/voiceLines';
import { NARRATOR_SEED, spokenText } from '../src/lib/voiceKey';

describe('voz: acotaciones', () => {
  it('lo que va entre comillas lo dice el personaje y lo de después, el narrador', () => {
    expect(splitStage('«…Volví, sí. Pero no subí a la sala 12, se lo juro.» Se sube el cuello de la bata: tiene un arañazo fresco.')).toEqual([
      { text: '«…Volví, sí. Pero no subí a la sala 12, se lo juro.»', aside: false },
      { text: 'Se sube el cuello de la bata: tiene un arañazo fresco.', aside: true },
    ]);
    // El punto fuera de las comillas: la frase dicha acaba en punto igual.
    expect(splitStage('«…Subí a fumar tranquilo, ¿y qué? Allí no había nadie». Se recoloca el guante.')).toEqual([
      { text: '«…Subí a fumar tranquilo, ¿y qué? Allí no había nadie».', aside: false },
      { text: 'Se recoloca el guante.', aside: true },
    ]);
    expect(splitStage('“…I went back, yes.” He pulls up his collar: there’s a fresh scratch.')[1]).toEqual({ text: 'He pulls up his collar: there’s a fresh scratch.', aside: true });
  });

  it('las comillas de dentro y las réplicas sin acotación son todas del personaje', () => {
    for (const t of [
      '«El de Portos, Bieito. Todas las noches, «a revisar la linterna». Anselmo estaba harto de él.»',
      '«Desde el jueves, furioso. Había encontrado «facturas raras» en la subvención. No me quiso decir de quién».',
      '“The Port Authority man, Bieito. Every night, “to check the lantern”. Anselmo was sick of him.”',
      'Hasta aquí.',
      '«Hasta aquí».',
    ])
      expect(splitStage(t)).toEqual([{ text: t, aside: false }]);
    expect(splitStage('  ')).toEqual([]);
  });

  it('en las grabaciones del caso la acotación es del narrador', () => {
    for (const lang of ['es', 'en'] as const) {
      const c = buildCase({ id: 'sala-12' }, lang)!;
      const { lines } = caseVoiceLines(c, STRINGS[lang]);
      const gonzalo = c.suspects.find((p) => p.name.startsWith('Gonzalo'))!;
      const mine = lines.filter((l) => l.seed === gonzalo.name).map((l) => l.text);
      expect(mine.some((t) => /arañazo|scratch/.test(t))).toBe(false);
      expect(lines.some((l) => l.seed === NARRATOR_SEED && /^(Se sube el cuello|He pulls up his collar)/.test(l.text))).toBe(true);
    }
  });
});

describe('voz: nervios', () => {
  it('no se notan hasta 30 y del todo a 100', () => {
    expect(nervesLevel(0)).toBe(0);
    expect(nervesLevel(30)).toBe(0);
    expect(nervesLevel(100)).toBe(1);
    expect(nervesLevel(65)).toBeGreaterThan(0.3);
    expect(nervesLevel(65)).toBeLessThan(0.7);
    expect(nervesRate(100)).toBeCloseTo(1.03);
    expect(nervesRate()).toBe(1);
  });

  it('con la voz del aparato: más agudo y rápido nervioso; el veredicto, más lento y grave; la acotación, más baja', () => {
    const base = { pitch: 1, rate: 1 };
    expect(ttsTone(base)).toEqual({ pitch: 1, rate: 1, volume: 1 });
    const n = ttsTone(base, { nerves: 100 });
    expect(n.pitch).toBeGreaterThan(1.1);
    expect(n.rate).toBeGreaterThan(1.05);
    const v = ttsTone(base, { tone: 'verdict' });
    expect(v.pitch).toBeLessThan(1);
    expect(v.rate).toBeLessThan(1);
    expect(ttsTone(base, { aside: true }).volume).toBeLessThan(1);
  });
});

describe('voz: sala de interrogatorios', () => {
  const sr = 24000;
  const h = roomImpulse(sr);
  it('una cola corta, con la energía al principio', () => {
    expect(h.length).toBeGreaterThan(sr * 0.4);
    expect(h.length).toBeLessThan(sr * 0.6);
    const energy = (a: number, b: number) => h.slice(Math.round(a * sr), Math.round(b * sr)).reduce((s, x) => s + x * x, 0);
    expect(energy(0, h.length / sr)).toBeCloseTo(1, 3);
    expect(energy(0, 0.1)).toBeGreaterThan(0.6);
    expect(energy(0.3, 1)).toBeLessThan(0.02);
  });
  it('es siempre la misma (en todos los aparatos)', () => {
    expect(Array.from(roomImpulse(sr).slice(0, 500))).toEqual(Array.from(h.slice(0, 500)));
  });
});

describe('voz: veredicto', () => {
  it('el desenlace, la votación y el sello se graban con el tono del veredicto; el resto no', () => {
    const s = STRINGS.es;
    const c = buildCase({ id: 'ascensor-7' }, 'es')!;
    const { lines } = caseVoiceLines(c, s);
    const story = lines.filter((l) => c.solution.story.map(spokenText).includes(l.text));
    expect(story.length).toBe(c.solution.story.length);
    expect(story.every((l) => l.tone === 'verdict')).toBe(true);
    expect(lines.find((l) => l.text === `${c.title}.`)?.tone).toBeUndefined();
    const common = commonVoiceLines(s);
    expect(common.find((l) => l.text === `${s.result.solved}.`)?.tone).toBe('verdict');
    expect(common.find((l) => l.text === s.settings.voiceSample)?.tone).toBeUndefined();
  });
});
