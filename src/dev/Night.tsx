// Muestra: la calle de la llegada y la detención (fase 62). /dev/night?case=<id|semilla>&shot=<plano>&t=<s>&u=<0-1>
// Con window.__night.at(plano, u, t) las capturas piden cada instante.
import { useEffect, useRef } from 'react';
import { loadMocap } from '../ar/mocap';
import { NightStreet, type Shot } from '../ar/night';
import { streetOf } from '../ar/nightPlan';
import { buildCase } from '../game/catalog';

export default function Night() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const id = q.get('case') ?? 'sala-12';
    const c = buildCase(/^\d+$/.test(id) ? { id: `gen-${id}`, gen: { seed: +id, difficulty: 3, minutes: 60, v: 13 } } : { id }, 'es')!;
    let n: NightStreet | null = null;
    void (async () => {
      await document.fonts.load("40px 'Bebas Neue'");
      const moc = q.has('arrest') ? await loadMocap() : null;
      n = new NightStreet(ref.current!, streetOf(c), { lang: 'es', force: true, arrest: moc ? { mocap: moc, female: q.has('f') } : undefined });
      const at = (shot: Shot, u: number, t: number) => n!.render(shot, u, t, t + 3);
      at((q.get('shot') as Shot) ?? 'wide', +(q.get('u') ?? 0.5), +(q.get('t') ?? 3));
      (window as any).__night = { at, spec: n.spec };
      document.body.dataset.ready = '1';
    })().catch((e) => ((document.body.dataset.ready = '1'), console.error(e)));
    return () => n?.dispose();
  }, []);
  return <canvas ref={ref} style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', display: 'block' }} />;
}
