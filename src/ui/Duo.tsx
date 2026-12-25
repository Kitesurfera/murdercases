// Fase 79: «Prueba y manual». El aparato que cierra una prueba (maletín con signos, muestra sin revelar o caja con
// alarma) en el móvil de quien lleva la tarea, y el manual en el de otra persona. Jugando solo, uno debajo del otro.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  DUO_FORCE, HOT, TINTS, duoAnswer, duoForMe, duoPending, duoReader, reagentsBox, reagentsManual, signsBox, signsManual, wiresBox, wiresManual,
  type Cond, type Cut, type DuoKind, type Look, type Sign, type Texture, type Tint, type Wire,
} from '../game/duo';
import { MISTAKE_COST } from '../game/score';
import type { Case, RoomState, Task } from '../game/types';
import { useT } from '../i18n';
import { DUO, type DuoText } from '../i18n/duo';
import type { useRoom } from '../lib/api';
import { useDraft } from '../lib/draft';
import { useLocal } from '../lib/storage';
import { Sheet, askConfirm, feedback, toast } from './Kit';

type Act = ReturnType<typeof useRoom>['act'];

/** `mc:duo=0` lo apaga en este móvil (lo usan las pruebas automáticas de cada herramienta). */
const off = () => {
  try {
    return localStorage.getItem('mc:duo') === '0';
  } catch {
    return false;
  }
};

/** Mientras la prueba esté cerrada, el aparato; al abrirse, la tarea de siempre. */
export function DuoGate({ c, state, act, task, children }: { c: Case; state: RoomState; act: Act; task: Task; children: ReactNode }) {
  const kind = off() ? null : duoPending(c, state, task);
  // Se abre a la vista: el aparato se queda un momento abierto antes de dejar paso.
  const [held, setHeld] = useState(kind);
  useEffect(() => {
    if (kind) return setHeld(kind);
    if (!held) return;
    const t = setTimeout(() => setHeld(null), 1700);
    return () => clearTimeout(t);
  }, [kind, held]);
  const shown = kind ?? held;
  if (!shown) return <>{children}</>;
  return <Box c={c} state={state} act={act} task={task} kind={shown} open={!kind} />;
}

function Box({ c, state, act, task, kind, open }: { c: Case; state: RoomState; act: Act; task: Task; kind: DuoKind; open: boolean }) {
  const { s, f, lang } = useT();
  const T = DUO[lang];
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState(false);
  const st = state.duo?.[task.id];
  // Tras un fallo, el estropicio (la muestra negra, la alarma) se ve un momento antes de que llegue el aparato nuevo.
  const now = st?.miss ?? 0;
  const [miss, setMiss] = useState(now);
  useEffect(() => {
    if (now === miss) return;
    setBad(true);
    const t = setTimeout(() => (setBad(false), setMiss(now)), 1300);
    return () => clearTimeout(t);
  }, [now, miss]);
  const reader = duoReader(state.players, task, kind);
  const send = async (a: { op: 'open' | 'force' } | { op: 'try'; value: string }) => {
    const r = await act({ type: 'duo', taskId: task.id, ...a });
    if (!r.ok) toast(s.errors[r.error ?? 'generic'] ?? s.errors.generic, 'bad');
    return r;
  };
  // Al tenerla delante, a quien lleva el manual le llega el aviso.
  useEffect(() => {
    if (!st) void send({ op: 'open' });
  }, [task.id]);
  const attempt = async (value: string) => {
    setBusy(true);
    const r = await send({ op: 'try', value });
    setBusy(false);
    if (!r.ok) return false;
    if (r.correct) feedback('success', [30, 40, 60]);
    else {
      feedback('error', [160, 80, 160]);
      toast(`${T.fail[kind]} −${MISTAKE_COST}`, 'bad');
    }
    return true;
  };
  const force = async () => {
    if (await askConfirm(f(T.forceAsk, { pts: DUO_FORCE * MISTAKE_COST }), { danger: true, ok: T.force })) void send({ op: 'force' });
  };
  const V = { signs: SignsCase, reagents: Reagents, wires: WiresCase }[kind];
  return (
    <div className={`duo duo-${kind}${open ? ' open' : ''}${bad ? ' bad' : ''}`} data-duo={kind} data-miss={miss}>
      <p className="duo-lead">
        <b>{T.title[kind]}.</b> {reader ? f(T.lead[kind], { name: reader.name }) : T.solo} {reader && kind === 'reagents' && reagentsManual(c).hot && T.temp}
      </p>
      <V key={miss} c={c} task={task} miss={miss} busy={busy || open || now !== miss} open={open} onTry={attempt} />
      {open ? (
        <p className="duo-open" role="status">
          ✔ {T.opened}
        </p>
      ) : (
        <>
          {!reader && <DuoManual c={c} kind={kind} />}
          <button className="btn btn-link" data-act="duo-force" disabled={busy} onClick={force}>
            {T.force}
          </button>
        </>
      )}
    </div>
  );
}

