// El informe final en la tele (fase 42): la investigación repetida a cámara rápida, con el tablón llenándose
// nota a nota e hilo a hilo; después, cada sospechoso al que el equipo señaló por error (con la prueba que lo
// dejaba libre y el señuelo que despistó) y, para cerrar, un premio para cada jugador.
import { useEffect, useMemo, useState } from 'react';
import { clueHeadline } from '../game/headline';
import { boardAt, buildReport, replayTimes, reportData, type Beat, type GameReport, type WrongTurn } from '../game/report';
import { TWIST_TEXT } from '../game/twistText';
import { foundTwists } from '../game/twists';
import type { Case, RoomState } from '../game/types';
import { formatDuration, useT } from '../i18n';
import type { Stage } from '../lib/tvDevice';
import { PLAYER_COLORS, RoleIcon, Stamp } from '../ui/Art';
import { feedback } from '../ui/Kit';
import { Mugshot } from '../ui/Portrait';
import { AWARD_ICON, BEAT_ICON, useAwardText, useBeatText } from '../ui/ReportView';
import { reducedMotion } from '../ui/TwistCard';
import { TwistScene } from '../ui/TwistScene';
import { TvCork } from './TvBoard';

/** Cada giro de la partida, en su sitio de la repetición: la escena ya montada, unos segundos. */
const TWIST_REPLAY_MS = 5200;

type Scene = { k: 'replay' } | { k: 'wrong'; w: WrongTurn } | { k: 'awards' };

/** Las escenas del informe: la repetición (si hubo algo que repetir), un error por escena y los premios. */
export function reportScenes(r: GameReport): Scene[] {
  return [...(r.beats.length ? [{ k: 'replay' as const }] : []), ...r.wrong.map((w) => ({ k: 'wrong' as const, w })), { k: 'awards' }];
}
const wrongMs = (w: WrongTurn) => Math.min(16_000, 6500 + 1600 * (Math.min(3, w.cleared.length) + Math.min(2, w.missed.length) + Math.min(3, w.fooledBy.length)));
const awardsMs = (n: number) => 3000 + 1300 * n + 5000;

export function TvReport({ c, state, stage, lite, onDone }: { c: Case; state: RoomState; stage: Stage; lite: boolean; onDone: () => void }) {
  const { s } = useT();
  const r = useMemo(() => buildReport(c, state), [c, state]);
  const scenes = useMemo(() => reportScenes(r), [r]);
  const [i, setI] = useState(0);
  const next = () => setI((n) => n + 1);
  useEffect(() => {
    if (i >= scenes.length) onDone();
  }, [i]);
  // Mando: Atrás salta el informe entero; la flecha derecha pasa a la escena siguiente.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Backspace' || e.key === 'GoBack') onDone();
      else if (e.key === 'ArrowRight' || e.key === 'MediaFastForward') next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const sc = scenes[Math.min(i, scenes.length - 1)];
  const solved = !!state.result?.solved;

  return (
    <div className={`tv-report ${lite ? 'lite' : ''}`} data-tv-report={sc.k} data-solved={solved ? 'yes' : 'no'} role="region" aria-label={s.report.title}>
      {sc.k === 'replay' && <Replay key={i} c={c} state={state} r={r} stage={stage} lite={lite} onDone={next} />}
      {sc.k === 'wrong' && <WrongScene key={i} c={c} state={state} w={sc.w} n={r.wrong.length} k={r.wrong.indexOf(sc.w)} onDone={next} />}
      {sc.k === 'awards' && <Awards key={i} c={c} state={state} r={r} onDone={next} />}
      <button className="tv-ctl tv-rp-skip" data-act="skip-report" data-tvnav autoFocus onClick={onDone}>
        ⏭ {s.finale.skip}
      </button>
    </div>
  );
}

