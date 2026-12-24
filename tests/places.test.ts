// Fase 52: el lugar propio de cada crimen. Cambia el decorado, nunca lo que se investiga: el cuerpo, los marcadores,
// los orificios y los rastros siguen donde estaban, el precinto se lee por detrás y la RA lleva solo la habitación.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildCase } from '../src/game/catalog';
import { generateCase } from '../src/game/gen';
import { GEN_VERSION } from '../src/game/gen/data';
import { PLACE_MUTE, placeOf } from '../src/game/places';
import type { BloodSpec, Case, DioramaSpec, TrajectorySpec } from '../src/game/types';

beforeAll(() => {
  const any: any = new Proxy(function () {}, { get: () => any, apply: () => any, set: () => true });
  (globalThis as any).document = { createElement: () => ({ width: 0, height: 0, getContext: () => any }) };
});

const WRITTEN = ['ultimo-tren', 'europa-3', 'europa-5', 'ultimo-brindis', 'belenista-1', 'compana-1', 'funcion-continuar', 'barcelona-2', 'carnaval', 'jaque-mate', 'barcelona-3', 'compana-4', 'relojero-4', 'ventisca', 'sala-12', 'barcelona-5', 'relojero-1', 'relojero-3', 'relojero-5', 'cupido-1', 'europa-1', 'chef-cocina', 'codigo-medianoche', 'barcelona-1', 'relojero-2', 'belenista-2', 'europa-2', 'belenista-3', 'europa-4', 'compana-3', 'barcelona-4', 'cupido-2', 'cupido-3', 'belenista-4', 'compana-2', 'punta-negra', 'vhs-1987', 'viento-levante'];
// Generados: con disparos (y la ventana rota), con sangre y sin nada, en cada ambiente con lugar propio
const SEEDS = [1, 40, 57, 73, 91, 150, 246, 21, 27, 84, 181, 298, 319, 103, 115, 214, 384, 294, 295, 378, 34, 37, 42, 61, 97, 156, 7, 118, 172, 189, 4, 111, 160, 178, 9, 106, 75, 94];

interface Scene {
  name: string;
  c: Case;
  spec: DioramaSpec;
  blood?: BloodSpec;
  gun?: TrajectorySpec;
}
function scenes(c: Case, name: string): Scene[] {
  return c.tasks.flatMap((t): Scene[] =>
    t.kind === 'diorama' ? [{ name, c, spec: t.scene }] : t.kind === 'blood' ? [{ name: `${name} (sangre)`, c, spec: t.room, blood: t.blood }] : t.kind === 'trajectory' ? [{ name: `${name} (disparos)`, c, spec: t.room, gun: t.gun }] : [],
  );
}
const ALL: Scene[] = [
  ...WRITTEN.flatMap((id) => scenes(buildCase({ id }, 'es')!, id)),
  ...SEEDS.flatMap((seed) => scenes(generateCase({ seed, difficulty: (3 + (seed % 3)) as Case['difficulty'], minutes: 60, v: GEN_VERSION }, 'es'), `generado ${seed}`)),
];

async function build(s: Scene, own = true) {
  const { buildRoom } = await import('../src/ar/diorama');
  const { sceneInfo } = await import('../src/ar/era');
  const { loadScene } = await import('../src/ar/places');
  const info = sceneInfo(s.c, () => true);
  await loadScene(info.place);
  const room = buildRoom(s.spec, s.blood, s.gun, own ? info : { ...info, place: undefined });
  room.updateMatrixWorld(true);
  return room;
}
const named = (r: THREE.Object3D, n: string) => {
  const out: THREE.Object3D[] = [];
  r.traverse((o) => o.name === n && out.push(o));
  return out;
};
const at = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3()).toArray().map((x) => +x.toFixed(4));

describe('qué lugar toca', () => {
  it('todos los escritos de la lista, y los generados de cada ambiente', () => {
    for (const id of WRITTEN) expect(placeOf(buildCase({ id }, 'es')!), id).toBeDefined();
    const kinds = new Set(ALL.filter((s) => s.name.startsWith('generado')).map((s) => placeOf(s.c)?.id));
    expect([...kinds].sort()).toEqual(['deck', 'lodge', 'museum', 'salon', 'set', 'study', 'theatre', 'train']);
    for (const set of ['train', 'theater', 'mansion', 'lodge', 'museum', 'hotel', 'yacht', 'studio']) expect(ALL.some((s) => s.gun && s.c.setting === set) && ALL.some((s) => s.blood && s.c.setting === set), set).toBe(true);
  });
  it('el mismo en todos los idiomas', () => {
    for (const lang of ['en', 'fr', 'de'] as const) expect(placeOf(generateCase({ seed: 73, difficulty: 4, minutes: 60, v: GEN_VERSION }, lang))).toEqual(placeOf(generateCase({ seed: 73, difficulty: 4, minutes: 60, v: GEN_VERSION }, 'es')));
  });
  it('sin cargar, sale la habitación de siempre', async () => {
    const { buildRoom } = await import('../src/ar/diorama');
    const s = ALL[0];
    const room = buildRoom(s.spec, undefined, undefined, { era: 'old', place: { id: 'nada' as never, v: '' } });
    expect(room.userData.place).toBeUndefined();
    expect(named(room, 'precinto')).toHaveLength(1);
  });
});

