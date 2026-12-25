// Fase 86: «Suena el teléfono». El timbre en un solo móvil, la llamada con su mando de voz y fondo, la lista de cabinas en
// los demás móviles y el aviso en la tele. Qué cabina es y a quién libra, en game/call.ts.
import { useEffect, useRef, useState } from 'react';
import { NOISES, callNow, type Noise } from '../game/call';
import { CALL_TEXT } from '../game/callText';
import type { CallTask, Case, RoomState } from '../game/types';
import { useT } from '../i18n';
import { CALL_UI } from '../i18n/call';
import type { useRoom } from '../lib/api';
import { CALL_BACK, CALL_RING, CALL_VOICE } from '../lib/callSamples';
import { fetchCall, playCall, ring, type CallPlayer } from '../lib/callSound';
import { useDraft } from '../lib/draft';
import { useLocal } from '../lib/storage';
import { stopSpeaking } from '../lib/voice';
import { AvatarChip } from './AvatarChip';
import { BoothArt } from './BoothArt';
import { Sheet, buzz, feedback } from './Kit';
import { CodeLock } from './lab/Lock';

type Act = ReturnType<typeof useRoom>['act'];

/** El dibujo de cada ruido, para apuntarlo. */
const ICON: Record<Noise, string> = {
  bells: '🔔', horn: '🚢', gulls: '🕊️', glasses: '🥂', dog: '🐕', drill: '🚧', train: '🚆', tram: '🚋', chime: '📢', sea: '🌊', crowd: '👥', traffic: '🚗', crickets: '🦗', carousel: '🎠',
};

const holderOf = (state: RoomState, task: CallTask) => state.players.find((p) => p.roles.includes(task.role));

/** Mientras no conteste nadie, el móvil suena y vibra. */
function useRinging(on: boolean, level: number) {
  const { profile } = useLocal();
  useEffect(() => {
    if (!on) return;
    const stop = profile.sound ? ring(CALL_RING, level) : undefined;
    const pulse = () => buzz([500, 180, 500]);
    pulse();
    const t = setInterval(pulse, 3000);
    return () => {
      clearInterval(t);
      stop?.();
      try {
        navigator.vibrate?.(0);
      } catch {
        /* sin vibración */
      }
    };
  }, [on, profile.sound]);
}

/** En el móvil de quien la recibe: pantalla completa si no está con otra cosa; con una tarea abierta, arriba. */
export function CallRing({ c, state, act, hold, busy, onOpen }: { c: Case; state: RoomState; act: Act; hold: boolean; busy: boolean; onOpen: (t: CallTask) => void }) {
  const { lang } = useT();
  const T = CALL_UI[lang];
  const { profile } = useLocal();
  const task = callNow(c, state);
  const mine = !!task && holderOf(state, task)?.id === profile.playerId;
  const key = `mc:call:${state.code}`;
  const [later, setLater] = useState(() => {
    try {
      return !!sessionStorage.getItem(key);
    } catch {
      return false;
    }
  });
  const on = mine && !state.pickup && !later && !hold;
  useRinging(on, 0.7);
  useEffect(() => {
    if (!mine) return;
    // Que la llamada esté lista al contestar.
    fetchCall(CALL_BACK[task.place]).catch(() => {});
    fetchCall(CALL_VOICE[c.onlyLang ?? lang][task.voice].file).catch(() => {});
  }, [mine]);
  if (!on || !task) return null;
  const take = () => {
    void act({ type: 'pickup' });
    onOpen(task);
  };
  const skip = () => {
    try {
      sessionStorage.setItem(key, '1');
    } catch {
      /* sin almacenamiento */
    }
    setLater(true);
  };
  return (
    <div className={`call-in ${busy ? 'small' : 'full'}`} role="alertdialog" aria-label={`${T.ringing}: ${T.hidden}`} data-call="ring">
      <div className="call-who">
        <span className="call-face" aria-hidden>
          <i />
          <i />
          <svg viewBox="0 0 64 64">
            <circle cx="32" cy="24" r="12" />
            <path d="M9 62c0-15 10-23 23-23s23 8 23 23z" />
          </svg>
        </span>
        <b>{T.hidden}</b>
        <small>{T.ringing}</small>
      </div>
      <div className="call-btns">
        <button className="call-btn no" data-act="call-later" onClick={skip}>
          <i aria-hidden>
            <Handset />
          </i>
          <span>{T.later}</span>
        </button>
        <button className="call-btn yes" data-act="call-answer" onClick={take}>
          <i aria-hidden>
            <Handset />
          </i>
          <span>{T.answer}</span>
        </button>
      </div>
    </div>
  );
}

const Handset = () => (
  <svg viewBox="0 0 24 24">
    <path d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.100.4 2.300.6 3.600.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.600 21 3 13.400 3 4c0-.6.4-1 1-1h3.500c.6 0 1 .4 1 1 0 1.200.2 2.400.6 3.600.1.3 0 .7-.2 1z" />
  </svg>
);

