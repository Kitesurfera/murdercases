// Fase 65: «Recrear el crimen». El equipo monta la escena en 3D con lo que ha averiguado cada rol: al poner una pieza,
// la escena cambia; cuando están todas, se reproduce (también en la tele) y las pruebas dicen si encaja.
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { crimeMinutes, standoffOf } from '../game/attack';
import { rolesOf } from '../game/engine';
import { clockText } from '../game/forensicText';
import { type HowId, type Piece, type PieceId, type PieceOption, pieceOpen, piecesOf, theoryAttack, theoryFull } from '../game/theory';
import type { Case, Lang, RoomState } from '../game/types';
import type { Look } from '../ar/recon';
import { useT } from '../i18n';
import { THEORY } from '../i18n/theory';
import { PLAYER_COLORS, RoleIcon } from '../ui/Art';
import { Sheet, feedback, toast } from '../ui/Kit';
import { reducedMotion } from '../ui/TwistCard';
import { useLocal } from '../lib/storage';
import type { useRoom } from '../lib/api';

const ReconView = lazy(() => import('../ar/ReconView'));
type Act = ReturnType<typeof useRoom>['act'];

/** Lo que se ve con las piezas puestas hasta ahora. */
export function useLook(c: Case, state: RoomState, ps: Piece[]): Look {
  const picks = JSON.stringify(ps.map((p) => state.theory?.picks[p.id]?.v));
  const gun = c.tasks.some((t) => t.kind === 'trajectory' && state.solved[t.id]);
  return useMemo(() => {
    const v = (id: PieceId) => {
      const p = ps.find((x) => x.id === id);
      return p?.options.find((o) => o.id === state.theory?.picks[id]?.v);
    };
    const when = v('when');
    const range = v('range');
    const cm = v('build')?.cm;
    return {
      attack: theoryAttack(state, ps, c),
      gun,
      ...(v('pose') ? { posture: v('pose')!.id as Look['posture'] } : {}),
      ...(cm ? { height: cm / 100 } : {}),
      ...(range ? { standoff: standoffOf(range.id) } : {}),
      // Sin la pieza de la hora, la de verdad si el caso no la pregunta (ya se sabe); si la pregunta, sin hora.
      ...(when ? { minutes: when.to !== undefined ? (when.min! + when.to) / 2 : when.min } : ps.some((p) => p.id === 'when') ? {} : { minutes: crimeMinutes(c) }),
    };
  }, [picks, gun, c.id]);
}

/** El nombre de una opción, en el idioma del jugador. */
export function optionLabel(p: Piece, o: PieceOption, lang: Lang): string {
  const T = THEORY[lang];
  if (o.label) return o.label;
  if (p.id === 'how') return T.how[o.id as HowId];
  if (p.id === 'side') return o.id === 'back' ? T.back : T.front;
  return o.to !== undefined ? `${clockText(lang, o.min!)} – ${clockText(lang, o.to)}` : clockText(lang, o.min ?? 0);
}

/** La tarjeta de «Acusar»: cuántas piezas hay y la puerta a la escena. */
export function TheoryCard({ c, state, act, onTask }: { c: Case; state: RoomState; act: Act; onTask: (id: string) => void }) {
  const { f, lang } = useT();
  const T = THEORY[lang];
  const ps = useMemo(() => piecesOf(c), [c]);
  const [open, setOpen] = useState(false);
  if (!ps.length) return null;
  const n = ps.filter((p) => state.theory?.picks[p.id]).length;
  const ok = !!state.theory?.ok;
  return (
    <>
    <section className={`paper theory-card ${ok ? 'ok' : ''}`} data-theory={ok ? 'ok' : n}>
      <h3>🎬 {T.title}</h3>
      <p className="small">{ok ? T.fitsHint : T.hint}</p>
      <ol className="theory-dots" aria-label={f(T.placed, { n, m: ps.length })}>
        {ps.map((p) => (
          <li key={p.id} className={state.theory?.picks[p.id] ? 'on' : pieceOpen(state, p) ? 'open' : ''}>
            <RoleIcon role={p.role} />
          </li>
        ))}
        <li className="count">{f(T.placed, { n, m: ps.length })}</li>
      </ol>
      <button className="btn btn-primary btn-block" data-act="theory-open" onClick={() => setOpen(true)}>
        {ok ? `▶ ${T.see}` : T.open}
      </button>
    </section>
    <Sheet open={open} onClose={() => setOpen(false)} title={`🎬 ${T.title}`}>
        <TheoryBench
          c={c}
          state={state}
          act={act}
          ps={ps}
          onTask={(id) => {
            setOpen(false);
            onTask(id);
          }}
        />
      </Sheet>
    </>
  );
}

