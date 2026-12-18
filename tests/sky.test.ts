// Fase 44: el cielo de la hora del crimen en la ventana de la habitación 3D y la luz que entra por ella.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { era, sceneInfo } from '../src/ar/era';
import { caseSky, crimeMinutes, phaseOf, skyOf, sunElevation } from '../src/ar/sky';
import { BUILTIN_REFS, buildCase } from '../src/game/catalog';
import type { DioramaTask } from '../src/game/types';

// three dibuja las texturas en un <canvas>: en Node basta con uno de mentira.
beforeAll(() => {
  const any: any = new Proxy(function () {}, { get: () => any, apply: () => any, set: () => true });
  (globalThis as any).document = { createElement: () => ({ width: 0, height: 0, getContext: () => any }) };
});

const cases = BUILTIN_REFS.map((r) => buildCase(r, 'es')!).filter(Boolean);
const byId = (id: string) => cases.find((c) => c.id === id)!;
const sky = (id: string) => {
  const c = byId(id);
  const t = c.tasks.find((x) => x.kind === 'diorama') as DioramaTask | undefined;
  return skyOf(caseSky(c, era(c.id)), c.ambience, t?.scene.seed ?? 1);
};
const hm = (h: number, m: number) => h * 60 + m;

describe('la hora del crimen', () => {
  it('todos los casos escritos tienen la hora de la muerte y sale en la escena', () => {
    for (const c of cases) {
      const m = crimeMinutes(c);
      expect(m, c.id).toBeDefined();
      expect(m!).toBeGreaterThanOrEqual(0);
      expect(m!).toBeLessThan(1440);
      expect(sceneInfo(c, () => false).sky?.min).toBe(m);
    }
  });

  it('el sol: arriba a mediodía, abajo a medianoche; en diciembre anochece antes', () => {
    expect(sunElevation(hm(13, 45))).toBeGreaterThan(45);
    expect(sunElevation(0)).toBeLessThan(-40);
    expect(sunElevation(hm(13, 45), 6)).toBeGreaterThan(sunElevation(hm(13, 45), 12) + 30);
    // A las 19:18 en diciembre es noche cerrada; en primavera aún hay sol.
    expect(phaseOf(sunElevation(hm(19, 18), 12), hm(19, 18))).toBe('night');
    expect(sunElevation(hm(19, 18))).toBeGreaterThan(0);
    // Justo después de ponerse el sol: crepúsculo; antes de salir: amanecer.
    expect(phaseOf(sunElevation(hm(20, 30)), hm(20, 30))).toBe('dusk');
    expect(phaseOf(sunElevation(hm(7, 30), 6), hm(7, 30))).toBe('dawn');
  });

  it('cada caso, con su hora, su mes y su paisaje', () => {
    expect(sky('viento-levante').phase).toBe('day');
    expect(sky('relojero-1').phase).toBe('day');
    expect(sky('belenista-1').phase).toBe('day');
    expect(sky('belenista-4').phase).toBe('night');
    expect(sky('compana-3').phase).toBe('night');
    expect(sky('ultimo-tren').phase).toBe('night');
    expect(caseSky(byId('belenista-2'), 'rustic')!.month).toBe(12);
    expect(caseSky(byId('cupido-1'), 'modern')!.month).toBe(2);
    expect(caseSky(byId('compana-1'), 'rustic')!.month).toBe(10);
    expect(sky('ventisca').view).toBe('snow');
    expect(sky('punta-negra').view).toBe('sea');
    expect(sky('compana-1').view).toBe('country');
    expect(sky('barcelona-1').view).toBe('city');
  });
});

