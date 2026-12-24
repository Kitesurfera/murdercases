// El informe final en la tele (fase 42), solo si se pide desde las puntuaciones: cada sospechoso al que el equipo
// señaló por error (con la prueba que lo dejaba libre y el señuelo que despistó) y un premio para cada jugador.
import { useEffect, useMemo, useState } from 'react';
import { buildReport, type GameReport, type WrongTurn } from '../game/report';
import type { Case, RoomState } from '../game/types';
import { useT } from '../i18n';
import { PLAYER_COLORS, RoleIcon, Stamp } from '../ui/Art';
import { feedback } from '../ui/Kit';
import { Mugshot } from '../ui/Portrait';
import { AWARD_ICON, useAwardText } from '../ui/ReportView';

type Scene = { k: 'wrong'; w: WrongTurn } | { k: 'awards' };

/** Las escenas del informe: un error por escena y los premios. */
export function reportScenes(r: GameReport): Scene[] {
  return [...r.wrong.map((w) => ({ k: 'wrong' as const, w })), { k: 'awards' }];
}
const wrongMs = (w: WrongTurn) => Math.min(16_000, 6500 + 1600 * (Math.min(3, w.cleared.length) + Math.min(2, w.missed.length) + Math.min(3, w.fooledBy.length)));
const awardsMs = (n: number) => 3000 + 1300 * n + 5000;

export function TvReport({ c, state, lite, onDone }: { c: Case; state: RoomState; lite: boolean; onDone: () => void }) {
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
      {sc.k === 'wrong' && <WrongScene key={i} c={c} state={state} w={sc.w} n={r.wrong.length} k={r.wrong.indexOf(sc.w)} onDone={next} />}
      {sc.k === 'awards' && <Awards key={i} c={c} state={state} r={r} onDone={next} />}
      <button className="tv-ctl tv-rp-skip" data-act="skip-report" data-tvnav autoFocus onClick={onDone}>
        ⏭ {s.finale.skip}
      </button>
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
