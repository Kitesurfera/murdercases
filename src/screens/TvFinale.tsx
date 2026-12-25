// El final en la tele (Tele 3): las dos o tres pistas clave, la reconstrucción (lo que pasó, como subtítulos
// mientras el narrador lo lee, y la rueda de reconocimiento en la que el sello «CULPABLE» cae sobre quien fue) y
// las puntuaciones en el escenario de la tele, con el cartel para guardar. El informe (dónde os equivocasteis y los
// premios) solo sale si se pide desde ahí. Mientras se cuenta la historia, detrás, la reconstrucción en 3D (fase
// 46): los maniquíes en la habitación de la maqueta.
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { buildCase } from '../game/catalog';
import { nextChapter } from '../game/campaign';
import type { AwardId, Case, RoomState } from '../game/types';
import { formatDuration, useT } from '../i18n';
import { makePoster } from '../lib/poster';
import { NARRATOR, resultSpeech } from '../lib/speechLines';
import { hasRecon, storyAt, storyPlan, type StoryPlan } from '../lib/storyTime';
import { stillOf } from '../ar/nightPlan';
import { hasGpu } from '../lib/gpu';
import { oncePerRoom } from '../lib/tvDevice';
import { useScenes, type Scene as Spoken } from '../lib/tvScenes';
import { VOICE_STYLE, speechMs } from '../lib/voice';
import { clueHeadline } from '../game/headline';
import { buildReport, type KeyMoment } from '../game/report';
import { Chapa, DiffPips, PLAYER_COLORS, RoleIcon, Stamp } from '../ui/Art';
import { AvatarChip } from '../ui/AvatarChip';
import { feedback } from '../ui/Kit';
import { Mugshot } from '../ui/Portrait';
import { AWARD_ICON, useAwardText } from '../ui/ReportView';
import { TvReport } from './TvReport';

type Scene = Spoken & ({ k: 'title' } | { k: 'keys' } | { k: 'story'; i: number } | { k: 'lineup' } | { k: 'arrest' });

/** Cada escena, lo que lee el narrador en ella (el fallo y la historia) y lo que dura. */
export function finaleScenes(c: Case, plan: StoryPlan = storyPlan(c, null), verdict?: string, keys = 0, arrest: 'film' | 'still' | null = null): Scene[] {
  return [
    { k: 'title', ms: 4500, say: verdict ? [verdict] : undefined, after: 700, min: 4500 },
    ...(keys ? [{ k: 'keys' as const, ms: keysMs(keys) }] : []),
    ...c.solution.story.map((p, i) => ({ k: 'story' as const, i, ms: plan.ms[i], say: [p] })),
    { k: 'lineup', ms: lineupMs(c) },
    ...(arrest ? [{ k: 'arrest' as const, ms: arrest === 'film' ? ARREST_MS : STILL_MS }] : []),
  ];
}
/** Las pistas clave: salen de una en una, con tiempo para leerlas. */
const KEY_STEP = 2.6;
const keysMs = (n: number) => Math.round((0.6 + KEY_STEP * n + 2.2) * 1000);
/** La rueda: cada inocente se aparta (0,8 s), el culpable da un paso al frente y cae el sello. */
const LINEUP_STEP = 0.8;
const lineupMs = (c: Case) => Math.round((1.2 + LINEUP_STEP * c.suspects.length + 1.4 + 4.5) * 1000);
const stampAt = (c: Case) => 1.2 + LINEUP_STEP * (c.suspects.length - 1) + 1.4;

/** La detención (fase 62), si se resolvió: sale entre dos agentes y la prensa saca la foto (PHOTO_AT en ar/night.ts). */
const ARREST_MS = 13_000;
const PHOTO_MS = 7600;
const STILL_MS = 6000;
const NightView = lazy(() => import('../ar/NightView'));

const ReconView = lazy(() => import('../ar/ReconView'));

/** Lo que se espera a saber cuánto dura la voz (el título dura 4,5 s y la 3D también tiene que cargar). */
const PLAN_WAIT_MS = 2500;
/** Lo que el último párrafo puede quedarse de más hasta que acabe la 3D (ms). */
const SPARE_MS = 12_000;