/** El aviso a quien tiene el manual, esté en la pestaña que esté. */
export function DuoBanner({ c, state }: { c: Case; state: RoomState }) {
  const { f, lang } = useT();
  const T = DUO[lang];
  const me = useLocal().profile.playerId;
  const list = off() ? [] : duoForMe(c, state, me);
  const [open, setOpen] = useState<string | null>(null);
  const seen = useRef(new Set<string>());
  const name = (by: string, task: Task) => (state.players.find((p) => p.roles.includes(task.role)) ?? state.players.find((p) => p.id === by))?.name ?? '?';
  const ids = list.map((x) => x.task.id).join();
  useEffect(() => {
    for (const x of list) {
      if (seen.current.has(x.task.id)) continue;
      seen.current.add(x.task.id);
      feedback('clue', 40);
      // Con una hoja abierta, la franja no se ve.
      if (document.querySelector('.sheet')) toast(`📖 ${f(T.banner, { name: name(x.st.by, x.task) })}`);
    }
  }, [ids]);
  const cur = list.find((x) => x.task.id === open);
  return (
    <>
      {list.map((x) => (
        <div key={x.task.id} className="live-banner duo-banner" data-duo-for={x.task.id} role="status">
          <span aria-hidden>📖</span>
          <span>{f(T.banner, { name: name(x.st.by, x.task) })}</span>
          <button className="btn btn-primary btn-sm" data-act="duo-manual" onClick={() => setOpen(x.task.id)}>
            {T.open}
          </button>
        </div>
      ))}
      <Sheet open={!!cur} onClose={() => setOpen(null)} title={`📖 ${T.manual}`}>
        {cur && (
          <>
            <p className="duo-lead">{f(T.read, { name: name(cur.st.by, cur.task) })}</p>
            <DuoManual c={c} kind={cur.kind} />
          </>
        )}
      </Sheet>
    </>
  );
}

type BoxProps = {
  c: Case;
  task: Task;
  miss: number;
  busy: boolean;
  open: boolean;
  /** Falso si no ha llegado al servidor: se puede repetir. */
  onTry: (v: string) => Promise<boolean>;
};

// ——— El maletín con signos ———

