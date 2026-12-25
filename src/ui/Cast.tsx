// «Enviar a la tele» en el móvil: el botón de cada tarea, y lo que las tareas (interrogatorio, cámara,
// careo) necesitan saber para seguir en la tele: si se está viendo allí y cómo avanzarla.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { castable, liveCast, openQuestions, tvPresent } from '../game/cast';
import { findTask, simulateInterview } from '../game/engine';
import type { Case, InterviewTask, RoomState, Task } from '../game/types';
import { Sheet, feedback, toast } from './Kit';
import { Mugshot } from './Art';
import { speak, VOICE_STYLE } from '../lib/voice';
import { useT } from '../i18n';
import type { useRoom } from '../lib/api';
import { useLocal } from '../lib/storage';
import { WALK } from '../i18n/walk';
import { SHOUTS, type Shout, type WalkCast } from '../game/walk';

type Act = ReturnType<typeof useRoom>['act'];
export type CastPatch = { asked?: string[]; frame?: number; play?: boolean; walk?: WalkCast };

export interface CastApi {
  /** Hay una tele abierta en la sala (o, a distancia, el equipo puede seguir el interrogatorio) y esta tarea se puede enseñar. */
  tv: boolean;
  /** Hay de verdad una tele: allí se oyen las respuestas. Sin ella, a distancia, se oyen en el móvil de quien interroga. */
  screen: boolean;
  /** Esta tarea se está viendo ahora en la tele (la mandó este móvil). */
  live: boolean;
  /** Avanza lo que se ve en la tele; con `start`, además la manda si aún no está. */
  push: (patch: CastPatch, start?: boolean) => void;
  /** Interrogatorio en directo: pregunta sugerida → quién la sugiere. */
  tips: Record<string, string>;
  /** Paseo por la escena: el último aviso de los demás. */
  say?: { name: string; k: Shout; at: number };
}

const CastCtx = createContext<CastApi>({ tv: false, screen: false, live: false, push: () => {}, tips: {} });
export const useCast = () => useContext(CastCtx);

/** Envuelve una tarea abierta: barra «Enviar a la tele» y, al cerrarla, la quita de la tele. */
export function CastScope({ task, state, act, now, children }: { task: Task; state: RoomState; act: Act; now: () => number; children: ReactNode }) {
  const { s } = useT();
  const { profile } = useLocal();
  const screen = tvPresent(state, now());
  // A distancia, un interrogatorio se emite al equipo aunque no haya tele: cada uno lo sigue en su móvil.
  const team = !screen && !!state.remote && task.kind === 'interview';
  const tv = castable(task) && (screen || team);
  const live = state.cast?.taskId === task.id && state.cast.by === profile.playerId;
  const liveRef = useRef(live);
  liveRef.current = live;
  // Al cerrar la tarea se quita de la tele. Se espera un instante: si la tarea se vuelve a montar enseguida
  // (React en desarrollo monta dos veces), no se quita.
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      setTimeout(() => {
        if (!mounted.current && liveRef.current) act({ type: 'cast', taskId: null });
      }, 0);
    };
  }, []);
  const tips: Record<string, string> = {};
  if (live) for (const t of state.cast?.tips ?? []) tips[t.q] = state.players.find((p) => p.id === t.by)?.name ?? '?';
  const api: CastApi = {
    tv,
    screen,
    live,
    tips,
    ...(live && state.cast?.say ? { say: { name: state.players.find((p) => p.id === state.cast!.say!.by)?.name ?? '?', k: state.cast.say.k, at: state.cast.say.at } } : {}),
    push: (patch, start) => {
      if (!(liveRef.current || (start && tv))) return;
      liveRef.current = true;
      act({ type: 'cast', taskId: task.id, ...patch });
    },
  };
  return (
    <CastCtx.Provider value={api}>
      {tv && (
        <div className={`cast-bar ${live ? 'on' : ''}`} data-cast={live ? 'on' : 'off'}>
          {live ? (
            <>
              <span className="cast-on">
                <i className="rec-dot" aria-hidden /> {team ? `📡 ${s.remote.liveTitle}` : `📺 ${s.cast.onTv}`}
              </span>
              <button
                className="btn btn-ghost btn-sm"
                data-act="uncast"
                onClick={() => {
                  liveRef.current = false;
                  act({ type: 'cast', taskId: null });
                }}
              >
                ✕ {team ? s.remote.liveStop : s.cast.stop}
              </button>
            </>
          ) : (
            <button className="btn btn-ghost btn-sm" data-act="cast" onClick={() => api.push({}, true)}>
              {team ? `📡 ${s.remote.liveStart}` : `📺 ${s.cast.send}`}
            </button>
          )}
        </div>
      )}
      {children}
    </CastCtx.Provider>
  );
}

export const SHOUT_ICON: Record<Shout, string> = { left: '⬅️', right: '➡️', down: '⬇️', stop: '✋' };

/**
 * En los demás móviles, mientras alguien interroga en directo en la tele: un aviso con el botón para
 * sugerirle preguntas (le salen marcadas en su móvil y en la tele).
 */
