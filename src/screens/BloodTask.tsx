// Manchas de sangre (fases 15 y 69), sin cuentas ni tablas: la sangre cuenta cómo pasó.
//  1. El anillo: se estira hasta que abraza cada mancha (sin la cola). Cuanto más alargada, más de lado llegó la gota, y
//     su hilo sale hacia atrás en la sala con esa inclinación.
//  2. El maniquí: se pone donde se cruzan los hilos y se prueba de pie, sentado o tumbado, hasta que los hilos le llegan
//     a la herida. En automático se coloca solo y la app cuenta los hilos que llegan.
//  3. La pared: se repasa con el dedo cada línea de gotas que lanzó el arma al echarla atrás. El primer golpe no deja línea.
import { Suspense, lazy, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent } from 'react';
import { REACH, bloodLayout, convergence, impactAngle, stringGap, type BloodLayout, type Stain } from '../game/blood';
import { WALL_T } from '../game/roomLayout';
import type { BloodTask, Posture } from '../game/types';
import { useT } from '../i18n';
import { BLOODX } from '../i18n/bloodx';
import { useDraft } from '../lib/draft';
import { svgPoint } from '../lib/svgPoint';
import { Loading, feedback, toast } from '../ui/Kit';
import { Room3, mannequin, woundHeight, type Cam, type Pose } from '../ui/Room3';
const DioramaView = lazy(() => import('../ar/DioramaView'));

const DEG = Math.PI / 180;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const parseNum = (v: string) => parseFloat(v.replace(',', '.').replace(/[^\d.-]/g, ''));
const bad = (msg: string) => (feedback('error', [60, 30, 60]), toast(msg, 'bad'));

/** Hasta dónde se acepta el maniquí respecto al cruce de los hilos (m). */
const NEAR = 0.32;