/** Los dibujos, en 48×48. */
const GLYPH: Record<Sign, ReactNode> = {
  moon: <path d="M30 8a17 17 0 1 0 9 25A14 14 0 0 1 30 8z" />,
  moonbar: <path d="M30 8a17 17 0 1 0 9 25A14 14 0 0 1 30 8zM4 24h40" />,
  fork: <path d="M24 6v37M12 7v9a12 12 0 0 0 24 0V7" />,
  forkring: (
    <>
      <path d="M24 6v27M12 7v7a12 12 0 0 0 24 0V7" />
      <circle cx="24" cy="38" r="5" />
    </>
  ),
  snail: <path d="M24 24a4 4 0 0 1 8 0a8 8 0 0 1-16 0a12 12 0 0 1 24 0a16 16 0 0 1-16 16H7" />,
  snailback: <path transform="matrix(-1 0 0 1 48 0)" d="M24 24a4 4 0 0 1 8 0a8 8 0 0 1-16 0a12 12 0 0 1 24 0a16 16 0 0 1-16 16H7" />,
  eye: (
    <>
      <path d="M4 24q20-22 40 0q-20 22-40 0z" />
      <circle cx="24" cy="24" r="6" />
    </>
  ),
  eyeshut: <path d="M4 20q20 20 40 0M12 28l-5 8M24 31v10M36 28l5 8" />,
  glass: <path d="M12 7h24L12 41h24z" />,
  glassdot: (
    <>
      <path d="M12 7h24L12 41h24z" />
      <circle className="fill" cx="24" cy="13" r="2.6" />
    </>
  ),
  antler: <path d="M24 43V18M24 31L9 21V9M24 31l15-10V9M24 18l-7-10M24 18l7-10" />,
  wave: <path d="M4 17q5-10 10 0t10 0t10 0t10 0M4 32q5-10 10 0t10 0t10 0t10 0" />,
  arrowcup: <path d="M24 34V7M16 15l8-8l8 8M8 25a16 16 0 0 0 32 0" />,
  comb: <path d="M7 11h34M11 11v28M20 11v18M28 11v28M37 11v18" />,
  drop: <path d="M24 5q14 17 14 24a14 14 0 0 1-28 0q0-7 14-24zM24 36a7 7 0 0 1-7-7" />,
  gate: <path d="M8 42V20a16 16 0 0 1 32 0v22M17 42V24a7 7 0 0 1 14 0v18" />,
  knot: (
    <>
      <circle cx="24" cy="16" r="9.5" />
      <circle cx="16" cy="30" r="9.5" />
      <circle cx="32" cy="30" r="9.5" />
    </>
  ),
  fish: (
    <>
      <path d="M4 24q15-18 30 0q-15 18-30 0zM34 24l10-10v20z" />
      <circle className="fill" cx="13" cy="22" r="2" />
    </>
  ),
  twins: <path d="M7 9q17 8 34 0M7 39q17-8 34 0M17 12v24M31 12v24" />,
  horn: <path d="M24 43V20a8 8 0 1 0-12 7M24 20a8 8 0 1 1 12 7" />,
  ladder: <path d="M15 5l-5 38M33 5l5 38M14 15h20M12.5 25h23M11 35h26" />,
  crown: <path d="M7 38V13l9 11l8-15l8 15l9-11v25z" />,
  sprout: <path d="M24 43V22M24 24Q9 24 9 9q15 0 15 15zM24 31q13 0 15-13q-15 0-15 13z" />,
  hook: <path d="M17 7h14M24 7v22a8 8 0 1 1-16 0l-4 5M8 29l5 4" />,
};
export function SignMark({ id }: { id: Sign }) {
  return (
    <svg viewBox="0 0 48 48" className="sign" data-sign={id} aria-hidden>
      {GLYPH[id]}
    </svg>
  );
}

