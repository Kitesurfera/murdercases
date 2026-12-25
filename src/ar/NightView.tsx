// Fase 62: la calle en pantalla (la apertura y la detención en la tele). Se carga aparte (React.lazy).
import { useEffect, useRef, useState } from 'react';
import type { Case } from '../game/types';
import { useT } from '../i18n';
import { gpuForced } from '../lib/gpu';
import { loadMocap } from './mocap';
import { NightStreet, type Shot } from './night';
import { streetOf } from './nightPlan';

interface Props {
  c: Case;
  shot: Shot;
  /** Lo que dura el plano (s); después, la cámara se queda. */
  duration: number;
  /** Con la detención: quién sale. */
  arrest?: { female: boolean };
  /** Montada, pero todavía sin salir. */
  paused?: boolean;
  onReady?: () => void;
  /** No se puede (sin gráfica, demasiado lenta o sin los movimientos): que siga la pantalla de siempre. */
  onFail: () => void;
}

export default function NightView({ c, shot, duration, arrest, paused, onReady, onFail }: Props) {
  const { lang } = useT();
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const live = useRef({ shot, duration, paused, onReady, onFail });
  live.current = { shot, duration, paused, onReady, onFail };

  useEffect(() => {
    let alive = true;
    let raf = 0;
    let n: NightStreet | null = null;
    const fail = () => alive && ((alive = false), cancelAnimationFrame(raf), live.current.onFail());
    void (async () => {
      const [mocap] = await Promise.all([arrest ? loadMocap() : null, document.fonts.load("40px 'Bebas Neue'").catch(() => null)]);
      if (!alive || !ref.current) return;
      if (arrest && !mocap) return fail();
      n = new NightStreet(ref.current, streetOf(c), { lang, force: gpuForced(), arrest: arrest && mocap ? { mocap, female: arrest.female } : undefined });
      (window as any).__night = n;
      let was: Shot | null = null;
      let from = 0;
      let last = 0;
      let shown = false;
      const t0 = performance.now();
      const loop = (now: number) => {
        if (!alive || !n) return;
        raf = requestAnimationFrame(loop);
        const L = live.current;
        // Parada: se pinta una vez (así compila los materiales antes de salir) y espera.
        if (L.paused && was) return;
        if (was !== L.shot || (L.paused && !was)) {
          was = L.shot;
          from = now;
        }
        if (L.paused) from = now;
        const t = (now - from) / 1000;
        n.render(L.shot, t / L.duration, t, (now - t0) / 1000);
        if (last && !L.paused && !gpuForced()) n.measure(now - last);
        last = now;
        if (n.dead) return fail();
        if (!shown) {
          shown = true;
          setReady(true);
          L.onReady?.();
        }
      };
      raf = requestAnimationFrame(loop);
    })().catch((e) => (console.warn('noche', e), fail()));
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      n?.dispose();
    };
  }, [c.id, lang]);

  return <canvas ref={ref} className={`night-canvas ${ready ? 'on' : ''}`} aria-hidden />;
}