/** La lista de cabinas: dónde está cada una y su número. */
export function BoothList({ task }: { task: CallTask }) {
  return (
    <ul className="booths" data-booths={task.booths.length}>
      {task.booths.map((b) => (
        <li key={b.number}>
          <BoothArt place={b.place} />
          <div>
            <b>{b.name}</b>
            <p>{b.text}</p>
          </div>
          <span className="booth-no">{b.number}</span>
        </li>
      ))}
    </ul>
  );
}

/** En los demás móviles: a quién le suena y las cabinas. */
export function CallBanner({ c, state }: { c: Case; state: RoomState }) {
  const { f, lang } = useT();
  const T = CALL_UI[lang];
  const me = useLocal().profile.playerId;
  const task = callNow(c, state);
  const holder = task && holderOf(state, task);
  const [open, setOpen] = useState(false);
  const show = !!task && !!holder && holder.id !== me;
  useEffect(() => {
    if (show) feedback('clue', 40);
    else setOpen(false);
  }, [show]);
  if (!show) return null;
  return (
    <>
      <div className="live-banner call-banner" role="status" data-call="banner">
        <span aria-hidden>☎️</span>
        <span>{f(T.banner, { name: holder.name })}</span>
        <button className="btn btn-primary btn-sm" data-act="booths" onClick={() => setOpen(true)}>
          {T.open}
        </button>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title={`☎️ ${T.booths}`}>
        <p className="booths-lead">{f(T.boothsLead, { name: holder.name })}</p>
        <BoothList task={task} />
      </Sheet>
    </>
  );
}

const BARS = 34;

