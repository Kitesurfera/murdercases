// La foto de portada de un caso (fase 82), solo en desarrollo: el lugar del crimen antes del crimen, desde donde se
// entra y con sus luces, sin víctima, sin charco y sin pruebas. La saca tools/covers/shoot.mjs.
// /dev/gallery?cover=<id del caso>|gen:<lugar>:<variante>  &yaw=&pitch=&x=&z=&y=&fov=  (sin ellos: lo de siempre)
import { useEffect, useRef } from 'react';
import type * as THREE from 'three';
import { buildRoom, floorBefore } from '../../ar/diorama';
import { sceneInfo } from '../../ar/era';
import { SceneViewer } from '../../ar/sceneViewer';
import { loadScene } from '../../ar/places';
import { Walk } from '../../ar/walk/engine';
import { walkSetup } from '../../ar/walk/spots';
import { buildCase } from '../../game/catalog';
import { GEN_VERSION } from '../../game/gen/data';
import { placeOf } from '../../game/places';
import type { Case, DioramaSpec } from '../../game/types';

function coverCase(id: string): Case | undefined {
  const m = /^gen:(\w+):(\w+)$/.exec(id);
  if (!m) return buildCase({ id }, 'es');
  for (let seed = 1; seed < 4000; seed++) {
    const c = buildCase({ id: `gen-${seed}`, gen: { seed, difficulty: 3, minutes: 60, v: GEN_VERSION } }, 'es');
    const p = c && placeOf(c);
    if (p?.id === m[1] && p.v === m[2]) return c;
  }
}

export default function Cover({ q }: { q: URLSearchParams }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let stop = false;
    void (async () => {
      await null;
      const c = coverCase(q.get('cover')!);
      if (stop || !c || !ref.current) return;
      const t = c.tasks.find((x) => x.kind === 'diorama');
      const spec: DioramaSpec | undefined = t?.kind === 'diorama' ? t.scene : undefined;
      if (!spec) return void (document.body.dataset.ready = 'sin escena');
      const info = { ...sceneInfo(c, () => false), evidence: undefined };
      const room = buildRoom(spec, undefined, undefined, { ...info, tex: await loadScene(info.place) });
      if (stop) return;
      room.traverse((o) => {
        if (o.userData.recon === 'after' || ['precinto', 'placa', 'tablilla'].includes(o.name)) o.visible = false;
      });
      // El suelo, sin el charco ni las marcas
      const clean = floorBefore(room);
      const floor = room.getObjectByName('suelo') as THREE.Mesh | undefined;
      const top = (Array.isArray(floor?.material) ? floor.material[2] : floor?.material) as THREE.MeshStandardMaterial | undefined;
      if (clean && top?.map) top.map = clean;
      SceneViewer.adapt = false;
      SceneViewer.look = 'full';
      const w = new Walk(ref.current, room, () => walkSetup(room, spec, []), [], true);
      (window as any).__walk = w;
      w.setLight('day');
      const n = (k: string, d: number) => (q.get(k) === null ? d : Number(q.get(k)));
      const start = { ...w.pose, pitch: -0.1 };
      const frame = (p: Partial<typeof start>) => {
        w.pose = { ...start, ...p };
        const now = performance.now();
        for (let i = 0; i < 3; i++) {
          w.viewer.invalidate();
          w.tick(now + i * 40);
        }
      };
      (window as any).__frame = frame;
      frame({ x: n('x', start.x), z: n('z', start.z), yaw: n('yaw', start.yaw), pitch: n('pitch', start.pitch) });
      document.body.dataset.ready = JSON.stringify({ id: c.id, setting: c.setting, place: info.place, pose: w.pose, g: w.g });
    })().catch((e) => (document.body.dataset.ready = `ERROR ${e}`));
    return () => {
      stop = true;
    };
  }, [q]);
  return <canvas ref={ref} style={{ position: 'fixed', inset: 0, width: '100vw', height: '100vh', background: '#0b0d10' }} />;
}
