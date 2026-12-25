// Partida a distancia (fase 32): lo que en la misma habitación se hace hablando, aquí pasa por la app.
// - En la sala de espera: «En la misma habitación» / «A distancia» y la invitación por enlace.
// - Pasar pistas 🔒 a quien las necesita y pedir el dato que le falta a un candado.
// - La bandeja de avisos (te piden algo, te han pasado algo), la radio del equipo (texto y walkie-talkie),
//   «Mirad esto» y el enlace a la videollamada.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { buildCase } from '../game/caseBook';
import { findTask } from '../game/engine';
import {
  answerCandidates,
  asksFor,
  chatFor,
  clueNeeds,
  feedersOf,
  heldClues,
  holds,
  isOnline,
  whoNeeds,
  type Needs,
} from '../game/remote';
import { CALL_MAX_CHARS, CHAT_MAX_CHARS, LOOK_MS, type Case, type ChatMsg, type LogEntry, type Mail, type Player, type RoomState, type Task } from '../game/types';
import { formatDuration, useT } from '../i18n';
import type { useRoom } from '../lib/api';
import { useLocal } from '../lib/storage';
import { onPlaying, playVoice, startRecording, type MicError, type Recording } from '../lib/walkie';
import { Mugshot, PLAYER_COLORS } from './Art';
import { AvatarChip } from './AvatarChip';
import { Sheet, feedback, toast } from './Kit';

type Act = ReturnType<typeof useRoom>['act'];

/** Quién necesita cada pista 🔒: se calcula sobre el caso en español (las fechas se leen en español). */
export function useNeeds(state: Pick<RoomState, 'caseRef'>): Needs {
  const key = JSON.stringify(state.caseRef);
  return useMemo(() => {
    const es = buildCase(state.caseRef, 'es');
    return es ? clueNeeds(es) : {};
  }, [key]);
}

const color = (p?: Player) => PLAYER_COLORS[(p?.color ?? 0) % PLAYER_COLORS.length];
const pc = (p?: Player) => ({ ['--pc' as string]: color(p) }) as React.CSSProperties;

function useNames(state: RoomState) {
  const { s } = useT();
  const { profile } = useLocal();
  return (id: string) => (id === '*' ? s.remote.everyone : id === profile.playerId ? s.notes.you : (state.players.find((p) => p.id === id)?.name ?? '?'));
}

/** Nombres tal cual (sin «Tú»): para frases en tercera persona como «Ana pasa una pista a Bea». */
function usePlainNames(state: RoomState) {
  const { s } = useT();
  return (id: string) => (id === '*' ? s.remote.everyone : (state.players.find((p) => p.id === id)?.name ?? '?'));
}

const errText = (s: ReturnType<typeof useT>['s'], e?: string) => s.errors[e ?? 'generic'] ?? s.errors.generic;

// ---------- Sala de espera ----------

/** «Dónde jugáis»: en la misma habitación o a distancia. Lo cambia cualquiera mientras esperan. */
export function ModeSwitch({ state, act }: { state: RoomState; act: Act }) {
  const { s } = useT();
  const set = async (remote: boolean) => {
    if (!!state.remote === remote) return;
    feedback('tap', 15);
    const r = await act({ type: 'options', remote });
    if (!r.ok) toast(errText(s, r.error), 'bad');
  };
  return (
    <section className="mode-switch" aria-label={s.remote.mode}>
      <h2 className="section">{s.remote.mode}</h2>
      <div className="mode-options" role="radiogroup" aria-label={s.remote.mode}>
        <button role="radio" aria-checked={!state.remote} className={`mode-opt ${!state.remote ? 'on' : ''}`} data-mode="here" onClick={() => set(false)}>
          <span className="mode-ico" aria-hidden>
            🛋️
          </span>
          <b>{s.remote.here}</b>
          <span className="muted small">{s.remote.hereHint}</span>
        </button>
        <button role="radio" aria-checked={!!state.remote} className={`mode-opt ${state.remote ? 'on' : ''}`} data-mode="away" onClick={() => set(true)}>
          <span className="mode-ico" aria-hidden>
            🌍
          </span>
          <b>{s.remote.away}</b>
          <span className="muted small">{s.remote.awayHint}</span>
        </button>
      </div>
    </section>
  );
}

