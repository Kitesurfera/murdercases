import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { audioTrack, CLOSED, sampleTrack, textTrack, TextMouth } from '../src/lib/lipsync';
import { mouthVars, tellBeats, tellEndBeats, tellSpeakBeats } from '../src/ui/faceMotion';
import { FaceRig } from '../src/ui/LiveFace';
import { Mugshot } from '../src/ui/Portrait';

/** Señal de prueba: tramos de tono (o de ruido agudo) y silencio. */
function signal(sr: number, parts: { dur: number; hz?: number; noise?: boolean; amp?: number }[]) {
  const n = Math.round(parts.reduce((a, p) => a + p.dur, 0) * sr);
  const x = new Float32Array(n);
  let i = 0;
  let seed = 1;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32) * 2 - 1;
  let prev = 0;
  for (const p of parts) {
    const len = Math.round(p.dur * sr);
    for (let k = 0; k < len; k++, i++) {
      const amp = p.amp ?? 0.5;
      if (p.noise) {
        // Ruido «de ese»: derivada de ruido blanco (agudos).
        const r = rnd();
        x[i] = amp * (r - prev) * 0.5;
        prev = r;
      } else if (p.hz) x[i] = amp * Math.sin((2 * Math.PI * p.hz * i) / sr);
    }
  }
  return x;
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const slice = (xs: number[], fps: number, a: number, b: number) => xs.slice(Math.round(a * fps), Math.round(b * fps));

describe('labios: de la grabación', () => {
  it('silencio, boca cerrada; voz, boca abierta; y vuelve a cerrar en las pausas', () => {
    const x = signal(24000, [{ dur: 0.3 }, { dur: 0.4, hz: 220 }, { dur: 0.3 }, { dur: 0.4, hz: 220 }, { dur: 0.3 }]);
    const t = audioTrack(x, 24000);
    expect(mean(slice(t.open, 60, 0, 0.25))).toBeLessThan(0.05);
    expect(mean(slice(t.open, 60, 0.4, 0.65))).toBeGreaterThan(0.7);
    expect(mean(slice(t.open, 60, 0.85, 0.95))).toBeLessThan(0.15);
    expect(mean(slice(t.open, 60, 1.1, 1.35))).toBeGreaterThan(0.7);
    expect(Math.max(...t.open)).toBeLessThanOrEqual(1);
  });

  it('a cualquier frecuencia de muestreo (44,1 kHz incluida) y sin números raros', () => {
    const parts = [{ dur: 0.2 }, { dur: 0.5, hz: 300 }, { dur: 0.2 }, { dur: 0.5, hz: 2400 }, { dur: 0.2 }];
    const tracks = [22050, 24000, 44100, 48000].map((sr) => audioTrack(signal(sr, parts), sr));
    for (const t of tracks) {
      expect(t.open.every(Number.isFinite)).toBe(true);
      expect(t.wide.every(Number.isFinite)).toBe(true);
    }
    // Lo mismo a 24 y a 48 kHz.
    const d = tracks[1].open.map((v, i) => Math.abs(v - (tracks[3].open[i] ?? v)));
    expect(mean(d)).toBeLessThan(0.05);
  });

  it('lo grave redondea (o, u) y lo agudo estira (e, i)', () => {
    const t = audioTrack(signal(24000, [{ dur: 0.2 }, { dur: 0.5, hz: 300 }, { dur: 0.2 }, { dur: 0.5, hz: 2400 }, { dur: 0.2 }]), 24000);
    expect(mean(slice(t.wide, 60, 0.4, 0.65))).toBeLessThan(mean(slice(t.wide, 60, 1.1, 1.35)) - 0.3);
  });

  it('la ese: labios estirados y dientes casi juntos', () => {
    const t = audioTrack(signal(24000, [{ dur: 0.2 }, { dur: 0.5, hz: 250 }, { dur: 0.1 }, { dur: 0.5, hz: 1200 }, { dur: 0.1 }, { dur: 0.4, noise: true, amp: 0.3 }, { dur: 0.2 }]), 24000);
    const vowel = mean(slice(t.open, 60, 1.0, 1.25));
    const s = mean(slice(t.open, 60, 1.6, 1.85));
    expect(s).toBeLessThan(vowel * 0.6);
    expect(mean(slice(t.wide, 60, 1.6, 1.85))).toBeGreaterThan(0.7);
  });

  it('entre fotogramas interpola; fuera de la grabación, cerrada', () => {
    const t = { fps: 10, open: [0, 1, 0.5], wide: [0.5, 1, 0] };
    expect(sampleTrack(t, 0.05)).toEqual({ open: 0.5, wide: 0.75 });
    expect(sampleTrack(t, -0.1)).toEqual(CLOSED);
    expect(sampleTrack(t, 0.5)).toEqual(CLOSED);
    expect(sampleTrack(t, NaN)).toEqual(CLOSED);
  });
});