export function BloodExam({ task, solved, onSubmit }: { task: BloodTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f, lang } = useT();
  const X = BLOODX[lang];
  const lay = useMemo(() => bloodLayout(task.room, task.blood), [task]);
  const conv = useMemo(() => convergence(lay.stains), [lay]);
  const manual = task.blood.calc === 'manual' && !solved;
  const cast = task.blood.castoff > 0;
  const wound = task.blood.wound;
  const nums = lay.stains.map((st) => st.n);
  const [ansPosture, ansBlows] = task.answer.split('-');
  // El maniquí espera a un lado del cruce, hacia el centro de la sala, y la cámara se acerca si los hilos son cortos.
  const start = useMemo(() => {
    const d = Math.hypot(conv.x, conv.z) || 1;
    const lim = lay.room.half - 0.4;
    const k = d > 0.25 ? 1 : -1;
    return { x: clamp(conv.x - (conv.x / d) * 1.15 * k, -lim, lim), z: clamp(conv.z - (conv.z / d) * 1.15 * k, -lim, lim) };
  }, [lay, conv]);
  const focus = useMemo(() => ({ ...conv, zoom: clamp(0.45 + Math.max(...lay.stains.map((st) => Math.hypot(st.x - conv.x, st.z - conv.z))) * 0.42, 0.7, 1) }), [lay, conv]);

  const [done, setDone] = useDraft<number[]>('rings', solved ? nums : [], !solved);
  const [live, setLive] = useState<number | null>(null);
  const [man, setMan] = useDraft<{ x: number; z: number }>('man', manual ? start : conv, !solved);
  const [posture, setPosture] = useDraft<Posture | null>('pose', solved ? (ansPosture as Posture) : null, !solved);
  const [placed, setPlaced] = useDraft<boolean>('placed', solved, !solved);
  const [lines, setLines] = useDraft<number[]>('lines', solved ? lay.castoff.trails.map((_, i) => i) : [], !solved);
  const [blows, setBlows] = useDraft<number | null>('hits', solved && ansBlows ? Number(ansBlows) : null, !solved);
  const [show3d, setShow3d] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);

  const cur = lay.stains.find((st) => !done.includes(st.n));
  const strung = !cur;
  const alphaOf = (st: Stain) => impactAngle(st.w, st.l);
  const h = posture ? woundHeight(posture as Pose, wound) : 0;
  // Un hilo «llega» si pasa cerca de la herida del maniquí.
  const reaches = (st: Stain) => !!posture && stringGap(st, { x: man.x, y: h, z: man.z }) < REACH;
  const hits = lay.stains.filter(reaches).length;
  const near = Math.hypot(man.x - conv.x, man.z - conv.z) <= NEAR;

  const submit = async () => {
    if (!posture || (cast && !blows)) return;
    setBusy(true);
    const ok = await onSubmit(cast ? `${posture}-${blows}` : posture);
    setBusy(false);
    if (!ok) {
      setShake(true);
      setTimeout(() => setShake(false), 500);
    }
  };
  const confirmPose = () => {
    if (!near) return bad(X.notCross);
    if (!cast) return submit();
    feedback('success', 20);
    setPlaced(true);
  };

  /** El hilo de una mancha, con la inclinación que dice su forma (en la que se está midiendo, la del anillo). */
  const string = (cam: Cam, st: Stain, alpha: number, on: boolean) => {
    const d = Math.hypot(st.x - conv.x, st.z - conv.z);
    const len = Math.min(d + 0.3, 2.35 / Math.tan(alpha * DEG));
    const q = cam.p(st.x - Math.cos(st.dir) * len, len * Math.tan(alpha * DEG), st.z - Math.sin(st.dir) * len);
    const p = cam.p(st.x, 0.01, st.z);
    const good = on && !manual && reaches(st);
    return <line key={`s${st.n}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} className={`r3-string ${on ? '' : 'live'} ${good ? 'good' : ''}`} data-string={on ? st.n : undefined} />;
  };

  const headDir = Math.atan2(lay.room.head.z - lay.room.feet.z, lay.room.head.x - lay.room.feet.x);
  const inner = lay.room.half - WALL_T;

  return (
    <div className={`bpa gore ${shake ? 'shake' : ''}`} data-strung={done.length} data-near={near ? 1 : 0}>
      <p className="lock-prompt">{task.prompt}</p>

      {cur && (
        <>
          <p className="bug-say">
            {X.ring} <b className="nowrap">{f(X.count, { n: done.length + 1, m: nums.length })}</b>
          </p>
          <Ring
            key={cur.n}
            st={cur}
            floor={task.room.palette[0]}
            tol={manual ? 3.5 : 5}
            onAngle={setLive}
            onDone={() => {
              feedback('success', 20);
              setLive(null);
              setDone([...done, cur.n]);
            }}
          />
        </>
      )}
      {strung && !placed && <p className="bug-say">{manual ? X.place : X.try}</p>}

      <Room3
        spec={task.room}
        layout={lay.room}
        focus={focus}
        label={X.room}
        data-pose={posture ?? ''}
        data-man={`${man.x.toFixed(3)},${man.z.toFixed(3)}`}
        grab={strung && manual && !placed ? { y: h, at: man, onMove: setMan, onEnd: () => feedback('tap', 8) } : undefined}
        under={(cam) => (
          <>
            <g className="r3-spatter">
              {lay.spatter.map((p, i) => {
                const q = cam.p(p.x, 0, p.z);
                return <ellipse key={i} cx={q.x} cy={q.y} rx={(p.r * q.s) / 260} ry={(p.r * q.s) / 460} />;
              })}
            </g>
            {/* Las líneas de gotas de la pared, si se ve por dentro */}
            {lay.castoff.trails.flatMap((t, k) =>
              t.map((d, i) => {
                const w = lay.castoff.wall;
                const at: [number, number, number] = w === 'back' ? [d.u, d.v, -inner] : w === 'left' ? [-inner, d.v, -d.u] : [inner, d.v, d.u];
                const q = cam.p(...at);
                const mid = cam.p(0, d.v, 0);
                return q.z > mid.z - 0.2 ? <circle key={`${k}-${i}`} cx={q.x} cy={q.y} r={Math.max(0.9, d.w * 0.45)} className="r3-drop" /> : null;
              }),
            )}
            {lay.stains.map((st) => {
              // La mancha, dibujada grande sobre el suelo, con la cola hacia donde iba la gota.
              const L = 0.075;
              const W = L * (st.w / st.l);
              const c = Math.cos(st.dir);
              const n = Math.sin(st.dir);
              const at = (u: number, v: number) => cam.p(st.x + u * c - v * n, 0, st.z + u * n + v * c);
              const ring = Array.from({ length: 16 }, (_, i) => at(Math.cos((i / 8) * Math.PI) * L, Math.sin((i / 8) * Math.PI) * W));
              const tip = at(L * 2.1, 0);
              const a = at(L * 0.7, W * 0.6);
              const b = at(L * 0.7, -W * 0.6);
              return (
                <g key={st.n} className="r3-stain">
                  <polygon points={`${a.x},${a.y} ${tip.x},${tip.y} ${b.x},${b.y}`} />
                  <polygon points={ring.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')} />
                </g>
              );
            })}
          </>
        )}
        solids={(cam) =>
          strung && posture
            ? mannequin(cam, { pose: posture as Pose, wound, x: man.x, z: man.z, dir: headDir }).map((x, i) => (manual && !placed ? { ...x, el: <g key={`g${i}`} data-grab="">{x.el}</g> } : x))
            : []
        }
        over={(cam) => (
          <>
            {lay.stains.filter((st) => done.includes(st.n)).map((st) => string(cam, st, alphaOf(st), true))}
            {cur && live !== null && string(cam, cur, live, false)}
            {lay.stains.map((st) => {
              // La chapa, por fuera de la mancha, para no tapar el cruce
              const p = cam.p(st.x + Math.cos(st.dir) * 0.24, 0, st.z + Math.sin(st.dir) * 0.24);
              const on = done.includes(st.n);
              return (
                <g key={st.n} className={`r3-tag ${on ? 'on' : ''} ${cur?.n === st.n ? 'cur' : ''}`} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`}>
                  <circle r="8" />
                  <text y="4">{st.n}</text>
                </g>
              );
            })}
            {strung && !posture && manual && (
              <g data-grab="" className="r3-spot" transform={`translate(${cam.p(man.x, 0, man.z).x} ${cam.p(man.x, 0, man.z).y})`}>
                <ellipse rx="22" ry="12" />
                <path d="M-9,0 h18 M0,-5 v10" />
              </g>
            )}
          </>
        )}
      />

      {strung && (
        <>
          <fieldset className="gore-poses" data-q="posture" disabled={solved || placed}>
            <legend>{s.bpa.postureQ}</legend>
            {task.options.map((o) => (
              <button key={o.id} type="button" data-opt={o.id} className={posture === o.id ? 'on' : ''} aria-pressed={posture === o.id} onClick={() => (feedback('tap', 8), setPosture(o.id as Posture))}>
                <PoseIcon pose={o.id as Posture} />
                <span>{o.label}</span>
              </button>
            ))}
          </fieldset>
          {posture && !manual && (
            <p className={`gore-hits ${hits === nums.length ? 'all' : ''}`} role="status" data-hits={hits}>
              🧵 {f(X.hits, { n: hits, m: nums.length })}
            </p>
          )}
          {!placed && !solved && (
            <button className="btn btn-primary btn-block" data-act="pose-ok" disabled={!posture || busy} onClick={confirmPose}>
              {cast ? X.poseOk : `✍️ ${s.bpa.submit}`}
            </button>
          )}
        </>
      )}

      {placed && cast && (
        <section className="bug-part">
          <p className="bug-say">{X.trace}</p>
          <CastoffWall lay={lay} color={task.room.palette[1]} label={s.bpa.wall} found={lines} onFound={solved ? undefined : (i) => (feedback('stamp', 16), setLines((l) => (l.includes(i) ? l : [...l, i])))} />
          <p className="gore-hits all" role="status">
            🩸 {f(X.found, { n: lines.length })}
          </p>
          {/* En automático la app avisa cuando están todas; en manual hay que decidirlo. */}
          {(lines.length >= lay.castoff.trails.length || (manual && lines.length > 0)) && (
            <>
              <p className="bug-say">{manual ? X.dirty : X.first}</p>
              <fieldset className="gore-blows" data-q="blows" disabled={solved}>
                <legend>{s.bpa.blowsQ}</legend>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <button key={n} type="button" data-opt={n} className={blows === n ? 'on' : ''} aria-pressed={blows === n} onClick={() => (feedback('tap', 8), setBlows(n))}>
                    {n}
                  </button>
                ))}
              </fieldset>
              {!solved && (
                <button className="btn btn-primary btn-block" data-act="check" disabled={busy || !blows} onClick={submit}>
                  ✍️ {s.bpa.submit}
                </button>
              )}
              {!solved && (
                <button type="button" className="btn btn-ghost btn-block" data-act="pose-back" onClick={() => setPlaced(false)}>
                  ↩ {X.back}
                </button>
              )}
            </>
          )}
        </section>
      )}

      {strung && (
        <>
          <button className="btn btn-ghost btn-block" data-act="bpa-3d" onClick={() => setShow3d((v) => !v)}>
            🧵 {s.bpa.view3d}
          </button>
          {show3d && (
            <Suspense fallback={<Loading />}>
              <DioramaView spec={task.room} blood={task.blood} real arLabel={s.play.arRealBtn} alt={task.title} />
              <p className="muted small center">{f(s.play.realHint, { m: 4 })}</p>
            </Suspense>
          )}
        </>
      )}
    </div>
  );
}

