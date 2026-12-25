// La orden de registro (fase 87): en el tablón se elige de quién es la casa y con qué dos pistas; el juez firma o dice
// cuál no le vale. El papel sale igual en el móvil y, con su sello, en la tele.
import { useEffect, useRef, useState } from 'react';
import { clueHeadline } from '../game/headline';
import { canAsk, warrantClues } from '../game/home';
import type { Case, RoomState } from '../game/types';
import { HOME_UI } from '../i18n/home';
import { useT } from '../i18n';
import type { useRoom } from '../lib/api';
import { sfx } from '../lib/sfx';
import { useLocal } from '../lib/storage';
import { Mugshot } from './Portrait';
import { Sheet, feedback, toast } from './Kit';

type Act = ReturnType<typeof useRoom>['act'];
const READ_MS = 1700;
const TV_MS = 9000;

export interface Ruling {
  suspect: string;
  clues: string[];
  /** Sin firmar: qué pista no le vale y por qué. */
  weak?: { clue: string; why: 'off' | 'clears' };
}

/** El papel del juzgado. `state`: leyéndola, firmada o denegada. */
export function WarrantPaper({ c, ruling, state, photo = 84 }: { c: Case; ruling: Ruling; state: 'reading' | 'ok' | 'no'; photo?: number }) {
  const { lang, f } = useT();
  const H = HOME_UI[lang];
  const who = c.suspects.find((x) => x.id === ruling.suspect);
  if (!who) return null;
  const head = (id: string) => (c.clues[id] ? clueHeadline(c.clues[id]) : '');
  return (
    <div className={`writ ${state}`} data-warrant={state}>
      <header>
        <svg viewBox="0 0 60 60" aria-hidden>
          <circle cx="30" cy="30" r="27" fill="none" stroke="currentColor" strokeWidth="2" />
          <circle cx="30" cy="30" r="22" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="1.5 2.5" />
          <path d="M30 13v30M22 45h16M16 21h28M16 21l-6 13h12zM44 21l-6 13h12z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        </svg>
        <span>{H.court}</span>
      </header>
      <h3>{H.order}</h3>
      <div className="writ-who">
        <Mugshot person={who} label={who.name} size={photo} />
        <p>
          <small>{H.homeOf}</small>
          <b>{who.name}</b>
        </p>
      </div>
      <div className="writ-why">
        <small>{H.grounds}</small>
        <ul>
          {ruling.clues.map((id) => (
            <li key={id} className={state === 'no' && ruling.weak?.clue === id ? 'weak' : ''}>
              {head(id)}
            </li>
          ))}
        </ul>
      </div>
      {state === 'reading' ? (
        <p className="writ-wait" role="status">
          {H.sending}
        </p>
      ) : (
        <>
          {state === 'ok' && (
            <svg className="writ-sign" viewBox="0 0 180 60" aria-hidden>
              <path d="M8 42c12-26 24-38 28-30s-16 34-10 34 14-22 20-22-6 18 0 18 10-16 16-16 0 14 6 14 14-34 22-34-14 40-6 40 12-20 18-20 0 14 8 14 20-12 28-12M20 52c44-8 92-10 146-6" />
            </svg>
          )}
          <span className="writ-stamp">{state === 'ok' ? H.signed : H.denied}</span>
          {state === 'no' && ruling.weak && <p className="writ-says">{f(H.why[ruling.weak.why], { c: head(ruling.weak.clue), x: who.name })}</p>}
        </>
      )}
    </div>
  );
}

/** En el tablón: la oferta de pedirla o, firmada, para qué casa. */
export function WarrantCard({ c, state, act }: { c: Case; state: RoomState; act: Act }) {
  const { lang, f } = useT();
  const H = HOME_UI[lang];
  const [open, setOpen] = useState(false);
  const w = state.warrant;
  if (!c.home || state.phase !== 'playing' || (!w && !canAsk(c, state))) return null;
  const who = c.suspects.find((x) => x.id === w?.suspect);
  return (
    <>
      {w && who ? (
        <p className="warrant-card done" data-warrant-for={who.id}>
          <span aria-hidden>⚖️</span> {f(H.granted, { x: who.name })}
        </p>
      ) : (
        <div className="warrant-card" data-warrant-offer>
          <span aria-hidden>⚖️</span>
          <div>
            <b>{H.offer}</b>
            <p>{H.offerText}</p>
          </div>
          <button className="btn btn-primary btn-block" data-act="warrant" onClick={() => setOpen(true)}>
            {H.ask}
          </button>
        </div>
      )}
      {open && <WarrantSheet c={c} state={state} act={act} onClose={() => setOpen(false)} />}
    </>
  );
}