/** La llamada: se escucha las veces que haga falta, con más voz o con más fondo. */
export function CallExam({ task, c, state, act, solved, onSubmit }: { task: CallTask; c: Case; state: RoomState; act: Act; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { f, lang } = useT();
  const T = CALL_UI[lang];
  const { profile } = useLocal();
  const voice = CALL_VOICE[c.onlyLang ?? lang][task.voice];
  const [mix, setMix] = useDraft('mix', 0.35, !solved);
  const [heard, setHeard] = useDraft<Noise[]>('heard', [], !solved);
  const [on, setOn] = useState(false);
  const player = useRef<CallPlayer | null>(null);
  const want = useRef(false);
  const mixNow = useRef(mix);
  const bars = useRef<SVGGElement>(null);
  const line = useRef<HTMLElement>(null);
  const alone = state.players.length < 2;
  const names = CALL_TEXT[lang].noises;

  const stop = () => {
    want.current = false;
    player.current?.stop();
    player.current = null;
    setOn(false);
  };
  const start = async () => {
    stop();
    stopSpeaking();
    want.current = true;
    setOn(true);
    try {
      const p = await playCall(voice.file, CALL_BACK[task.place], mixNow.current, () => {
        player.current = null;
        setOn(false);
      });
      // Se ha parado (o cerrado) mientras se cargaba.
      if (!want.current) return p?.stop();
      p?.mix(mixNow.current);
      player.current = p;
      if (!p) setOn(false);
    } catch {
      setOn(false);
    }
  };
  // Al abrirla por primera vez, contesta y empieza sola. Al cerrar, se calla.
  useEffect(() => {
    if (!solved && !state.pickup) void act({ type: 'pickup' });
    if (!solved && profile.sound) void start();
    return stop;
  }, []);

  useEffect(() => {
    if (!on) return;
    let id = 0;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const paint = () => {
      const p = player.current;
      if (p) {
        if (line.current) line.current.style.width = `${(p.at() / p.seconds) * 100}%`;
        if (bars.current && !calm) p.levels(BARS).forEach((v, i) => bars.current!.children[i]?.setAttribute('transform', `translate(${5 + i * 10} 40) scale(1 ${0.06 + v * v * 0.94})`));
      }
      id = requestAnimationFrame(paint);
    };
    paint();
    return () => cancelAnimationFrame(id);
  }, [on]);

  const booth = task.booths.find((b) => b.number === task.answer)!;
  if (solved)
    return (
      <div className="call-exam">
        <figure className="booth-found">
          <BoothArt place={booth.place} />
          <i aria-hidden />
          <figcaption>{f(T.found, { n: booth.number, place: booth.name })}</figcaption>
        </figure>
        <button className="btn btn-ghost btn-block" data-act="call-play" aria-pressed={on} onClick={() => (on ? stop() : void start())}>
          {on ? `⏹ ${T.stop}` : `▶ ${T.play}`}
        </button>
        <p className="call-text">«{voice.text}»</p>
      </div>
    );
  return (
    <div className="call-exam">
      <p className="call-lead">{alone ? T.leadSolo : T.lead}</p>
      <div className={`recorder ${on ? 'on' : ''}`} data-playing={on}>
        <div className="rec-head">
          <i className="rec-led" />
          <span>{T.hidden}</span>
          <small>☎️</small>
        </div>
        <svg viewBox="0 0 346 80" className="rec-wave" role="img" aria-label={T.wave}>
          <path d="M0 40h346" />
          <g ref={bars}>
            {Array.from({ length: BARS }, (_, i) => (
              <rect key={i} x="-3" y="-34" width="6" height="68" rx="3" transform={`translate(${5 + i * 10} 40) scale(1 .06)`} />
            ))}
          </g>
        </svg>
        <div className="rec-time">
          <i ref={line} />
        </div>
        <button className="rec-play" data-act="call-play" aria-pressed={on} onClick={() => (on ? stop() : void start())}>
          <i aria-hidden>{on ? '■' : '▶'}</i> {on ? T.stop : T.play}
        </button>
        <label className="rec-mix">
          <span>{T.voice}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={mix}
            data-input="call-mix"
            aria-label={`${T.voice} / ${T.back}`}
            onChange={(e) => {
              const x = Number(e.target.value);
              mixNow.current = x;
              setMix(x);
              player.current?.mix(x);
            }}
          />
          <span>{T.back}</span>
        </label>
      </div>
      {!profile.sound && <p className="muted small">{T.noSound}</p>}
      <details className="call-read">
        <summary>{T.read}</summary>
        <p className="call-text">«{voice.text}»</p>
      </details>

      <fieldset className="heard">
        <legend>{T.heard}</legend>
        <p className="muted small">{T.heardHint}</p>
        <div>
          {NOISES.map((n) => (
            <button
              key={n}
              type="button"
              className="heard-chip"
              data-noise={n}
              aria-pressed={heard.includes(n)}
              onClick={() => {
                feedback('tap', 8);
                setHeard((v) => (v.includes(n) ? v.filter((x) => x !== n) : [...v, n]));
              }}
            >
              <span aria-hidden>{ICON[n]}</span> {names[n]}
            </button>
          ))}
        </div>
      </fieldset>

      {alone && (
        <section>
          <h4>{T.booths}</h4>
          <BoothList task={task} />
        </section>
      )}
      <CodeLock task={{ lock: T.lock, prompt: T.prompt, answer: task.answer, icon: '☎️' }} solved={false} onSubmit={onSubmit} />
    </div>
  );
}

/** ¿Suena ahora en la tele? Mientras, las pistas nuevas esperan. Si nadie contesta, no se queda tapando el tablón. */
export function useTvRing(c: Case | undefined, state: RoomState | null | undefined): boolean {
  const live = !!c && !!state && !state.pickup && !!callNow(c, state);
  const [quiet, setQuiet] = useState(false);
  useEffect(() => {
    if (!live) return setQuiet(false);
    const t = setTimeout(() => setQuiet(true), 24_000);
    return () => clearTimeout(t);
  }, [live]);
  return live && !quiet;
}

/** En la tele: el teléfono suena y se dice de quién es; al contestar, una franja hasta que dan con la cabina. */
export function TvCall({ c, state, big, sound }: { c: Case; state: RoomState; big: boolean; sound: boolean }) {
  const { f, lang } = useT();
  const T = CALL_UI[lang];
  const task = callNow(c, state);
  const holder = task && holderOf(state, task);
  const live = !state.pickup;
  useEffect(() => (big && sound ? ring(CALL_RING, 0.5) : undefined), [big, sound]);
  if (!task || !holder) return null;
  if (!big)
    return (
      <div className="tv-call-strip" role="status" data-call="tv-talk">
        <span aria-hidden>☎️</span> {f(live ? T.tvRing : T.tvTalk, { name: holder.name })}
      </div>
    );
  return (
    <div className="tv-call" role="alert" data-call="tv-ring">
      <div className="tv-phone" aria-hidden>
        <svg viewBox="0 0 220 150">
          <defs>
            <linearGradient id="tvp" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#3b4048" />
              <stop offset=".5" stopColor="#15181d" />
              <stop offset="1" stopColor="#050608" />
            </linearGradient>
          </defs>
          <ellipse cx="110" cy="141" rx="92" ry="8" fill="#000" opacity=".5" />
          <path d="M34 138q6-58 40-74h72q34 16 40 74 0 5-6 5H40q-6 0-6-5z" fill="url(#tvp)" />
          <path d="M68 66q42-9 84 0" stroke="#fff" strokeOpacity=".25" strokeWidth="2" fill="none" />
          <circle cx="110" cy="102" r="30" fill="#c7a24c" />
          <circle cx="110" cy="102" r="27" fill="#1a1d22" />
          {Array.from({ length: 10 }, (_, i) => {
            const a = ((i * 30 + 60) * Math.PI) / 180;
            return <circle key={i} cx={110 + Math.cos(a) * 19} cy={102 + Math.sin(a) * 19} r="4.300" fill="#e9dcb8" />;
          })}
          <circle cx="110" cy="102" r="8" fill="#c7a24c" />
          <g className="tv-handset">
            <path d="M22 40q-6 22 12 25 17 1 19-14 28-9 114 0 2 15 19 14 18-3 12-25Q188 14 110 14T22 40z" fill="url(#tvp)" />
            <path d="M40 30q70-20 140 0" stroke="#fff" strokeOpacity=".35" strokeWidth="3" fill="none" strokeLinecap="round" />
          </g>
        </svg>
      </div>
      <p>{T.hidden}</p>
      <div className="tv-call-who">
        <AvatarChip p={holder} />
        <b>{f(T.tvRing, { name: holder.name })}</b>
      </div>
    </div>
  );
}