function SignsCase({ c, task, miss, busy, open, onTry }: BoxProps) {
  const { f, lang } = useT();
  const T = DUO[lang];
  const { keys } = signsBox(c, task.id, miss);
  const [put, setPut] = useDraft<Sign[]>(`duo:${miss}`, []);
  const press = (k: Sign) => {
    if (busy || put.includes(k)) return;
    feedback('stamp', 20);
    const next = [...put, k];
    setPut(next);
    if (next.length === keys.length) void onTry(next.join()).then((sent) => sent || setPut([]));
  };
  return (
    <div className="duo-stage">
      <div className="bcase">
        <div className="bcase-in" aria-hidden>
          <span>{task.icon}</span>
        </div>
        <div className="bcase-lid">
          <i className="bcase-handle" aria-hidden />
          <i className="bcase-latch l" aria-hidden />
          <i className="bcase-latch r" aria-hidden />
          <div className="bcase-plate">
            <div className="bcase-keys">
              {keys.map((k, i) => (
                <button key={k} type="button" className={put.includes(k) ? 'on' : ''} data-key={k} aria-label={f(T.key, { n: i + 1 })} aria-pressed={put.includes(k)} disabled={busy} onClick={() => press(k)}>
                  <SignMark id={k} />
                  {put.includes(k) && <b>{put.indexOf(k) + 1}</b>}
                </button>
              ))}
            </div>
            <ol className="duo-lamps" aria-hidden>
              {keys.map((k, i) => (
                <li key={k} className={open || put.length > i ? 'on' : ''} />
              ))}
            </ol>
          </div>
        </div>
      </div>
      <button type="button" className="btn btn-ghost btn-sm" data-act="duo-clear" disabled={busy || !put.length} onClick={() => setPut([])}>
        {T.clear}
      </button>
    </div>
  );
}

// ——— La muestra y los reactivos ———

const TINT_HEX: Record<Tint | 'black' | 'done', [string, string]> = {
  yellow: ['#f6dc4e', '#d3a714'],
  blue: ['#5aa3ee', '#2160b8'],
  pink: ['#f79ac4', '#d9508e'],
  brown: ['#a06a3c', '#5f3816'],
  black: ['#2a2723', '#0d0c0b'],
  done: ['#8fe8a8', '#2fae5c'],
};

