// Muestras de la fase 52 (solo en desarrollo): /dev/gallery?place=train|cellar|theatre&style=now|a|b&theta=&phi=&r=&fov=&tx=&ty=&tz=
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildCase } from '../../game/catalog';
import { roomLayout } from '../../game/roomLayout';
import { rng } from '../../game/rng';
import type { DioramaSpec } from '../../game/types';
import { buildRoom } from '../../ar/diorama';
import { type Era, sceneInfo } from '../../ar/era';
import { Kit } from '../../ar/furniture';
import type { TexKey } from '../../ar/textures';
import { cellar } from './cellar';
import { type Ctx, loadPlaceTex, type Place, spot } from './common';
import { theatre } from './theatre';
import { train } from './train';

const PLACES: Record<string, { id: string; make: (c: Ctx) => Place; era: Era; floor: TexKey; color: string }> = {
  train: { id: 'ultimo-tren', make: train, era: 'old', floor: 'carpet', color: '#663c3c' },
  cellar: { id: 'ultimo-brindis', make: cellar, era: 'rustic', floor: 'slabs' as TexKey, color: '#c4b49f' },
  theatre: { id: 'funcion-continuar', make: theatre, era: 'old', floor: 'oldplanks' as TexKey, color: '#a88e76' },
};

export default function Places({ q }: { q: URLSearchParams }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let stop = false;
    void (async () => {
      const tex = await loadPlaceTex();
      const canvas = ref.current;
      if (stop || !canvas) return;
      const def = PLACES[q.get('place') ?? 'train'];
      const style = q.get('style') ?? 'b';
      const num = (k: string, d: number) => Number(q.get(k) ?? d);
      const c = buildCase({ id: def.id }, 'es')!;
      const task = c.tasks.find((t) => t.kind === 'diorama')!;
      const spec = (task as { scene: DioramaSpec }).scene;
      const info = sceneInfo(c, () => true);
      const scene = new THREE.Scene();
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
      renderer.setPixelRatio(window.devicePixelRatio);
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.toneMapping = THREE.NeutralToneMapping;
      renderer.toneMappingExposure = 1.1;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      const pm = new THREE.PMREMGenerator(renderer);
      scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
      const base = { tex, victim: info.victim, bleed: info.bleed, evidence: info.evidence };
      if (style === 'now') {
        scene.add(buildRoom(spec, undefined, undefined, { ...base, era: info.era, ambience: info.ambience, sky: info.sky }));
        scene.add(...spot('#fff4e2', 22, [0, 2.6, 0], [0, 0, 0], 62, 0.85));
        scene.environmentIntensity = 0.72;
        scene.background = new THREE.Color('#14171c');
      } else {
        const room = buildRoom({ ...spec, props: [], palette: [def.color, spec.palette[1], spec.palette[2]] }, undefined, undefined, { ...base, era: def.era, floor: def.floor });
        for (const o of [...room.children]) if (o.userData.recon !== 'after' && o.name !== 'suelo') room.remove(o);
        scene.add(room);
        const kit = new Kit(def.era, spec.palette[2], tex, rng(spec.seed).next);
        const p = def.make({ kit, L: roomLayout(spec), whole: style === 'b' });
        scene.add(p.g, ...p.lights);
        scene.environmentIntensity = p.env;
        scene.background = new THREE.Color(p.bg);
      }
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const ms = Array.isArray(m.material) ? m.material : [m.material];
        m.receiveShadow = true;
        m.castShadow = !m.userData.noShadow && ms.every((x) => !x.transparent && !((x as THREE.MeshStandardMaterial).emissiveIntensity > 1.2 && (x as THREE.MeshStandardMaterial).emissive?.getHex()));
      });
      const cam = new THREE.PerspectiveCamera(num('fov', 40), window.innerWidth / window.innerHeight, 0.05, 80);
      const target = new THREE.Vector3(num('tx', 0), num('ty', 0.8), num('tz', 0));
      const D = Math.PI / 180;
      cam.position.setFromSpherical(new THREE.Spherical(num('r', 7), num('phi', 64) * D, num('theta', 30) * D)).add(target);
      const ctl = new OrbitControls(cam, canvas);
      ctl.target.copy(target);
      ctl.update();
      renderer.render(scene, cam);
      ctl.addEventListener('change', () => renderer.render(scene, cam));
      document.body.dataset.ready = JSON.stringify({ tris: renderer.info.render.triangles, calls: renderer.info.render.calls });
      console.log('LUGAR', def.id, style, document.body.dataset.ready, JSON.stringify(roomLayout(spec).props.map((x) => [x.p, +x.x.toFixed(2), +x.z.toFixed(2), +x.rot.toFixed(2)])));
    })();
    return () => {
      stop = true;
    };
  }, [q]);
  return <canvas ref={ref} style={{ position: 'fixed', inset: 0, width: '100vw', height: '100vh' }} />;
}