describe.each(ALL.map((s) => [s.name, s] as const))('%s', (_, s) => {
  it('no cambia nada de lo que se investiga', async () => {
    const own = await build(s);
    const old = await build(s, false);
    expect(own.userData.place).toBeDefined();
    for (const n of ['victima', 'marcador', 'rastros', 'varilla', 'boca-del-canon', 'zona-origen']) expect(named(own, n).map(at), n).toEqual(named(old, n).map(at));
    expect(own.userData.traces).toEqual(old.userData.traces);
  });

  it('el precinto se lee por detrás y la placa se ve desde dentro', async () => {
    const room = await build(s);
    // Con lo de alrededor a la vista, como en el visor
    const ray = new THREE.Raycaster();
    const first = (from: THREE.Vector3, dir: THREE.Vector3) => ray.set(from, dir) ?? ray.intersectObject(room, true).find((h) => !h.object.parent?.userData.beam)?.object.name;
    for (const x of [-0.28, 0, 0.28]) expect(first(new THREE.Vector3(x, 1.25, -2.9), new THREE.Vector3(0, 0, 1))).toBe('precinto');
    const plate = named(room, 'placa')[0];
    const p = plate.getWorldPosition(new THREE.Vector3());
    expect(first(p.clone().add(new THREE.Vector3(0, 0, 0.12)), new THREE.Vector3(0, 0, -1))).toBe('placa');
    // La placa no pisa la ventana rota ni un orificio
    for (const h of named(room, 'cristal')) expect(Math.abs(h.position.x - p.x)).toBeGreaterThan(0.45);
  });

  it('los orificios y los rastros quedan a la vista en la pared', async () => {
    const { trajectoryLayout } = await import('../src/game/ballistics');
    const room = await build(s);
    const walls = named(room, 'paredes')[0];
    if (s.gun) {
      const ray = new THREE.Raycaster();
      for (const h of trajectoryLayout(s.spec, s.gun).holes) {
        const n = h.wall === 'back' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
        const p = new THREE.Vector3(h.x, h.y, h.z);
        ray.set(p.clone().addScaledVector(n, 0.3), n.clone().negate());
        const hit = ray.intersectObject(walls, true)[0];
        expect(hit, `pared detrás del orificio ${h.n}`).toBeDefined();
        // La pared, justo detrás del orificio (que va 3 mm por delante)
        expect(hit.distance).toBeGreaterThan(0.297);
        expect(hit.distance).toBeLessThan(0.33);
      }
    }
    for (const r of named(room, 'rastros') as THREE.Mesh[]) {
      const p = r.getWorldPosition(new THREE.Vector3());
      const n = new THREE.Vector3(0, 0, 1).transformDirection(r.matrixWorld);
      const ray = new THREE.Raycaster(p.clone().addScaledVector(n, 0.3), n.clone().negate());
      const hit = ray.intersectObject(walls, true)[0];
      if (hit) expect(hit.distance).toBeGreaterThan(0.3);
    }
  });

  it('en la RA va solo la habitación: lo de alrededor y las paredes que faltan, apagados', async () => {
    const room = await build(s);
    const around = named(room, 'alrededor')[0];
    expect(around.visible).toBe(false);
    expect(named(room, 'paredes-dentro')[0]?.visible ?? false).toBe(false);
    const core = new THREE.Box3();
    let tris = 0;
    room.traverseVisible((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || named(around, m.name).includes(m)) return;
      core.expandByObject(m);
      tris += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3;
    });
    expect(core.min.x).toBeGreaterThan(-2.7);
    expect(core.max.x).toBeLessThan(2.3);
    expect(core.min.y).toBeGreaterThan(-0.3);
    expect(core.min.z).toBeGreaterThan(-2.75);
    expect(tris).toBeLessThan(90000);
    // …y lo de alrededor cabe en lo que dice el lugar (de ahí salen la peana grande y el tope de la cámara)
    const [x0, x1, y0, z0, z1] = room.userData.place.bounds;
    const all = new THREE.Box3().setFromObject(around);
    expect(all.max.x).toBeLessThan(x1 + 1.2);
    expect(all.min.x).toBeGreaterThan(x0 - 1.2);
    expect(all.min.y).toBeGreaterThan(y0 - 0.6);
    expect(all.max.z).toBeLessThan(z1 + 0.6);
    expect(all.min.z).toBeGreaterThan(z0 - 1.2);
  });

  it('no suena lo que no hay', async () => {
    const room = await build(s);
    const { plan, spots } = room.userData.sound;
    expect(PLACE_MUTE[placeOf(s.c)!.id]).toContain('clock');
    const mute = PLACE_MUTE[placeOf(s.c)!.id];
    expect(plan.sources.filter((x: { id: string }) => mute.includes(x.id as never))).toEqual([]);
    // La estufa del refugio, si suena, suena donde se ve
    if (plan.stove && spots.stove) expect(named(room, 'estufa').length + named(room, 'chimenea').length).toBe(1);
    for (const x of plan.sources) expect(spots[x.at], x.at).toBeDefined();
  });
});

describe('lo que tapa un marcador', () => {
  it('ni la silueta del tirador, ni lo que está apagado; una pared, sí', async () => {
    const { inTheWay } = await import('../src/ar/sceneViewer');
    const s = ALL.find((x) => x.gun && x.gun.posture !== undefined)!;
    const room = await build(s);
    const ghost = named(room, 'tirador')[0];
    expect(ghost).toBeDefined();
    expect(inTheWay(ghost)).toBe(false);
    const around: THREE.Mesh[] = [];
    named(room, 'alrededor')[0].traverse((o) => (o as THREE.Mesh).isMesh && around.push(o as THREE.Mesh));
    expect(around.length).toBeGreaterThan(5);
    expect(around.some(inTheWay)).toBe(false);
    const wall: THREE.Mesh[] = [];
    named(room, 'paredes')[0].traverse((o) => (o as THREE.Mesh).isMesh && wall.push(o as THREE.Mesh));
    expect(wall.some(inTheWay)).toBe(true);
  });
});