describe('labios: de la voz del aparato (del texto)', () => {
  const at = (text: string, ch: number, cps = 14) => {
    const { track, charTimes } = textTrack(text, cps);
    // La forma de una letra, un poco después de que empiece.
    return sampleTrack(track, charTimes[ch] + 0.45 / cps);
  };
  it('m, b y p cierran; la a abre; la o redondea y la i estira', () => {
    expect(at('mamá', 0).open).toBeLessThan(0.15);
    expect(at('mamá', 1).open).toBeGreaterThan(0.6);
    expect(at('bobo', 1).wide).toBeLessThan(0.3);
    expect(at('sí, sí', 1).wide).toBeGreaterThan(0.8);
  });
  it('las comas y los puntos cierran la boca un momento', () => {
    const { track, charTimes } = textTrack('Sí, claro. Nada más.', 14);
    const comma = 'Sí, claro. Nada más.'.indexOf(',');
    expect(sampleTrack(track, charTimes[comma] + 0.1).open).toBeLessThan(0.2);
  });
  it('más deprisa, dura menos; las letras van en orden', () => {
    const slow = textTrack('Estaba en la cocina, preparando la cena.', 10);
    const fast = textTrack('Estaba en la cocina, preparando la cena.', 18);
    expect(fast.track.open.length).toBeLessThan(slow.track.open.length);
    for (let i = 1; i < slow.charTimes.length; i++) expect(slow.charTimes[i]).toBeGreaterThanOrEqual(slow.charTimes[i - 1]);
  });
  it('los avisos de palabra del navegador ponen la boca en hora', () => {
    const text = 'Estaba en la cocina';
    const { track, charTimes } = textTrack(text, 14);
    const m = new TextMouth(track, charTimes, 100);
    // El navegador dice que va por «cocina» antes de lo calculado: la boca salta allí.
    const k = text.indexOf('cocina');
    m.boundary(k, 100.2);
    const want = sampleTrack(track, charTimes[k] + 0.03);
    expect(m.at(100.2 + 0.03).open).toBeCloseTo(want.open, 6);
    expect(m.at(100.2 + 0.03).wide).toBeCloseTo(want.wide, 6);
  });
});

describe('labios: la cara', () => {
  afterEach(() => vi.useRealTimers());

  function fakeSvg() {
    const vars: Record<string, string> = {};
    const classes = new Set<string>();
    const el = {
      style: { setProperty: (k: string, v: string) => void (vars[k] = v) },
      classList: {
        contains: (c: string) => classes.has(c),
        add: (c: string) => void classes.add(c),
        remove: (c: string) => void classes.delete(c),
        toggle: (c: string, on: boolean) => void (on ? classes.add(c) : classes.delete(c)),
      },
      getBoundingClientRect: () => ({}),
    };
    return { el: el as unknown as SVGSVGElement, vars, classes };
  }

  it('mientras habla, la boca sigue a la voz cada fotograma; al callar, se cierra', () => {
    vi.useFakeTimers();
    const f = fakeSvg();
    const frames: (() => void)[] = [];
    const rig = new FaceRig(f.el, () => 30, () => false, Math.random, (cb) => (frames.push(cb), () => {}));
    rig.start();
    let open = 0.8;
    rig.talk(() => ({ open, wide: 1 }));
    expect(f.classes.has('lf-talk')).toBe(true);
    expect(f.vars['--open']).toBe('0.8');
    expect(f.vars['--mw']).toBe('1.12');
    open = 0.2;
    frames.shift()!();
    expect(f.vars['--open']).toBe('0.2');
    rig.talk(null);
    expect(f.classes.has('lf-talk')).toBe(false);
    expect(f.vars['--open']).toBe('0');
    rig.stop();
  });

  it('hablando no traga saliva ni aprieta los labios (el gesto de la mentira los deja para el final)', () => {
    vi.useFakeTimers();
    const f = fakeSvg();
    const rig = new FaceRig(f.el, () => 90, () => false, Math.random, () => () => {});
    rig.start();
    rig.talk(() => ({ open: 0.5, wide: 0.5 }));
    rig.play(tellBeats(1));
    for (let i = 0; i < 40; i++) {
      vi.advanceTimersByTime(100);
      expect(f.classes.has('lf-swallow')).toBe(false);
      expect(f.classes.has('lf-press')).toBe(false);
    }
    rig.talk(null);
    rig.play(tellEndBeats());
    vi.advanceTimersByTime(200);
    expect(f.classes.has('lf-press')).toBe(true);
    rig.stop();
    expect(tellSpeakBeats(-1).some((b) => b.press || b.swallow)).toBe(false);
    expect(tellSpeakBeats(-1).some((b) => b.gaze)).toBe(true);
  });

  it('el ancho de la boca: redonda 0,88, estirada 1,12', () => {
    expect(mouthVars(2, 0)).toEqual({ open: 1, mw: 0.88 });
    expect(mouthVars(-1, 1)).toEqual({ open: 0, mw: 1.12 });
  });

  it('la boca viva tiene hueco, dientes y mandíbula; la quieta, no', () => {
    const person = { gender: 'm' as const, avatar: 85, age: 48, outfit: 'chef' as const };
    const live = renderToStaticMarkup(createElement(Mugshot, { person, size: 96, live: { nerves: 20, seed: 'x' } }));
    for (const c of ['lf-lips', 'lf-cavity', 'lf-teeth', 'lf-upper', 'lf-jaw', 'lf-seam']) expect(live).toContain(c);
    const still = renderToStaticMarkup(createElement(Mugshot, { person, size: 96 }));
    expect(still).not.toContain('lf-');
  });
});
