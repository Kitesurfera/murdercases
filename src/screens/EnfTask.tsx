// Zumbido de la red (fase 27), paso a paso como en el análisis de audio del analista:
//  1. Zumbido: la red zumba en la grabación a 50 Hz (Europa) o 60 Hz (América). En automático la app lo lee; en manual
//     lo dice quien juega.
//  2. Enganche: el temblor de la grabación va en un acetato que se arrastra por el papel de la noche hasta que los dos
//     dibujos son el mismo (también con − y +). En automático la app lo coloca.
//  3. Momento: la curva engancha en un solo minuto; ese es el inicio de la grabación, y su hora es la de verdad.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { DEV_MAX, REC, enfError, maxOffset } from '../game/enf';
import type { EnfSpec, EnfTask } from '../game/types';
import { clockOf } from '../game/verdict';
import { useT } from '../i18n';
import { LAB } from '../i18n/lab';
import { useDraft } from '../lib/draft';
import { feedback, toast } from '../ui/Kit';
import { Steps, useSubmit } from './BallisticsTask';
import { Question } from './BloodTask';

const good = () => feedback('success', 15);
const bad = (msg: string) => (feedback('error', [60, 30, 60]), toast(msg, 'bad'));

export function EnfLab({ task, solved, onSubmit }: { task: EnfTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f, lang } = useT();
  const T = s.enf;
  const L = LAB[lang];
  const d = task.enf;
  const manual = d.calc === 'manual' && !solved;
  const gridIdx = d.base === 50 ? 0 : 1;

  const [step, setStep] = useDraft<number>('estep', 0, !solved);
  const [hum, setHum] = useDraft<number | null>('hum', manual ? null : d.base, !solved);
  const [off, setOff] = useDraft<number>('off', manual ? 0 : d.truth, !solved);
  const [pick, setPick] = useDraft<string | null>('pick', solved ? task.answer : null, !solved);
  const { busy, shake, send } = useSubmit(onSubmit);

  const humOk = hum === d.base;
  const mismatch = useMemo(() => enfError(d.log, d.rec, off), [d, off]);
  const fit = mismatch === 0; // off === truth: la curva encaja justo ahí.
  // Parecido de los dos dibujos, para verlo subir al acercarse
  const like = fit ? 100 : Math.max(2, Math.min(94, Math.round(100 - mismatch / 2.6)));
  const unlocked = [true, humOk, humOk && fit];

  const pickHum = (b: number) => (b === d.base ? (good(), setHum(b)) : bad(T.badHum));
  const move = (o: number) => {
    const n = Math.max(0, Math.min(maxOffset(), o));
    setOff(n);
    if (n === off) return;
    if (n === d.truth) good();
    else feedback('tap', 4);
  };

  const showRec = step >= 1 || solved;
  const showMarks = step >= 2 || solved;

  return (
    <div className={`bpa enf ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <Steps labels={T.steps} step={step} unlocked={unlocked} onGo={setStep} />

      <p className="enf-story">{step === 0 && !solved ? L.humStory : step === 1 ? L.sheetStory : L.startStory}</p>
      {step === 0 && !solved ? (
        <Scope base={d.base} text={{ listen: L.listen, tenths: L.tenths }} />
      ) : (
        <GridChart d={d} off={off} fit={fit} showRec={showRec} showMarks={showMarks} marks={task.options} startLabel={T.startLabel} label={T.chart} onMove={manual && step === 1 && !fit ? move : undefined} />
      )}

      {step === 0 && (
        <div className="bpa-pane">
          <p className="muted small">{L.countWaves}</p>
          {manual ? (
            <Question
              q={T.humQ}
              options={[
                { id: '50', label: '50 Hz' },
                { id: '60', label: '60 Hz' },
              ]}
              value={hum === null ? null : String(hum)}
              disabled={solved || humOk}
              name="hum"
              onPick={(v) => pickHum(Number(v))}
            />
          ) : (
            <p className="bpa-origin" data-hum={d.base}>
              🔊 {f(T.humIs, { n: d.base, g: T.grids[gridIdx] })}
            </p>
          )}
          {humOk && (
            <>
              {manual && (
                <p className="bpa-origin" data-hum={d.base}>
                  🔊 {f(T.humIs, { n: d.base, g: T.grids[gridIdx] })}
                </p>
              )}
              <button className="btn btn-primary btn-block" data-act="enf-next" onClick={() => setStep(1)}>
                {T.next} →
              </button>
            </>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="bpa-pane">
          {manual ? (
            <>
              <div className="enf-slider" hidden={fit}>
                <button className="btn btn-ghost enf-nudge" data-act="off-dec" aria-label="−" disabled={off <= 0} onClick={() => move(off - 1)}>
                  −
                </button>
                <span className="enf-off" data-off={off}>
                  {L.dragSheet}
                </span>
                <button className="btn btn-ghost enf-nudge" data-act="off-inc" aria-label="+" disabled={off >= maxOffset()} onClick={() => move(off + 1)}>
                  +
                </button>
              </div>
              <div className={`enf-meter ${fit ? 'fit' : ''}`} data-fit={fit ? 1 : 0}>
                <span>{fit ? `✓ ${L.sameShape}` : L.likeness}</span>
                <i>
                  <b style={{ width: `${like}%` }} />
                </i>
                <strong>{like} %</strong>
              </div>
            </>
          ) : (
            <p className="bpa-origin" data-fit={1} data-off={off}>
              ✓ {f(T.offIs, { n: off })}
            </p>
          )}
          {fit && (
            <button className="btn btn-primary btn-block" data-act="enf-next" onClick={() => setStep(2)}>
              {T.next} →
            </button>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="bpa-pane">
          <Question q={task.question} options={task.options} value={pick} disabled={solved} name="moment" onPick={setPick} />
          {!solved && (
            <button className="btn btn-primary btn-block" data-act="check" disabled={busy || !pick} onClick={() => pick && send(pick)}>
              ✍️ {s.bpa.submit}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ================================================================ El osciloscopio

/** Dos décimas de segundo del zumbido: diez ondas a 50 Hz, doce a 60. Se cuentan, y también se oye. */
function Scope({ base, text }: { base: number; text: { listen: string; tenths: string } }) {
  const ctx = useRef<AudioContext | null>(null);
  const [on, setOn] = useState(false);
  useEffect(() => () => void ctx.current?.close().catch(() => {}), []);
  const waves = base / 5;
  const path = useMemo(() => {
    let d = '';
    for (let i = 0; i <= 400; i++) {
      const t = (i / 400) * waves * Math.PI * 2;
      // La fundamental y dos armónicos, como suena un transformador
      const v = Math.sin(t) * 0.8 + Math.sin(t * 3) * 0.11 + Math.sin(t * 7.3 + 1) * 0.035;
      d += `${i ? 'L' : 'M'}${(10 + i * 0.45).toFixed(2)} ${(46 - v * 25).toFixed(2)}`;
    }
    return d;
  }, [waves]);
  const listen = () => {
    if (on) return;
    try {
      const a = (ctx.current ??= new AudioContext());
      void a.resume();
      const out = a.createGain();
      const t0 = a.currentTime;
      out.gain.setValueAtTime(0, t0);
      out.gain.linearRampToValueAtTime(0.16, t0 + 0.12);
      out.gain.setValueAtTime(0.16, t0 + 2);
      out.gain.linearRampToValueAtTime(0, t0 + 2.4);
      out.connect(a.destination);
      // Los altavoces de un móvil no dan 50 Hz: se oyen sus armónicos, igual que en la realidad
      for (const [k, g] of [[1, 1], [2, 0.7], [4, 0.45], [6, 0.25], [10, 0.12]]) {
        const o = a.createOscillator();
        const v = a.createGain();
        o.frequency.value = base * k;
        v.gain.value = g;
        o.connect(v).connect(out);
        o.start(t0);
        o.stop(t0 + 2.5);
      }
      setOn(true);
      setTimeout(() => setOn(false), 2500);
    } catch {
      // Sin sonido: se cuentan las ondas
    }
  };
  return (
    <div className={`enf-scope ${on ? 'on' : ''}`}>
      <svg viewBox="0 0 200 92" aria-hidden>
        <rect width="200" height="92" rx="7" fill="#04140d" />
        {Array.from({ length: 11 }, (_, i) => (
          <line key={i} x1={10 + i * 18} x2={10 + i * 18} y1="10" y2="80" stroke="#1d5a3d" strokeWidth={i % 5 ? 0.35 : 0.9} />
        ))}
        {Array.from({ length: 5 }, (_, i) => (
          <line key={i} x1="10" x2="190" y1={12 + i * 17} y2={12 + i * 17} stroke="#1d5a3d" strokeWidth="0.35" />
        ))}
        <path d={path} className="enf-wave glow" />
        <path d={path} className="enf-wave" />
        <text x="100" y="89.5" className="enf-tenths">
          {text.tenths}
        </text>
      </svg>
      <button type="button" className="btn btn-ghost" data-act="enf-listen" onClick={listen}>
        {on ? '🔊' : '▶'} {text.listen}
      </button>
    </div>
  );
}

// ================================================================ El registro de la noche

const X0 = 8;
const X1 = 192;
const TOP = 16;
const BOT = 92;
const MID = (TOP + BOT) / 2;
const AMP = (BOT - TOP) / 2 - 4;
const hhmm = (m: number) => `${String(Math.floor((((m % 1440) + 1440) % 1440) / 60)).padStart(2, '0')}:${String(((m % 60) + 60) % 60).padStart(2, '0')}`;

/** El papel donde la compañía eléctrica apunta el temblor de la red toda la noche y, encima, el acetato con el de la
 *  grabación, que se arrastra con el dedo (`onMove`) hasta que los dos dibujos son el mismo. */
export function GridChart({
  d,
  off,
  fit,
  showRec,
  showMarks,
  marks,
  startLabel,
  label,
  onMove,
}: {
  d: EnfSpec;
  off: number;
  fit: boolean;
  showRec: boolean;
  showMarks: boolean;
  marks: { id: string; label: string }[];
  startLabel: string;
  label: string;
  onMove?: (off: number) => void;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const n = d.log.length;
  const dx = (X1 - X0) / (n - 1);
  const x = (i: number) => X0 + i * dx;
  // El dibujo llena el papel, tiemble mucho o poco esa noche
  const top = Math.min(DEV_MAX, Math.max(...d.log.map(Math.abs)) + 3);
  const y = (v: number) => MID - (v / top) * AMP;
  const curve = (v: number[], from: number) => v.map((q, i) => `${i ? 'L' : 'M'}${x(from + i).toFixed(2)} ${y(q).toFixed(2)}`).join('');
  const markOff = (id: string) => d.marks.find((m) => m.id === id)?.off ?? 0;
  // La hora de cada minuto del papel sale de los propios momentos marcados
  const start = useMemo(() => {
    for (const m of marks) {
      const t = clockOf(m.label);
      if (t !== null) return t - (d.marks.find((k) => k.id === m.id)?.off ?? 0);
    }
    return null;
  }, [marks, d.marks]);
  // Los rótulos, sin pisarse
  const at = new Map<string, number>();
  {
    const pts = marks.map((m) => ({ id: m.id, x: x(markOff(m.id)) })).sort((a, b) => a.x - b.x);
    for (let i = 0; i < pts.length; i++) pts[i].x = Math.max(pts[i].x, i ? pts[i - 1].x + 32 : 18);
    for (let i = pts.length - 1; i >= 0; i--) pts[i].x = Math.min(pts[i].x, i < pts.length - 1 ? pts[i + 1].x - 32 : 182);
    pts.forEach((p) => at.set(p.id, p.x));
  }
  const grab = useRef<number | null>(null);
  const minute = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return (((e.clientX - r.left) / r.width) * 200 - X0) / dx;
  };
  return (
    <svg
      className={`enf-chart ${onMove ? 'drag' : ''}`}
      viewBox="0 0 200 130"
      role="img"
      aria-label={label}
      onPointerDown={(e) => {
        if (!onMove) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const m = minute(e);
        // Si se toca fuera del acetato, salta hasta el dedo
        grab.current = m >= off - 1 && m <= off + REC ? m - off : (REC - 1) / 2;
        onMove(Math.round(m - grab.current));
      }}
      onPointerMove={(e) => grab.current !== null && onMove?.(Math.round(minute(e) - grab.current))}
      onPointerUp={() => (grab.current = null)}
      onPointerCancel={() => (grab.current = null)}
    >
      <defs>
        <filter id={`${uid}-g`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.07 0" />
        </filter>
        <linearGradient id={`${uid}-a`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={fit ? '#9dffc6' : '#bfe6ff'} stopOpacity="0.62" />
          <stop offset="0.5" stopColor={fit ? '#5be39a' : '#7fc4ef'} stopOpacity="0.26" />
          <stop offset="1" stopColor={fit ? '#9dffc6' : '#bfe6ff'} stopOpacity="0.5" />
        </linearGradient>
      </defs>
      <rect width="200" height="130" fill="#efe6cd" />
      {/* Papel de registro: agujeros de arrastre y cuadrícula */}
      {Array.from({ length: 20 }, (_, i) => (
        <g key={i} fill="#0b0d10">
          <circle cx={5 + i * 10} cy="4.2" r="1.7" />
          <circle cx={5 + i * 10} cy="125.8" r="1.7" />
        </g>
      ))}
      {Array.from({ length: n }, (_, i) => (
        <line key={i} x1={x(i)} x2={x(i)} y1={TOP} y2={BOT} stroke="#b06a4a" strokeOpacity={i % 5 ? 0.2 : 0.55} strokeWidth="0.4" />
      ))}
      {Array.from({ length: 9 }, (_, i) => TOP + (i * (BOT - TOP)) / 8).map((v) => (
        <line key={v} x1={X0} x2={X1} y1={v} y2={v} stroke="#b06a4a" strokeOpacity="0.22" strokeWidth="0.4" />
      ))}
      <rect width="200" height="130" filter={`url(#${uid}-g)`} />
      <text x={X0} y={TOP - 3} className="enf-paper">
        {label}
      </text>
      <path d={curve(d.log, 0)} className="enf-log" />
      {/* Las horas del papel */}
      {start !== null &&
        !showMarks &&
        [0, 10, 20, 30].map((i) => (
          <text key={i} x={x(i)} y={BOT + 23} className="enf-hour" textAnchor={i === 0 ? 'start' : i === 30 ? 'end' : 'middle'}>
            {hhmm(start + i)}
          </text>
        ))}
      {showRec && (
        <g className="enf-sheet" style={{ transform: `translateX(${off * dx}px)` }}>
          <rect x={x(0) - 3} y={TOP - 1} width={dx * (REC - 1) + 6} height={BOT - TOP + 6} rx="1.5" fill={`url(#${uid}-a)`} stroke={fit ? '#0c7a43' : '#20506e'} strokeWidth="0.9" />
          <path d={curve(d.rec, 0)} className={`enf-rec ${fit ? 'fit' : ''}`} />
          <path d={`M${x(0)} ${TOP - 1} V${BOT + 8} m-3.4 5 l3.4 -5 l3.4 5 z`} className="enf-start" />
          {onMove && !fit && (
            <g transform={`translate(${x(0) + (dx * (REC - 1)) / 2} ${BOT + 1})`} fill="#20506e">
              <path d="M-4 0 l-5 0 m0 0 l3 -2.4 m-3 2.4 l3 2.4 M4 0 l5 0 m0 0 l-3 -2.4 m3 2.4 l-3 2.4" stroke="#20506e" strokeWidth="1.4" fill="none" strokeLinecap="round" />
            </g>
          )}
        </g>
      )}
      {showMarks &&
        marks.map((m) => {
          const mx = x(markOff(m.id));
          const lx = at.get(m.id)!;
          return (
            <g key={m.id} className="enf-mark" data-mark={m.id}>
              <polyline points={`${mx},${BOT} ${mx},${BOT + 9} ${lx},${BOT + 15}`} />
              <text x={lx} y={BOT + 25}>
                {clockOf(m.label) !== null ? hhmm(clockOf(m.label)!) : m.label}
              </text>
            </g>
          );
        })}
      {showRec && showMarks && (
        <text x={x(off)} y={TOP - 3} className="enf-from" textAnchor={x(off) > 150 ? 'end' : 'start'}>
          {startLabel}
        </text>
      )}
    </svg>
  );
}