function PoseIcon({ pose }: { pose: Posture }) {
  return (
    <svg viewBox="0 0 60 56" aria-hidden="true">
      <line x1="4" y1="53" x2="56" y2="53" className="ground" />
      {pose === 'standing' && (
        <>
          <circle cx="30" cy="9" r="6" />
          <path d="M30,17 V34 M30,34 L25,51 M30,34 L35,51 M30,20 L23,33 M30,20 L37,33" />
        </>
      )}
      {pose === 'low' && (
        <>
          <circle cx="26" cy="20" r="6" />
          <path d="M26,28 V42 M26,42 L41,43 L31,50 H20 M26,31 L36,39" />
        </>
      )}
      {pose === 'floor' && (
        <>
          <circle cx="11" cy="46" r="6" />
          <path d="M19,47 H36 L54,49 M22,47 L31,40" />
        </>
      )}
    </svg>
  );
}

// ---------------------------------------------------------------- Piezas compartidas

export function Question({
  q,
  options,
  value,
  disabled,
  name,
  onPick,
}: {
  q: string;
  options: { id: string; label: string }[];
  value: string | null;
  disabled: boolean;
  name: string;
  onPick: (id: string) => void;
}) {
  return (
    <fieldset className="bpa-q" data-q={name}>
      <legend>{q}</legend>
      <div className="bpa-opts">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            className={`btn btn-ghost ${value === o.id ? 'picked' : ''}`}
            aria-pressed={value === o.id}
            disabled={disabled}
            data-opt={o.id}
            onClick={() => onPick(o.id)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Casilla numérica que se comprueba al pulsar: si la cuenta está bien, queda fijada. */
export function NumInput({
  id,
  label,
  unit,
  value,
  check,
  bad,
  okLabel,
  format,
  onOk,
}: {
  id: string;
  label: string;
  unit: string;
  value: number | undefined;
  check: (v: number) => boolean;
  bad: string;
  okLabel: string;
  format: (v: number) => string;
  onOk: (v: number) => void;
}) {
  const [text, setText] = useState('');
  if (value !== undefined)
    return (
      <span className="bpa-ok" data-input={id}>
        ✓ {format(value)}
        {unit === '°' ? '°' : ` ${unit}`}
      </span>
    );
  const test = () => {
    const v = parseNum(text);
    if (Number.isFinite(v) && check(v)) {
      feedback('success', 15);
      onOk(v);
    } else {
      feedback('error', [60, 30, 60]);
      toast(bad, 'bad');
    }
  };
  return (
    <span className="bpa-in">
      <input
        inputMode="decimal"
        aria-label={label}
        data-input={id}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && test()}
      />
      <button type="button" className="btn btn-sm" data-act={`ok-${id}`} aria-label={`${okLabel} ${label}`} onClick={test}>
        ✓
      </button>
    </span>
  );
}

// ---------------------------------------------------------------- Calculadora pericial

function evaluate(expr: string): number {
  // Solo números y + − × ÷, con prioridad de × y ÷.
  const tokens = expr.match(/\d*\.?\d+(?:e[-+]?\d+)?|[+\-×÷]/g) ?? [];
  const vals: number[] = [];
  const ops: string[] = [];
  let neg = false;
  let expectNum = true;
  for (const t of tokens) {
    if (expectNum) {
      if (t === '-' || t === '−') {
        neg = !neg;
        continue;
      }
      const v = parseFloat(t) * (neg ? -1 : 1);
      neg = false;
      const op = ops[ops.length - 1];
      if (op === '×' || op === '÷') {
        ops.pop();
        const a = vals.pop()!;
        vals.push(op === '×' ? a * v : a / v);
      } else vals.push(v);
      expectNum = false;
    } else {
      ops.push(t === '−' ? '-' : t);
      expectNum = true;
    }
  }
  let acc = vals[0] ?? 0;
  let k = 1;
  for (const op of ops) {
    if (op === '+') acc += vals[k++] ?? 0;
    else if (op === '-') acc -= vals[k++] ?? 0;
  }
  return acc;
}

export function Calculator({ title }: { title: string }) {
  const { lang } = useT();
  const [expr, setExpr] = useState('');
  const [out, setOut] = useState<string | null>(null);
  const dec = (0.5).toLocaleString(lang).charAt(1);
  const show = (v: number) => (Number.isFinite(v) ? String(Math.round(v * 1e4) / 1e4) : 'Error');
  const press = (k: string) => {
    feedback('tap', 5);
    if (k === 'C') {
      setExpr('');
      setOut(null);
      return;
    }
    if (k === '⌫') {
      setExpr((e) => e.slice(0, -1));
      setOut(null);
      return;
    }
    const cur = out !== null ? out : expr;
    if (k === '=') {
      const v = show(evaluate(cur));
      setOut(v);
      setExpr(v);
      return;
    }
    if (k === 'sin⁻¹' || k === 'tan') {
      const x = evaluate(cur);
      const v = k === 'tan' ? Math.tan(x * DEG) : Math.asin(x) / DEG;
      const sv = show(v);
      setOut(sv);
      setExpr(sv);
      return;
    }
    setOut(null);
    setExpr((e) => (out !== null && /[\d.]/.test(k) ? k : e + k));
  };
  const keys = ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', '=', '+', 'C', '⌫', 'sin⁻¹', 'tan'];
  const display = (out ?? expr).replace(/\./g, dec) || '0';
  return (
    <div className="calc" role="group" aria-label={title}>
      <div className="calc-head">
        🧮 {title} <span className="muted small">(°)</span>
      </div>
      <output className="calc-display" data-calc-display>
        {display}
      </output>
      <div className="calc-keys">
        {keys.map((k) => (
          <button key={k} type="button" className={`calc-key ${/[÷×−+=]/.test(k) ? 'op' : ''} ${k.length > 2 ? 'fn' : ''}`} data-key={k} onClick={() => press(k === '−' ? '-' : k)}>
            {k === '.' ? dec : k}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Contorno de la mancha (mm): elipse con el borde algo festoneado, cola hacia +x y gotitas satélite. */
export function stainShape(st: Stain, cx: number, cy: number) {
  const rx = st.l / 2;
  const ry = st.w / 2;
  let seed = st.seed;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const ph = rnd() * 6;
  const pts: string[] = [];
  for (let i = 0; i < 96; i++) {
    const t = (i / 96) * Math.PI * 2;
    const k = 1 + 0.012 * Math.sin(11 * t + ph) + 0.006 * Math.sin(23 * t + ph * 2);
    pts.push(`${(cx + Math.cos(t) * rx * k).toFixed(3)},${(cy + Math.sin(t) * ry * k).toFixed(3)}`);
  }
  const x0 = cx + rx * 0.86;
  const hw = ry * 0.5;
  const tip = cx + rx + st.tail;
  const tail = `M${x0},${cy - hw} Q${cx + rx + st.tail * 0.35},${cy - hw * 0.35} ${tip},${cy + (rnd() - 0.5) * 0.2} Q${cx + rx + st.tail * 0.35},${cy + hw * 0.35} ${x0},${cy + hw} Z`;
  const sats = Array.from({ length: 2 + Math.floor(rnd() * 3) }, () => ({
    x: tip + 0.4 + rnd() * st.tail * 0.6,
    y: cy + (rnd() - 0.5) * st.w * 0.6,
    r: 0.12 + rnd() * 0.22,
  }));
  return { body: `M${pts.join(' L')} Z`, tail, sats };
}

// ---------------------------------------------------------------- 1. El anillo sobre la mancha

/** Encuadre de la foto (mm): sitio de sobra por detrás de la mancha para estirar el anillo, y por delante para la cola. */
function photoGeom(st: Stain) {
  const pad = 3.4 + st.l * 0.4;
  const W = Math.max(20, pad + st.l + st.tail * 1.6 + 2);
  const H = Math.max(st.w * 2 + 5, W * 0.6);
  return { W, H, cx: Math.max(W * 0.42, pad + st.l / 2), cy: H / 2 };
}

/**
 * Foto de la mancha con un anillo que solo cambia de forma (su área va con el alto de la mancha): al estirarlo se
 * alarga. Cuando la forma casa dentro de la tolerancia, se cierra solo.
 */
function Ring({ st, floor, tol, onAngle, onDone }: { st: Stain; floor: string; tol: number; onAngle: (a: number) => void; onDone: () => void }) {
  const { s, f, lang } = useT();
  const X = BLOODX[lang];
  const { W, H, cx, cy } = photoGeom(st);
  const shape = useMemo(() => stainShape(st, cx, cy), [st, cx, cy]);
  const goal = impactAngle(st.w, st.l);
  // En las muy alargadas, un grado cambia mucho el largo: se afina en proporción.
  const near = Math.min(tol, goal * 0.12);
  const [angle, setAngle] = useState(goal > 60 ? 28 : 80);
  const [ok, setOk] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const live = useRef(angle);
  const fid = `rg${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  const right = cx + st.l / 2;
  const left = right - st.w / Math.sin(angle * DEG);
  const L = right - left;

  const put = (a: number) => {
    if (ok) return;
    // Que el tirador no se salga de la foto
    const v = clamp(a, Math.asin(st.w / (right - W * 0.075)) / DEG, 88);
    live.current = v;
    setAngle(v);
    onAngle(v);
  };
  const check = () => {
    if (ok) return;
    if (Math.abs(live.current - goal) <= near) {
      setOk(true);
      live.current = goal;
      setAngle(goal);
      onAngle(goal);
      feedback('stamp', 16);
      setTimeout(onDone, 700);
    }
  };
  // El anillo se queda pegado a la punta de la mancha y crece hacia atrás: se arrastra su borde izquierdo.
  const at = (e: RPointerEvent) => {
    const { x } = svgPoint(svg.current!, e);
    put(Math.asin(clamp(st.w / Math.max(st.w, right - x), 0, 1)) / DEG);
  };
  const drag = useRef(false);
  const key = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : 0;
    if (!d) return;
    e.preventDefault();
    put(live.current + d * 2);
  };
  const diff = angle - goal;
  return (
    <div className={`gore-ring ${ok ? 'ok' : ''}`} data-ring={st.n} data-ok={ok ? 1 : 0} data-goal={goal.toFixed(2)} data-geom={`${W},${right},${st.w}`}>
      <svg
        ref={svg}
        viewBox={`0 0 ${W.toFixed(2)} ${H.toFixed(2)}`}
        role="slider"
        tabIndex={0}
        aria-label={f(s.bpa.stain, { n: st.n })}
        aria-valuemin={12}
        aria-valuemax={88}
        aria-valuenow={Math.round(angle)}
        aria-valuetext={X.lean[angle > 62 ? 0 : angle > 34 ? 1 : 2]}
        onPointerDown={(e) => {
          e.preventDefault();
          drag.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          at(e);
        }}
        onPointerMove={(e) => drag.current && at(e)}
        onPointerUp={() => ((drag.current = false), check())}
        onPointerCancel={() => (drag.current = false)}
        onKeyDown={key}
        onKeyUp={check}
      >
        <defs>
          <radialGradient id={`${fid}-sg`} cx="42%" cy="46%" r="62%">
            <stop offset="0%" stopColor="#8c1621" />
            <stop offset="55%" stopColor="#690c15" />
            <stop offset="86%" stopColor="#4a070d" />
            <stop offset="100%" stopColor="#2c0307" />
          </radialGradient>
          <filter id={`${fid}-surf`} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="3" seed={st.seed % 97} result="n" />
            <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.25  0 0 0 0 0.2  0 0 0 0 0.14  0.42 0 0 0 -0.14" />
          </filter>
          <radialGradient id={`${fid}-lit`} cx="28%" cy="22%" r="95%">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.22" />
            <stop offset="45%" stopColor="#fff" stopOpacity="0" />
            <stop offset="100%" stopColor="#3a2a18" stopOpacity="0.4" />
          </radialGradient>
        </defs>
        <rect width={W} height={H} fill="#e3dccd" />
        <rect width={W} height={H} fill={floor} opacity={0.08} />
        <rect width={W} height={H} filter={`url(#${fid}-surf)`} />
        <g fill={`url(#${fid}-sg)`} stroke="#2c0307" strokeWidth={0.08}>
          <path d={shape.tail} />
          <path d={shape.body} />
          {shape.sats.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={p.r} />
          ))}
        </g>
        <ellipse cx={cx - st.l * 0.1} cy={cy - st.w * 0.16} rx={st.l * 0.24} ry={st.w * 0.12} fill="#fff" opacity="0.13" />
        <rect width={W} height={H} fill={`url(#${fid}-lit)`} />
        <ellipse className="hoop-back" cx={left + L / 2} cy={cy} rx={L / 2} ry={st.w / 2} />
        <ellipse className="hoop" cx={left + L / 2} cy={cy} rx={L / 2} ry={st.w / 2} />
        {!ok && (
          <g className="hoop-grip" transform={`translate(${left} ${cy}) scale(${W / 100})`}>
            <circle r="6.5" />
            <path d="M-1.6,-2.6 L-4,0 L-1.6,2.6 M1.6,-2.6 L4,0 L1.6,2.6" />
          </g>
        )}
      </svg>
      <div className="gore-lean">
        <Lean angle={angle} />
        <b role="status">{ok ? X.fits : Math.abs(diff) <= near ? X.letGo : diff > 0 ? X.longer : X.shorter}</b>
      </div>
    </div>
  );
}

/** Dibujito: cómo cayó la gota (de arriba, de lado o casi rasando), con su manchita debajo. */
function Lean({ angle }: { angle: number }) {
  const a = angle * DEG;
  const p = { x: 62 - Math.cos(a) * 40, y: 44 - Math.sin(a) * 38 };
  return (
    <svg viewBox="0 0 92 54" aria-hidden="true">
      <line x1="2" y1="46" x2="90" y2="46" className="ground" />
      <line x1={p.x} y1={p.y} x2="62" y2="44" className="fall" />
      <ellipse cx="62" cy="46" rx={3 / Math.sin(a) + 1} ry="2.4" className="blot" />
      <path transform={`translate(${p.x} ${p.y}) rotate(${angle - 90})`} d="M0,-7 C4,-1 4.6,1 4.6,3 A4.6,4.6 0 0 1 -4.6,3 C-4.6,1 -4,-1 0,-7 Z" className="blot" />
    </svg>
  );
}

// ---------------------------------------------------------------- Planta con los hilos (figura de la Academia)

export function PlanView({
  lay,
  conv,
  strung,
  convOk,
  solved,
  fmt,
  onString,
  onFix,
  labels,
}: {
  lay: BloodLayout;
  conv: { x: number; z: number };
  strung: number[];
  convOk: boolean;
  solved: boolean;
  fmt: (d: number) => string;
  onString: (n: number) => void;
  onFix: (p: { x: number; z: number }) => void;
  labels: { fix: string; left: string; plan: string };
}) {
  const L = lay.room;
  const h = L.half;
  const [ring, setRing] = useState<{ x: number; z: number }>({ x: 0, z: h * 0.55 });
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const allStrung = lay.stains.every((st) => strung.includes(st.n));
  const canRing = allStrung && !convOk && !solved;
  const at = convOk ? conv : ring;
  const toRoom = (e: RPointerEvent) => {
    const p = svgPoint(svgRef.current!, e);
    return { x: Math.max(-h, Math.min(h, p.x)), z: Math.max(-h, Math.min(h, p.y)) };
  };
  const head = L.head;
  const feet = L.feet;
  const ang = Math.atan2(feet.z - head.z, feet.x - head.x);
  const len = Math.hypot(feet.x - head.x, feet.z - head.z);
  const fid = `pv${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  return (
    <>
      <svg
        ref={svgRef}
        className="bpa-plan"
        viewBox={`${-h} ${-h} ${2 * h} ${2 * h}`}
        role="group"
        aria-label={labels.plan}
        data-ring={`${at.x.toFixed(3)},${at.z.toFixed(3)}`}
        onPointerDown={(e) => {
          if (!canRing) return;
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          setRing(toRoom(e));
        }}
        onPointerMove={(e) => dragging.current && setRing(toRoom(e))}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
      >
        <defs>
          {/* Croquis de la escena: muebles rayados con sombra, suelo con grano de papel */}
          <pattern id={`${fid}-hatch`} width={0.07} height={0.07} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1={0} y1={0} x2={0} y2={0.07} stroke="#4a3d2c" strokeWidth={0.008} opacity={0.45} />
          </pattern>
          <filter id={`${fid}-shadow`} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx={0.03} dy={0.04} stdDeviation={0.025} floodColor="#000" floodOpacity={0.35} />
          </filter>
          <filter id={`${fid}-paper`} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="22" numOctaves="3" seed={5} result="n" />
            <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.2  0 0 0 0 0.16  0 0 0 0 0.1  0.22 0 0 0 -0.08" />
          </filter>
        </defs>
        <rect x={-h} y={-h} width={2 * h} height={2 * h} className="plan-floor" />
        <rect x={-h} y={-h} width={2 * h} height={2 * h} filter={`url(#${fid}-paper)`} pointerEvents="none" />
        {/* Rejilla de 50 cm */}
        {Array.from({ length: Math.floor((2 * h) / 0.5) + 1 }, (_, i) => -h + i * 0.5).map((v) => (
          <g key={v} className="plan-grid">
            <line x1={v} x2={v} y1={-h} y2={h} />
            <line y1={v} y2={v} x1={-h} x2={h} />
          </g>
        ))}
        <rect x={-h} y={-h} width={2 * h} height={0.1} className="plan-wall" />
        <rect x={-h} y={-h} width={0.1} height={2 * h} className="plan-wall" />
        {L.props.map((p, i) => (
          <g key={i} pointerEvents="none">
            <rect x={p.rect[0]} y={p.rect[2]} width={p.rect[1] - p.rect[0]} height={p.rect[3] - p.rect[2]} className="plan-prop" rx={0.04} filter={`url(#${fid}-shadow)`} />
            <rect x={p.rect[0]} y={p.rect[2]} width={p.rect[1] - p.rect[0]} height={p.rect[3] - p.rect[2]} fill={`url(#${fid}-hatch)`} rx={0.04} />
          </g>
        ))}
        {/* El cadáver en el croquis */}
        <g className="plan-body" transform={`translate(${head.x} ${head.z}) rotate(${(ang * 180) / Math.PI})`}>
          <circle cx={-0.02} cy={0} r={0.13} />
          <rect x={0.12} y={-0.2} width={len - 0.12} height={0.4} rx={0.18} />
        </g>
        {/* Hilos */}
        {lay.stains
          .filter((st) => strung.includes(st.n))
          .map((st) => {
            const bx = Math.cos(st.dir + Math.PI);
            const bz = Math.sin(st.dir + Math.PI);
            const far = convOk ? Math.hypot(st.x - conv.x, st.z - conv.z) : 4;
            return (
              <g key={`s${st.n}`}>
                <line className="plan-string" x1={st.x} y1={st.z} x2={st.x + bx * far} y2={st.z + bz * far} />
                {convOk && <circle className="plan-pin" cx={st.x + bx * far} cy={st.z + bz * far} r={0.018} />}
                {convOk && (
                  <text className="plan-dist" x={st.x + bx * far * 0.5} y={st.z + bz * far * 0.5 - 0.05}>
                    {fmt(far)}
                  </text>
                )}
              </g>
            );
          })}
        {/* Manchas (dibujadas grandes; la cola apunta hacia donde iba la gota) */}
        {lay.stains.map((st) => (
          <g
            key={st.n}
            className={`plan-stain ${strung.includes(st.n) ? 'strung' : ''}`}
            data-plan-stain={st.n}
            transform={`translate(${st.x} ${st.z}) rotate(${(st.dir * 180) / Math.PI})`}
            onPointerDown={(e) => {
              e.stopPropagation();
              onString(st.n);
            }}
            role="button"
            aria-label={`#${st.n}`}
          >
            <circle r={0.13} className="hit" />
            <ellipse rx={0.06} ry={0.06 * (st.w / st.l)} />
            <path d={`M0.05,${-0.012} L0.13,0 L0.05,0.012 Z`} />
            <text x={0} y={-0.09} transform={`rotate(${(-st.dir * 180) / Math.PI})`} className="plan-num">
              {st.n}
            </text>
          </g>
        ))}
        {/* Barra de escala del croquis: 1 m en dos tramos */}
        <g className="plan-scale" pointerEvents="none">
          <rect x={-h + 0.12} y={h - 0.16} width={0.5} height={0.035} className="k" />
          <rect x={-h + 0.62} y={h - 0.16} width={0.5} height={0.035} className="w" />
          <text x={-h + 0.62} y={h - 0.19}>
            1 m
          </text>
        </g>
        {(allStrung || convOk) && (
          <g className={`plan-ring ${convOk ? 'ok' : ''}`}>
            <circle cx={at.x} cy={at.z} r={0.18} />
            <line x1={at.x - 0.06} x2={at.x + 0.06} y1={at.z} y2={at.z} />
            <line y1={at.z - 0.06} y2={at.z + 0.06} x1={at.x} x2={at.x} />
          </g>
        )}
      </svg>
      {!allStrung && <p className="muted small center">🧵 {labels.left}</p>}
      {canRing && (
        <button className="btn btn-primary btn-block" data-act="fix-conv" onClick={() => onFix(ring)}>
          🎯 {labels.fix}
        </button>
      )}
    </>
  );
}

// ---------------------------------------------------------------- Alzado (método de las tangentes)

export function SideView({
  lay,
  dist,
  alpha,
  h,
  labels,
  fmt,
}: {
  lay: BloodLayout;
  dist: (st: Stain) => number;
  alpha: (n: number) => number;
  h: (st: Stain) => number | undefined;
  labels: { side: string; height: string };
  fmt: (v: number) => string;
}) {
  const maxD = Math.max(...lay.stains.map(dist), 1);
  const X0 = -0.35;
  const W = Math.max(maxD + 0.6, 2);
  // Los números de manchas casi a la misma distancia se apartan un poco hacia fuera para no pisarse.
  const labelX = new Map<number, number>();
  let prev = -Infinity;
  for (const st of [...lay.stains].sort((a, b) => dist(a) - dist(b))) {
    prev = Math.max(dist(st), prev + 0.11);
    labelX.set(st.n, prev);
  }
  const H = 2.2;
  const known = lay.stains.map((st) => h(st)).filter((v): v is number => v !== undefined);
  const lo = known.length ? Math.min(...known) : 0;
  const hi = known.length ? Math.max(...known) : 0;
  return (
    <svg className="bpa-side" viewBox={`${X0} ${-H} ${W} ${H + 0.25}`} role="img" aria-label={labels.side}>
      <rect x={X0} y={-H} width={W} height={H} className="side-wall" />
      {[0.5, 1, 1.5, 2].map((y) => (
        <g key={y} className="side-grid">
          <line x1={X0} x2={X0 + W} y1={-y} y2={-y} />
          <text x={X0 + 0.03} y={-y - 0.03}>
            {fmt(y)} m
          </text>
        </g>
      ))}
      <line x1={0} x2={0} y1={0} y2={-H} className="side-axis" />
      {/* Cinta métrica amarilla en el eje de la zona de convergencia, con marca cada 10 cm */}
      <g className="side-tape" aria-hidden="true">
        <rect x={-0.035} y={-H} width={0.03} height={H} />
        {Array.from({ length: Math.round(H * 10) }, (_, i) => (
          <line key={i} x1={-0.035} x2={i % 5 === 0 ? -0.012 : -0.022} y1={-i * 0.1} y2={-i * 0.1} />
        ))}
      </g>
      <line x1={X0} x2={X0 + W} y1={0} y2={0} className="side-floor" />
      {lay.stains.map((st) => {
        const d = dist(st);
        const hh = h(st);
        return (
          <g key={st.n}>
            {hh !== undefined && <line className="side-string" x1={d} y1={0} x2={0} y2={-d * Math.tan(alpha(st.n) * (Math.PI / 180))} />}
            <circle cx={d} cy={0} r={0.035} className="side-stain" />
            {hh !== undefined && <circle cx={d} cy={0} r={0.014} className="side-pin" />}
            {Math.abs(labelX.get(st.n)! - d) > 0.005 && <line x1={d} y1={0.04} x2={labelX.get(st.n)} y2={0.09} className="side-lead" />}
            <text x={labelX.get(st.n)} y={0.17} className="side-num">
              {st.n}
            </text>
          </g>
        );
      })}
      {known.length === lay.stains.length && (
        <rect x={-0.09} y={-hi - 0.04} width={0.18} height={hi - lo + 0.08} className="side-origin" rx={0.03} />
      )}
    </svg>
  );
}

// ---------------------------------------------------------------- 3. La pared: repasar con el dedo cada línea de gotas

export function CastoffWall({
  lay,
  color,
  label,
  found = [],
  onFound,
}: {
  lay: BloodLayout;
  color: string;
  label: string;
  /** Líneas ya repasadas. */
  found?: number[];
  onFound?: (i: number) => void;
}) {
  // El trazo del dedo: una línea cuenta cuando ha pasado por casi todas sus gotas sin levantarse.
  const [stroke, setStroke] = useState<{ x: number; y: number }[]>([]);
  const touched = useRef<Set<string> | null>(null);
  const drops = lay.castoff.trails.flat();
  const us = drops.map((d) => d.u);
  const u0 = Math.min(...us) - 0.35;
  const u1 = Math.max(...us) + 0.35;
  const v0 = 0.9;
  const v1 = Math.min(lay.room.wallH, Math.max(...drops.map((d) => d.v)) + 0.3);
  // Algunas gotitas sueltas de la salpicadura (no forman línea): para que haya que fijarse.
  const loose = useMemo(() => {
    let seed = (lay.stains[0]?.seed ?? 7) * 31;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    return Array.from({ length: 14 }, () => ({ u: u0 + 0.1 + rnd() * (u1 - u0 - 0.2), v: v0 + 0.05 + rnd() * 0.35, r: 0.005 + rnd() * 0.006 }));
  }, [lay, u0, u1]);
  const K = 0.0055; // las gotas se dibujan unas 5 veces más grandes para que se vean en la foto
  const fid = `cw${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  // Escala fotográfica de 50 cm en bloques de 10 (negro y blanco alternos), apoyada abajo a la derecha.
  const sx = u1 - 0.62;
  const sy = -v0 - 0.12;
  const at = (e: RPointerEvent<SVGSVGElement>) => svgPoint(e.currentTarget, e);
  const pass = (p: { x: number; y: number }) => {
    setStroke((l) => [...l, p]);
    lay.castoff.trails.forEach((t, k) => t.forEach((d, i) => Math.hypot(d.u - p.x, -d.v - p.y) < 0.075 && touched.current!.add(`${k}-${i}`)));
  };
  const end = () => {
    const hit = touched.current;
    touched.current = null;
    setStroke([]);
    if (!hit) return;
    // Solo la línea más repasada, y solo si el dedo la ha seguido casi entera.
    const best = lay.castoff.trails.map((t, k) => ({ k, share: t.filter((_, i) => hit.has(`${k}-${i}`)).length / t.length })).sort((a, b) => b.share - a.share)[0];
    if (best && best.share >= 0.7) onFound?.(best.k);
  };
  return (
    <svg
      className={`bpa-wall ${onFound ? 'live' : ''}`}
      viewBox={`${u0} ${-v1} ${u1 - u0} ${v1 - v0}`}
      role={onFound ? 'group' : 'img'}
      aria-label={label}
      data-trails={lay.castoff.trails.length}
      data-found={found.length}
      onPointerDown={
        onFound &&
        ((e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          touched.current = new Set();
          pass(at(e));
        })
      }
      onPointerMove={(e) => touched.current && pass(at(e))}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <defs>
        {/* Yeso pintado: moteado y grano finos (unidades en metros) */}
        <filter id={`${fid}-plaster`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="60" numOctaves="3" seed={11} result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.26 0 0 0 -0.08" />
        </filter>
        <radialGradient id={`${fid}-drop`} cx="40%" cy="40%" r="65%">
          <stop offset="0%" stopColor="#8a1420" />
          <stop offset="70%" stopColor="#5e0a12" />
          <stop offset="100%" stopColor="#300307" />
        </radialGradient>
        <radialGradient id={`${fid}-lit`} cx="30%" cy="15%" r="100%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.18" />
          <stop offset="50%" stopColor="#fff" stopOpacity="0" />
          <stop offset="100%" stopColor="#2a2016" stopOpacity="0.28" />
        </radialGradient>
      </defs>
      <rect x={u0} y={-v1} width={u1 - u0} height={v1 - v0} fill={color} />
      <rect x={u0} y={-v1} width={u1 - u0} height={v1 - v0} filter={`url(#${fid}-plaster)`} pointerEvents="none" />
      <rect x={u0} y={-v1} width={u1 - u0} height={v1 - v0} className="wall-shade" />
      <g fill={`url(#${fid}-drop)`} stroke="#2a0306" strokeWidth={0.0012}>
        {loose.map((p, i) => (
          <circle key={`l${i}`} cx={p.u} cy={-p.v} r={p.r} className="cast-drop" />
        ))}
        {drops.map((d, i) => (
          <ellipse key={i} cx={d.u} cy={-d.v} rx={(d.l * K) / 2} ry={(d.w * K) / 2} transform={`rotate(${(-d.a * 180) / Math.PI} ${d.u} ${-d.v})`} className="cast-drop" />
        ))}
      </g>
      <rect x={u0} y={-v1} width={u1 - u0} height={v1 - v0} fill={`url(#${fid}-lit)`} pointerEvents="none" />
      {lay.castoff.trails.map((t, k) => {
        const on = found.includes(k);
        const a = t[0];
        const b = t[t.length - 1];
        if (!on && !onFound) return null;
        return (
          <g
            key={`t${k}`}
            className={`cast-line ${on ? 'on' : ''}`}
            data-trail={k}
            tabIndex={onFound && !on ? 0 : undefined}
            role={onFound && !on ? 'button' : undefined}
            aria-label={onFound && !on ? label : undefined}
            onKeyDown={(e) => e.key === 'Enter' && onFound?.(k)}
          >
            <polyline points={t.map((d) => `${d.u},${-d.v}`).join(' ')} />
            {on && (
              <g transform={`translate(${b.u + (b.u - a.u) * 0.12} ${-b.v - (b.v - a.v) * 0.12})`}>
                <circle r="0.055" />
                <text y="0.026">{found.indexOf(k) + 1}</text>
              </g>
            )}
          </g>
        );
      })}
      {stroke.length > 1 && <polyline className="cast-stroke" points={stroke.map((p) => `${p.x},${p.y}`).join(' ')} />}
      <g className="wall-scale">
        <rect className="frame" x={sx - 0.012} y={sy - 0.012} width={0.524} height={0.059} />
        {[0, 1, 2, 3, 4].map((i) => (
          <rect key={i} className={i % 2 ? 'w' : 'k'} x={sx + i * 0.1} y={sy} width={0.1} height={0.035} />
        ))}
        <text x={sx + 0.25} y={sy - 0.03}>
          50 cm
        </text>
      </g>
    </svg>
  );
}
