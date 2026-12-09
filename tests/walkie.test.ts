// Walkie-talkie: la voz se comprime a 8 kHz en IMA ADPCM y se reconstruye con poca pérdida.
import { describe, expect, it } from 'vitest';
import { adpcmDecode, adpcmEncode, downsample, fromBase64, normalize, toBase64, upsample, VOICE_RATE } from '../src/lib/walkie';

const snr = (a: Int16Array, b: Int16Array) => {
  let sig = 0;
  let err = 0;
  for (let i = 0; i < a.length; i++) {
    sig += a[i] * a[i];
    err += (a[i] - b[i]) ** 2;
  }
  return 10 * Math.log10(sig / Math.max(1, err));
};

describe('walkie-talkie', () => {
  it('ADPCM: una voz (mezcla de tonos) vuelve con buena relación señal/ruido y ocupa 4 bits por muestra', () => {
    const n = VOICE_RATE * 2;
    const pcm = new Int16Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / VOICE_RATE;
      const env = 0.5 + 0.5 * Math.sin(2 * Math.PI * 3 * t);
      pcm[i] = Math.round(12000 * env * (0.6 * Math.sin(2 * Math.PI * 220 * t) + 0.3 * Math.sin(2 * Math.PI * 660 * t) + 0.1 * Math.sin(2 * Math.PI * 1500 * t)));
    }
    const enc = adpcmEncode(pcm);
    expect(enc.length).toBe(n / 2);
    const dec = adpcmDecode(enc, n);
    expect(snr(pcm, dec)).toBeGreaterThan(18);
  });

  it('20 s de voz caben de sobra en el límite del servidor', () => {
    const enc = adpcmEncode(new Int16Array(VOICE_RATE * 20).map((_, i) => Math.round(8000 * Math.sin(i / 3))));
    expect(toBase64(enc).length).toBeLessThan(120_000);
    expect(fromBase64(toBase64(enc))).toEqual(enc);
  });

  it('baja de 48 kHz a 8 kHz y sube otra vez sin cambiar la duración', () => {
    const f = new Float32Array(48000).map((_, i) => 0.5 * Math.sin((2 * Math.PI * 300 * i) / 48000));
    const d = downsample(f, 48000);
    expect(d.length).toBe(8000);
    expect(Math.max(...d)).toBeGreaterThan(15000);
    expect(upsample(d, 8000, 44100).length).toBe(44100);
  });

  it('sube el volumen de una grabación floja, sin tocar el silencio', () => {
    const quiet = new Int16Array(100).map((_, i) => (i % 2 ? 3000 : -3000));
    expect(Math.max(...normalize(quiet))).toBeGreaterThan(15000);
    const silent = new Int16Array(100).fill(50);
    expect(normalize(silent)).toBe(silent);
  });
});
