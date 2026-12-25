// La puerta precintada en pantalla (fase 59): la linterna sigue al dedo (o al ratón) y, al acertar el número, se corta
// el precinto, se abre la puerta y la cámara se asoma. Se carga aparte (React.lazy), como la maqueta.
import { useContext, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { DioramaSpec } from '../game/types';
import { WALK } from '../i18n/walk';
import { useT } from '../i18n';
import { Loading } from '../ui/Kit';
import { SceneCase } from './era';
import { loadScene } from './places';
import { SceneViewer } from './sceneViewer';
import { buildSealedDoor } from './walk/door';
import { peekScene } from './walk/peek';

const OPEN_MS = 3200;

export default function DoorView({ spec, open, alt, onFail }: { spec: DioramaSpec; open: boolean; alt: string; onFail: () => void }) {
  const { lang } = useT();
  const W = WALK[lang];
  const info = useContext(SceneCase);
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const live = useRef({ open, onFail });
  live.current = { open, onFail };
  const want = useRef({ x: 0.8, y: -1 });
  const place = info.place;

  useEffect(() => {
    let alive = true;
    let stop: (() => void) | null = null;
    (async () => {
      const canvas = ref.current;
      const tex = await loadScene(place);
      if (!alive || !canvas) return;
      const door = buildSealedDoor(spec, { era: info.era, place, tex, lang });
      const v = new SceneViewer(canvas, door.root, { theta: 0, phi: 80, r: 3, minR: 0.5, maxR: 9, fov: 50 });
      v.enterWalk(50, 0.03);
      v.setLight('torch');
      v.torchGain = door.gain;
      v.aim.set(want.current.x, want.current.y);
      // Lo que sale de la escena al abrirse
      const spill = new THREE.PointLight('#ffd9a0', 0, 9, 2);
      spill.position.set(0.1, 1.9, -0.9);
      v.scene.add(spill);
      const dbg = { door, viewer: v, want: want.current, t: 0, rate: 1 };
      (window as any).__door = dbg; // para las pruebas
      let t = live.current.open ? 1 : 0;
      let last = 0;
      let raf = 0;
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        const dt = Math.min(0.25, last ? (now - last) / 1000 : 0);
        last = now;
        if (live.current.open && t < 1) t = Math.min(1, t + (dt * 1000 * dbg.rate) / OPEN_MS);
        const go = Math.max(0, Math.min(1, (t - 0.35) / 0.65));
        const k = go * go * (3 - 2 * go);
        door.open(t);
        dbg.t = t;
        spill.intensity = 7 * k;
        // La mano tiembla un poco; la luz llega a donde señala el dedo con algo de retraso
        const a = v.aim;
        const j = Math.min(1, dt * 9);
        a.x += (want.current.x * (1 - k) + Math.sin(now / 1300) * 0.012 - a.x) * j;
        a.y += (want.current.y * (1 - k) + Math.sin(now / 970) * 0.014 - a.y) * j;
        const tall = canvas.clientHeight > canvas.clientWidth;
        const z = (tall ? 2.5 : 2.25) - k * 1.15;
        const y = 1.52 + Math.sin(now / 1700) * 0.004;
        const look = new THREE.Vector3(door.seal[0] * 0.5, 1.28 - k * 0.1, 0).sub(new THREE.Vector3(0, y, z)).normalize();
        v.setPose([Math.sin(now / 2300) * 0.006, y, z], [look.x, look.y, look.z], [0, 1, 0]);
        v.frame(now);
      };
      raf = requestAnimationFrame(loop);
      setReady(true);
      // Lo de dentro se prepara cuando la puerta ya se ve
      const later = setTimeout(() => {
        try {
          door.show(peekScene(spec, info, tex));
        } catch (e) {
          console.warn(e);
        }
      }, 700);
      stop = () => {
        clearTimeout(later);
        cancelAnimationFrame(raf);
        v.dispose();
        v.renderer.forceContextLoss();
        (window as any).__door = null;
      };
    })().catch((e) => {
      console.warn(e);
      if (alive) live.current.onFail();
    });
    return () => {
      alive = false;
      stop?.();
    };
  }, [spec, place?.id, place?.v, info.era, lang]);

  const aim = (e: React.PointerEvent) => {
    const b = e.currentTarget.getBoundingClientRect();
    // Con el dedo, la luz va un poco por encima: si no, la mano tapa lo que se mira
    const up = e.pointerType === 'touch' ? 34 : 0;
    want.current.x = ((e.clientX - b.left) / b.width) * 2 - 1;
    want.current.y = 1 - ((e.clientY - up - b.top) / b.height) * 2;
  };
  return (
    <div className="door3d" data-door={open ? 'open' : 'sealed'} data-ready={ready ? '1' : '0'}>
      <canvas ref={ref} role="img" aria-label={alt} onPointerDown={(e) => (e.currentTarget.setPointerCapture?.(e.pointerId), aim(e))} onPointerMove={aim} />
      {!ready && <Loading label={W.door.loading} />}
      {ready && !open && <p className="door3d-tip">🔦 {W.door.torch}</p>}
      {open && <p className="door3d-tip ok">✂️ {W.door.opened}</p>}
    </div>
  );
}
