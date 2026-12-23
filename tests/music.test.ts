import { existsSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MUSIC_TRACKS, type MusicTrack } from '../src/lib/musicTracks';
import { HOT_AT, REST, musicMood, pickTrack, remember, restMs } from '../src/lib/musicPlan';
import { CAMPAIGNS } from '../src/game/campaign';
import { SFX_SAMPLES } from '../src/lib/sfxSamples';

const t = (id: string, moods: MusicTrack['moods'], campaign?: string): MusicTrack => ({ id, title: id, file: `/music/${id}.mp3`, moods, campaign, seconds: 120, gain: 0, kb: 1500 });
const seq = (...xs: number[]) => {
  let i = 0;
  return () => xs[i++ % xs.length];
};

describe('banda sonora', () => {
  it('cada pieza del manifiesto existe, pesa lo razonable y tiene ambiente', () => {
    expect(MUSIC_TRACKS.length).toBeGreaterThanOrEqual(6);
    for (const m of ['calm', 'hot', 'verdict'] as const) expect(MUSIC_TRACKS.some((x) => x.moods.includes(m) && !x.campaign), m).toBe(true);
    expect(MUSIC_TRACKS.filter((x) => x.moods.includes('calm') && !x.campaign).length).toBeGreaterThanOrEqual(3);
    const ids = new Set<string>();
    for (const x of MUSIC_TRACKS) {
      expect(ids.has(x.id), x.id).toBe(false);
      ids.add(x.id);
      expect(x.file).toMatch(/^\/music\/[a-z_]+\.[0-9a-f]{8}\.mp3$/);
      const path = `public${x.file}`;
      expect(existsSync(path), path).toBe(true);
      expect(statSync(path).size).toBeLessThan(2.5 * 1024 * 1024);
      expect(x.seconds).toBeGreaterThan(45);
      expect(Math.abs(x.gain)).toBeLessThan(8);
      if (x.campaign) expect(CAMPAIGNS.some((c) => c.id === x.campaign), x.campaign).toBe(true);
    }
    // Cada campaña tiene su tema, que suena al investigar y con el caso avanzado (no en la votación).
    for (const c of CAMPAIGNS) {
      const theme = MUSIC_TRACKS.find((x) => x.campaign === c.id);
      expect(theme, c.id).toBeTruthy();
      expect(theme!.moods).toEqual(['calm', 'hot']);
    }
  });
});

describe('efectos grabados', () => {
  it('están todos los que tienen versión grabada, son cortos y pesan poco', () => {
    expect(SFX_SAMPLES.map((x) => x.id).sort()).toEqual(['clue', 'error', 'solved', 'stamp', 'success', 'twist', 'unlock', 'wrong']);
    let total = 0;
    for (const x of SFX_SAMPLES) {
      expect(x.file).toMatch(/^\/sfx\/[a-z]+\.[0-9a-f]{8}\.mp3$/);
      const path = `public${x.file}`;
      expect(existsSync(path), path).toBe(true);
      total += statSync(path).size;
      expect(x.seconds).toBeLessThan(6);
      expect(Math.abs(x.gain)).toBeLessThan(10);
    }
    expect(total).toBeLessThan(300 * 1024);
  });
});

describe('ambiente de la música', () => {
  it('tranquila al empezar, se anima a la mitad y tensión en la votación', () => {
    expect(musicMood(0)).toBe('calm');
    expect(musicMood(HOT_AT - 0.01)).toBe('calm');
    expect(musicMood(HOT_AT)).toBe('hot');
    expect(musicMood(0.95)).toBe('hot');
    expect(musicMood(1)).toBe('verdict');
  });

  it('silencios: largos al investigar, cortos con el caso avanzado y ninguno en la votación', () => {
    for (const m of ['calm', 'hot', 'verdict'] as const) {
      const [lo, hi] = REST[m];
      for (const r of [0, 0.3, 0.999]) {
        const ms = restMs(m, () => r);
        expect(ms).toBeGreaterThanOrEqual(lo);
        expect(ms).toBeLessThanOrEqual(hi);
      }
    }
    expect(REST.calm[0]).toBeGreaterThanOrEqual(30_000);
    expect(REST.hot[1]).toBeLessThan(REST.calm[0]);
    expect(restMs('verdict')).toBe(0);
  });
});

describe('qué pieza suena', () => {
  const tracks = [t('a', ['calm']), t('b', ['calm']), t('c', ['calm']), t('h', ['hot']), t('v', ['verdict']), t('tema', ['calm', 'hot'], 'europa'), t('otro', ['calm'], 'barcelona')];

  it('nunca repite seguida y se turnan todas antes de volver a la primera', () => {
    let recent: string[] = [];
    const out: string[] = [];
    for (let i = 0; i < 12; i++) {
      const p = pickTrack(tracks, 'calm', null, recent, seq(0.1, 0.7, 0.4))!;
      out.push(p.id);
      recent = remember(recent, p.id);
    }
    for (let i = 1; i < out.length; i++) expect(out[i]).not.toBe(out[i - 1]);
    for (let i = 0; i + 3 <= out.length; i += 3) expect(new Set(out.slice(i, i + 3))).toEqual(new Set(['a', 'b', 'c']));
  });

  it('las piezas de otra campaña no suenan; el tema de la campaña suena una de cada tres', () => {
    let recent: string[] = [];
    const out: string[] = [];
    for (let i = 0; i < 12; i++) {
      const p = pickTrack(tracks, 'calm', 'europa', recent)!;
      out.push(p.id);
      recent = remember(recent, p.id);
    }
    expect(out).not.toContain('otro');
    expect(out.filter((x) => x === 'tema').length).toBe(4);
    for (let i = 1; i < out.length; i++) expect(out[i]).not.toBe(out[i - 1]);
    expect(pickTrack(tracks, 'calm', null, [])?.id).not.toBe('tema');
  });

  it('por ambiente; con una sola pieza (la votación), esa', () => {
    expect(pickTrack(tracks, 'hot', null, ['h'])?.id).toBe('h');
    expect(pickTrack(tracks, 'verdict', 'europa', ['v', 'v'])?.id).toBe('v');
    expect(pickTrack([t('a', ['calm'])], 'hot', null, [])).toBeNull();
  });

  it('el historial guarda las últimas 12', () => {
    let r: string[] = [];
    for (let i = 0; i < 20; i++) r = remember(r, String(i));
    expect(r).toHaveLength(12);
    expect(r[11]).toBe('19');
  });
});
