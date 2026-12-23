// El final en la tele (Tele 3): primero la reconstrucción (lo que pasó, como subtítulos mientras el narrador
// lo lee, y la rueda de reconocimiento en la que el sello «CULPABLE» cae sobre quien fue), después el informe
// de la partida (la investigación repetida, dónde os equivocasteis y un premio para cada uno) y luego las
// puntuaciones en el escenario de la tele, con el cartel para guardar. Mientras se cuenta la historia, detrás, la
// reconstrucción en 3D (fase 46): los maniquíes en la habitación de la maqueta.
import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { buildCase } from '../game/catalog';
import { nextChapter } from '../game/campaign';
import type { AwardId, Case, RoomState } from '../game/types';
import { formatDuration, useT } from '../i18n';
import { makePoster } from '../lib/poster';
import { hasRecon, storyParagraphMs } from '../lib/storyTime';
import { oncePerRoom, type Stage } from '../lib/tvDevice';
import { buildReport } from '../game/report';
import { Chapa, DiffPips, PLAYER_COLORS, RoleIcon, Stamp } from '../ui/Art';
import { feedback } from '../ui/Kit';
import { Mugshot } from '../ui/Portrait';
import { AWARD_ICON, useAwardText } from '../ui/ReportView';
import { TvReport } from './TvReport';

type Scene = { k: 'title'; ms: number } | { k: 'story'; i: number; ms: number } | { k: 'lineup'; ms: number };

/** Lo que dura cada escena; la historia va al ritmo aproximado del narrador. */
export function finaleScenes(c: Case): Scene[] {
  return [
    { k: 'title', ms: 4500 },
    ...c.solution.story.map((p, i) => ({ k: 'story' as const, i, ms: storyParagraphMs(p) })),
    { k: 'lineup', ms: lineupMs(c) },
  ];
}
/** La rueda: cada inocente se aparta (0,8 s), el culpable da un paso al frente y cae el sello. */
const LINEUP_STEP = 0.8;
const lineupMs = (c: Case) => Math.round((1.2 + LINEUP_STEP * c.suspects.length + 1.4 + 4.5) * 1000);
const stampAt = (c: Case) => 1.2 + LINEUP_STEP * (c.suspects.length - 1) + 1.4;

const ReconView = lazy(() => import('../ar/ReconView'));

/** Se decide una vez por sala (aunque React monte dos veces en desarrollo). */
const recon = new Map<string, boolean>();
const FRESH_MS = 3 * 60_000;

export function TvFinale({ c, state, lite, stage }: { c: Case; state: RoomState; lite: boolean; stage: Stage }) {
  const { s } = useT();
  if (!recon.has(state.code)) recon.set(state.code, Date.now() - (state.endedAt ?? 0) < FRESH_MS && oncePerRoom(`mc:finale:${state.code}`));
  const [view, setView] = useState<'recon' | 'report' | 'scores'>(recon.get(state.code) ? 'recon' : 'scores');
  // La primera vez, tras la reconstrucción viene el informe; si se vuelve a ver desde las puntuaciones, se vuelve a ellas.
  const [again, setAgain] = useState(false);
  if (view === 'recon') return <Reconstruction c={c} state={state} lite={lite} onDone={() => setView(again ? 'scores' : 'report')} />;
  if (view === 'report') return <TvReport c={c} state={state} stage={stage} lite={lite} onDone={() => setView('scores')} />;
  return (
    <Scores
      c={c}
      state={state}
      onReplay={() => {
        setAgain(true);
        setView('recon');
      }}
      onReport={() => setView('report')}
      skipLabel={s.finale.replay}
    />
  );
}

