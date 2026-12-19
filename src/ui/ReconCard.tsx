// Fase 46: la reconstrucción 3D en el móvil (al terminar la partida y en el archivo). No se carga hasta que se
// pide: un cartel con «Ver cómo pasó» y, al tocarlo, los maniquíes en la habitación del crimen.
import { Suspense, lazy, useState } from 'react';
import type { Case } from '../game/types';
import { useT } from '../i18n';
import { hasRecon, storySeconds } from '../lib/storyTime';

const ReconView = lazy(() => import('../ar/ReconView'));

export function ReconCard({ c }: { c: Case }) {
  const { s } = useT();
  // 0: el cartel; después, cada vez que se ve (para volver a empezar).
  const [run, setRun] = useState(0);
  const [done, setDone] = useState(false);
  if (!hasRecon(c)) return null;
  const play = () => {
    setDone(false);
    setRun((n) => n + 1);
  };
  return (
    <section className="paper recon-card" data-recon-card={run ? 'playing' : 'poster'}>
      <h3>🎬 {s.finale.recon3d}</h3>
      <p className="muted small">{s.finale.recon3dHint}</p>
      {run ? (
        <div className="recon-frame">
          <Suspense fallback={<div className="recon recon-wait" aria-hidden />}>
            <ReconView key={run} c={c} duration={storySeconds(c)} label={s.finale.recon3d} onEnd={() => setDone(true)} />
          </Suspense>
          {done && (
            <button className="recon-again" data-act="recon-again" onClick={play}>
              ↺ {s.finale.again3d}
            </button>
          )}
        </div>
      ) : (
        <button className="recon-poster" data-act="recon-play" onClick={play} aria-label={`${s.finale.watch3d}: ${c.title}`}>
          <svg className="recon-poster-figs" viewBox="0 0 160 90" aria-hidden>
            <ellipse cx="80" cy="80" rx="58" ry="6" fill="#000" opacity="0.45" />
            <Fig x={62} color="#b9b6af" />
            <Fig x={98} color="#8f1d1d" flip />
          </svg>
          <span className="recon-poster-play">▶ {s.finale.watch3d}</span>
        </button>
      )}
    </section>
  );
}

/** Un maniquí de perfil, como los de la reconstrucción (sin cara). */
function Fig({ x, color, flip }: { x: number; color: string; flip?: boolean }) {
  return (
    <g transform={`translate(${x} 0) scale(${flip ? -1 : 1} 1)`} fill={color} stroke={color} strokeLinecap="round">
      <ellipse cx="0" cy="17" rx="5.2" ry="6.2" />
      <rect x="-6" y="25" width="12" height="25" rx="6" />
      <path d="M-1 28 L7 40 L15 37" fill="none" strokeWidth="3.6" />
      <path d="M-3 49 L-5 79 M3 49 L6 79" fill="none" strokeWidth="4.6" />
    </g>
  );
}