export function LiveBanner({ c, state, act, now }: { c: Case; state: RoomState; act: Act; now: () => number }) {
  const { s, f, lang } = useT();
  const { profile } = useLocal();
  const [open, setOpen] = useState(false);
  const [watch, setWatch] = useState(false);
  const cast = liveCast(state, now());
  const task = cast ? findTask(c, cast.taskId) : undefined;
  const walking = !!cast?.walk && task?.kind === 'search' && cast.by !== profile.playerId && !state.solved[task.id];
  const hidden = !cast || !task || task.kind !== 'interview' || cast.by === profile.playerId || state.solved[task.id];
  // Si se acaba el interrogatorio con la hoja abierta, se cierra.
  useEffect(() => {
    if (hidden) setWatch(false);
  }, [hidden]);
  if (walking) {
    const W = WALK[lang];
    const shout = async (k: Shout) => {
      const r = await act({ type: 'tip', questionId: k });
      if (r.ok) feedback('tap', 20);
      else toast(s.errors[r.error ?? 'generic'] ?? s.errors.generic, 'bad');
    };
    return (
      <div className="live-banner walk-banner" data-live={task.id} role="status">
        <span>
          <span className="rec-dot" aria-hidden /> 🔦 {f(W.banner, { name: state.players.find((p) => p.id === cast!.by)?.name ?? '?' })}
        </span>
        <div className="walk-shouts" role="group" aria-label={W.shout}>
          {SHOUTS.map((k) => (
            <button key={k} className="btn btn-ghost btn-sm" data-shout={k} onClick={() => shout(k)}>
              {SHOUT_ICON[k]} {W.shouts[k]}
            </button>
          ))}
        </div>
      </div>
    );
  }
  if (hidden) return null;
  const name = state.players.find((p) => p.id === cast.by)?.name ?? '?';
  const suspect = c.suspects.find((x) => x.id === task.suspectId)!;
  const qs = openQuestions(task, cast.asked ?? []);
  const tipped = new Set((cast.tips ?? []).map((t) => t.q));
  const screen = tvPresent(state, now());
  const remote = !!state.remote;
  const tip = async (id: string) => {
    const r = await act({ type: 'tip', questionId: id });
    if (r.ok) {
      feedback('clue', [20]);
      setOpen(false);
    } else toast(s.errors[r.error ?? 'generic'] ?? s.errors.generic, 'bad');
  };
  const list = (
    <div className="questions suggest-list">
      {qs.length === 0 && <p className="muted">{s.cast.noOpen}</p>}
      {qs.map((q) => (
        <button key={q.id} className={`option ${tipped.has(q.id) ? 'tipped' : ''}`} data-tip={q.id} disabled={tipped.has(q.id)} onClick={() => tip(q.id)}>
          ❓ {q.text}
          {tipped.has(q.id) && <span className="tip-badge">✔ {s.cast.suggested}</span>}
        </button>
      ))}
    </div>
  );
  return (
    <>
      <div className="live-banner" data-live={task.id} role="status">
        <span className="rec-dot" aria-hidden />
        <span>
          🎙️ <b>{s.cast.live}</b> · {f(remote && !screen ? s.remote.liveOn : s.cast.liveBanner, { name, suspect: suspect.name })}
        </span>
        {remote && (
          <button className="btn btn-primary btn-sm" data-act="live-watch" onClick={() => setWatch(true)}>
            👁 {s.remote.liveWatch}
          </button>
        )}
        {!remote && qs.length > 0 && (
          <button className="btn btn-ghost btn-sm" data-act="suggest" onClick={() => setOpen(true)}>
            💡 {s.cast.suggest}
          </button>
        )}
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title={`💡 ${f(s.cast.suggestTitle, { name })}`}>
        {list}
      </Sheet>
      {remote && (
        <Sheet open={watch} onClose={() => setWatch(false)} title={<>🎙️ {s.remote.liveTitle}</>}>
          <LiveWatch c={c} task={task} asked={cast.asked ?? []} by={name} speakHere={!screen} />
          {qs.length > 0 && <h3 className="section">💡 {f(s.cast.suggestTitle, { name })}</h3>}
          {list}
        </Sheet>
      )}
    </>
  );
}

/** A distancia: el interrogatorio que hace otro, en el móvil (nervios, lo preguntado y lo contestado). */
function LiveWatch({ c, task, asked, by, speakHere }: { c: Case; task: InterviewTask; asked: string[]; by: string; speakHere: boolean }) {
  const { s, f, lang } = useT();
  const suspect = c.suspects.find((x) => x.id === task.suspectId)!;
  const run = simulateInterview(task, asked);
  const nerves = run.nerves[run.nerves.length - 1];
  const end = useRef<HTMLDivElement>(null);
  const heard = useRef(asked.length);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
    if (asked.length > heard.current && speakHere) {
      const q = task.questions.find((x) => x.id === asked[asked.length - 1]);
      if (q) speak(run.failed ? [q.reply, task.lawyer] : q.reply, lang, { gender: suspect.gender, seed: suspect.name }, { ...VOICE_STYLE.interview(nerves), interrupt: true });
    }
    heard.current = asked.length;
  }, [asked.length]);
  return (
    <div className="live-watch" data-live-watch={task.id}>
      <div className="lw-head">
        <Mugshot person={suspect} label={suspect.name} size={84} mood={nerves >= 100 ? 'angry' : nerves >= 60 ? 'nervous' : 'calm'} />
        <div className="lw-who">
          <b>{suspect.name}</b>
          <span className="muted small">{f(s.remote.liveOn, { name: by, suspect: suspect.name })}</span>
          <div className="nerves-bar">
            <i style={{ width: `${nerves}%`, background: nerves >= 75 ? 'var(--red)' : nerves >= 45 ? 'var(--tape)' : 'var(--green)' }} />
          </div>
        </div>
      </div>
      <div className="lw-talk">
        <p className="lw-intro muted">{task.intro}</p>
        {run.asked.length === 0 && <p className="muted small">{s.remote.liveNone}</p>}
        {run.asked.map((id) => {
          const q = task.questions.find((x) => x.id === id)!;
          return (
            <div key={id} className="lw-qa">
              <p className="q">— {q.text}</p>
              <p className="a">— {q.reply}</p>
            </div>
          );
        })}
        {run.failed && <p className="lw-lawyer">— {task.lawyer}</p>}
        <div ref={end} />
      </div>
    </div>
  );
}
