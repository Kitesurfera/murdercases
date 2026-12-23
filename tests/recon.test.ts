// Fase 46A: el guion de la reconstrucción 3D (src/ar/recon.ts).
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildRoom } from '../src/ar/diorama';
import { sceneInfo } from '../src/ar/era';
import { type Pose, type ReconGeo, type ReconScript, type RoomDoor, actorAt, attackOf, clockAt, fadeAt, reconGeo, reconScene, reconScript } from '../src/ar/recon';
import { crimeMinutes } from '../src/ar/sky';
import { BUILTIN_REFS, buildCase } from '../src/game/catalog';
import { GEN_VERSION, lengthOptions } from '../src/game/gen/data';
import { generateCase } from '../src/game/gen/index';
import { WALL_T } from '../src/game/roomLayout';
import type { Case } from '../src/game/types';
import { storyPlan } from '../src/lib/storyTime';

// three dibuja las texturas en un <canvas>: en Node basta con uno de mentira.
beforeAll(() => {
  const any: any = new Proxy(function () {}, { get: () => any, apply: () => any, set: () => true });
  (globalThis as any).document = { createElement: () => ({ width: 0, height: 0, getContext: () => any }) };
});

const written = BUILTIN_REFS.map((r) => buildCase(r, 'es')!).filter((c) => c && reconScene(c));
const generated = Array.from({ length: 160 }, (_, i) => {
  const difficulty = (1 + (i % 4)) as 1 | 2 | 3 | 4;
  return generateCase({ seed: 7001 + i * 131, difficulty, minutes: lengthOptions(difficulty)[i % 3], v: GEN_VERSION }, 'es');
}).filter((c) => reconScene(c));

/** La habitación de verdad (la que se ve), con su puerta y sus marcadores. */
function builtGeo(c: Case): ReconGeo {
  const sc = reconScene(c)!;
  const room = buildRoom(sc.room, sc.blood, sc.gun, { ...sceneInfo(c, () => true), floorPx: 64 });
  const tents: { n: number; x: number; z: number }[] = [];
  room.traverse((o: THREE.Object3D) => {
    if (o.name === 'marcador') tents.push({ n: o.userData.tent, x: o.position.x, z: o.position.z });
  });
  return reconGeo(sc.room, { blood: sc.blood, gun: sc.gun, door: room.userData.door as RoomDoor, tents });
}
const plainGeo = (c: Case) => {
  const sc = reconScene(c)!;
  return reconGeo(sc.room, { blood: sc.blood, gun: sc.gun });
};

const ACT: Record<string, Pose[]> = {
  blow: ['raise'],
  stab: ['lunge'],
  shot: ['aim', 'aimKneel', 'aimLow'],
  strangle: ['grab'],
  push: ['grab'],
  smother: ['crouch'],
};

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const segDist = (a: { x: number; z: number }, b: { x: number; z: number }, p: { x: number; z: number }) => {
  const l2 = (b.x - a.x) ** 2 + (b.z - a.z) ** 2 || 1;
  const k = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / l2));
  return Math.hypot(a.x + (b.x - a.x) * k - p.x, a.z + (b.z - a.z) * k - p.z);
};

