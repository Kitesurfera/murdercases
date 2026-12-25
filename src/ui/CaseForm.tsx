// Fase 80: «Informe con huecos». La hoja de comisaría que rellena el equipo antes de acusar, su tarjeta en «Acusar», la
// lectura en la tele y, al final de la partida, la hoja corregida.
import { useEffect, useRef, useState } from 'react';
import { type Blank, type BlankId, NOTHING, blankOptions, formFull, formNeeds, formOf, formWrong, readsLeft } from '../game/form';
import { clueHeadline } from '../game/headline';
import type { Case, RoomState } from '../game/types';
import { useT } from '../i18n';
import { FORM, type FormText } from '../i18n/form';
import type { useRoom } from '../lib/api';
import { PLAYER_COLORS, RoleIcon } from './Art';
import { Sheet, feedback, toast } from './Kit';
import { Mugshot } from './Portrait';
import { reducedMotion } from '../lib/motion';

type Act = ReturnType<typeof useRoom>['act'];

/** Lo que se lee en un hueco. */
function valueText(c: Case, b: Blank, v: string, T: FormText): string {
  if (b.id === 'who') return c.suspects.find((x) => x.id === v)?.name ?? '';
  if (b.id === 'how') return c.methods.find((x) => x.id === v)?.label ?? '';
  if (b.id === 'why') return c.motives.find((x) => x.id === v)?.label ?? '';
  return v === NOTHING ? T.nothing : c.clues[v] ? clueHeadline(c.clues[v]) : '';
}
/** Con el crimen recreado, el cómo ya está puesto. */
const pickOf = (c: Case, state: RoomState, id: BlankId) => (id === 'how' && state.theory?.ok ? c.solution.methodId : state.form?.picks[id]?.v);

/** Lo que dice el informe, para la acusación. */
export const formAnswer = (state: RoomState, id: 'who' | 'how' | 'why') => state.form?.picks[id]?.v ?? null;

function Stamp({ few, T }: { few: boolean; T: FormText }) {
  return <b className={`cf-stamp ${few ? 'few' : 'many'}`}>{few ? T.few : T.many}</b>;
}