/** Invitación a distancia: un mensaje listo para mandar por WhatsApp, Telegram o correo, con el enlace. */
export function RemoteInvite({ state, c, url }: { state: RoomState; c: Case; url: string }) {
  const { s, f } = useT();
  const text = f(s.remote.inviteText, { title: c.title, code: state.code });
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: `${s.brand} · ${c.title}`, text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        toast(s.remote.copied, 'good');
      }
    } catch {
      /* cancelado */
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast(s.remote.copied, 'good');
    } catch {
      /* sin portapapeles */
    }
  };
  return (
    <div className="remote-invite" data-remote-invite>
      <p className="muted small">{s.remote.inviteHint}</p>
      <button className="btn btn-primary btn-block" data-act="invite" onClick={share}>
        📨 {s.remote.invite}
      </button>
      <div className="invite-link">
        <code>{url.replace(/^https?:\/\//, '')}</code>
        <button className="btn btn-ghost btn-sm" data-act="copy-link" onClick={copy}>
          📋 {s.remote.copy}
        </button>
      </div>
      <p className="muted small">📺 {f(s.remote.tvAway, { code: state.code })}</p>
    </div>
  );
}

// ---------- Videollamada ----------

/** El enlace a la videollamada del equipo: un toque para entrar y un formulario para ponerlo o cambiarlo. */
export function CallSheet({ open, onClose, state, act }: { open: boolean; onClose: () => void; state: RoomState; act: Act }) {
  const { s } = useT();
  const [url, setUrl] = useState(state.call ?? '');
  const [edit, setEdit] = useState(!state.call);
  useEffect(() => {
    if (open) {
      setUrl(state.call ?? '');
      setEdit(!state.call);
    }
  }, [open]);
  const save = async () => {
    // Quien escribe «meet.google.com/abc…» sin «https://» también vale.
    const t = url.trim();
    const r = await act({ type: 'call', url: /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}` });
    if (!r.ok) return toast(errText(s, r.error), 'bad');
    toast(s.remote.callSaved, 'good');
    setEdit(false);
  };
  return (
    <Sheet open={open} onClose={onClose} title={<>📞 {s.remote.call}</>}>
      <div className="call-sheet">
        {state.call ? (
          <a className="btn btn-primary btn-big btn-block" data-act="call-join" href={state.call} target="_blank" rel="noreferrer noopener">
            📞 {s.remote.callJoin}
          </a>
        ) : (
          <p className="muted">{s.remote.callNone}</p>
        )}
        {state.call && <p className="call-url muted small">{state.call}</p>}
        {edit ? (
          <form
            className="call-form"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <p className="muted small">{s.remote.callHint}</p>
            <input
              type="text"
              inputMode="url"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              value={url}
              maxLength={CALL_MAX_CHARS}
              placeholder={s.remote.callPlaceholder}
              aria-label={s.remote.callSet}
              onChange={(e) => setUrl(e.target.value)}
              data-call-input
            />
            <button className="btn btn-primary" disabled={!url.trim()} data-act="call-save">
              {s.remote.callSave}
            </button>
          </form>
        ) : (
          <div className="call-actions">
            <button className="btn btn-ghost btn-sm" onClick={() => setEdit(true)} data-act="call-edit">
              ✏️ {s.remote.callEdit}
            </button>
            <button className="btn btn-link btn-sm" onClick={() => act({ type: 'call', url: null })} data-act="call-remove">
              {s.remote.callRemove}
            </button>
          </div>
        )}
      </div>
    </Sheet>
  );
}

export function CallButton({ state, act }: { state: RoomState; act: Act }) {
  const { s } = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={`icon-btn call-btn ${state.call ? 'on' : ''}`} data-act="call" aria-label={state.call ? s.remote.callJoin : s.remote.callSet} onClick={() => setOpen(true)}>
        📞
      </button>
      <CallSheet open={open} onClose={() => setOpen(false)} state={state} act={act} />
    </>
  );
}

// ---------- Elegir destinatario ----------

function Recipients({
  state,
  onPick,
  extra,
  disabled,
}: {
  state: RoomState;
  onPick: (id: string) => void;
  /** Lo que se dice de cada jugador (lo necesita, ya lo tiene…). */
  extra?: (p: Player) => { note?: ReactNode; off?: boolean; hot?: boolean };
  disabled?: boolean;
}) {
  const { s } = useT();
  const { profile } = useLocal();
  const now = Date.now();
  const others = state.players.filter((p) => p.id !== profile.playerId);
  return (
    <div className="recipients">
      <button className="recipient all" data-to="*" disabled={disabled} onClick={() => onPick('*')}>
        <span className="rc-ico" aria-hidden>
          👥
        </span>
        <b>{s.remote.everyone}</b>
      </button>
      {others.map((p) => {
        const x = extra?.(p) ?? {};
        const on = isOnline(p, now);
        return (
          <button key={p.id} className={`recipient ${x.hot ? 'hot' : ''}`} data-to={p.id} disabled={disabled || x.off} style={pc(p)} onClick={() => onPick(p.id)}>
            <span className={`rc-dot ${on ? 'on' : ''}`} aria-label={on ? s.remote.online : s.remote.offline} />
            <AvatarChip p={p} />
            <b>{p.name}</b>
            {x.note && <span className="rc-note small">{x.note}</span>}
          </button>
        );
      })}
    </div>
  );
}

// ---------- Pasar una pista 🔒 ----------

/** Lo que ya se ha hecho con una pista: a quién se ha pasado. */
function passedTo(state: RoomState, me: string, clueId: string) {
  return (state.mail ?? []).filter((m) => m.kind === 'clue' && m.clue === clueId && m.from === me).map((m) => m.to);
}

export function PassButton({ c, state, act, clueId }: { c: Case; state: RoomState; act: Act; clueId: string }) {
  const { s, f } = useT();
  const { profile } = useLocal();
  const needs = useNeeds(state);
  const names = useNames(state);
  const [open, setOpen] = useState(false);
  const to = passedTo(state, profile.playerId, clueId);
  const need = whoNeeds(c, needs, state, clueId).filter((w) => w.player.id !== profile.playerId);
  const pass = async (target: string) => {
    const r = await act({ type: 'pass', clueId, to: target });
    if (!r.ok) return toast(errText(s, r.error), 'bad');
    feedback('stamp', [20, 30]);
    toast(`📨 ${f(s.remote.passedToast, { name: names(target) })}`, 'good');
    setOpen(false);
  };
  return (
    <>
      <span className="pass-row">
        {to.length > 0 && <span className="passed small">✔ {f(s.remote.passed, { names: to.map(names).join(', ') })}</span>}
        <button className={`btn btn-sm ${to.length ? 'btn-ghost' : 'btn-primary'} pass-btn`} data-act="pass" data-clue={clueId} onClick={() => setOpen(true)}>
          📨 {s.remote.pass}
        </button>
      </span>
      <Sheet open={open} onClose={() => setOpen(false)} title={<>📨 {s.remote.passTitle}</>}>
        <div className="clue-card private">
          <span className="clue-ico">🔒</span>
          <span>{c.clues[clueId]?.text}</span>
        </div>
        <h3 className="section">{s.remote.passTo}</h3>
        <Recipients
          state={state}
          onPick={pass}
          extra={(p) => {
            if (holds(c, state, p.id, clueId)) return { note: `✔ ${s.remote.has}`, off: true };
            const n = need.find((w) => w.player.id === p.id);
            return n ? { note: `⭐ ${f(s.remote.needs, { task: n.task.title })}`, hot: true } : {};
          }}
        />
      </Sheet>
    </>
  );
}

/** Pistas 🔒 que me han pasado otros (y las puedo reenviar). */
export function ReceivedClues({ c, state, act }: { c: Case; state: RoomState; act: Act }) {
  const { s, f } = useT();
  const { profile } = useLocal();
  const names = useNames(state);
  const got = heldClues(c, state, profile.playerId).filter((h) => !h.own);
  if (!got.length) return null;
  return (
    <section className="private received" data-received>
      <h3>📨 {s.remote.received}</h3>
      {got.map((h) => (
        <div key={h.clue.id} className="clue-card private got" data-got={h.clue.id} style={pc(state.players.find((p) => p.id === h.from))}>
          <span className="clue-ico">🔒</span>
          <span className="clue-main">
            <span>{h.clue.text}</span>
            <span className="muted small">{f(s.remote.receivedFrom, { name: names(h.from ?? '') })}</span>
          </span>
          <PassButton c={c} state={state} act={act} clueId={h.clue.id} />
        </div>
      ))}
    </section>
  );
}

// ---------- Pedir el dato de un candado ----------

/** Dentro de un candado, a distancia: lo que te han pasado que sirve aquí, o el botón para pedirlo. */
export function AskPanel({ c, state, act, task }: { c: Case; state: RoomState; act: Act; task: Task }) {
  const { s, f } = useT();
  const { profile } = useLocal();
  const needs = useNeeds(state);
  const names = useNames(state);
  const [open, setOpen] = useState(false);
  const feeders = feedersOf(needs, task.id);
  const held = heldClues(c, state, profile.playerId);
  const useful = held.filter((h) => (feeders.length ? feeders.includes(h.clue.id) : !h.own));
  const mine = (state.mail ?? []).filter((m) => m.kind === 'ask' && m.task === task.id && m.from === profile.playerId);
  const pending = mine.filter((m) => !m.done);
  const ask = async (to: string) => {
    const r = await act({ type: 'ask', taskId: task.id, to });
    if (!r.ok) return toast(errText(s, r.error), 'bad');
    feedback('tap', [20, 20]);
    toast(`🙋 ${s.remote.askedToast}`, 'good');
    setOpen(false);
  };
  return (
    <div className="ask-panel" data-ask-panel={task.id}>
      {useful.length > 0 && (
        <div className="ask-got">
          <span className="muted small">📨 {s.remote.gotIt}</span>
          {useful.map((h) => (
            <div key={h.clue.id} className="clue-card private got" style={pc(state.players.find((p) => p.id === h.from))}>
              <span className="clue-ico">🔒</span>
              <span className="clue-main">
                <span>{h.clue.text}</span>
                {h.from && <span className="muted small">{f(s.remote.receivedFrom, { name: names(h.from) })}</span>}
              </span>
            </div>
          ))}
        </div>
      )}
      {!useful.some((h) => feeders.includes(h.clue.id)) && (
        <>
          {pending.length > 0 && (
            <p className="ask-wait muted small" data-ask-wait>
              ⏳ {f(s.remote.asked, { name: pending.map((m) => names(m.to)).join(', ') })} · {s.remote.waitingFor}
            </p>
          )}
          <button className="btn btn-ghost btn-block" data-act="ask" onClick={() => setOpen(true)}>
            🙋 {s.remote.ask}
          </button>
        </>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title={<>🙋 {s.remote.askTitle}</>}>
        <p className="muted">{s.remote.askHint}</p>
        <h3 className="section">{s.remote.askTo}</h3>
        <Recipients state={state} onPick={ask} />
      </Sheet>
    </div>
  );
}

/**
 * En la hoja de una tarea, a distancia: si su dato lo encuentra otro rol (un candado, el pie de una cámara, la clave
 * de un cifrado), el panel para pedirlo, y en el tutorial, cómo se hace.
 */
export function LockHelp({ c, state, act, task, solved }: { c: Case; state: RoomState; act: Act; task: Task; solved: boolean }) {
  const { s } = useT();
  const needs = useNeeds(state);
  if (!state.remote || solved || state.phase !== 'playing' || !feedersOf(needs, task.id).length) return null;
  return (
    <>
      {c.tutorial && (
        <p className="tut-how" data-tip-kind="remote-ask">
          🎓 {s.remote.tutCode}
        </p>
      )}
      <AskPanel c={c} state={state} act={act} task={task} />
    </>
  );
}

// ---------- Bandeja: te piden algo, te han pasado algo ----------

const seenKey = (code: string) => `mc:mail:${code}`;
function readSeen(code: string): Set<string> {
  try {
    return new Set((localStorage.getItem(seenKey(code)) ?? '').split(',').filter(Boolean));
  } catch {
    return new Set();
  }
}
function writeSeen(code: string, ids: Set<string>) {
  try {
    localStorage.setItem(seenKey(code), [...ids].slice(-200).join(','));
  } catch {
    /* sin almacenamiento */
  }
}

/** Avisos de la bandeja: cada petición o pista que llega suena y vibra una vez. */
function useMailAlerts(state: RoomState, me: string) {
  const { s, f } = useT();
  const names = useNames(state);
  const known = useRef<Set<string> | null>(null);
  const mail = state.mail ?? [];
  useEffect(() => {
    const ids = new Set(mail.map((m) => m.id));
    if (known.current) {
      for (const m of mail) {
        if (known.current.has(m.id) || m.from === me || (m.to !== me && m.to !== '*')) continue;
        if (m.kind === 'clue') {
          toast(`📨 ${f(s.remote.receivedToast, { name: names(m.from) })}`, 'good');
          feedback('clue', [30, 40, 30]);
        } else {
          feedback('unlock', [40, 40]);
        }
      }
    }
    known.current = ids;
  }, [mail.length, mail.at(-1)?.id]);
}

/** Arriba de la partida: lo que te piden (con las pistas tuyas que lo contestan) y lo que te acaban de pasar. */
export function InboxBanner({ c, state, act, onOpenTask }: { c: Case; state: RoomState; act: Act; onOpenTask?: (t: Task) => void }) {
  const { s, f } = useT();
  const { profile } = useLocal();
  const me = profile.playerId;
  const needs = useNeeds(state);
  const names = useNames(state);
  const [seen, setSeen] = useState(() => readSeen(state.code));
  useMailAlerts(state, me);
  const dismiss = (id: string) => {
    const next = new Set(seen).add(id);
    setSeen(next);
    writeSeen(state.code, next);
  };
  // Lo que ya no hace falta no se queda en la bandeja: una petición de una tarea ya resuelta, o una pista
  // que solo servía para candados míos que ya están abiertos.
  const myRoles = state.players.find((p) => p.id === me)?.roles ?? [];
  const stale = (clue?: string) => {
    const mine = (clue ? (needs[clue] ?? []) : []).map((id) => findTask(c, id)).filter((t) => t && myRoles.includes(t.role));
    return mine.length > 0 && mine.every((t) => state.solved[t!.id]);
  };
  const asks = asksFor(state, me).filter((m) => !seen.has(m.id) && !(m.task && state.solved[m.task]));
  const got = (state.mail ?? []).filter((m) => m.kind === 'clue' && m.from !== me && (m.to === me || m.to === '*') && !seen.has(m.id) && !stale(m.clue));
  const ask = asks.at(-1);
  const clue = got.at(-1);
  if (!ask && !clue) return null;

  if (ask) {
    const task = ask.task ? findTask(c, ask.task) : undefined;
    const cands = answerCandidates(c, needs, state, me, ask);
    const p = state.players.find((x) => x.id === ask.from);
    const pass = async (clueId: string) => {
      const r = await act({ type: 'pass', clueId, to: ask.from });
      if (!r.ok) return toast(errText(s, r.error), 'bad');
      feedback('stamp', [20, 30]);
      toast(`📨 ${f(s.remote.passedToast, { name: names(ask.from) })}`, 'good');
      dismiss(ask.id);
    };
    const no = async () => {
      dismiss(ask.id);
      await act({ type: 'say', text: f(s.remote.dontHaveMsg, { task: task?.title ?? '' }), to: ask.from });
    };
    return (
      <div className="inbox-banner ask" role="status" data-inbox="ask" style={pc(p)}>
        <p>
          🙋 <b>{f(ask.to === '*' ? s.remote.asksAll : s.remote.asksYou, { name: names(ask.from), task: task?.title ?? '' })}</b>
        </p>
        {cands.length > 0 ? (
          <div className="inbox-cands">
            <span className="muted small">{s.remote.youHave}</span>
            {cands.slice(0, 3).map((h) => (
              <button key={h.clue.id} className="btn btn-primary btn-sm inbox-pass" data-act="inbox-pass" data-clue={h.clue.id} onClick={() => pass(h.clue.id)}>
                📨 🔒 {h.clue.text.length > 70 ? `${h.clue.text.slice(0, 68)}…` : h.clue.text}
              </button>
            ))}
          </div>
        ) : (
          <p className="muted small">{s.remote.youHaveNot}</p>
        )}
        <div className="inbox-actions">
          <button className="btn btn-link btn-sm" data-act="inbox-no" onClick={no}>
            {s.remote.dontHave}
          </button>
        </div>
      </div>
    );
  }

  const m = clue!;
  const text = m.clue ? c.clues[m.clue]?.text : undefined;
  const needing = m.clue ? (needs[m.clue] ?? []).map((id) => findTask(c, id)).find((t) => t && state.players.find((p) => p.id === me)?.roles.includes(t.role) && !state.solved[t.id]) : undefined;
  return (
    <div className="inbox-banner got" role="status" data-inbox="clue" style={pc(state.players.find((p) => p.id === m.from))}>
      <p>
        📨 <b>{f(s.remote.receivedToast, { name: names(m.from) })}</b>
      </p>
      <div className="clue-card private">
        <span className="clue-ico">🔒</span>
        <span>{text}</span>
      </div>
      <div className="inbox-actions">
        {needing && onOpenTask && (
          <button
            className="btn btn-primary btn-sm"
            data-act="inbox-open"
            onClick={() => {
              dismiss(m.id);
              onOpenTask(needing);
            }}
          >
            {needing.icon} {needing.title}
          </button>
        )}
        <button className="btn btn-ghost btn-sm" data-act="inbox-ok" onClick={() => dismiss(m.id)}>
          {s.common.ok}
        </button>
      </div>
    </div>
  );
}

// ---------- Walkie-talkie ----------

/** Botón de «mantener pulsado para hablar». Grande en la radio; pequeño en la cabecera y en las hojas. */
export function WalkieButton({ act, to = '*', toName, big }: { act: Act; to?: string; toName: string; big?: boolean }) {
  const { s, f } = useT();
  const rec = useRef<Recording | null>(null);
  const starting = useRef(false);
  const cancel = useRef(false);
  const origin = useRef<{ x: number; y: number } | null>(null);
  const [on, setOn] = useState(false);
  const [away, setAway] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => tick((n) => n + 1), 80);
    return () => clearInterval(t);
  }, [on]);

  const begin = async () => {
    if (rec.current || starting.current) return;
    starting.current = true;
    cancel.current = false;
    try {
      rec.current = await startRecording(() => end());
      if (cancel.current) {
        rec.current.cancel();
        rec.current = null;
      } else {
        feedback('tap', 25);
        setOn(true);
      }
    } catch (e) {
      toast((e as MicError) === 'denied' ? s.remote.micDenied : s.remote.micNone, 'bad');
    } finally {
      starting.current = false;
    }
  };
  const end = async () => {
    const r = rec.current;
    if (!r) {
      cancel.current = true;
      return;
    }
    rec.current = null;
    setOn(false);
    setAway(false);
    if (cancel.current) {
      r.cancel();
      toast(s.remote.cancelled, 'info');
      return;
    }
    const out = await r.stop();
    if (!out) return toast(s.remote.tooShort, 'info');
    const res = await act({ type: 'voice', ms: out.ms, data: out.data, ...(to !== '*' ? { to } : {}) });
    if (!res.ok) return toast(errText(s, res.error), 'bad');
    feedback('stamp', 20);
  };

  const r = rec.current;
  const secs = r ? r.elapsed() / 1000 : 0;
  return (
    <>
      <button
        type="button"
        className={`walkie ${big ? 'big' : 'mini'} ${on ? 'on' : ''}`}
        data-act="walkie"
        aria-label={s.remote.ptt}
        title={s.remote.ptt}
        onPointerDown={(e) => {
          e.preventDefault();
          origin.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture?.(e.pointerId);
          begin();
        }}
        onPointerMove={(e) => {
          const o = origin.current;
          if (!o) return;
          const far = Math.hypot(e.clientX - o.x, e.clientY - o.y) > 70;
          cancel.current = far;
          setAway(far);
        }}
        onPointerUp={() => {
          origin.current = null;
          end();
        }}
        onPointerCancel={() => {
          origin.current = null;
          cancel.current = true;
          end();
        }}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
            e.preventDefault();
            if (rec.current) end();
            else begin();
          }
        }}
      >
        <span aria-hidden>🎙️</span>
        {big && <span className="walkie-label">{s.remote.pttShort}</span>}
      </button>
      {on &&
        createPortal(
          <div className={`walkie-overlay ${away ? 'away' : ''}`} role="status" aria-live="polite" data-recording>
            <div className="walkie-card">
              <span className="rec-dot" aria-hidden />
              <b>{f(s.remote.recording, { to: toName })}</b>
              <span className="walkie-time">{formatDuration(secs * 1000)}</span>
              <div className="walkie-meter" aria-hidden>
                <i style={{ transform: `scaleX(${Math.max(0.04, r?.level() ?? 0)})` }} />
              </div>
              <span className="muted small">{s.remote.release}</span>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

/** Los mensajes de voz nuevos para mí suenan solos (como una radio), uno detrás de otro. */
export function useVoiceAutoplay(state: RoomState, me: string, enabled: boolean) {
  const { s, f } = useT();
  const known = useRef<Set<string> | null>(null);
  const chat = state.chat ?? [];
  useEffect(() => {
    const voices = chat.filter((m) => m.voice);
    if (known.current && enabled) {
      for (const m of voices) {
        if (known.current.has(m.id) || m.by === me || !chatFor(m, me)) continue;
        const name = state.players.find((p) => p.id === m.by)?.name ?? '?';
        toast(`🎙️ ${f(s.remote.talking, { name })}`, 'info');
        playVoice(state.code, m.id).catch(() => toast(s.remote.voiceFail, 'bad'));
      }
    }
    known.current = new Set(voices.map((m) => m.id));
  }, [chat.length, chat.at(-1)?.id]);
}

function VoiceBubble({ code, msg }: { code: string; msg: ChatMsg }) {
  const { s } = useT();
  const [playing, setPlaying] = useState(false);
  useEffect(() => onPlaying((id) => setPlaying(id === msg.id)), [msg.id]);
  const secs = Math.round((msg.voice ?? 0) / 1000);
  return (
    <button className={`voice-bubble ${playing ? 'playing' : ''}`} data-voice={msg.id} aria-label={s.remote.play} onClick={() => playVoice(code, msg.id).catch(() => toast(s.remote.voiceFail, 'bad'))}>
      <span aria-hidden>{playing ? '🔊' : '▶'}</span>
      <span className="voice-wave" aria-hidden>
        {Array.from({ length: Math.min(18, 4 + secs * 2) }, (_, i) => (
          <i key={i} style={{ height: `${30 + ((i * 37) % 60)}%` }} />
        ))}
      </span>
      <span className="voice-len">0:{String(secs).padStart(2, '0')}</span>
    </button>
  );
}

// ---------- La radio del equipo ----------

type Item =
  | { k: 'log'; at: number; e: LogEntry }
  | { k: 'chat'; at: number; m: ChatMsg }
  | { k: 'mail'; at: number; m: Mail };

const radioSeenKey = (code: string) => `mc:radio:${code}`;
export function radioSeen(code: string): number {
  try {
    return Number(localStorage.getItem(radioSeenKey(code)) ?? 0);
  } catch {
    return 0;
  }
}
function markRadioSeen(code: string, at: number) {
  try {
    localStorage.setItem(radioSeenKey(code), String(at));
  } catch {
    /* sin almacenamiento */
  }
}

/** Mensajes de la radio sin leer para este jugador (escritos, de voz y lo que le pasan o le piden). */
export function radioUnread(state: RoomState, me: string, since: number): number {
  const chat = (state.chat ?? []).filter((m) => m.by !== me && chatFor(m, me) && m.at > since).length;
  const mail = (state.mail ?? []).filter((m) => m.from !== me && (m.to === me || m.to === '*') && m.at > since).length;
  return chat + mail;
}

/** ¿Me mencionan en este texto? («@Ana» con mi nombre). */
export const mentions = (text: string, name: string) => !!name && new RegExp(`@${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu').test(text);

/**
 * La radio a distancia: lo que pasa en el caso (como siempre), los mensajes del equipo, los de voz y las pistas
 * que se pasan, en una sola conversación. Abajo, a quién se habla, el texto y el walkie-talkie.
 */
export function TeamRadio({ c, state, act, logLine }: { c: Case; state: RoomState; act: Act; logLine: (e: LogEntry) => string }) {
  const { s, f, lang } = useT();
  const { profile } = useLocal();
  const me = profile.playerId;
  const myName = state.players.find((p) => p.id === me)?.name ?? '';
  const names = usePlainNames(state);
  const [to, setTo] = useState<string>('*');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const start = state.startedAt ?? state.createdAt;

  const items: Item[] = [
    ...state.log.filter((e) => e.at >= start).map((e) => ({ k: 'log' as const, at: e.at, e })),
    ...(state.chat ?? []).filter((m) => chatFor(m, me)).map((m) => ({ k: 'chat' as const, at: m.at, m })),
    ...(state.mail ?? []).map((m) => ({ k: 'mail' as const, at: m.at, m })),
  ].sort((a, b) => a.at - b.at);
  const last = items.at(-1)?.at ?? 0;

  useEffect(() => {
    list.current?.lastElementChild?.scrollIntoView({ block: 'nearest' });
    if (last) markRadioSeen(state.code, last);
  }, [items.length, last]);
  // Si el destinatario se va de la sala, se vuelve a hablar a todos.
  useEffect(() => {
    if (to !== '*' && !state.players.some((p) => p.id === to)) setTo('*');
  }, [state.players.length]);

  const send = async () => {
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true);
    const r = await act({ type: 'say', text: t, ...(to !== '*' ? { to } : {}) });
    setBusy(false);
    if (!r.ok) return toast(errText(s, r.error), 'bad');
    setText('');
    feedback('tap', 15);
  };
  const clock = (at: number) => new Date(at).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' });
  const others = state.players.filter((p) => p.id !== me);
  const atWord = /(^|\s)@([\p{L}\p{N}]*)$/u.exec(text);

  return (
    <div className="team-radio" data-team-radio>
      <h2 className="section">📻 {s.remote.channel}</h2>
      {items.length === 0 ? (
        <p className="muted center">{s.remote.empty}</p>
      ) : (
        <ul className="tr-list" ref={list}>
          {items.map((it) => {
            if (it.k === 'log') {
              return (
                <li key={`l${it.at}${it.e.kind}${it.e.task ?? ''}`} className={`tr-sys radio-${it.e.kind}`}>
                  <span className="t">{formatDuration(Math.max(0, it.at - start))}</span> {logLine(it.e)}
                </li>
              );
            }
            if (it.k === 'mail') {
              const m = it.m;
              const mineOrToMe = m.from === me || m.to === me || m.to === '*';
              const task = m.task ? findTask(c, m.task) : undefined;
              return (
                <li key={`m${m.id}`} className={`tr-sys tr-mail ${m.kind}`} data-mail={m.id}>
                  <span className="t">{clock(m.at)}</span>{' '}
                  {m.kind === 'clue'
                    ? `📨 ${f(s.remote.passLine, { from: names(m.from), to: names(m.to) })}`
                    : `🙋 ${f(s.remote.askLine, { from: names(m.from), to: names(m.to), task: task?.title ?? '' })}${m.done ? ' ✔' : ''}`}
                  {m.kind === 'clue' && mineOrToMe && m.clue && <span className="tr-clue">🔒 {c.clues[m.clue]?.text}</span>}
                </li>
              );
            }
            const m = it.m;
            const p = state.players.find((x) => x.id === m.by);
            const mine = m.by === me;
            const ping = !mine && !!m.text && mentions(m.text, myName);
            return (
              <li key={`c${m.id}`} className={`tr-msg ${mine ? 'mine' : ''} ${ping ? 'ping' : ''}`} style={pc(p)} data-chat={m.id}>
                <div className="tr-head">
                  <AvatarChip p={p} />
                  <b>{mine ? s.notes.you : (p?.name ?? '?')}</b>
                  {m.to !== '*' && <span className="tr-dm small">🔒 {f(s.remote.onlyFor, { name: names(m.to) })}</span>}
                  <time>{clock(m.at)}</time>
                </div>
                {m.voice ? <VoiceBubble code={state.code} msg={m} /> : <p>{m.text}</p>}
              </li>
            );
          })}
        </ul>
      )}

      <div className="tr-compose">
        <div className="tr-to" role="radiogroup" aria-label={s.remote.toWhom}>
          <span className="muted small">{s.remote.toWhom}</span>
          {[{ id: '*', name: s.remote.toAll, p: undefined as Player | undefined }, ...others.map((p) => ({ id: p.id, name: p.name, p }))].map((o) => (
            <button key={o.id} role="radio" aria-checked={to === o.id} className={`chip ${to === o.id ? 'active' : ''}`} style={o.p ? pc(o.p) : undefined} data-radio-to={o.id} onClick={() => setTo(o.id)}>
              {o.p && <i className="chip-dot" />}
              {o.name}
            </button>
          ))}
        </div>
        {atWord && others.length > 0 && (
          <div className="tr-mention">
            {others
              .filter((p) => p.name.toLowerCase().startsWith(atWord[2].toLowerCase()))
              .map((p) => (
                <button key={p.id} className="chip" style={pc(p)} onClick={() => setText(text.replace(/@[\p{L}\p{N}]*$/u, `@${p.name} `))}>
                  @{p.name}
                </button>
              ))}
          </div>
        )}
        <form
          className="tr-form"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <textarea
            rows={1}
            value={text}
            maxLength={CHAT_MAX_CHARS}
            placeholder={f(s.remote.placeholder, { to: to === '*' ? s.remote.toAll : names(to) })}
            aria-label={f(s.remote.placeholder, { to: to === '*' ? s.remote.toAll : names(to) })}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            data-radio-input
          />
          {text.trim() ? (
            <button className="btn btn-primary" disabled={busy} data-act="radio-send">
              {s.remote.send}
            </button>
          ) : (
            <WalkieButton act={act} to={to} toName={to === '*' ? s.remote.everyone : names(to)} big />
          )}
        </form>
        <p className="muted small tr-ptt-hint">🎙️ {s.remote.ptt}</p>
      </div>
    </div>
  );
}

/** Avisa con un toque cuando alguien me menciona en la radio. */
export function useMentionAlerts(state: RoomState, me: string) {
  const { s, f } = useT();
  const myName = state.players.find((p) => p.id === me)?.name ?? '';
  const known = useRef<Set<string> | null>(null);
  const chat = state.chat ?? [];
  useEffect(() => {
    if (known.current) {
      for (const m of chat) {
        if (known.current.has(m.id) || m.by === me || !m.text || !chatFor(m, me)) continue;
        const name = state.players.find((p) => p.id === m.by)?.name ?? '?';
        if (mentions(m.text, myName) || m.to === me) {
          toast(m.to === me ? `🔒 ${name}: ${m.text.slice(0, 70)}` : `💬 ${f(s.remote.mention, { name })}: ${m.text.slice(0, 60)}`, 'info');
          feedback('clue', [30, 30, 30]);
        }
      }
    }
    known.current = new Set(chat.map((m) => m.id));
  }, [chat.length, chat.at(-1)?.id]);
}

// ---------- «Mirad esto» ----------

/** ¿Se está señalando esto ahora? */
export const lookFresh = (state: Pick<RoomState, 'look'>, now: number) => (state.look && now - state.look.at < LOOK_MS ? state.look : undefined);

/** Lo que se está señalando ahora, y un repintado cuando deja de estarlo (el tablón no cambia por sí solo). */
export function useLook(state: Pick<RoomState, 'look'>, now: () => number = Date.now) {
  const [, tick] = useState(0);
  const look = lookFresh(state, now());
  useEffect(() => {
    if (!look) return;
    const t = setTimeout(() => tick((n) => n + 1), Math.max(500, look.at + LOOK_MS - now() + 100));
    return () => clearTimeout(t);
  }, [look?.at]);
  return look;
}

export function LookButton({ act, clueId, suspectId }: { act: Act; clueId?: string; suspectId?: string }) {
  const { s } = useT();
  return (
    <button
      className="note-look"
      data-act="look"
      aria-label={s.remote.look}
      title={s.remote.look}
      onClick={async (e) => {
        e.stopPropagation();
        const r = await act({ type: 'look', ...(clueId ? { clueId } : { suspectId }) });
        if (!r.ok) return toast(errText(s, r.error), 'bad');
        feedback('tap', [15, 30, 15]);
        toast(`👀 ${s.remote.lookSent}`, 'good');
      }}
    >
      👀
    </button>
  );
}

/** Arriba de la partida, mientras alguien señala algo: qué es y un botón para verlo. */
export function LookBanner({ c, state, act, now, onSee }: { c: Case; state: RoomState; act: Act; now: () => number; onSee: () => void }) {
  const { s, f } = useT();
  const { profile } = useLocal();
  const [, tick] = useState(0);
  const look = lookFresh(state, now());
  // Se apaga solo: un repaso cada pocos segundos mientras hay algo señalado.
  useEffect(() => {
    if (!look) return;
    const t = setInterval(() => tick((n) => n + 1), 3000);
    return () => clearInterval(t);
  }, [look?.at]);
  const at = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (look && look.at !== at.current && look.by !== profile.playerId) feedback('clue', [20, 40, 20]);
    at.current = look?.at;
  }, [look?.at]);
  if (!look) return null;
  const p = state.players.find((x) => x.id === look.by);
  const suspect = look.suspect ? c.suspects.find((x) => x.id === look.suspect) : undefined;
  return (
    <div className="look-banner" role="status" data-look={look.clue ?? look.suspect} style={pc(p)}>
      <span className="look-ico" aria-hidden>
        👀
      </span>
      <span className="look-main">
        <b>{f(s.remote.lookBanner, { name: p?.name ?? '?' })}</b>
        {suspect ? (
          <span className="look-what">
            <Mugshot person={suspect} label={suspect.name} size={28} /> {suspect.name}
          </span>
        ) : (
          <span className="look-what">📌 {look.clue ? c.clues[look.clue]?.text : ''}</span>
        )}
      </span>
      <button className="btn btn-primary btn-sm" data-act="look-see" onClick={onSee}>
        {s.remote.lookSee}
      </button>
      {look.by === profile.playerId && (
        <button className="btn btn-link btn-sm" data-act="look-clear" aria-label={s.remote.lookClear} onClick={() => act({ type: 'look' })}>
          ✕
        </button>
      )}
    </div>
  );
}

// ---------- Quién sigue conectado ----------

/** Un jugador lleva más de dos minutos sin dar señal: alguien puede quedarse con sus roles para seguir. */
export function PresenceNotice({ state, act, now }: { state: RoomState; act: Act; now: () => number }) {
  const { s, f } = useT();
  const { profile } = useLocal();
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 15_000);
    return () => clearInterval(t);
  }, []);
  const gone = state.players.find((p) => p.id !== profile.playerId && p.roles.length > 0 && now() - p.seenAt > 120_000);
  // Avisar cuando vuelve.
  const wasGone = useRef<Set<string>>(new Set());
  useEffect(() => {
    for (const p of state.players) {
      const off = now() - p.seenAt > 120_000;
      if (off) wasGone.current.add(p.id);
      else if (wasGone.current.has(p.id)) {
        wasGone.current.delete(p.id);
        if (p.id !== profile.playerId) toast(`🟢 ${f(s.remote.back, { name: p.name })}`, 'good');
      }
    }
  });
  if (!gone) return null;
  const take = async () => {
    for (const r of gone.roles) {
      const res = await act({ type: 'role', role: r, take: true });
      if (!res.ok) return toast(errText(s, res.error), 'bad');
    }
    toast(s.remote.tookRoles, 'good');
  };
  return (
    <div className="presence-banner" role="status" data-gone={gone.id} style={pc(gone)}>
      <span>📵 {f(s.remote.gone, { name: gone.name })}</span>
      <button className="btn btn-ghost btn-sm" data-act="take-roles" onClick={take}>
        {s.remote.takeRoles}
      </button>
    </div>
  );
}
