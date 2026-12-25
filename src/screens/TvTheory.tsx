// Fase 65: la recreación en la tele. Cuando alguien la reproduce, ocupa toda la pantalla: la escena hasta el golpe y,
// a negro, el sello de si encaja con las pruebas (y con cuáles no). En las teles ligeras, las piezas y el sello.
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { type Theory, piecesOf } from '../game/theory';
import type { Case, RoomState } from '../game/types';
import { useT } from '../i18n';
import { THEORY } from '../i18n/theory';
import { feedback } from '../ui/Kit';
import { optionLabel, useLook } from './Theory';

const ReconView = lazy(() => import('../ar/ReconView'));
/** Lo que se queda el sello, y como mucho lo que se espera a la escena (ms). */
const STAMP_MS = 7000;
const FILM_MAX = 45_000;

export function TvTheory({ c, state, lite }: { c: Case; state: RoomState; lite: boolean }) {
  const run = state.theory?.run;
  // Al abrir la tele no se repite la última.
  const seen = useRef(run?.at);
  const [on, setOn] = useState<NonNullable<Theory['run']> | null>(null);
  useEffect(() => {
    if (!run || run.at === seen.current) return;
    seen.current = run.at;
    setOn(run);
  }, [run?.at]);
  if (!on) return null;
  return <Film key={on.at} c={c} state={state} run={on} lite={lite} onDone={() => setOn(null)} />;
}

function Film({ c, state, run, lite, onDone }: { c: Case; state: RoomState; run: NonNullable<Theory['run']>; lite: boolean; onDone: () => void }) {
  const { f, lang } = useT();
  const T = THEORY[lang];
  const ps = useMemo(() => piecesOf(c), [c]);
  const now = useLook(c, state, ps);
  // La que se reprodujo, aunque mientras tanto cambien una pieza.
  const [look] = useState(now);
  const [picks] = useState(state.theory!.picks);
  const [end, setEnd] = useState(lite);
  const ok = !run.wrong.length;
  useEffect(() => {
    if (end) {
      feedback('stamp');
      const t = setTimeout(onDone, STAMP_MS);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setEnd(true), FILM_MAX);
    return () => clearTimeout(t);
  }, [end]);
  const title = (id: string) => c.tasks.find((t) => t.id === id)?.title ?? '';
  return (
    <div className={`tv-theory ${end ? 'end' : ''}`} data-tv-theory={end ? (ok ? 'ok' : 'wrong') : 'film'} role="dialog" aria-label={T.title}>
      {!lite && (
        <div className="tv-recon-3d on">
          <Suspense fallback={null}>
            <ReconView c={c} look={look} play={1} label={T.title} labels={false} subtitles onEnd={() => setEnd(true)} />
          </Suspense>
        </div>
      )}
      {!end && <h2>🎬 {T.title}</h2>}
      {end && (
        <div className="tv-theory-end">
          <b className={`theory-stamp ${ok ? 'ok' : ''}`}>{ok ? T.fits : T.noFit}</b>
          <ul>
            {ps.map((p, i) => {
              const bad = run.wrong.includes(p.id);
              return (
                <li key={p.id} className={bad ? 'bad' : ''} style={{ animationDelay: `${0.5 + i * 0.35}s` }}>
                  <i aria-hidden>{bad ? '✘' : '✔'}</i>
                  <span>{bad ? f(T.contradicts, { task: title(p.task) }) : optionLabel(p, p.options.find((o) => o.id === picks[p.id]?.v) ?? p.options[0], lang)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