/** Todo lo que no cuadra en un guion (vacío si está bien). */
function problems(c: Case, g: ReconGeo, s: ReconScript): string[] {
  const out: string[] = [];
  const bad = (m: string) => out.push(`${c.id}: ${m}`);
  const room = (p: { x: number; z: number }) => p.x > -g.half + WALL_T && p.x < g.half && p.z > -g.half + WALL_T && p.z < g.half;
  const inProp = (p: { x: number; z: number }) => g.rects.some(([x0, x1, z0, z1]) => p.x > x0 + 0.04 && p.x < x1 - 0.04 && p.z > z0 + 0.04 && p.z < z1 - 0.04);
  for (const [who, keys] of [
    ['víctima', s.victim],
    ['culpable', s.culprit],
  ] as const) {
    if (keys[0].t !== 0) bad(`${who} no empieza en 0`);
    if (Math.abs(keys[keys.length - 1].t - s.duration) > 0.01) bad(`${who} no llega al final`);
    for (let i = 1; i < keys.length; i++) if (keys[i].t < keys[i - 1].t) bad(`${who}: claves desordenadas en ${keys[i].t}`);
  }
  // De pie, nunca dentro de un mueble; por la habitación o, el culpable, al otro lado de la puerta. Por encima del
  // cuerpo, como mucho de las piernas (si los muebles no dejan otro paso), nunca del pecho ni de la cabeza.
  const chest = { x: g.feet.x + (g.head.x - g.feet.x) * 0.75, z: g.feet.z + (g.head.z - g.feet.z) * 0.75 };
  for (let t = 0; t <= s.duration; t += 0.1) {
    const v = actorAt(s.victim, t);
    const a = actorAt(s.culprit, t);
    const dark = fadeAt(s.fade, t) > 0.5;
    if (v.pose !== 'lie' && !dark) {
      if (!room(v)) bad(`víctima fuera de la habitación en ${t.toFixed(1)}`);
      if (inProp(v)) bad(`víctima dentro de un mueble en ${t.toFixed(1)} (${v.x.toFixed(2)}, ${v.z.toFixed(2)})`);
    }
    if (!dark && room(a) && inProp(a)) bad(`culpable dentro de un mueble en ${t.toFixed(1)} (${a.x.toFixed(2)}, ${a.z.toFixed(2)})`);
    if (!dark && v.pose !== 'lie' && dist(a, v) < 0.3) bad(`se pisan en ${t.toFixed(1)}`);
    if (!dark && v.pose === 'lie' && room(a) && a.pose !== 'crouch' && segDist(chest, g.head, a) < 0.2) bad(`el culpable pisa el cuerpo en ${t.toFixed(1)}`);
  }
  // El culpable entra y se va (por la puerta).
  const first = s.culprit[0];
  const last = s.culprit[s.culprit.length - 1];
  if (room(first) || room(last)) bad('el culpable no empieza o no acaba fuera');
  if (g.door.leaf && s.entry !== g.door) bad('no entra por la puerta');
  if (dist(first, s.entry) > 1.1 || dist(last, s.exit) > 1.1) bad('el culpable no entra o no sale por la puerta');
  if (g.door.leaf && s.exit !== g.door) bad('no sale por la puerta');
  // El golpe, justo antes del negro; al volver, la víctima está donde se encontró.
  const { fade } = s;
  if (!(fade.out < fade.black && fade.black < fade.in && fade.in < fade.clear)) bad('fundido desordenado');
  const kind = s.attack.kind;
  if (ACT[kind]) {
    const a = actorAt(s.culprit, fade.out + 0.01);
    if (!ACT[kind].includes(a.pose)) bad(`al fundir, el culpable hace «${a.pose}»`);
    if (fade.out - s.beats.find((b) => b.k === 'enter')!.t < 2) bad('el ataque llega demasiado pronto');
  } else {
    const v = actorAt(s.victim, fade.out + 0.01);
    if (!['stagger', 'stand', 'drink'].includes(v.pose)) bad(`al fundir, la víctima hace «${v.pose}»`);
    if (room(actorAt(s.culprit, fade.out))) bad('el culpable sigue dentro y no debería estar');
  }
  const after = actorAt(s.victim, fade.in);
  if (after.pose !== 'lie' || dist(after, g.body) > 1e-3 || Math.abs(after.yaw - g.body.rot) > 1e-3) bad('la víctima no está donde se encontró');
  if (actorAt(s.victim, s.duration).pose !== 'lie') bad('la víctima se levanta');
  // Las pruebas, una por marcador y por orden, cuando ya se ve.
  const ns = s.drops.map((d) => d.n);
  if (ns.join() !== [...g.tents].map((t) => t.n).sort((a, b) => a - b).join()) bad(`marcadores ${ns.join()} en vez de ${g.tents.map((t) => t.n).join()}`);
  if (s.drops.some((d) => d.t < fade.clear || d.t > s.duration)) bad('una prueba cae a oscuras o después del final');
  // Fiel a lo que calculó el equipo: la herida sobre el origen de la sangre, el tirador donde dicen las trayectorias.
  if (g.origin && g.origin.posture !== 'floor' && (kind === 'blow' || kind === 'stab')) {
    // Justo encima o, si la herida estaba sobre un mueble (inclinada sobre la mesa), pegada a él.
    const v = actorAt(s.victim, fade.out);
    const over = g.rects.some(([x0, x1, z0, z1]) => g.origin!.x > x0 && g.origin!.x < x1 && g.origin!.z > z0 && g.origin!.z < z1);
    const edge = Math.min(...g.rects.map(([x0, x1, z0, z1]) => Math.hypot(Math.max(x0 - v.x, 0, v.x - x1), Math.max(z0 - v.z, 0, v.z - z1))));
    if (over ? edge > 0.15 || dist(v, g.origin) > 0.6 : dist(v, g.origin) > 0.3) bad(`la víctima está a ${dist(v, g.origin).toFixed(2)} m del origen de la sangre`);
  }
  if (g.shooter && kind === 'shot') {
    const a = actorAt(s.culprit, fade.out);
    if (dist(a, g.shooter) > 0.3) bad(`el tirador está a ${dist(a, g.shooter).toFixed(2)} m de donde apuntan las trayectorias`);
  }
  // La cámara, cerca de la habitación y por encima del suelo.
  for (const sh of s.shots) {
    const [x, y, z] = sh.pos;
    if (Math.abs(x) > g.half + 2.6 || Math.abs(z) > g.half + 2.6 || y < 0.5 || y > g.wallH + 2.5) bad(`cámara fuera de sitio en ${sh.t}`);
    if (sh.t < 0 || sh.t > s.duration) bad(`plano fuera de tiempo en ${sh.t}`);
  }
  if (s.shots[0].t !== 0) bad('sin plano al empezar');
  return out;
}

