// /dev/gallery?door=<caso>&at=x,y&open=1 — la puerta precintada de cada caso, con la linterna donde se diga.
import { useEffect, useMemo, useState } from 'react';
import DoorView from '../ar/DoorView';
import { SceneCase, sceneInfo } from '../ar/era';
import { SceneViewer } from '../ar/sceneViewer';
import { GEN_VERSION } from '../game/gen/data';
import { buildCase } from '../game/catalog';
import type { DioramaTask } from '../game/types';

export default function Door({ q }: { q: URLSearchParams }) {
  const id = q.get('door')!;
  const c = useMemo(() => buildCase(id === 'gen' ? { id, gen: { seed: Number(q.get('seed') ?? 1), difficulty: 3, minutes: 45, v: GEN_VERSION } } : { id }, 'es')!, [id]);
  const info = useMemo(() => sceneInfo(c, () => false), [c]);
  const [open, setOpen] = useState(false);
  SceneViewer.look = (q.get('look') as 'full') ?? 'full';
  SceneViewer.adapt = false;
  useEffect(() => {
    const [x, y] = (q.get('at') ?? '0.05,0.02').split(',').map(Number);
    const t = setInterval(() => {
      const d = (window as any).__door;
      if (!d) return;
      d.want.x = x;
      d.want.y = y;
      d.rate = 8; // las capturas van sin tarjeta gráfica
      if (!open && Math.hypot(d.viewer.aim.x - x, d.viewer.aim.y - y) > 0.06) return;
      if (q.get('open')) setOpen(true);
      if (!q.get('open') || d.t >= 1) document.body.dataset.ready = '1';
    }, 200);
    return () => clearInterval(t);
  }, [open]);
  const d = c.tasks.find((t): t is DioramaTask => t.kind === 'diorama')!;
  return (
    <SceneCase.Provider value={info}>
      <style>{'body{margin:0;overflow:hidden}.door3d{max-height:none!important;height:100vh;aspect-ratio:auto!important;border-radius:0}'}</style>
      <DoorView spec={d.scene} open={open} alt="puerta" onFail={() => console.error('FALLO puerta')} />
    </SceneCase.Provider>
  );
}
