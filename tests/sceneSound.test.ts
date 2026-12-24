// Fase 43: sonido 3D en las habitaciones con grabaciones reales (CC0).
import { existsSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { era, sceneInfo } from '../src/ar/era';
import { caseRoom, caseSounds, lensPlaces, planSounds, soundPlan } from '../src/ar/soundPlan';
import { placeOf } from '../src/game/places';
import { findLoop } from '../src/ar/sceneSound';
import { BUILTIN_REFS, buildCase } from '../src/game/catalog';
import { SCENE_SAMPLES } from '../src/lib/sceneSamples';
import type { DioramaTask } from '../src/game/types';

// three dibuja las texturas en un <canvas>: en Node basta con uno de mentira.
beforeAll(() => {
  const any: any = new Proxy(function () {}, { get: () => any, apply: () => any, set: () => true });
  (globalThis as any).document = { createElement: () => ({ width: 0, height: 0, getContext: () => any }) };
});

const cases = BUILTIN_REFS.map((r) => buildCase(r, 'es')!).filter(Boolean);
const scene = (id: string) => (buildCase({ id }, 'es')!.tasks.find((t) => t.kind === 'diorama') as DioramaTask | undefined)?.scene;

describe('grabaciones de la escena', () => {
  it('cada una existe, es CC0 de Freesound y el total no pasa de 2,5 MB', () => {
    let total = 0;
    for (const s of SCENE_SAMPLES) {
      const f = `public${s.file}`;
      expect(existsSync(f), f).toBe(true);
      total += statSync(f).size;
      expect(s.credit.license).toBe('CC0 1.0');
      expect(s.credit.url).toMatch(/^https:\/\/freesound\.org\/s\/\d+\/$/);
      expect(s.seconds).toBeGreaterThan(5);
      expect(s.pre).toBeGreaterThan(0.05);
      for (const h of s.hits ?? []) expect(h).toBeLessThan(s.seconds);
    }
    expect(total).toBeLessThan(2.5 * 1024 * 1024);
  });

  it('el reloj da un tic por segundo y el grifo gotea cada segundo y medio', () => {
    const clock = SCENE_SAMPLES.find((s) => s.id === 'clock')!;
    const gaps = clock.hits!.slice(1).map((h, i) => h - clock.hits![i]);
    for (const g of gaps) expect(Math.abs(g - 1)).toBeLessThan(0.05);
    // Al dar la vuelta, también: del último tic al primero de la vuelta siguiente
    expect(Math.abs(clock.seconds - clock.hits!.at(-1)! + clock.hits![0] - 1)).toBeLessThan(0.05);
    const drip = SCENE_SAMPLES.find((s) => s.id === 'drip')!;
    for (const [i, h] of drip.hits!.slice(1).entries()) expect(Math.abs(h - drip.hits![i] - 1.55)).toBeLessThan(0.12);
  });

  it('el bucle empieza detrás de la marca, la quite o no el descodificador del MP3', () => {
    const s = { pre: 3072 / 44100, seconds: 2 };
    for (const [rate, lead] of [
      [44100, 0],
      [44100, 1105],
      [48000, 1203],
    ]) {
      const data = new Float32Array(rate * 3);
      // Relleno casi en silencio, la marca (algo emborronada por el MP3) y, después, ruido más fuerte
      for (let i = 0; i < lead; i++) data[i] = (Math.random() - 0.5) * 1e-4;
      data[lead] = 0.66;
      data[lead + 1] = 0.3;
      const from = lead + Math.round((1024 * rate) / 44100);
      for (let i = from; i < data.length; i++) data[i] = (Math.random() - 0.5) * 0.9;
      const r = findLoop(data, rate, s);
      expect(Math.abs(r.start - (lead / rate + s.pre))).toBeLessThan(0.0001);
      expect(r.end - r.start).toBeCloseTo(2, 5);
    }
  });
});

describe('qué suena y desde dónde', () => {
  it('la lluvia en la ventana, el gentío tras la puerta y el ascensor solo con su maquinaria', () => {
    const rain = soundPlan({ ambience: 'rain', era: 'modern', kind: 'room', seed: 1 });
    expect(rain.sources.find((s) => s.id === 'rain')?.at).toBe('window');
    const crowd = soundPlan({ ambience: 'crowd', era: 'modern', kind: 'room', seed: 1 });
    expect(crowd.sources.find((s) => s.id === 'crowd')).toMatchObject({ at: 'door' });
    expect(crowd.sources.find((s) => s.id === 'crowd')!.muffle).toBeLessThan(1500);
    const lift = soundPlan({ ambience: 'crowd', era: 'modern', kind: 'elevator', seed: 1 });
    expect(lift.sources.map((s) => `${s.id}@${s.at}`)).toEqual(['hum@ceiling']);
    expect(lift.clock || lift.stove).toBe(false);
  });

  it('en las casas de piedra, reloj, estufa y grifo; en el tren, ni reloj ni estufa', () => {
    const rustic = soundPlan({ ambience: 'wind', era: 'rustic', kind: 'room', seed: 7 });
    expect(rustic.clock && rustic.stove).toBe(true);
    expect(planSounds(rustic)).toEqual(expect.arrayContaining(['wind', 'clock', 'fire', 'drip']));
    expect(rustic.sources.find((s) => s.id === 'clock')!.rate).toBeLessThan(1);
    const train = soundPlan({ ambience: 'train', era: 'modern', kind: 'room', seed: 3 });
    expect(train.clock || train.stove).toBe(false);
    expect(train.sources.find((s) => s.id === 'train')!.at).toBe('room');
  });

  it('todos los casos piden grabaciones que existen', () => {
    const have = new Set(SCENE_SAMPLES.map((s) => s.id));
    let rooms = 0;
    for (const c of cases) {
      const ids = caseSounds(c, era(c.id));
      if (ids.length) rooms++;
      for (const id of ids) expect(have.has(id), `${c.id}: ${id}`).toBe(true);
    }
    expect(rooms).toBeGreaterThan(20);
  });
});

describe('la lente RA suena como la habitación de la escena', () => {
  it('la misma habitación que la maqueta (y la escena se lo dice a la lente)', () => {
    const c = buildCase({ id: 'belenista-2' }, 'es')!;
    const room = caseRoom(c);
    expect(room).toEqual({ kind: scene('belenista-2')!.kind, seed: scene('belenista-2')!.seed });
    expect(sceneInfo(c, () => false).room).toEqual(room);
    // Lo que suena en la lente ya está entre lo que se guarda al entrar en la sala
    const lens = planSounds(soundPlan({ ambience: c.ambience, era: era(c.id), ...room, place: placeOf(c) }));
    expect(lens).toContain('fire');
    expect(caseSounds(c, era(c.id))).toEqual(expect.arrayContaining(lens));
    // Sin habitación 3D, una semilla fija por caso
    const bare = { id: 'sin-sala', tasks: [] };
    expect(caseRoom(bare)).toEqual(caseRoom(bare));
    expect(caseRoom(bare).kind).toBe('room');
  });

  it('la ventana a la espalda, la puerta a un lado y el reloj y la estufa al otro, lejos del cuerpo', () => {
    const wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;
    for (let seed = 0; seed < 400; seed += 7) {
      const p = lensPlaces(seed * 7919);
      expect(Math.abs(wrap(p.window.yaw - 180))).toBeLessThanOrEqual(25);
      // El cuerpo está delante (rumbo 0): nada suena encima de él
      for (const k of ['window', 'door', 'clock', 'stove'] as const) {
        expect(Math.abs(wrap(p[k].yaw))).toBeGreaterThan(50);
        expect(p[k].dist).toBeGreaterThan(2);
      }
      expect(Math.sign(wrap(p.clock.yaw))).toBe(Math.sign(wrap(p.stove.yaw)));
      expect(Math.sign(wrap(p.door.yaw))).toBe(-Math.sign(wrap(p.clock.yaw)));
      expect(p.clock.h).toBeGreaterThan(1.7);
      expect(p.ceiling.h).toBeGreaterThan(2.2);
    }
  });
});

describe('la habitación pone los puntos de donde sale cada sonido', () => {
  it.each(['ultimo-brindis', 'compana-1', 'barcelona-5', 'ventisca', 'ascensor-7'])('%s', async (id) => {
    const { buildRoom, REAL_SIZE } = await import('../src/ar/diorama');
    const c = buildCase({ id }, 'es')!;
    const sc = scene(id);
    if (!sc) return;
    const room = buildRoom(sc, undefined, undefined, { era: era(id), ambience: c.ambience });
    room.updateMatrixWorld(true);
    const half = REAL_SIZE[sc.kind] / 2;
    const { plan, spots } = room.userData.sound;
    // Cada fuente tiene su sitio (la puerta y la ventana, en las paredes del fondo o de la izquierda)
    for (const s of plan.sources) if (s.at !== 'stove' && s.at !== 'clock') expect(spots[s.at], `${id}: ${s.id}@${s.at}`).toBeDefined();
    if (spots.window) expect(Math.min(spots.window[0], spots.window[2])).toBeLessThan(-half + 0.2);
    if (spots.door) expect(Math.min(spots.door[0], spots.door[2])).toBeLessThan(-half);
    // El reloj, si lo hay, se ve: tiene sus tres agujas y cuelga a la altura de los ojos o algo más
    const clocks: THREE.Object3D[] = [];
    room.traverse((o) => o.userData.clock && clocks.push(o));
    expect(clocks.length).toBe(spots.clock ? 1 : 0);
    if (plan.clock && sc.kind === 'room') expect(clocks.length).toBe(1);
    for (const k of clocks) {
      expect(['aguja-h', 'aguja-m', 'aguja-s'].every((n) => k.getObjectByName(n))).toBe(true);
      expect(k.getWorldPosition(new THREE.Vector3()).y).toBeGreaterThan(1.7);
    }
    // La estufa, dentro de la habitación y sin pisar el cuerpo
    const stove = room.getObjectByName('estufa');
    expect(!!stove).toBe(!!spots.stove);
    if (stove) {
      const b = new THREE.Box3().setFromObject(stove);
      expect(b.min.x).toBeGreaterThanOrEqual(-half);
      expect(b.min.z).toBeGreaterThanOrEqual(-half);
      expect(b.max.y).toBeLessThanOrEqual(2.51);
      const body = new THREE.Box3().setFromObject(room.getObjectByName('victima')!);
      expect(b.intersectsBox(body)).toBe(false);
    }
  });

  it('en las casas de piedra suele haber sitio para la estufa', async () => {
    const { buildRoom } = await import('../src/ar/diorama');
    const ids = cases.filter((c) => era(c.id) === 'rustic' && scene(c.id)?.kind === 'room').map((c) => c.id);
    expect(ids.length).toBeGreaterThan(2);
    const withStove = ids.filter((id) => buildRoom(scene(id)!, undefined, undefined, { era: 'rustic', ambience: buildCase({ id }, 'es')!.ambience }).getObjectByName('estufa'));
    expect(withStove.length).toBeGreaterThanOrEqual(Math.ceil(ids.length / 2));
  });
});