function WarrantSheet({ c, state, act, onClose }: { c: Case; state: RoomState; act: Act; onClose: () => void }) {
  const { s, lang, f } = useT();
  const H = HOME_UI[lang];
  const [who, setWho] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [sent, setSent] = useState<Ruling | null>(null);
  const [says, setSays] = useState<'reading' | 'ok' | 'no'>('reading');
  const clues = warrantClues(c, state);
  const toggle = (id: string) => setPicked((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs.slice(-1), id]));
  const send = async () => {
    if (!who || picked.length !== 2) return;
    const ruling: Ruling = { suspect: who, clues: picked };
    setSays('reading');
    setSent(ruling);
    const wait = new Promise((r) => setTimeout(r, READ_MS));
    const r = await act({ type: 'warrant', suspectId: who, clues: picked });
    await wait;
    if (!r.ok) {
      setSent(null);
      return toast(s.errors[r.error ?? 'generic'] ?? s.errors.generic, 'bad');
    }
    feedback('stamp', r.correct ? [30, 40, 60] : [120, 60, 120]);
    setSays(r.correct ? 'ok' : 'no');
  };
  const no = state.refused;
  const paper = sent && says === 'no' && no?.suspect === sent.suspect ? { ...sent, weak: { clue: no.clue, why: no.why } } : sent;
  return (
    <Sheet open onClose={onClose} title={`⚖️ ${H.offer}`}>
      {paper ? (
        <div className="warrant-desk">
          <WarrantPaper c={c} ruling={paper} state={says} />
          {says === 'ok' && (
            <button className="btn btn-primary btn-block" data-act="warrant-ok" onClick={onClose}>
              OK
            </button>
          )}
          {says === 'no' && (
            <button className="btn btn-primary btn-block" data-act="warrant-again" onClick={() => (setSent(null), setPicked([]))}>
              {H.tryAgain}
            </button>
          )}
        </div>
      ) : (
        <div className="warrant-form">
          <p className="muted">{H.rule}</p>
          <h3>{H.who}</h3>
          <div className="pick-suspects">
            {c.suspects.map((x) => (
              <button key={x.id} className={`suspect ${who === x.id ? 'picked' : ''}`} aria-pressed={who === x.id} data-suspect={x.id} onClick={() => setWho(x.id)}>
                <Mugshot person={x} label={x.name} size={70} marked={state.marks[x.id]} />
                <b>{x.name}</b>
              </button>
            ))}
          </div>
          <h3>{f(H.which, { n: picked.length })}</h3>
          <div className="evidence-list">
            {clues.map((clue) => (
              <button key={clue.id} data-clue={clue.id} aria-pressed={picked.includes(clue.id)} className={`clue-card selectable ${picked.includes(clue.id) ? 'picked' : ''}`} onClick={() => toggle(clue.id)}>
                <span className="clue-ico">{picked.includes(clue.id) ? '✅' : '📌'}</span>
                <span>{clue.text}</span>
              </button>
            ))}
          </div>
          <button className="btn btn-primary btn-block sticky-bottom" data-act="warrant-send" disabled={!who || picked.length !== 2} onClick={send}>
            ⚖️ {H.send}
          </button>
        </div>
      )}
    </Sheet>
  );
}

/** Avisos en todos los móviles: ya se puede pedir, y lo que ha dicho el juez cuando la ha pedido otra persona. */
export function useWarrantNews(c: Case, state: RoomState, onOffer: () => void) {
  const { lang, f } = useT();
  const H = HOME_UI[lang];
  const { profile } = useLocal();
  const can = canAsk(c, state);
  const was = useRef(can);
  useEffect(() => {
    if (can && !was.current) {
      toast(`⚖️ ${H.offer}`, 'info');
      feedback('clue', [20, 40, 20]);
      onOffer();
    }
    was.current = can;
  }, [can]);
  const at = state.warrant?.at;
  const seen = useRef(at);
  useEffect(() => {
    if (at && at !== seen.current && state.warrant!.by !== profile.playerId) {
      toast(`⚖️ ${f(H.granted, { x: c.suspects.find((x) => x.id === state.warrant!.suspect)?.name ?? '' })}`, 'good');
      feedback('stamp', [30, 40, 60]);
    }
    seen.current = at;
  }, [at]);
  const no = state.refused?.at;
  const seenNo = useRef(no);
  useEffect(() => {
    if (no && no !== seenNo.current && state.refused!.by !== profile.playerId) toast(`⚖️ ${f(H.radioNo, { x: c.suspects.find((x) => x.id === state.refused!.suspect)?.name ?? '' })}`, 'bad');
    seenNo.current = no;
  }, [no]);
}

/** La tele: el papel cae sobre la mesa y el juez lo sella. Devuelve también si está puesto (lo demás espera). */
export function useTvWarrant(state: RoomState | null, now: () => number): Ruling & { ok: boolean; at: number } | null {
  const w = state?.warrant;
  const r = state?.refused;
  const last = w ? { suspect: w.suspect, clues: w.clues, ok: true, at: w.at } : r ? { suspect: r.suspect, clues: [r.clue], weak: { clue: r.clue, why: r.why }, ok: false, at: r.at } : null;
  const [, tick] = useState(0);
  const left = last ? last.at + TV_MS - now() : 0;
  const on = !!last && left > 0 && state?.phase === 'playing';
  useEffect(() => {
    if (!on) return;
    const t = setTimeout(() => tick((n) => n + 1), left + 50);
    return () => clearTimeout(t);
  }, [on, last?.at]);
  return on ? last : null;
}

export function TvWarrant({ c, ruling, name, sound }: { c: Case; ruling: Ruling & { ok: boolean; at: number }; name: string; sound: boolean }) {
  const { lang, f } = useT();
  const H = HOME_UI[lang];
  const [done, setDone] = useState(false);
  useEffect(() => {
    setDone(false);
    const t = setTimeout(() => {
      setDone(true);
      if (sound) sfx('stamp');
    }, READ_MS);
    return () => clearTimeout(t);
  }, [ruling.at]);
  return (
    <section className="tv-warrant" data-tv-warrant={ruling.ok ? 'ok' : 'no'} key={ruling.at}>
      <WarrantPaper c={c} ruling={ruling} photo={200} state={done ? (ruling.ok ? 'ok' : 'no') : 'reading'} />
      {done && ruling.ok && name && <p className="tv-warrant-by">🔦 {f(H.tvGranted, { name })}</p>}
    </section>
  );
}