/** La partida otra vez, a cámara rápida: el tablón de la izquierda va como iba en cada momento. */
function Replay({ c, state, r, stage, lite, onDone }: { c: Case; state: RoomState; r: GameReport; stage: Stage; lite: boolean; onDone: () => void }) {
  const { s, f, lang } = useT();
  const beats = r.beats;
  const twists = useMemo(() => foundTwists(c, state), [c, state]);
  const twistOf = (b?: Beat) => (b?.kind === 'solve' ? twists.find((t) => b.clues?.includes(t.clue)) : undefined);
  const times = useMemo(() => replayTimes(beats).map((ms, k) => (twistOf(beats[k]) ? TWIST_REPLAY_MS : ms)), [beats]);
  const key = useMemo(() => new Set(reportData(c).key), [c]);
  const beatText = useBeatText(c, state);
  // -1: el tablón vacío antes de empezar; beats.length: el tablón final, unos segundos.
  const [j, setJ] = useState(-1);
  useEffect(() => {
    if (j > beats.length) return onDone();
    const t = setTimeout(() => setJ((n) => n + 1), j < 0 ? 1600 : j < beats.length ? times[j] : 3000);
    return () => clearTimeout(t);
  }, [j]);
  const b: Beat | undefined = j >= 0 && j < beats.length ? beats[j] : undefined;
  const tw = twistOf(b);
  useEffect(() => {
    if (!b) return;
    if (tw) feedback('twist');
    else if (b.kind === 'accuse') feedback(b.ok ? 'stamp' : 'wrong');
    else if (b.key) feedback('unlock');
    else if (b.kind === 'mistake') feedback('error');
    else if (b.kind === 'solve') feedback('clue');
  }, [j]);

  const end = j >= beats.length;
  const t = end ? r.durationMs : b ? b.t : 0;
  const t0 = state.startedAt ?? 0;
  // El tablón en ese momento: lo resuelto y los hilos hasta entonces; al final, tal cual quedó.
  const snap: RoomState = useMemo(
    () =>
      end
        ? state
        : {
            ...state,
            ...boardAt(state, t),
            marks: {},
            look: undefined,
            vote: undefined,
            accusations: state.accusations.filter((a) => a.at - t0 <= t),
          },
    [j],
  );
  const player = (id?: string) => state.players.find((p) => p.id === id);
  const pcolor = (id?: string) => {
    const p = player(id);
    return p ? PLAYER_COLORS[p.color % PLAYER_COLORS.length] : '#9aa0a6';
  };
  const suspect = b?.suspect ? c.suspects.find((x) => x.id === b.suspect) : undefined;
  const keyClue = b?.key ? (b.clues ?? []).find((id) => key.has(id)) : undefined;
  const past = beats.slice(Math.max(0, j - 4), Math.max(0, j)).reverse();
  const solved = !!state.result?.solved;

  return (
    <div className="tv-play tv-replay">
      {tw && (
        <div key={tw.clue} className="tv-twist replay" data-twist-replay={tw.clue}>
          <TwistScene c={c} state={state} tw={tw} w={stage.w} h={stage.h} still={lite || reducedMotion()} />
        </div>
      )}
      <section className="tv-board" aria-label={s.play.board}>
        <TvCork c={c} state={snap} stage={stage} />
      </section>
      <aside className="tv-aside tv-rp-side">
        <span className="tv-op-kicker">🎞️ {s.report.steps}</span>
        <h2 className="tv-rp-title">{solved ? s.report.tvSolved : s.report.tvFailed}</h2>
        <div className="tv-rp-clock" data-clock={Math.floor(t / 60_000)}>
          <span className="tv-rp-clock-label">⏱ {s.result.time}</span>
          <b>{formatDuration(t)}</b>
          <span className="tv-rp-bar" aria-hidden>
            <i style={{ width: `${Math.round((Math.max(0, Math.min(j + 1, beats.length)) / Math.max(1, beats.length)) * 100)}%` }} />
          </span>
        </div>
        {b ? (
          <article data-twist-beat={tw ? f(TWIST_TEXT[lang].chapter, { n: tw.n }) : undefined}
            key={j}
            className={`tv-rp-now k-${b.kind}${b.key ? ' key' : ''}${b.kind === 'accuse' ? (b.ok ? ' ok' : ' ko') : ''}`}
            data-beat={b.kind}
            style={{ ['--pc' as string]: pcolor(b.by) }}
          >
            <p className="tv-rp-line">
              <i aria-hidden>{BEAT_ICON[b.kind]}</i> {beatText(b)}
            </p>
            {keyClue && (
              <div className="tv-rp-key" data-key-clue={keyClue}>
                <em>★ {s.report.keyTag}</em>
                <p>{c.clues[keyClue] && clueHeadline(c.clues[keyClue])}</p>
              </div>
            )}
            {b.kind === 'accuse' && suspect && (
              <div className="tv-rp-accused">
                <Mugshot person={suspect} size={150} mood={b.ok ? 'nervous' : 'calm'} />
                <span className={b.ok ? 'tv-guilty-stamp' : 'tv-rp-innocent'}>{b.ok ? s.finale.guilty : s.finale.innocent}</span>
              </div>
            )}
          </article>
        ) : (
          <article className="tv-rp-now k-intro" data-beat={end ? 'end' : 'start'}>
            <p className="tv-rp-line">{end ? f(s.report.showSteps, { n: beats.length }) : `${c.emoji} ${c.title}`}</p>
          </article>
        )}
        <ol className="tv-rp-past" aria-hidden>
          {past.map((p, k) => (
            <li key={`${j}-${k}`} className={`k-${p.kind}`} style={{ ['--pc' as string]: pcolor(p.by), opacity: 0.75 - k * 0.15 }}>
              <time>{Math.floor(p.t / 60_000)}′</time> {beatText(p)}
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}

/** Un sospechoso señalado por error: quién era, lo que lo dejaba libre y lo que despistó al equipo. */
function WrongScene({ c, state, w, n, k, onDone }: { c: Case; state: RoomState; w: WrongTurn; n: number; k: number; onDone: () => void }) {
  const { s, f } = useT();
  useEffect(() => {
    const t = setTimeout(onDone, wrongMs(w));
    const st = setTimeout(() => feedback('stamp'), 1400);
    return () => {
      clearTimeout(t);
      clearTimeout(st);
    };
  }, []);
  const x = c.suspects.find((p) => p.id === w.suspect);
  const by = state.players.find((p) => p.id === w.by);
  const clue = (id: string) => c.clues[id]?.text ?? '';
  let delay = 2.2;
  const col = (kind: string, title: string, ids: string[]) =>
    ids.length > 0 && (
      <section className={`tv-rp-col ${kind}`} data-col={kind}>
        <h3>{title}</h3>
        <ul>
          {ids.map((id) => (
            <li key={id} className={`tv-rp-card ${kind}`} data-clue={id} style={{ animationDelay: `${(delay += 0.9)}s` }}>
              {kind === 'decoy' && <span className="tv-rp-decoy">🎣</span>}
              <p>{clue(id)}</p>
            </li>
          ))}
        </ul>
      </section>
    );

  return (
    <div className="tv-rp-wrong" data-wrong={w.suspect} data-how={w.how}>
      <header className="tv-rp-wrong-head">
        <span className="tv-op-kicker">
          🧭 {s.report.wrongTitle}
          {n > 1 ? ` · ${k + 1}/${n}` : ''}
        </span>
        <h2>{f(w.how === 'accused' ? s.report.accused : s.report.voted, { name: x?.name ?? '?' })}</h2>
        <p className="muted">
          {by ? `${by.name} · ` : ''}
          {f(s.report.at, { t: Math.floor(w.t / 60_000) })}
        </p>
      </header>
      <div className="tv-rp-wrong-body">
        <figure className="tv-rp-mug">
          {x && <Mugshot person={x} size={300} mood="calm" />}
          <figcaption>{x?.name}</figcaption>
          <span className="tv-rp-stamp" style={{ animationDelay: '1.4s' }}>
            <Stamp color="blue">{s.finale.innocent}</Stamp>
          </span>
        </figure>
        <div className="tv-rp-cols">
          {col('ok', `✔ ${s.report.cleared}`, w.cleared.slice(0, 3))}
          {col('miss', `🔍 ${s.report.missed}`, w.missed.slice(0, 2))}
          {w.fooledBy.length > 0
            ? col('decoy', `🎣 ${s.report.fooled}`, w.fooledBy.slice(0, 3))
            : <p className="tv-rp-none">{s.report.noClear}</p>}
        </div>
      </div>
    </div>
  );
}

/** Un premio para cada uno, con las tarjetas apareciendo de una en una. */
function Awards({ c, state, r, onDone }: { c: Case; state: RoomState; r: GameReport; onDone: () => void }) {
  const { s } = useT();
  const awardText = useAwardText(c);
  useEffect(() => {
    const t = setTimeout(onDone, awardsMs(r.awards.length));
    const pops = r.awards.map((_, k) => setTimeout(() => feedback('success'), 1500 + k * 1300));
    return () => {
      clearTimeout(t);
      pops.forEach(clearTimeout);
    };
  }, []);
  return (
    <div className="tv-rp-awards" data-awards={r.awards.length}>
      <span className="tv-op-kicker">🏅 {s.report.awardsTitle}</span>
      <h2>{s.report.tvAwards}</h2>
      {r.wrong.length === 0 && state.result?.solved && <p className="tv-rp-clean">✨ {s.report.clean}</p>}
      <ul className={`tv-rp-award-grid${r.awards.length > 3 ? ' many' : ''}`} style={{ ['--n' as string]: r.awards.length }}>
        {r.awards.map((a, k) => {
          const p = state.players.find((x) => x.id === a.player);
          const [title, desc] = awardText(a);
          return (
            <li
              key={a.player}
              className="tv-rp-award"
              data-award={a.id}
              style={{ ['--pc' as string]: p ? PLAYER_COLORS[p.color % PLAYER_COLORS.length] : '#9aa0a6', animationDelay: `${1.3 + k * 1.3}s` }}
            >
              <span className="tv-rp-medal" aria-hidden>
                {a.id === 'role' && a.role ? <RoleIcon role={a.role} /> : AWARD_ICON[a.id]}
              </span>
              <b className="tv-rp-who">{p?.name ?? '?'}</b>
              <span className="tv-rp-award-title">{title}</span>
              <span className="tv-rp-award-desc">{desc}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