/** La probeta (también en pequeño, en el manual). */
function Tube({ tint, texture, small }: { tint: keyof typeof TINT_HEX; texture: Texture; small?: boolean }) {
  const [a, b] = TINT_HEX[tint];
  const id = `tb-${tint}-${texture}${small ? '-s' : ''}`;
  const grain = [[33, 171], [40, 175], [48, 177], [56, 176], [64, 173], [37, 180], [45, 184], [53, 185], [61, 181], [50, 169], [42, 167], [58, 168]];
  const foam = [[31, 74, 6], [41, 71, 7], [52, 73, 6.5], [62, 71, 7], [70, 75, 5], [36, 64, 5], [47, 62, 6], [58, 63, 5.5], [67, 65, 4.5]];
  return (
    <svg viewBox="0 0 100 210" className="tube" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" x2="1">
          <stop offset="0" stopColor={b} />
          <stop offset="0.35" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
        <clipPath id={`${id}-c`}>
          <path d="M27 14H73V166a23 23 0 0 1-46 0z" />
        </clipPath>
      </defs>
      <path d="M27 14H73V166a23 23 0 0 1-46 0z" fill="#ffffff14" />
      <g clipPath={`url(#${id}-c)`}>
        <rect className="liq" x="20" y="78" width="60" height="120" fill={`url(#${id})`} opacity={texture === 'clear' ? 0.82 : 1} />
        <ellipse cx="50" cy="78" rx="23" ry="4.5" fill={a} />
        {texture === 'cloudy' &&
          [[38, 100, 17, 9], [62, 114, 18, 10], [42, 130, 19, 10], [60, 148, 18, 10], [44, 166, 18, 9], [58, 92, 13, 7]].map(([x, y, rx, ry], i) => <ellipse key={i} className="cloud" cx={x} cy={y} rx={rx} ry={ry} fill="#fff" opacity="0.38" />)}
        {texture === 'grains' && (
          <>
            <path d="M24 172q26-16 52 0v20H24z" fill="#241a10" opacity="0.75" />
            {grain.map(([x, y], i) => <circle key={i} cx={x} cy={y - 8} r="3.2" fill="#120c06" />)}
          </>
        )}
        {texture === 'foam' && foam.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#fdfdf8" stroke="#c9ccc4" strokeWidth="1" />)}
      </g>
      <path d="M27 14V166a23 23 0 0 0 46 0V14" fill="none" stroke="#dfe9f2" strokeWidth="2.5" opacity="0.85" />
      <rect x="21" y="8" width="58" height="8" rx="4" fill="#e8f0f7" opacity="0.9" />
      <path d="M34 26V160" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.4" />
    </svg>
  );
}

function Reagents({ c, task, miss, busy, open, onTry }: BoxProps) {
  const { f, lang } = useT();
  const T = DUO[lang];
  const { shelf, looks } = reagentsBox(c, task.id, miss);
  const good = duoAnswer(c, task.id, miss).split(',');
  const [put, setPut] = useDraft<string[]>(`duo:${miss}`, []);
  const [pick, setPick] = useState<string | null>(null);
  const [falling, setFalling] = useState(false);
  const n = Math.min(put.length, looks.length - 1);
  const spoilt = put.some((x, i) => x !== good[i]);
  const look: Look = looks[n];
  const lock = busy || falling || spoilt;
  const drop = () => {
    if (!pick || lock) return;
    feedback('tap', 20);
    setFalling(true);
    setTimeout(() => {
      const next = [...put, pick];
      setFalling(false);
      setPick(null);
      setPut(next);
      // Con el frasco equivocado, la muestra se estropea en el acto.
      if (next.length === looks.length || pick !== good[next.length - 1]) void onTry(next.join()).then((sent) => sent || setPut([]));
      else feedback('clue');
    }, 650);
  };
  return (
    <div className="duo-stage">
      <div className="lab-rack" data-drops={put.length}>
        <div className={`lab-tube${falling ? ' falling' : ''}`}>
          <i className="lab-drop" aria-hidden />
          <Tube tint={open ? 'done' : spoilt ? 'black' : look.tint} texture={open ? 'clear' : look.texture} />
          <output className={`lab-temp${look.temp >= HOT ? ' hot' : ''}`}>{look.temp} °C</output>
        </div>
        <ul className="lab-bottles">
          {shelf.map((x) => (
            <li key={x}>
              <button type="button" className={`lab-bottle${pick === x ? ' on' : ''}`} data-bottle={x} aria-label={f(T.bottle, { x })} aria-pressed={pick === x} disabled={lock} onClick={() => (feedback('tap', 8), setPick(x))}>
                <svg viewBox="0 0 60 92" aria-hidden>
                  <path d="M24 4h12l2 16H22z" fill="#1b1512" />
                  <rect x="19" y="18" width="22" height="9" rx="2" fill="#2b211b" />
                  <path d="M20 27h20q0 7 9 12q5 3 5 10v34q0 6-6 6H12q-6 0-6-6V49q0-7 5-10q9-5 9-12z" fill="#7a3d12" />
                  <path d="M13 44q-3 2-3 7v28" stroke="#d98a45" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.7" />
                  <rect x="9" y="50" width="42" height="24" rx="2" fill="#f4ead2" />
                </svg>
                <b>{x}</b>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <p className="duo-step" aria-live="polite">
        {f(T.drops, { n: Math.min(put.length + 1, looks.length), m: looks.length })}
      </p>
      <button type="button" className="btn btn-primary btn-block" data-act="duo-drop" disabled={!pick || lock} onClick={drop}>
        {pick ? `💧 ${f(T.drop, { x: pick })}` : T.pickBottle}
      </button>
    </div>
  );
}

// ——— La caja con alarma ———

const WIRE_HEX: Record<Wire, [string, string]> = { red: ['#e23b3b', '#8b1313'], blue: ['#3b82e2', '#153f86'], yellow: ['#f4cf2e', '#a37c06'], white: ['#f4f4f0', '#a9aaa6'], black: ['#33343a', '#08080a'] };

function WiresCase({ c, task, miss, busy, open, onTry }: BoxProps) {
  const { f, lang } = useT();
  const T = DUO[lang];
  const b = wiresBox(c, task.id, miss);
  const good = duoAnswer(c, task.id, miss).split(',').map(Number);
  const [cut, setCut] = useDraft<number[]>(`duo:${miss}`, []);
  const [pick, setPick] = useState<number | null>(null);
  const hue = (i: number) => T.hue[b.wires[i]][0];
  const wrong = cut.some((x, i) => x !== good[i]);
  const lock = busy || wrong;
  const snip = () => {
    if (pick === null || lock) return;
    const next = [...cut, pick];
    feedback('stamp', 30);
    setCut(next);
    setPick(null);
    if (next.length === good.length || pick !== good[next.length - 1]) void onTry(next.join()).then((sent) => sent || setCut([]));
  };
  const H = 44;
  const W = 270;
  const h = b.wires.length * H;
  // Cada cable cuelga un poco a su manera.
  const sag = (i: number) => [6, -5, 8, 3, -7, 5][i % 6];
  const y = (i: number) => H / 2 + i * H;
  return (
    <div className="duo-stage">
      <div className="abox">
        <div className="abox-head">
          <span className="abox-serial">
            <small>{T.serial}</small>
            <b data-serial>{b.serial}</b>
          </span>
          <span className={`abox-lamp${b.lamp ? ' on' : ''}`} data-lamp={b.lamp ? 'on' : 'off'}>
            <i aria-hidden />
            <small>
              {T.light} {b.lamp ? T.lightOn : T.lightOff}
            </small>
          </span>
        </div>
        <svg className="abox-wires" viewBox={`0 0 ${W} ${h}`} role="group" aria-label={T.title.wires}>
          {b.wires.map((w, i) => {
            const [a, d] = WIRE_HEX[w];
            const gone = cut.includes(i);
            const s = sag(i);
            const path = gone
              ? [`M22 ${y(i)}C60 ${y(i)} 85 ${y(i) + s} 110 ${y(i) + 9}`, `M${W - 22} ${y(i)}C205 ${y(i)} 180 ${y(i) + s} 156 ${y(i) + 8}`]
              : [`M22 ${y(i)}C95 ${y(i) + s * 2} 175 ${y(i) + s * 2} ${W - 22} ${y(i)}`];
            const choose = () => !lock && !gone && (feedback('tap', 8), setPick(i));
            return (
              <g
                key={i}
                className={`abox-wire${pick === i ? ' on' : ''}${gone ? ' cut' : ''}`}
                data-wire={i}
                data-hue={w}
                role="button"
                tabIndex={lock || gone ? -1 : 0}
                aria-disabled={lock || gone}
                aria-pressed={pick === i}
                aria-label={f(T.wire, { n: i + 1, hue: hue(i) })}
                onClick={choose}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), choose())}
              >
                <rect x="0" y={i * H} width={W} height={H} fill="transparent" />
                {path.map((p, k) => (
                  <g key={k}>
                    <path d={p} stroke="#0009" strokeWidth="12" transform="translate(0 3)" />
                    <path className="halo" d={p} />
                    <path d={p} stroke={d} strokeWidth="11" />
                    <path d={p} stroke={a} strokeWidth="7" />
                    <path d={p} stroke="#fff" strokeWidth="1.6" opacity="0.5" transform="translate(0 -2.2)" />
                  </g>
                ))}
                {gone && (
                  <g stroke="#d98b4a" strokeWidth="2">
                    <path d={`M110 ${y(i) + 9}l8 -1M110 ${y(i) + 10}l7 4M156 ${y(i) + 8}l-8 -2M156 ${y(i) + 9}l-7 4`} />
                  </g>
                )}
                {[14, W - 14].map((x) => (
                  <g key={x}>
                    <rect x={x - 11} y={y(i) - 11} width="22" height="22" rx="3" fill="#b9bfc6" stroke="#5d646c" />
                    <circle cx={x} cy={y(i)} r="6.5" fill="#e2e6ea" stroke="#6d747c" />
                    <path d={`M${x - 4} ${y(i) - 3}l8 6`} stroke="#4d545b" strokeWidth="2" />
                  </g>
                ))}
                {pick === i && (
                  <text x={W / 2} y={y(i) + sag(i) + 8} textAnchor="middle" fontSize="24" aria-hidden>
                    ✂️
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        {open && <div className="abox-door" aria-hidden />}
      </div>
      <button type="button" className="btn btn-primary btn-block" data-act="duo-cut" disabled={pick === null || lock} onClick={snip}>
        {pick === null ? T.pickWire : `✂️ ${f(T.cut, { n: pick + 1, hue: hue(pick) })}`}
      </button>
    </div>
  );
}

// ——— El manual ———

const fill = (t: string, w: Wire | undefined, T: DuoText) => (w ? t.replace('{p}', T.hue[w][0]).replace('{a}', T.hue[w][1]).replace('{d}', T.hue[w][2]) : t);
export const condText = (q: Cond, T: DuoText) => fill(T.cond[q.t], 'w' in q ? q.w : undefined, T);
export const cutText = (x: Cut, T: DuoText) => ('w' in x ? fill(T.cutHue, x.w, T) : T.cutN[x.n]);

export function DuoManual({ c, kind }: { c: Case; kind: DuoKind }) {
  const { f, lang } = useT();
  const T = DUO[lang];
  return (
    <section className={`duo-manual dm-${kind}`} data-manual={kind} aria-label={T.manual}>
      <h4>
        <span>{T.manual}</span> {T.title[kind]}
      </h4>
      <p>{T.how[kind]}</p>
      {kind === 'signs' && (
        <div className="dm-cols">
          {signsManual(c).columns.map((col, i) => (
            <ol key={i} aria-label={f(T.column, { n: i + 1 })}>
              {col.map((k) => (
                <li key={k}>
                  <SignMark id={k} />
                </li>
              ))}
            </ol>
          ))}
        </div>
      )}
      {kind === 'reagents' && <ReagentsPage c={c} />}
      {kind === 'wires' && <WiresPage c={c} />}
    </section>
  );
}

function ReagentsPage({ c }: { c: Case }) {
  const { f, lang } = useT();
  const T = DUO[lang];
  const m = reagentsManual(c);
  return (
    <>
      <table className="dm-table">
        <thead>
          <tr>
            <td />
            {m.textures.map((x) => (
              <th key={x} scope="col">
                <Tube tint="blue" texture={x} small />
                {T.texture[x]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {TINTS.map((t) => (
            <tr key={t} data-tint={t}>
              <th scope="row">
                <i style={{ background: `linear-gradient(${TINT_HEX[t][0]}, ${TINT_HEX[t][1]})` }} aria-hidden />
                {T.tint[t]}
              </th>
              {m.table[t].map((b, i) => (
                <td key={i}>{b}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {m.hot && <p className="dm-note">🌡️ {f(T.hot, { t: HOT, list: [...m.bottles, m.bottles[0]].join(' → ') })}</p>}
    </>
  );
}

function WiresPage({ c }: { c: Case }) {
  const { lang } = useT();
  const T = DUO[lang];
  const m = wiresManual(c);
  return (
    <>
      <ol className="dm-rules">
        {m.rules.map((r, i) => (
          <li key={i}>
            <p>{r.when.length ? r.when.map((q, k) => <span key={k}>{k > 0 ? <><em>{T.and}</em> {condText(q, T).replace(/^./, (x) => x.toLowerCase())}</> : condText(q, T)}</span>) : <span>{T.other}</span>}</p>
            <b>✂ {cutText(r.cut, T)}</b>
          </li>
        ))}
      </ol>
      {m.cuts > 1 && <p className="dm-note">{T.again}</p>}
    </>
  );
}
