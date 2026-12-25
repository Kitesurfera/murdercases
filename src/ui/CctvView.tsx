// Fase 63: el lienzo de la grabación en 3D (se carga aparte). Se repinta a ritmo de cámara: 25 imágenes por segundo.
import { useEffect, useRef, useState } from 'react';
import { CctvScene } from '../ar/cctv';
import { loadMocap } from '../ar/mocap';
import type { Case, FramesTask } from '../game/types';

interface Props {
  task: FramesTask;
  c: Case;
  i: number;
  rod: number | null;
  onRod?: (cm: number) => void;
  onFail: () => void;
}

export default function CctvView({ task, c, i, rod, onRod, onFail }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const scene = useRef<CctvScene | null>(null);
  const [ready, setReady] = useState(false);
  const live = useRef({ i, rod, onFail });
  live.current = { i, rod, onFail };
  useEffect(() => {
    let alive = true;
    let raf = 0;
    void (async () => {
      const moc = await loadMocap();
      if (!alive || !ref.current) return;
      if (!moc) return live.current.onFail();
      const v = (scene.current = new CctvScene(ref.current, task, c, moc));
      let last = 0;
      // La imagen persigue al mando: en la tele, que recibe fotogramas sueltos, así también anda.
      let at = live.current.i;
      let jerk = 0;
      const loop = (now: number) => {
        if (!alive) return;
        raf = requestAnimationFrame(loop);
        const dt = (now - last) / 1000;
        if (dt < 0.038) return;
        last = now;
        const d = live.current.i - at;
        at += Math.abs(d) < 0.003 ? d : d * (1 - Math.exp(-Math.min(dt, 0.2) * 9));
        jerk = Math.max(Math.min(1, Math.abs(d) * 1.6), jerk * 0.8);
        v.render(at, now / 1000, live.current.rod, jerk > 0.25 ? jerk : 0);
        setReady(true);
      };
      raf = requestAnimationFrame(loop);
    })().catch((e) => (console.warn('cctv', e), alive && live.current.onFail()));
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      scene.current?.dispose();
      scene.current = null;
    };
  }, [task.id]);

  const drag = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!onRod || !scene.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    onRod(Math.round(Math.max(100, Math.min(215, scene.current.heightAt((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)))));
  };
  return (
    <canvas
      ref={ref}
      className={`${ready ? 'on' : ''} ${onRod ? 'measure' : ''}`}
      aria-hidden
      onPointerDown={(e) => onRod && (e.currentTarget.setPointerCapture(e.pointerId), drag(e))}
      onPointerMove={(e) => e.buttons && drag(e)}
      onMouseDown={(e) => e.preventDefault()}
    />
  );
}