describe('el tiempo y la luz que entra', () => {
  it('con lluvia el cielo está cubierto y no entra el sol directo', () => {
    for (const min of [hm(11, 0), hm(16, 0), hm(23, 0)]) {
      const s = skyOf({ min, view: 'city' }, 'rain', 7);
      expect(s.overcast).toBe(1);
      expect(s.rain).toBe(true);
      expect(s.light.kind).not.toBe('sun');
      expect(s.light.kind).not.toBe('moon');
    }
    expect(skyOf({ min: hm(12, 0), view: 'city' }, 'rain', 7).light.kind).toBe('diffuse');
  });

  it('de día despejado entra el sol (cálido al caer la tarde) y cae dentro de la habitación', () => {
    const noon = skyOf({ min: hm(13, 0), view: 'city' }, 'crowd', 3);
    const late = skyOf({ min: hm(19, 30), view: 'city' }, 'crowd', 3);
    expect(noon.light.kind).toBe('sun');
    expect(late.light.kind).toBe('sun');
    const warmth = (c: string) => parseInt(c.slice(1, 3), 16) - parseInt(c.slice(5, 7), 16);
    expect(warmth(late.light.color)).toBeGreaterThan(warmth(noon.light.color));
    for (const s of [noon, late]) {
      expect(s.light.elev).toBeGreaterThanOrEqual(38);
      expect(s.light.elev).toBeLessThanOrEqual(62);
      expect(Math.abs(s.light.az)).toBeLessThanOrEqual(38);
    }
  });

  it('de noche despejada con luna entra su luz; sin luna, nada; en la ciudad hay ventanas encendidas', () => {
    const seeds = Array.from({ length: 8 }, (_, i) => i);
    const nights = seeds.map((s) => skyOf({ min: hm(1, 0), view: 'city' }, 'night', s));
    expect(nights.some((n) => n.light.kind === 'moon')).toBe(true);
    expect(nights.some((n) => n.light.kind === null)).toBe(true);
    for (const n of nights) {
      if (n.light.kind === 'moon') expect(n.moon).toBeGreaterThanOrEqual(0.4);
      expect(n.lit).toBeGreaterThan(0.1);
      expect(n.glow).toBeLessThan(0.6);
    }
    expect(skyOf({ min: hm(13, 0), view: 'city' }, 'night', 1).lit).toBeLessThan(0.1);
  });

  it('sin hora, la noche de ciudad de siempre', () => {
    const s = skyOf(undefined, undefined, 1);
    expect(s.phase).toBe('night');
    expect(s.view).toBe('city');
  });
});

describe('la ventana en la habitación', () => {
  const room = async (id: string) => {
    const { buildRoom } = await import('../src/ar/diorama');
    const c = byId(id);
    const t = c.tasks.find((x) => x.kind === 'diorama') as DioramaTask;
    const info = sceneInfo(c, () => false);
    const r = buildRoom(t.scene, undefined, undefined, { era: info.era, ambience: info.ambience, sky: info.sky });
    r.updateMatrixWorld(true);
    return r;
  };

  it.each(['viento-levante', 'cupido-1', 'barcelona-3', 'belenista-2'])('%s: la pared tiene el hueco de la ventana y detrás está el paisaje', async (id) => {
    const r = await room(id);
    const rs = r.userData.sky;
    expect(rs.win).toBeDefined();
    const walls = r.getObjectByName('paredes')!;
    const view = r.getObjectByName('paisaje') as THREE.Mesh;
    expect(view.userData.noShadow).toBe(true);
    const [cx, cy, cz] = rs.win.c;
    const n = new THREE.Vector3(...rs.win.n);
    const ray = new THREE.Raycaster();
    const shoot = (x: number, y: number, z: number) => {
      ray.set(new THREE.Vector3(x, y, z).addScaledVector(n, 0.3), n.clone().negate());
      ray.far = 0.6;
      return ray.intersectObject(walls, true).length;
    };
    // Por el centro de la ventana se sale de la habitación; medio metro al lado de la ventana, hay pared.
    expect(shoot(cx, cy, cz)).toBe(0);
    expect(shoot(cx, cy + rs.win.h / 2 + 0.2, cz)).toBeGreaterThan(0);
    expect(shoot(cx, cy - rs.win.h / 2 - 0.2, cz)).toBeGreaterThan(0);
  });

  it('la luz que deja la habitación es la del cielo del caso', async () => {
    expect((await room('viento-levante')).userData.sky.light.kind).toBe('sun');
    expect((await room('viento-levante')).userData.sky.day).toBe(true);
    const rain = (await room('belenista-2')).userData.sky;
    expect(rain.rain).toBe(true);
    expect(rain.light.kind).toBe(null);
  });

  it('el ascensor no tiene ventana', async () => {
    const r = await room('ascensor-7');
    expect(r.userData.sky.win).toBeUndefined();
  });
});