/** Se decide una vez por sala (aunque React monte dos veces en desarrollo). */
const recon = new Map<string, boolean>();
const FRESH_MS = 3 * 60_000;
/** Lo que espera la reconstrucción 3D a que la voz haya empezado (ms). */
const ROLL_MS = 1100;

export function TvFinale({ c, state, lite, voice }: { c: Case; state: RoomState; lite: boolean; voice: boolean }) {
  const { s } = useT();
  if (!recon.has(state.code)) recon.set(state.code, Date.now() - (state.endedAt ?? 0) < FRESH_MS && oncePerRoom(`mc:finale:${state.code}`));
  const [view, setView] = useState<'recon' | 'report' | 'scores'>(recon.get(state.code) ? 'recon' : 'scores');
  if (view === 'recon') return <Reconstruction c={c} state={state} lite={lite} voice={voice} onDone={() => setView('scores')} />;
  if (view === 'report') return <TvReport c={c} state={state} lite={lite} onDone={() => setView('scores')} />;
  return (
    <Scores
      c={c}
      state={state}
      onReplay={() => setView('recon')}
      onReport={() => setView('report')}
      skipLabel={s.finale.replay}
    />
  );
}

function Reconstruction({ c, state, lite, voice, onDone }: { c: Case; state: RoomState; lite: boolean; voice: boolean; onDone: () => void }) {
  const { s, f, lang } = useT();
  // Durante el título se mide lo que va a tardar la voz en cada párrafo: con eso se escribe la reconstrucción 3D, que
  // dura lo mismo y en la que el golpe cae cuando el narrador lo cuenta.
  const [plan, setPlan] = useState<StoryPlan | null>(() => (voice ? null : storyPlan(c, null)));
  useEffect(() => {
    if (plan) return;
    let alive = true;
    const set = (p: StoryPlan) => alive && setPlan((was) => was ?? p);
    Promise.all(c.solution.story.map((p) => speechMs(p, lang, NARRATOR, VOICE_STYLE.verdict))).then(
      (x) => set(storyPlan(c, x)),
      () => set(storyPlan(c, null)),
    );
    const t = setTimeout(() => set(storyPlan(c, null)), PLAN_WAIT_MS);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, []);
  // La 3D puede necesitar algo más que la voz (historias muy cortas): el último párrafo la espera.
  const spare = useRef(0);
  const keys = useMemo(() => buildReport(c, state).top, [c]);
  // Con el caso resuelto, la detención: en 3D donde se puede; si no, directamente la foto del periódico.
  const [film, setFilm] = useState<'film' | 'still' | null>(() => (!state.result?.solved ? null : !lite && hasGpu() ? 'film' : 'still'));
  const scenes = useMemo(() => {
    const p = plan ?? storyPlan(c, null);
    const list = finaleScenes(c, p, resultSpeech(c, !!state.result?.solved, s)[0], keys.length, film);
    const last = list.filter((x) => x.k === 'story').pop()!;
    const ms = last.ms;
    last.min = () => ms + spare.current;
    return list;
  }, [c, plan, film]);
  // El fallo corta lo que se estuviera diciendo.
  const { i, at } = useScenes(scenes, { voice, lang, speak: { ...VOICE_STYLE.verdict, interrupt: true } }, onDone);
  const sc = scenes[i];
  // La reconstrucción 3D: se carga durante el título y sigue al párrafo que se está contando.
  const show3d = !lite && hasRecon(c);
  // El primer párrafo: la imagen espera quieta a que arranque la voz. En una tele lenta, los primeros fotogramas en
  // movimiento cuestan un segundo largo y, si van antes, la voz sale tarde; luego el muñeco recupera lo perdido.
  const [roll, setRoll] = useState(false);
  useEffect(() => {
    if (sc.k !== 'story' || roll) return;
    const t = setTimeout(() => setRoll(true), voice ? ROLL_MS : 0);
    return () => clearTimeout(t);
  }, [sc.k, roll]);
  const follow = () => (sc.k === 'story' && plan && roll ? storyAt(plan, sc.i, performance.now() - at.current) / 1000 : 0);
  // Cada pista clave suena al clavarse.
  useEffect(() => {
    if (sc.k !== 'keys') return;
    const ts = keys.map((_, k) => setTimeout(() => feedback('clue'), (0.6 + k * KEY_STEP) * 1000));
    return () => ts.forEach(clearTimeout);
  }, [sc.k]);
  // El golpe del sello suena cuando cae.
  useEffect(() => {
    if (sc.k !== 'lineup') return;
    const t = setTimeout(() => feedback('stamp'), stampAt(c) * 1000);
    return () => clearTimeout(t);
  }, [sc.k]);
  // La foto de la detención: el fogonazo y la imagen parada.
  const [photo, setPhoto] = useState(false);
  useEffect(() => {
    if (sc.k !== 'arrest') return;
    const t = setTimeout(() => (setPhoto(true), feedback('stamp')), film === 'film' ? PHOTO_MS : 250);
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
      {film && (sc.k === 'lineup' || sc.k === 'arrest') && (
        <div className={`tv-arrest-film ${sc.k === 'arrest' ? 'on' : ''} ${photo ? 'photo' : ''}`}>
          {film === 'still' ? (
            <img className="night-canvas on" src={`/street/${stillOf(c)}-${culprit.gender === 'f' ? 'f' : 'm'}.jpg`} alt="" onError={() => (sc.k === 'arrest' ? onDone() : setFilm(null))} />
          ) : (
            <Suspense fallback={null}>
              <NightView c={c} shot="arrest" duration={ARREST_MS / 1000} arrest={{ female: culprit.gender === 'f' }} paused={sc.k !== 'arrest'} onFail={() => setFilm('still')} />
            </Suspense>
          )}
        </div>
      )}
      {show3d && plan && sc.k !== 'lineup' && sc.k !== 'arrest' && (
        <div className={`tv-recon-3d ${sc.k === 'story' ? 'on' : ''}`} data-recon3d={sc.k === 'story' ? 'on' : 'wait'}>
          <Suspense fallback={null}>
            <ReconView
              c={c}
              duration={plan!.total / 1000}
              strike={plan!.strike / 1000}
              follow={follow}
              paused={sc.k !== 'story' || !roll}
              onReady={(d) => (spare.current = Math.max(0, Math.min(SPARE_MS, d * 1000 - plan!.total)))}
              subtitles
              label={s.finale.recon3d}
            />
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
        {sc.k === 'keys' && <Keys c={c} state={state} keys={keys} />}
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
        {sc.k === 'arrest' && photo && (
          <div className="tv-arrest">
            <span className="tv-guilty-stamp">{s.finale.arrest}</span>
            <h2>{culprit.name}</h2>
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

/** Las dos o tres pistas que lo decidieron, en grande y con quién las sacó. */
function Keys({ c, state, keys }: { c: Case; state: RoomState; keys: KeyMoment[] }) {
  const { s, f } = useT();
  return (
    <div className="tv-keys" data-keys={keys.length}>
      <h2>{state.result?.solved ? s.report.tvSolved : s.report.tvFailed}</h2>
      <ol style={{ ['--n' as any]: keys.length }}>
        {keys.map((k, i) => {
          const p = state.players.find((x) => x.id === k.by);
          return (
            <li key={k.clue} className={k.by ? '' : 'miss'} data-clue={k.clue} style={{ animationDelay: `${0.6 + i * KEY_STEP}s`, ['--pc' as any]: p ? PLAYER_COLORS[p.color % PLAYER_COLORS.length] : '#9aa0a6' }}>
              <p>{clueHeadline(c.clues[k.clue])}</p>
              <span>{k.by ? f(s.report.foundBy, { name: p?.name ?? '?', t: Math.floor((k.t ?? 0) / 60_000) }) : `🕳️ ${s.report.unseen}`}</span>
            </li>
          );
        })}
      </ol>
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
            📋 {s.report.title}
          </button>
        </div>
      </section>
      <section className="tv-fs-team">
        <h3>{s.finale.team}</h3>
        <ul className="tv-fs-players">
          {state.players.map((p) => (
            <li key={p.id} style={{ ['--pc' as any]: PLAYER_COLORS[p.color] }}>
              <AvatarChip p={p} />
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