function TheoryBench({ c, state, act, ps, onTask }: { c: Case; state: RoomState; act: Act; ps: Piece[]; onTask: (id: string) => void }) {
  const { s, f, lang } = useT();
  const T = THEORY[lang];
  const me = useLocal().profile.playerId;
  const look = useLook(c, state, ps);
  const run = state.theory?.run;
  // Reproduciendo: la última que ha pedido alguien del equipo (la que ya estaba al abrir, no).
  const [play, setPlay] = useState(0);
  const [ended, setEnded] = useState(false);
  const [busy, setBusy] = useState(false);
  const seen = useRef(run?.at);
  const passes = useRef(0);
  useEffect(() => {
    if (!run || run.at === seen.current) return;
    seen.current = run.at;
    setEnded(false);
    // Un número nuevo en cada pase: si se repitiera, un móvil lento que no llegó a pintar la imagen parada de en medio
    // creería que esta película ya la acabó, y el resultado no saldría nunca.
    setPlay((passes.current += 1));
  }, [run?.at]);
  // Al cambiar una pieza vuelve la imagen parada.
  useEffect(() => {
    setPlay(0);
    setEnded(false);
  }, [look]);
  const mine = rolesOf(state, me);
  const owner = (p: Piece) => state.players.find((x) => x.roles.includes(p.role));
  const send = async (a: Parameters<Act>[0]) => {
    setBusy(true);
    const r = await act(a);
    setBusy(false);
    if (!r.ok) toast(s.errors[r.error ?? 'generic'] ?? s.errors.generic, 'bad');
  };
  const done = !!state.theory?.ok;
  const full = theoryFull(state, ps);
  const wrong = run?.wrong ?? [];
  const title = (id: string) => c.tasks.find((t) => t.id === id)?.title ?? '';
  // El resultado se dice cuando la escena llega al golpe (o ya, si no se está viendo). La que se acaba de pedir y aún
  // no ha empezado (`seen` va detrás) no cuenta: el sello asomaría un instante antes de la película.
  const fresh = run?.at !== seen.current;
  const verdict = run && !fresh && (play === 0 || ended) && (done || wrong.length > 0);

  // En un móvil, la prueba que no cuadra puede quedar debajo de la escena: se lleva a la vista.
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (verdict) root.current?.querySelector(done ? '[data-verdict]' : '[data-piece].bad')?.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [verdict, done]);

  return (
    <div className="theory" ref={root}>
      <div className="theory-stage" data-play={play ? (ended ? 'end' : 'on') : 'still'}>
        <Suspense fallback={<div className="recon recon-wait" aria-hidden />}>
          <ReconView c={c} look={look} play={play} label={T.title} labels={false} onEnd={() => (setEnded(true), feedback(done ? 'success' : 'error'))} />
        </Suspense>
        {ended && <b className={`theory-stamp ${done ? 'ok' : ''}`}>{done ? T.fits : T.noFit}</b>}
      </div>
      {verdict && (
        <p className={`notice ${done ? 'good' : 'bad'}`} data-verdict={done ? 'ok' : 'wrong'}>
          <b>{done ? T.fits : T.noFit}.</b> {done ? T.fitsHint : T.noFitHint}
        </p>
      )}
      <ol className="theory-list">
        {ps.map((p) => {
          const pick = state.theory?.picks[p.id];
          const open = pieceOpen(state, p);
          const own = mine.includes(p.role);
          const who = owner(p);
          const bad = !!verdict && !done && wrong.includes(p.id);
          const t = c.tasks.find((x) => x.id === p.task);
          // Del cuerpo, los hallazgos (hay que interpretarlos); de lo demás, solo dónde se vio: la respuesta no se regala.
          const clue = p.id === 'how' && t?.kind === 'body' ? t.regions.filter((z) => t.answer.includes(z.id) && z.id !== 'pocket').map((z) => z.finding).join(' ') : `${title(p.task)}.`;
          return (
            <li key={p.id} data-piece={p.id} className={`${pick ? 'set' : ''} ${open ? '' : 'locked'} ${bad ? 'bad' : ''}`}>
              <header>
                <RoleIcon role={p.role} />
                <h4>{T.q[p.trace ? 'trace' : p.id]}</h4>
                {who && (
                  <span className="theory-who" style={{ ['--pc' as any]: PLAYER_COLORS[who.color % PLAYER_COLORS.length] }}>
                    {who.name}
                  </span>
                )}
              </header>
              {!open && <p className="muted small">🔒 {own ? f(T.needMine, { task: title(p.task) }) : f(T.need, { task: title(p.task), name: who?.name ?? s.roles[p.role] })}</p>}
              {open && own && !done && (
                <>
                  {clue && (
                    <p className="theory-proof">
                      <b>{T.your}:</b> {clue}{' '}
                      <button type="button" className="link" data-act="theory-look" onClick={() => onTask(p.task)}>
                        {T.look}
                      </button>
                    </p>
                  )}
                  <div className="theory-opts" role="group" aria-label={T.q[p.trace ? 'trace' : p.id]}>
                    {p.options.map((o) => (
                      <button key={o.id} type="button" data-opt={o.id} disabled={busy} aria-pressed={pick?.v === o.id} className={pick?.v === o.id ? 'on' : ''} onClick={() => (feedback('tap', 10), void send({ type: 'theory', op: 'pick', piece: p.id, value: o.id }))}>
                        {o.emoji && <span aria-hidden>{o.emoji}</span>}
                        {optionLabel(p, o, lang)}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {open && (!own || done) && (pick ? <p className="theory-pick">{optionLabel(p, p.options.find((o) => o.id === pick.v)!, lang)}</p> : <p className="muted small">⏳ {f(T.waits, { name: who?.name ?? s.roles[p.role] })}</p>)}
              {bad && <p className="theory-bad">✘ {f(T.contradicts, { task: title(p.task) })}</p>}
            </li>
          );
        })}
      </ol>
      {done ? (
        <button className="btn btn-primary btn-block btn-big" data-act="theory-again" onClick={() => (setEnded(false), setPlay((passes.current += 1)))}>
          ▶ {T.again}
        </button>
      ) : (
        <button className="btn btn-primary btn-block btn-big" data-act="theory-run" disabled={!full || busy || (play > 0 && !ended)} onClick={() => void send({ type: 'theory', op: 'run' })}>
          ▶ {T.run}
        </button>
      )}
      {!done && <p className="muted small center">{full ? T.runHint : f(T.placed, { n: ps.filter((p) => state.theory?.picks[p.id]).length, m: ps.length })}</p>}
    </div>
  );
}