describe('la tormenta', () => {
  it('con lluvia hay tormenta: suenan los truenos (cerca y lejos) y se guardan con el caso', async () => {
    const { soundPlan, planSounds, caseSounds } = await import('../src/ar/soundPlan');
    const rain = soundPlan({ ambience: 'rain', era: 'modern', kind: 'room', seed: 3 });
    expect(rain.storm).toBe(true);
    expect(planSounds(rain)).toEqual(expect.arrayContaining(['thunder', 'rumble']));
    for (const a of ['sea', 'wind', 'crowd', 'night', 'hum', 'train'] as const) expect(soundPlan({ ambience: a, era: 'modern', kind: 'room', seed: 3 }).storm).toBe(false);
    expect(soundPlan({ ambience: 'rain', era: 'modern', kind: 'elevator', seed: 3 }).storm).toBe(false);
    const c = byId('belenista-2');
    expect(caseSounds(c, era(c.id))).toEqual(expect.arrayContaining(['thunder', 'rumble']));
  });

  it('los truenos son grabaciones CC0 sueltas, largas, que empiezan enseguida', async () => {
    const { SCENE_SAMPLES } = await import('../src/lib/sceneSamples');
    for (const id of ['thunder', 'rumble']) {
      const s = SCENE_SAMPLES.find((x) => x.id === id)!;
      expect(s, id).toBeDefined();
      expect(s.credit.license).toBe('CC0 1.0');
      expect(s.seconds).toBeGreaterThanOrEqual(15);
      expect(s.hits).toBeUndefined();
    }
  });

  it('el cristal mojado: un material con el paisaje detrás y el rayo', async () => {
    const { rainGlass } = await import('../src/ar/rainGlass');
    const map = new THREE.Texture();
    const g = rainGlass(map, 0.45, 1.1, 1.3, false, 5);
    expect(g.mat.uniforms.map.value).toBe(map);
    expect(g.mat.uniforms.aspect.value).toBeCloseTo(1.1 / 1.3);
    g.set(2.5, 0.8);
    g.strike(0.3, true);
    expect(g.mat.uniforms.time.value).toBe(2.5);
    expect(g.mat.uniforms.flash.value).toBe(0.8);
    expect(g.mat.uniforms.boltOn.value).toBe(1);
    expect(g.mat.fragmentShader).toContain('colorspace_fragment');
    g.dispose();
  });
});

describe('el polvo en la luz', () => {
  const win = { c: new THREE.Vector3(0, 1.6, -1.7), n: new THREE.Vector3(0, 0, 1), u: new THREE.Vector3(1, 0, 0), w: 0.8, h: 1.3 };
  const box = new THREE.Box3(new THREE.Vector3(-1.6, 0.05, -1.6), new THREE.Vector3(1.6, 2.5, 1.6));

  it('las motas llenan la habitación, con más polvo abajo que arriba', async () => {
    const { Dust } = await import('../src/ar/dust');
    const d = new Dust(box, 1, win, 4000, 3);
    const p = d.points.geometry.attributes.position;
    expect(p.count).toBe(4000);
    let low = 0;
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i);
      expect(box.containsPoint(v)).toBe(true);
      if (v.y < 1.275) low++;
    }
    expect(low / p.count).toBeGreaterThan(0.55);
    expect(d.points.frustumCulled).toBe(false);
    d.dispose();
  });

  it('sin luz no se ven; con la linterna o el rayo de la ventana, sí', async () => {
    const { Dust } = await import('../src/ar/dust');
    const d = new Dust(box, 1, win);
    d.update(1, {});
    expect(d.visible).toBe(false);
    const dir = new THREE.Vector3(0, -0.8, 0.6).normalize();
    d.update(2, { torch: { pos: new THREE.Vector3(1, 1.5, 1), dir, inner: 6, outer: 15, on: 1, color: '#7646ff' } });
    expect(d.visible).toBe(true);
    const u = (d.points.material as THREE.ShaderMaterial).uniforms;
    expect(u.time.value).toBe(2);
    expect(u.tIn.value).toBeCloseTo(Math.cos((6 * Math.PI) / 180));
    expect(u.tOut.value).toBeCloseTo(Math.cos((15 * Math.PI) / 180));
    expect(u.tCol.value.b).toBeGreaterThan(u.tCol.value.g);
    d.update(3, { sun: { dir, on: 0.5 } });
    expect(u.tOn.value).toBe(0);
    expect(u.sOn.value).toBe(0.5);
    expect(u.sDir.value.equals(dir)).toBe(true);
    expect(u.wSize.value.x).toBe(0.8);
    // Las motas sin luz no se dibujan (tamaño 0)
    expect((d.points.material as THREE.ShaderMaterial).vertexShader).toContain('? 0.0 :');
    d.dispose();
  });

  it('la columna de luz va del hueco de la ventana al suelo, en la dirección del sol', async () => {
    const { Shaft } = await import('../src/ar/dust');
    const dir = new THREE.Vector3(0, -0.8, 0.6).normalize();
    const s = new Shaft(win, dir, 0, '#ffe0b0');
    const p = s.mesh.geometry.attributes.position;
    const b = new THREE.Box3().setFromBufferAttribute(p as THREE.BufferAttribute);
    expect(b.min.y).toBeCloseTo(0);
    expect(b.max.y).toBeCloseTo(1.6 + 1.3 / 2);
    expect(b.min.x).toBeCloseTo(-0.4);
    expect(b.max.x).toBeCloseTo(0.4);
    // Lo más bajo de la ventana llega al suelo a 0,95·0,6/0,8 m de la pared
    expect(b.min.z).toBeCloseTo(-1.7);
    expect(b.max.z).toBeCloseTo(-1.7 + (2.25 * 0.6) / 0.8);
    s.set(0);
    expect(s.mesh.visible).toBe(false);
    s.set(0.2, '#dce6ff');
    expect(s.mesh.visible).toBe(true);
    s.dispose();
  });
});
