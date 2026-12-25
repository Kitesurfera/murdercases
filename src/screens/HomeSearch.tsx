// La tarea del registro (fase 87): se entra en la casa en 3D o, si el móvil no puede, se elige dónde mirar en el plano.
import { Suspense, lazy, useState } from 'react';
import type { HomeSpot } from '../game/home';
import type { Case, HomeTask } from '../game/types';
import { HOME_UI } from '../i18n/home';
import { useT } from '../i18n';
import { useDraft } from '../lib/draft';
import { hasGpu } from '../lib/gpu';
import { Loading, feedback, toast } from '../ui/Kit';

const HomeView = lazy(() => import('../ar/HomeView'));

export function HomeSearch({ task, c, solved, onSubmit }: { task: HomeTask; c: Case; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { f, lang } = useT();
  const H = HOME_UI[lang];
  const [looked, setLooked] = useDraft<HomeSpot[]>('looked', [], !solved);
  const [inside, setInside] = useState(false);
  const [flat, setFlat] = useState(() => !hasGpu());
  const [open, setOpen] = useState<HomeSpot | null>(null);
  const [busy, setBusy] = useState(false);
  const look = (id: HomeSpot) => setLooked((xs) => (xs.includes(id) ? xs : [...xs, id]));
  const take = async (id: HomeSpot) => {
    setBusy(true);
    await onSubmit(id);
    setBusy(false);
  };
  const seen = solved ? task.spots.filter((x) => x.id === task.answer) : task.spots.filter((x) => looked.includes(x.id) && x.id !== task.answer);
  const cur = task.spots.find((x) => x.id === open);
  return (
    <div className="home-search">
      {inside && (
        <Suspense fallback={<div className="walk"><Loading label={H.loading} /></div>}>
          <HomeView
            c={c}
            task={task}
            looked={looked}
            done={solved}
            onLook={look}
            onTake={take}
            onClose={() => setInside(false)}
            onFail={() => {
              setInside(false);
              setFlat(true);
              toast(H.failed, 'bad');
            }}
          />
        </Suspense>
      )}
      {!solved && !flat && (
        <button className="walk-hero" data-act="walk" onClick={() => setInside(true)}>
          <span aria-hidden>🔦</span>
          <b>{H.go}</b>
          <small>{H.goHint}</small>
        </button>
      )}
      {!solved && flat && (
        <div className="home-flat">
          <p className="question">{H.flatHint}</p>
          <div className="home-places">
            {task.spots.map((x) => (
              <button
                key={x.id}
                className={`option ${open === x.id ? 'picked' : ''} ${looked.includes(x.id) ? 'seen' : ''}`}
                data-place={x.id}
                onClick={() => {
                  setOpen(x.id);
                  look(x.id);
                  feedback('unlock', [20, 30, 20]);
                }}
              >
                {H.places[x.id]}
              </button>
            ))}
          </div>
          {cur && (
            <div className="home-found" key={cur.id} data-found-in={cur.id}>
              <b>
                {cur.emoji} {cur.label}
              </b>
              <p>{cur.text}</p>
              {cur.id === task.answer && (
                <button className="btn btn-primary btn-block" data-act="take" disabled={busy} onClick={() => take(cur.id)}>
                  📸 {H.keep}
                </button>
              )}
            </div>
          )}
        </div>
      )}
      {!solved && (
        <button className="btn btn-link" data-act={flat ? 'use-3d' : 'flat'} onClick={() => setFlat(!flat)}>
          {flat ? `🚶 ${H.back3d}` : `🗄️ ${H.flat}`}
        </button>
      )}
      {!solved && !flat && looked.length > 0 && <p className="muted small">{f(H.looked, { n: looked.length, m: task.spots.length })}</p>}
      {(solved || !flat) && seen.length > 0 && (
        <ul className="home-list">
          {seen.map((x) => (
            <li key={x.id} data-seen={x.id}>
              <small>{H.places[x.id]}</small>
              <b>
                {x.emoji} {x.label}
              </b>
              {solved && <p>{x.text}</p>}
            </li>
          ))}
        </ul>
      )}
      {solved && (
        <button className="btn btn-ghost btn-block" data-act="walk" onClick={() => setInside(true)}>
          🚶 {H.again}
        </button>
      )}
    </div>
  );
}