function Reconstruction({ c, state, lite, onDone }: { c: Case; state: RoomState; lite: boolean; onDone: () => void }) {
  const { s, f } = useT();
  const scenes = useMemo(() => finaleScenes(c), [c]);
  const [i, setI] = useState(0);
  useEffect(() => {
    if (i >= scenes.length) {
      onDone();
      return;
    }
    const t = setTimeout(() => setI((n) => n + 1), scenes[i].ms);
    return () => clearTimeout(t);
  }, [i]);
  // Mando: Atrás la salta entera; la flecha derecha pasa a la escena siguiente.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Backspace' || e.key === 'GoBack') onDone();
      else if (e.key === 'ArrowRight' || e.key === 'MediaFastForward') setI((n) => n + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const sc = scenes[Math.min(i, scenes.length - 1)];
  // La reconstrucción 3D: se carga durante el título y avanza con los subtítulos (cada uno la pone al día).
  const show3d = !lite && hasRecon(c);
  const storyMs = useMemo(() => scenes.filter((x) => x.k === 'story').reduce((a, x) => a + x.ms, 0), [scenes]);
  const storyAt = useMemo(() => scenes.slice(0, i).reduce((a, x) => a + (x.k === 'story' ? x.ms : 0), 0), [scenes, i]);
  // El golpe del sello suena cuando cae.
  useEffect(() => {
    if (sc.k !== 'lineup') return;
    const t = setTimeout(() => feedback('stamp'), stampAt(c) * 1000);
    return () => clearTimeout(t);
  }, [sc.k]);
  const r = state.result!;
  const culprit = c.suspects.find((x) => x.id === c.solution.suspectId)!;
  const last = state.accusations[state.accusations.length - 1];
  const wrong = last && last.suspectId !== culprit.id ? c.suspects.find((x) => x.id === last.suspectId) : undefined;
  const label = (list: { id: string; label: string }[], id: string) => list.find((x) => x.id === id)?.label ?? '—';
  // Los inocentes se apartan uno a uno; el culpable, el último.
  const order = [...c.suspects.filter((x) => x.id !== culprit.id), culprit];

  return (
    <div className={`tv-recon ${lite ? 'lite' : ''} ${show3d && sc.k === 'story' ? 'with3d' : ''}`} data-recon={sc.k} role="dialog" aria-modal="true" aria-label={s.finale.reconstruction}>
      {show3d && sc.k !== 'lineup' && (
        <div className={`tv-recon-3d ${sc.k === 'story' ? 'on' : ''}`} data-recon3d={sc.k === 'story' ? 'on' : 'wait'}>
          <Suspense fallback={null}>
            <ReconView c={c} duration={storyMs / 1000} start={storyAt / 1000} paused={sc.k !== 'story'} subtitles label={s.finale.recon3d} />
          </Suspense>
        </div>
      )}
      <div className="tv-op-bar top" aria-hidden />
      <div className="tv-op-scene" key={i}>
        {sc.k === 'title' && (
          <div className="tv-op-title">
            <span className="tv-op-kicker">{s.finale.reconstruction}</span>
            <h1>{c.title}</h1>
            <p className="tv-op-tagline">{s.result.story}</p>
          </div>
        )}
        {sc.k === 'story' && (
          <div className="tv-recon-story">
            <div className="tv-recon-files" aria-hidden>
              <div className="tv-recon-file">
                <span>{s.result.method}</span>
                <b>{label(c.methods, c.solution.methodId)}</b>
              </div>
              <div className="tv-recon-file">
                <span>{s.result.motive}</span>
                <b>{label(c.motives, c.solution.motiveId)}</b>
              </div>
            </div>
            <p className="tv-op-sub">{c.solution.story[sc.i]}</p>
          </div>
        )}
        {sc.k === 'lineup' && (
          <div className="tv-lineup" style={{ ['--n' as any]: c.suspects.length }}>
            <span className="tv-op-kicker">{s.finale.lineup}</span>
            {wrong && <p className="tv-lineup-wrong">✘ {f(s.finale.accused, { name: wrong.name })}</p>}
            <ul className="tv-lineup-row">
              {c.suspects.map((x) => {
                const k = order.indexOf(x);
                const guilty = x.id === culprit.id;
                return (
                  <li
                    key={x.id}
                    className={guilty ? 'guilty' : 'innocent'}
                    data-guilty={guilty ? 'yes' : 'no'}
                    style={{ animationDelay: `${guilty ? stampAt(c) - 0.6 : 1.2 + k * LINEUP_STEP}s` }}
                  >
                    <Mugshot person={x} size={c.suspects.length > 4 ? 200 : 240} mood={guilty ? 'nervous' : 'calm'} />
                    <b>{x.name}</b>
                    {guilty ? (
                      <span className="tv-guilty-stamp" style={{ animationDelay: `${stampAt(c)}s` }}>
                        {s.finale.guilty}
                      </span>
                    ) : (
                      <span className="tv-innocent" style={{ animationDelay: `${1.2 + k * LINEUP_STEP}s` }}>
                        {s.finale.innocent}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="tv-lineup-foot" style={{ animationDelay: `${stampAt(c) + 0.8}s` }}>
              {label(c.methods, c.solution.methodId)} · {label(c.motives, c.solution.motiveId)}
              {!r.solved && <b> · {s.finale.escaped}</b>}
            </p>
          </div>
        )}
      </div>
      <div className="tv-op-bar bottom" aria-hidden />
      <button className="tv-ctl tv-op-skip" data-act="skip-finale" data-tvnav autoFocus onClick={onDone}>
        ⏭ {s.finale.skip}
      </button>
    </div>
  );
}

function Scores({ c, state, onReplay, onReport, skipLabel }: { c: Case; state: RoomState; onReplay: () => void; onReport: () => void; skipLabel: string }) {
  const { s, f, lang } = useT();
  const r = state.result!;
  // El premio de cada jugador, el mismo que en el informe.
  const awards = useMemo(() => buildReport(c, state).awards, [c, state]);
  const awardText = useAwardText(c);
  const culprit = c.suspects.find((x) => x.id === c.solution.suspectId)!;
  const label = (list: { id: string; label: string }[], id: string) => list.find((x) => x.id === id)?.label ?? '—';
  // Las medallas repetidas (una por rol) van juntas, con su número: así caben en grande.
  const medals = [...(r.score?.awards ?? []).reduce((m, a) => m.set(a.id, (m.get(a.id) ?? 0) + 1), new Map<AwardId, number>())];
  const tasksBy = (id: string) => Object.values(state.solved).filter((x) => x.by === id).length;
  const nextChId = c.campaign && r.solved ? nextChapter(c.id) : null;
  const nextCh = nextChId ? buildCase({ id: nextChId }, lang) : undefined;

  // El cartel, también en la tele (en pequeño): se guarda desde el móvil.
  const [poster, setPoster] = useState<string | null>(null);
  useEffect(() => {
    let url: string | null = null;
    let alive = true;
    makePoster({ c, state, s, lang })
      .then((b) => {
        if (!alive) return;
        url = URL.createObjectURL(b);
        setPoster(url);
      })
      .catch((e) => console.warn('cartel', e));
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [state.code, lang]);

  return (
    <div className={`tv-scores ${r.solved ? 'win' : 'lose'}`} data-scores={r.solved ? 'win' : 'lose'}>
      <section className="tv-fs-culprit">
        <div className="tv-fs-mug">
          <Mugshot person={culprit} size={300} mood="nervous" booking={r.solved} />
          <span className="tv-guilty-stamp still">{s.finale.guilty}</span>
        </div>
        <h2>{culprit.name}</h2>
        <p>
          {label(c.methods, c.solution.methodId)}
          <br />
          {label(c.motives, c.solution.motiveId)}
        </p>
      </section>
      <section className="tv-fs-main">
        <Stamp color={r.solved ? 'green' : 'red'}>{r.solved ? s.result.solved : s.result.failed}</Stamp>
        {r.solved && <Chapa level={c.difficulty} emoji={c.emoji} title={c.title} stars={r.stars} serial={state.code} size={210} shine />}
        <dl className="tv-fs-stats">
          <div>
            <dt>{s.result.time}</dt>
            <dd>{formatDuration(r.timeMs)}</dd>
          </div>
          <div>
            <dt>{s.result.hints}</dt>
            <dd>{r.hints}</dd>
          </div>
          <div>
            <dt>{s.result.mistakes}</dt>
            <dd>{r.mistakes}</dd>
          </div>
          <div>
            <dt>{s.result.attempts}</dt>
            <dd>{r.attempts}</dd>
          </div>
        </dl>
        {r.score && (
          <p className="tv-fs-total">
            <span>{s.finale.score}</span> <b>{r.score.total.toLocaleString(lang)}</b>
          </p>
        )}
        {nextCh && (
          <p className="tv-fs-next">
            📕 {nextCh.emoji} {nextCh.title} <DiffPips level={nextCh.difficulty} />
          </p>
        )}
        <div className="tv-fs-again">
          <button className="tv-ctl tv-fs-replay" data-act="replay-finale" data-tvnav onClick={onReplay}>
            🎬 {skipLabel}
          </button>
          <button className="tv-ctl tv-fs-report" data-act="replay-report" data-tvnav onClick={onReport}>
            🎞️ {s.report.steps}
          </button>
        </div>
      </section>
      <section className="tv-fs-team">
        <h3>{s.finale.team}</h3>
        <ul className="tv-fs-players">
          {state.players.map((p) => (
            <li key={p.id} style={{ ['--pc' as any]: PLAYER_COLORS[p.color] }}>
              <span className="dot" />
              <b>{p.name}</b>
              <span className="player-roles">
                {p.roles.map((role) => (
                  <RoleIcon key={role} role={role} />
                ))}
              </span>
              <span className="muted">{f(s.finale.tasks, { n: tasksBy(p.id) })}</span>
              {(() => {
                const a = awards.find((x) => x.player === p.id);
                return (
                  a && (
                    <span className="tv-fs-award" data-award={a.id}>
                      {a.id === 'role' && a.role ? <RoleIcon role={a.role} /> : AWARD_ICON[a.id]} {awardText(a)[0]}
                    </span>
                  )
                );
              })()}
            </li>
          ))}
        </ul>
        {r.score && r.score.awards.length > 0 && (
          <ul className="tv-fs-awards">
            {medals.slice(0, 4).map(([id, n]) => (
              <li key={id}>
                <span aria-hidden>🏅</span> <b>{s.result.award[id][0]}</b>
                {n > 1 && ` ×${n}`}
              </li>
            ))}
          </ul>
        )}
        <figure className="tv-fs-poster" data-poster={poster ? 'ready' : 'making'}>
          {poster ? <img src={poster} alt={s.poster.title} /> : <div className="tv-fs-poster-wait">{s.poster.making}</div>}
          <figcaption>🖼️ {s.finale.posterHint}</figcaption>
        </figure>
      </section>
    </div>
  );
}
