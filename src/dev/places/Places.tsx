// Los lugares propios (fase 52) con el visor del juego, solo en desarrollo:
// /dev/gallery?place=<id del caso>|gen&seed=1&task=diorama|blood|trajectory
//   &real=1 &light=torch|uv &whole=0 &theta=&phi=&r=&tx=&ty=&tz=&fov=   (sin cámara: la del juego)
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buildCase } from '../../game/catalog';
import { GEN_VERSION } from '../../game/gen/data';
import { bloodLayout, convergence } from '../../game/blood';
import { trajectoryLayout } from '../../game/ballistics';
import type { Case, DioramaSpec } from '../../game/types';
import { dioramaUrl } from '../../ar/diorama';
import { sceneInfo } from '../../ar/era';
import { type LightMode, SceneViewer } from '../../ar/sceneViewer';

function pick(q: URLSearchParams): Case | undefined {
  const id = q.get('place') ?? 'ultimo-tren';
  if (id !== 'gen') return buildCase({ id }, 'es');
  const seed = Number(q.get('seed') ?? 1);
  return buildCase({ id: `gen-${seed}`, gen: { seed, difficulty: (3 + (seed % 3)) as Case['difficulty'], minutes: 60, v: GEN_VERSION } }, 'es');
}

export default function Places({ q }: { q: URLSearchParams }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let raf = 0;
    let stop = false;
    void (async () => {
      await null;
      if (stop) return;
      const c = pick(q);
      const canvas = ref.current;
      if (!c || !canvas) return;
      const want = q.get('task') ?? 'diorama';
      const t = c.tasks.find((x) => x.kind === want) as { kind: string; scene?: DioramaSpec; room?: DioramaSpec; };
      const spec = (t.scene ?? t.room)!;
      const real = q.get('real') === '1' || want !== 'diorama';
      const blood = want === 'blood' ? (t as any).blood : undefined;
      const gun = want === 'trajectory' ? (t as any).gun : undefined;
      const info = sceneInfo(c, () => true);
      const { url, scene } = await dioramaUrl(spec, real, blood, gun, info);
      const glb = (await (await fetch(url)).blob()).size;
      SceneViewer.adapt = false;
      SceneViewer.look = (q.get('look') as typeof SceneViewer.look) ?? 'full';
      const at = blood ? convergence(bloodLayout(spec, blood).stains) : gun ? trajectoryLayout(spec, gun).shooter : null;
      const v = new SceneViewer(
        canvas,
        scene,
        real
          ? at
            ? { theta: 30, phi: 68, r: 3.6, minR: 0.6, maxR: 9, fov: 50, target: [at.x, 0.7, at.z] }
            : { theta: 35, phi: 62, r: 6.5, minR: 0.6, maxR: 9, fov: 50 }
          : { theta: 30, phi: 58, r: 1.2, minR: 0.12, maxR: 1.6, fov: 40 },
      );
      (window as any).__viewer = v;
      if (q.get('whole') === '0') v.setWhole(false);
      if (q.get('inside') === '0') scene.traverse((o) => o.userData.inside && (o.visible = false));
      if (q.get('light')) v.setLight(q.get('light') as LightMode);
      const n = (k: string, d: number) => Number(q.get(k) ?? d);
      if (q.get('r')) {
        if (q.get('fov')) (v as any).baseFov = v.camera.fov = n('fov', 50);
        v.controls.minDistance = 0;
        v.controls.maxDistance = 99;
        v.controls.maxPolarAngle = Math.PI;
        v.camera.updateProjectionMatrix();
        v.controls.target.copy(new THREE.Vector3(n('tx', 0), n('ty', 0.8), n('tz', 0)).divideScalar(v.unit));
        v.orbit(n('theta', 30), n('phi', 64), n('r', 6) / v.unit);
      }
      let k = 0;
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        v.frame(now);
        if (++k !== 4) return;
        cancelAnimationFrame(raf);
        const i = v.renderer.info.render;
        document.body.dataset.ready = '1';
        console.log('LUGAR', c.id, c.title, JSON.stringify(info.place), `tris ${i.triangles} calls ${i.calls} glb ${(glb / 1e6).toFixed(1)} MB`);
      };
      raf = requestAnimationFrame(loop);
    })();
    return () => {
      stop = true;
      cancelAnimationFrame(raf);
    };
  }, [q]);
  return <canvas ref={ref} style={{ position: 'fixed', inset: 0, width: '100vw', height: '100vh', background: 'radial-gradient(circle at 50% 40%, #232a31, #0c0f12 80%)' }} />;
}