describe('cómo fue el ataque', () => {
  it('sale de la autopsia de cada caso escrito', () => {
    const k = (id: string) => attackOf(buildCase({ id }, 'es')!);
    expect(k('carnaval')).toEqual({ kind: 'stab', back: false });
    expect(k('europa-4')).toEqual({ kind: 'stab', back: true });
    expect(k('funcion-continuar').kind).toBe('shot');
    expect(k('sala-12')).toEqual({ kind: 'strangle', back: true });
    expect(k('punta-negra').kind).toBe('push');
    expect(k('codigo-medianoche').kind).toBe('absent');
    expect(k('europa-2').kind).toBe('poison');
    expect(k('europa-5').kind).toBe('smother');
    expect(k('ultimo-brindis').kind).toBe('poison');
    expect(k('ventisca')).toEqual({ kind: 'blow', back: true });
  });

  it('cada caso escrito con habitación tiene su ataque', () => {
    const kinds = new Set(written.map((c) => attackOf(c).kind));
    for (const k of ['blow', 'stab', 'shot', 'strangle', 'poison', 'absent', 'smother']) expect(kinds, k).toContain(k);
  });
});

describe('el guion', () => {
  it('cuadra en todos los casos escritos (con la habitación de verdad)', () => {
    const errs: string[] = [];
    for (const c of written) {
      const g = builtGeo(c);
      errs.push(...problems(c, g, reconScript(c, g)));
    }
    expect(errs).toEqual([]);
  }, 120000);

  it('cuadra en los casos generados', () => {
    const errs: string[] = [];
    expect(generated.length).toBeGreaterThan(100);
    for (const c of generated) {
      const g = plainGeo(c);
      errs.push(...problems(c, g, reconScript(c, g)));
    }
    expect(errs).toEqual([]);
  }, 120000);

  it('dura lo que la historia del narrador, estirando lo tranquilo', () => {
    for (const id of ['carnaval', 'ventisca', 'europa-5', 'codigo-medianoche']) {
      const c = buildCase({ id }, 'es')!;
      const g = plainGeo(c);
      const s0 = reconScript(c, g);
      expect(s0.duration).toBeGreaterThan(14);
      expect(s0.duration).toBeLessThan(45);
      for (const want of [s0.duration + 6, s0.duration + 25, 70]) {
        const s = reconScript(c, g, { duration: want });
        expect(Math.abs(s.duration - want), id).toBeLessThan(0.05);
        expect(problems(c, g, s)).toEqual([]);
      }
      // Más corta, no: se queda como está.
      expect(reconScript(c, g, { duration: 5 }).duration).toBe(s0.duration);
    }
  });

  it('en la tele, el golpe cae cuando lo cuenta la voz (y dura lo que la historia)', () => {
    const errs: string[] = [];
    // La voz lee a unas 14 letras por segundo; la historia más larga pasa del minuto y medio.
    const say = (c: Case) => storyPlan(c, c.solution.story.map((p) => ({ ms: (p.length / 14) * 1000, exact: true })));
    for (const c of [...written, ...generated.slice(0, 60)]) {
      const g = written.includes(c) ? builtGeo(c) : plainGeo(c);
      const plan = say(c);
      const s = reconScript(c, g, { duration: plan.total / 1000, strike: plan.strike / 1000 });
      errs.push(...problems(c, g, s));
      const late = s.strike - plan.strike / 1000;
      // En una historia muy corta, la 3D puede no llegar a tiempo: nunca se adelanta, y como mucho tarda unos segundos.
      if (late < -0.1 || late > (written.includes(c) ? 0.1 : 6)) errs.push(`${c.id}: el golpe cae ${late.toFixed(1)} s tarde`);
      const extra = s.duration - plan.total / 1000;
      // (si el golpe se cuenta al final, las pruebas caen cuando la voz ya ha acabado)
      if (extra < -0.1 || extra > (written.includes(c) ? 8 : 12)) errs.push(`${c.id}: dura ${extra.toFixed(1)} s de más`);
      // Mientras espera, la víctima no se queda clavada en un plano fijo: hay un plano nuevo cada diez segundos.
      const cuts = s.shots.filter((x) => x.cut || x.t === 0).map((x) => x.t);
      const enter = s.beats.find((b) => b.k === 'enter')!.t;
      const gaps = [...cuts.filter((t) => t < enter), enter].slice(1).map((t, i) => t - cuts[i]);
      if (Math.max(0, ...gaps) > 13) errs.push(`${c.id}: un plano de ${Math.max(...gaps).toFixed(0)} s`);
    }
    expect(errs).toEqual([]);
  }, 180000);

  it('el culpable dispara desde donde dicen las trayectorias, aunque la víctima esté lejos', () => {
    const c = generated.find((x) => reconScene(x)!.gun && attackOf(x).kind === 'shot');
    expect(c).toBeTruthy();
    const g = plainGeo(c!);
    const s = reconScript(c!, g);
    expect(dist(actorAt(s.culprit, s.fade.out), g.shooter!)).toBeLessThan(0.3);
    expect(actorAt(s.culprit, s.fade.out).pose).toBe(({ standing: 'aim', low: 'aimKneel', floor: 'aimLow' } as const)[g.shooter!.posture]);
  });

  it('en el veneno y el gas, el culpable ya se ha ido cuando cae la víctima', () => {
    for (const id of ['europa-2', 'codigo-medianoche']) {
      const c = buildCase({ id }, 'es')!;
      const g = builtGeo(c);
      const s = reconScript(c, g);
      const exit = s.beats.find((b) => b.k === 'exit')!.t;
      expect(exit).toBeLessThan(s.fade.out);
    }
  });

  it('por la espalda, la víctima no se vuelve: el culpable llega despacio por detrás', () => {
    const c = buildCase({ id: 'europa-4' }, 'es')!;
    const g = builtGeo(c);
    const s = reconScript(c, g);
    expect(s.culprit.some((k) => k.pose === 'sneak')).toBe(true);
    const v = actorAt(s.victim, s.fade.out);
    const a = actorAt(s.culprit, s.fade.out);
    // La víctima mira hacia otro lado: el culpable queda a su espalda.
    const facing = { x: Math.sin(v.yaw), z: Math.cos(v.yaw) };
    expect(facing.x * (a.x - v.x) + facing.z * (a.z - v.z)).toBeLessThan(0);
  });

  it('el reloj marca la hora del crimen en el golpe', () => {
    const c = written.find((x) => crimeMinutes(x) !== undefined)!;
    const g = plainGeo(c);
    const s = reconScript(c, g);
    const strike = s.clock[1].t;
    expect(clockAt(s.clock, strike)).toBe(crimeMinutes(c));
    expect(clockAt(s.clock, 0)!).toBeLessThan(crimeMinutes(c)!);
  });

  it('la puerta se abre al entrar y se cierra al salir', () => {
    const c = buildCase({ id: 'carnaval' }, 'es')!;
    const g = builtGeo(c);
    const s = reconScript(c, g);
    if (!g.door.leaf) return;
    const enter = s.beats.find((b) => b.k === 'enter')!.t;
    expect(s.door.some((d) => d.open === 1 && d.t <= enter + 0.5)).toBe(true);
    expect(s.door[s.door.length - 1].open).toBe(0);
  });

  it('con las pruebas de la búsqueda, cada marcador lleva la suya', () => {
    const c = buildCase({ id: 'carnaval' }, 'es')!;
    const s = reconScript(c, builtGeo(c));
    expect(s.drops.filter((d) => d.label).length).toBeGreaterThan(2);
  });
});