/** La tarjeta de «Acusar». */
export function FormCard({ c, state, act }: { c: Case; state: RoomState; act: Act }) {
  const { s, f, lang } = useT();
  const T = FORM[lang];
  const [open, setOpen] = useState(false);
  const form = formOf(c);
  if (!form) return null;
  const needs = formNeeds(c, state);
  const n = form.blanks.filter((b) => pickOf(c, state, b.id)).length;
  const last = state.form?.last;
  return (
    <>
      <section className={`paper cf-card ${last ? (last.few ? 'few' : 'many') : ''}`} data-form={needs.length ? 'closed' : last ? (last.few ? 'few' : 'many') : n}>
        <h3>📋 {T.title}</h3>
        <p className="small">{T.hint}</p>
        {needs.length > 0 ? (
          <>
            <p className="small">
              <b>🔒 {T.closed}</b>
            </p>
            <ul className="cf-needs">
              {needs.map((t) => {
                const o = state.players.find((p) => p.roles.includes(t.role));
                return (
                  <li key={t.id} className="task-need" data-need={t.id} style={o ? ({ ['--pc' as any]: PLAYER_COLORS[o.color % PLAYER_COLORS.length] } as any) : undefined}>
                    <RoleIcon role={t.role} />
                    <span className="tn-title">{t.title}</span>
                    <span className="tn-who">{o?.name ?? s.roles[t.role]}</span>
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <>
            {last && <Stamp few={last.few} T={T} />}
            <button className="btn btn-primary btn-block" data-act="form-open" onClick={() => setOpen(true)}>
              {T.open} · {f(T.filled, { n, m: form.blanks.length })}
            </button>
          </>
        )}
      </section>
      <Sheet open={open} onClose={() => setOpen(false)} title={`📋 ${T.title}`}>
        <Bench c={c} state={state} act={act} />
      </Sheet>
    </>
  );
}

function Bench({ c, state, act }: { c: Case; state: RoomState; act: Act }) {
  const { s, f, lang } = useT();
  const T = FORM[lang];
  const form = formOf(c)!;
  const [open, setOpen] = useState<BlankId | null>(null);
  const [busy, setBusy] = useState(false);
  const left = readsLeft(state);
  const full = formFull({ form: { reads: 0, ...state.form, picks: { ...state.form?.picks, ...(state.theory?.ok ? { how: { v: c.solution.methodId, by: '' } } : {}) } } }, form);
  const last = state.form?.last;
  const top = useRef<HTMLDivElement>(null);
  const send = async (a: Parameters<Act>[0]) => {
    setBusy(true);
    const r = await act(a);
    setBusy(false);
    if (!r.ok) toast(s.errors[r.error ?? 'generic'] ?? s.errors.generic, 'bad');
    return r;
  };
  const pick = async (b: Blank, v: string) => {
    feedback('tap', 10);
    const r = await send({ type: 'form', op: 'pick', blank: b.id, value: v });
    if (r.ok) setOpen(null);
  };
  const read = async () => {
    const r = await send({ type: 'form', op: 'read' });
    if (!r.ok) return;
    feedback(r.correct ? 'success' : 'error', 60);
    top.current?.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
  };
  return (
    <div className="cf" ref={top}>
      <p className="cf-hint">{T.hint}</p>
      {last && (
        <div className="cf-verdict" data-form-verdict={last.few ? 'few' : 'many'} role="status" key={last.at}>
          <Stamp few={last.few} T={T} />
          <p>{last.few ? T.fewHint : T.manyHint}</p>
        </div>
      )}
      <Paper c={c} state={state} open={open} onOpen={(id) => setOpen(open === id ? null : id)} onPick={pick} busy={busy} />
      <button className="btn btn-primary btn-block btn-big" data-act="form-read" disabled={!full || !left || busy} onClick={read}>
        🖋️ {T.submit}
      </button>
      <p className="muted small center">{full || !left ? (left === 0 ? T.leftNone : left === 1 ? T.leftOne : f(T.left, { n: left })) : f(T.filled, { n: form.blanks.filter((b) => pickOf(c, state, b.id)).length, m: form.blanks.length })}</p>
    </div>
  );
}

/** La hoja: con `onOpen` se rellena; con `check`, corregida. */
function Paper({ c, state, open, onOpen, onPick, busy, check }: { c: Case; state: RoomState; open?: BlankId | null; onOpen?: (id: BlankId) => void; onPick?: (b: Blank, v: string) => void; busy?: boolean; check?: boolean }) {
  const { f, lang } = useT();
  const T = FORM[lang];
  const form = formOf(c)!;
  const get = (id: BlankId) => form.blanks.find((b) => b.id === id)!;
  const wrong = check ? formWrong(state, form) : [];
  const who = pickOf(c, state, 'who');
  const accused = c.suspects.find((x) => x.id === who);
  const ask: Partial<Record<BlankId, string>> = { who: T.accuse, how: T.how, why: T.why, proof: T.proof };

  const field = (b: Blank) => {
    const v = pickOf(c, state, b.id);
    const by = state.players.find((p) => p.id === state.form?.picks[b.id]?.by);
    const fixed = b.id === 'how' && !!state.theory?.ok;
    const bad = wrong.includes(b.id);
    const text = v ? valueText(c, b, v, T) : '';
    const label = b.suspect ? c.suspects.find((x) => x.id === b.suspect)!.name : ask[b.id]!;
    const ink = (
      <span className="cf-ink" style={by ? ({ ['--pc' as any]: PLAYER_COLORS[by.color % PLAYER_COLORS.length] } as any) : undefined}>
        {text || (check ? '—' : T.pick)}
        {by && !check && <small>{by.name}</small>}
      </span>
    );
    return (
      <>
        {onOpen && !fixed ? (
          <button type="button" className={`cf-field ${v ? 'set' : ''} ${open === b.id ? 'open' : ''}`} data-blank={b.id} aria-expanded={open === b.id} aria-label={`${label}: ${text || T.pick}`} onClick={() => onOpen(b.id)}>
            {ink}
          </button>
        ) : (
          <span className={`cf-field ${v ? 'set' : ''} ${check ? (bad ? 'bad' : 'good') : ''}`} data-blank={b.id}>
            {ink}
            {fixed && !check && <em>🎬 {T.proven}</em>}
            {check && <i aria-hidden>{bad ? '✘' : '✔'}</i>}
          </span>
        )}
        {check && bad && <span className="cf-right">{valueText(c, b, b.right[0], T)}</span>}
        {open === b.id && onPick && <Options c={c} state={state} b={b} v={v} busy={!!busy} onPick={(x) => onPick(b, x)} />}
      </>
    );
  };
  return (
    <section className="cf-paper">
      <header>
        <b>{f(T.head, { code: state.code })}</b>
        <span>{c.title}</span>
      </header>
      <div className="cf-who">
        <div className="cf-photo">{accused ? <Mugshot person={accused} label={accused.name} size={92} /> : <span aria-hidden>?</span>}</div>
        <div>
          <span className="cf-label">{T.accuse}</span>
          {field(get('who'))}
          <span className="cf-label">{f(T.of, { victim: c.victim.name })}</span>
        </div>
      </div>
      {(['how', 'why', 'proof'] as const).map((id) => (
        <div key={id} className="cf-row">
          <span className="cf-label">{ask[id]}</span>
          {field(get(id))}
        </div>
      ))}
      <h4>{T.others}</h4>
      <ul className="cf-out">
        {form.blanks
          .filter((b) => b.suspect)
          .map((b) => {
            const x = c.suspects.find((y) => y.id === b.suspect)!;
            return (
              <li key={b.id} className="cf-row">
                <Mugshot person={x} label={x.name} size={44} />
                <div>
                  <span className="cf-label">{x.name}</span>
                  {field(b)}
                </div>
              </li>
            );
          })}
      </ul>
      <footer>
        <span className="cf-label">{T.signed}</span>
        {state.players.map((p) => (
          <i key={p.id} style={{ ['--pc' as any]: PLAYER_COLORS[p.color % PLAYER_COLORS.length] }}>
            {p.name}
          </i>
        ))}
      </footer>
    </section>
  );
}

function Options({ c, state, b, v, busy, onPick }: { c: Case; state: RoomState; b: Blank; v?: string; busy: boolean; onPick: (v: string) => void }) {
  const { lang } = useT();
  const T = FORM[lang];
  return (
    <div className={`cf-opts ${b.id === 'who' ? 'faces' : ''}`} role="group" aria-label={T.pick}>
      {blankOptions(c, state, b).map((o) => {
        const x = b.id === 'who' ? c.suspects.find((y) => y.id === o) : undefined;
        const clue = b.id === 'proof' || b.suspect ? c.clues[o] : undefined;
        return (
          <button key={o} type="button" data-opt={o} aria-pressed={v === o} className={v === o ? 'on' : ''} disabled={busy} onClick={() => onPick(o)}>
            {x && <Mugshot person={x} label={x.name} size={56} />}
            <b>{valueText(c, b, o, T)}</b>
            {clue && clue.text !== valueText(c, b, o, T) && <span>{clue.text}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Al final de la partida: la hoja corregida (si se llegó a presentar). */
export function FormReview({ c, state }: { c: Case; state: RoomState }) {
  const { f, lang } = useT();
  const form = state.form?.reads ? formOf(c) : null;
  if (!form) return null;
  const n = form.blanks.length - formWrong(state, form).length;
  return (
    <details className="cf-review" data-form-review={n}>
      <summary>📋 {f(FORM[lang].review, { n, m: form.blanks.length })}</summary>
      <Paper c={c} state={state} check />
    </details>
  );
}

// ——— En la tele ———

const TV_STAMP = 2600;
const TV_MS = 9500;

export function TvForm({ c, state }: { c: Case; state: RoomState }) {
  const { f, lang } = useT();
  const T = FORM[lang];
  const last = state.form?.last;
  // Al abrir la tele no se repite la última lectura.
  const seen = useRef(last?.at);
  const [on, setOn] = useState<{ few: boolean; state: RoomState } | null>(null);
  const [stamped, setStamped] = useState(false);
  useEffect(() => {
    if (!last || last.at === seen.current) return;
    seen.current = last.at;
    setStamped(false);
    setOn({ few: last.few, state });
    const a = setTimeout(() => (setStamped(true), feedback('stamp')), TV_STAMP);
    const b = setTimeout(() => setOn(null), TV_MS);
    return () => (clearTimeout(a), clearTimeout(b));
  }, [last?.at]);
  if (!on) return null;
  const form = formOf(c)!;
  const text = (id: BlankId) => {
    const b = form.blanks.find((x) => x.id === id)!;
    return valueText(c, b, pickOf(c, on.state, id) ?? '', T);
  };
  const who = c.suspects.find((x) => x.id === pickOf(c, on.state, 'who'));
  return (
    <div className="tv-form" data-tv-form={stamped ? (on.few ? 'few' : 'many') : 'reading'} role="dialog" aria-label={T.title}>
      <h2>📋 {T.reading}</h2>
      <div className="cf-paper">
        <header>
          <b>{f(T.head, { code: state.code })}</b>
        </header>
        <div className="cf-who">
          <div className="cf-photo">{who && <Mugshot person={who} label={who.name} size={300} />}</div>
          <div>
            <span className="cf-label">{T.accuse}</span>
            <strong>{who?.name}</strong>
            <span className="cf-label">{T.how}</span>
            <strong>{text('how')}</strong>
            <span className="cf-label">{T.why}</span>
            <strong>{text('why')}</strong>
          </div>
        </div>
        {stamped && <Stamp few={on.few} T={T} />}
      </div>
    </div>
  );
}
