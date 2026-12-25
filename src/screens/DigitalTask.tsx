// Informática forense (fase 20): el patrón de desbloqueo (se mueve la linterna alrededor del móvil hasta que brilla la
// grasa del dedo y se dibuja, fase 75) y la foto de las «fotos del grupo». Los mensajes borrados y las fotos están en PhoneTask.tsx (fase 66).
import { useEffect, useId, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import {
  BEST_LIGHT,
  SCREEN,
  addDot,
  dotAt,
  patternId,
  patternSegments,
  smudgeVisibility,
  type ExifPhoto,
} from '../game/digital';
import type { ExifTask, PatternTask } from '../game/types';
import { useT } from '../i18n';
import { useDraft } from '../lib/draft';
import { feedback, toast } from '../ui/Kit';
import { svgPoint } from '../lib/svgPoint';
import { useSubmit } from './BallisticsTask';

/** Arco por el que se mueve la linterna alrededor del móvil. */
const LAMP = { x: SCREEN.w / 2, y: 330, rx: 182, ry: 330 };
const MAX_TRIES = 5;
const LOCK_S = 30;

// ================================================================ Patrón de desbloqueo

export function PatternExam({ task, solved, onSubmit }: { task: PatternTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f } = useT();
  const T = s.dig;
  const sm = task.smudge;
  const [light, setLight] = useDraft<number>('light', solved ? BEST_LIGHT.plain : 35, !solved);
  const [drawn, setDrawn] = useState<number[]>(solved ? sm.path : []);
  // Lo dibujado también en una referencia: al levantar el dedo se comprueba sin esperar a que React pinte.
  const drawnRef = useRef<number[]>(drawn);
  const put = (next: number[]) => {
    drawnRef.current = next;
    setDrawn(next);
  };
  /** Puntos añadidos en el gesto actual: un arrastre (dos o más) se comprueba al soltar, como en el móvil. */
  const gesture = useRef(0);
  const [fails, setFails] = useDraft<number>('fails', 0, !solved);
  const [until, setUntil] = useDraft<number>('until', 0, !solved);
  const [now, setNow] = useState(() => Date.now());
  const dragging = useRef(false);
  const ref = useRef<SVGSVGElement>(null);
  const { busy, shake, send } = useSubmit(onSubmit);

  useEffect(() => {
    if (until <= Date.now()) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [until]);
  const lockedFor = Math.max(0, Math.ceil((until - now) / 1000));
  const vis = solved ? 0.8 : smudgeVisibility(light, sm.faint);

  const nearDot = (x: number, y: number) => {
    for (let d = 0; d < 9; d++) {
      const p = dotAt(d);
      if (Math.hypot(p.x - x, p.y - y) <= SCREEN.hit) return d;
    }
    return null;
  };
  /** La linterna se mueve en arco alrededor del móvil: de frente (arriba, 0°) a rasante (a la derecha, 90°). */
  const lamp = useRef(false);
  const aim = (x: number, y: number) => {
    const a = (Math.atan2(Math.abs(x - LAMP.x) / LAMP.rx, (LAMP.y - y) / LAMP.ry) * 180) / Math.PI;
    const v = Math.round(Math.max(0, Math.min(90, a)));
    if (v !== light) setLight(v);
  };
  const touch = (e: RPointerEvent<SVGSVGElement>, start: boolean) => {
    if (solved || !ref.current) return;
    const p = svgPoint(ref.current, e);
    if (lamp.current) return aim(p.x, p.y);
    const d = nearDot(p.x, p.y);
    if (start && d === null) {
      e.preventDefault();
      lamp.current = true;
      ref.current.setPointerCapture?.(e.pointerId);
      return aim(p.x, p.y);
    }
    if (lockedFor) return;
    if (start) {
      dragging.current = true;
      gesture.current = 0;
      (e.target as Element).setPointerCapture?.(e.pointerId);
    }
    if (!dragging.current || d === null || drawnRef.current.includes(d)) return;
    feedback('tap', 6);
    gesture.current += 1;
    put(addDot(drawnRef.current, d));
  };
  const release = () => {
    if (lamp.current) return void (lamp.current = false);
    const was = dragging.current;
    dragging.current = false;
    if (!was || gesture.current < 2 || solved || lockedFor) return;
    if (drawnRef.current.length < 4) {
      put([]);
      return toast(T.tooShort, 'bad');
    }
    unlock();
  };
  const tapDot = (d: number) => !solved && !lockedFor && !drawnRef.current.includes(d) && put(addDot(drawnRef.current, d));

  function unlock() {
    const drawn = drawnRef.current;
    if (drawn.length < 4) return toast(T.tooShort, 'bad');
    if (patternId(drawn) === task.answer) {
      feedback('success', 20);
      send(task.answer);
      return;
    }
    feedback('error', [80, 40, 80]);
    const n = fails + 1;
    put([]);
    if (n >= MAX_TRIES) {
      setFails(0);
      setUntil(Date.now() + LOCK_S * 1000);
      setNow(Date.now());
      toast(f(T.lockedOut, { s: LOCK_S }), 'bad');
    } else {
      setFails(n);
      toast(`${T.wrongPattern} ${f(T.attempts, { n: MAX_TRIES - n })}`, 'bad');
    }
  }

  const segs = patternSegments(sm.path);
  const bend = (a: number, b: number) => ((a * 7 + b * 13) % 5) - 2;
  const line = drawn.map((d) => `${dotAt(d).x},${dotAt(d).y}`).join(' ');
  const rad = (light * Math.PI) / 180;
  const lx = LAMP.x + LAMP.rx * Math.sin(rad);
  const ly = LAMP.y - LAMP.ry * Math.cos(rad);
  /** Hacia dónde apunta: al centro de la pantalla. */
  const turn = (Math.atan2(LAMP.y - ly, LAMP.x - lx) * 180) / Math.PI;
  const start = dotAt(sm.path[0]);
  const end = dotAt(sm.path[sm.path.length - 1]);

  return (
    <div className={`bpa dig ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      {!solved && <p className="fbx-do">{vis < 0.45 && !drawn.length ? T.lightHelp : T.drawHelp}</p>}
      <div className="dig-pattern">
        <svg
          ref={ref}
          className="dig-screen"
          viewBox={`-30 -22 ${SCREEN.w + 92} ${SCREEN.h + 36}`}
          role="group"
          aria-label={T.drawHelp}
          data-light={light}
          data-drawn={patternId(drawn)}
          onPointerDown={(e) => touch(e, true)}
          onPointerMove={(e) => touch(e, false)}
          onPointerUp={release}
          onPointerCancel={() => ((dragging.current = false), (lamp.current = false))}
        >
          <defs>
            <radialGradient id="dig-glare" gradientUnits="userSpaceOnUse" cx={lx} cy={ly} r={420}>
              <stop offset="0" stopColor="#fff6dd" stopOpacity={0.62 - light * 0.0042} />
              <stop offset=".35" stopColor="#ffeec4" stopOpacity={0.3 - light * 0.0022} />
              <stop offset="1" stopColor="#ffeec4" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="dig-beam" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#fff3cf" stopOpacity=".6" />
              <stop offset="1" stopColor="#fff3cf" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="dig-frame" x1="0" x2="1" y1="0" y2="1">
              <stop offset="0" stopColor="#9aa3ad" />
              <stop offset=".3" stopColor="#3a4047" />
              <stop offset=".7" stopColor="#22262b" />
              <stop offset="1" stopColor="#79828c" />
            </linearGradient>
            <linearGradient id="dig-torch" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#6e7780" />
              <stop offset=".4" stopColor="#2a2f34" />
              <stop offset="1" stopColor="#0e1012" />
            </linearGradient>
            {/* Grasa del dedo: difusa y a vetas, no un trazo liso. */}
            <filter id="dig-blur" x="-20%" y="-20%" width="140%" height="140%">
              <feTurbulence type="fractalNoise" baseFrequency="0.06 0.22" numOctaves="2" seed="4" result="n" />
              <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.5 0.15" result="streak" />
              <feComposite in="SourceGraphic" in2="streak" operator="in" />
              <feGaussianBlur stdDeviation="2.6" />
            </filter>
            <clipPath id="dig-in">
              <rect x={4} y={4} width={SCREEN.w - 8} height={SCREEN.h - 8} rx={32} />
            </clipPath>
            <radialGradient id="dig-wall" cx="50%" cy="18%" r="85%">
              <stop offset="0" stopColor="#1b2230" />
              <stop offset="1" stopColor="#07090d" />
            </radialGradient>
          </defs>
          {/* El canto metálico con sus botones y el cristal */}
          <path d={`M${SCREEN.w + 4} 130 v56 M${SCREEN.w + 4} 206 v34 M-4 150 v70`} stroke="#59626b" strokeWidth={6} strokeLinecap="round" />
          <rect x={-5} y={-5} width={SCREEN.w + 10} height={SCREEN.h + 10} rx={41} fill="url(#dig-frame)" />
          <rect x={2} y={2} width={SCREEN.w - 4} height={SCREEN.h - 4} rx={34} className="dig-glass" />
          <rect x={6} y={6} width={SCREEN.w - 12} height={SCREEN.h - 12} rx={30} fill="url(#dig-wall)" opacity={0.8} />
          {/* Barra de estado y cámara frontal */}
          <circle cx={SCREEN.w / 2} cy={22} r={6} className="dig-cam" />
          <circle cx={SCREEN.w / 2 + 1.5} cy={20.5} r={1.6} fill="#3a4a6a" />
          <g className="dig-status">
            {[0, 1, 2, 3].map((k) => (
              <rect key={k} x={30 + k * 5} y={26 - k * 2.5} width={3} height={4 + k * 2.5} rx={0.6} opacity={k < 3 ? 1 : 0.35} />
            ))}
            <rect x={SCREEN.w - 52} y={17} width={22} height={11} rx={3} fill="none" stroke="currentColor" strokeWidth={1.2} />
            <rect x={SCREEN.w - 50} y={19} width={9} height={7} rx={1.5} />
            <rect x={SCREEN.w - 29} y={20.5} width={2} height={4} rx={0.8} />
          </g>
          {/* Polvo y rayas finas del cristal: como la grasa, solo se ven con la luz tumbada. */}
          <g className="dig-scratches" opacity={vis * 0.35}>
            {Array.from({ length: 9 }, (_, k) => {
              const x = 30 + ((k * 97 + task.lock.time.length * 13) % 240);
              const y = 60 + ((k * 151) % 440);
              const a = ((k * 47) % 180) * (Math.PI / 180);
              const l = 5 + ((k * 29) % 14);
              return <line key={k} x1={x} y1={y} x2={x + Math.cos(a) * l} y2={y + Math.sin(a) * l} />;
            })}
          </g>
          <text x={SCREEN.w / 2} y={118} textAnchor="middle" className="dig-clock">
            {task.lock.time}
          </text>
          <text x={SCREEN.w / 2} y={146} textAnchor="middle" className="dig-date">
            {task.lock.date}
          </text>
          <text x={SCREEN.w / 2} y={200} textAnchor="middle" className="dig-owner">
            🔒 {task.lock.owner}
          </text>
          {/* Manchas de grasa: solo con luz rasante */}
          <g clipPath="url(#dig-in)">
          <g className="dig-smudges" opacity={vis} filter="url(#dig-blur)" data-vis={vis.toFixed(2)}>
            {segs.map(([a, b]) => {
              const p = dotAt(a);
              const q = dotAt(b);
              const k = bend(a, b) * 4;
              const mx = (p.x + q.x) / 2 + (q.y - p.y === 0 ? 0 : k);
              const my = (p.y + q.y) / 2 + (q.x - p.x === 0 ? 0 : k);
              return <path key={`${a}-${b}`} d={`M${p.x},${p.y} Q${mx},${my} ${q.x},${q.y}`} className="dig-smear" data-seg={`${a}-${b}`} />;
            })}
            <ellipse cx={start.x + 2} cy={start.y + 3} rx={19} ry={16} className="dig-blob" data-start={sm.path[0]} />
            <ellipse cx={end.x} cy={end.y} rx={9} ry={8} className="dig-lift" />
            {sm.decoys.includes('swipe-up') && <path d={`M${SCREEN.w / 2 + 4},${SCREEN.h - 8} L${SCREEN.w / 2 - 2},330`} className="dig-smear wide" data-decoy="swipe-up" />}
            {sm.decoys.includes('shade') && <path d={`M${SCREEN.w / 2 - 40},8 L${SCREEN.w / 2 - 34},170`} className="dig-smear wide" data-decoy="shade" />}
            {sm.decoys.includes('tap-sos') && <ellipse cx={62} cy={SCREEN.h - 42} rx={14} ry={12} className="dig-blob" data-decoy="tap-sos" />}
          </g>
          </g>
          <rect x={2} y={2} width={SCREEN.w - 4} height={SCREEN.h - 4} rx={34} fill="url(#dig-glare)" pointerEvents="none" />
          {!solved && (
            <g
              transform={`translate(${lx} ${ly}) rotate(${turn})`}
              className="dig-torch"
              role="slider"
              tabIndex={0}
              aria-label={T.light}
              aria-valuemin={0}
              aria-valuemax={90}
              aria-valuenow={light}
              data-act="light"
              onKeyDown={(e) => {
                const n = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 3 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -3 : 0;
                if (!n) return;
                e.preventDefault();
                setLight(Math.max(0, Math.min(90, light + n)));
              }}
            >
              <g pointerEvents="none" fill="url(#dig-beam)">
                <path d="M8 -13 L300 -150 L300 150 L8 13 Z" opacity=".4" />
                <path d="M8 -12 L320 -96 L320 96 L8 12 Z" opacity=".5" />
                <path d="M8 -10 L330 -46 L330 46 L8 10 Z" opacity=".5" />
              </g>
              <circle r={34} fill="transparent" />
              <path d="M-52 -9 H-14 L6 -15 V15 L-14 9 H-52 Z" fill="url(#dig-torch)" stroke="#000" strokeWidth={1.4} />
              <path d="M-44 -9 V9 M-38 -9 V9 M-32 -9 V9" stroke="#0007" strokeWidth={2} />
              <ellipse cx={6} cy={0} rx={4.5} ry={15} fill="#fffbe8" stroke="#c9b26a" />
            </g>
          )}
          {drawn.length > 1 && <polyline points={line} className="dig-line" />}
          {Array.from({ length: 9 }, (_, d) => {
            const p = dotAt(d);
            const on = drawn.includes(d);
            return (
              <g
                key={d}
                role="button"
                tabIndex={solved ? -1 : 0}
                aria-label={f(T.dotLabel, { n: d + 1 })}
                aria-pressed={on}
                data-dot={d}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), tapDot(d))}
              >
                <circle cx={p.x} cy={p.y} r={SCREEN.hit} className="dig-dot-hit" />
                <circle cx={p.x} cy={p.y} r={on ? 9 : 6} className={`dig-dot ${on ? 'on' : ''}`} />
              </g>
            );
          })}
          <text x={62} y={SCREEN.h - 20} textAnchor="middle" className="dig-sos">
            {T.emergency}
          </text>
        </svg>
        {!solved && (
          <div className="dig-foot">
            {lockedFor > 0 ? (
              <p className="bad" data-locked={lockedFor}>
                ⏳ {f(T.lockedOut, { s: lockedFor })}
              </p>
            ) : (
              <p className="dig-tries" data-attempts={MAX_TRIES - fails} role="img" aria-label={f(T.attempts, { n: MAX_TRIES - fails })}>
                {Array.from({ length: MAX_TRIES }, (_, k) => (
                  <i key={k} className={k < MAX_TRIES - fails ? '' : 'gone'} />
                ))}
              </p>
            )}
            <div className="row gap" style={{ visibility: drawn.length ? 'visible' : 'hidden' }}>
              <button type="button" className="btn btn-ghost" data-act="clear" disabled={!drawn.length} onClick={() => put([])}>
                ↺ {T.clear}
              </button>
              <button type="button" className="btn btn-primary" data-act="unlock" disabled={busy || lockedFor > 0 || drawn.length < 4} onClick={unlock}>
                🔓 {T.unlock}
              </button>
            </div>
          </div>
        )}
        {solved && <p className="good center">✓ {T.unlocked}</p>}
      </div>
    </div>
  );
}

// ================================================================ La foto de las fotos del grupo

/** ¿Era de noche? La ventana de la foto enseña la luz de cuando se hizo de verdad (en invierno anochece antes). */
export const dark = (m: number, summer: boolean) => (summer ? m < 6 * 60 + 30 || m > 21 * 60 + 30 : m < 8 * 60 || m > 18 * 60);

/** Hora real de la foto (la que enseña el reloj de la miniatura). */
export const takenTrue = (p: ExifPhoto, task: ExifTask) => (p.gpsUtc !== undefined && p.offset === undefined ? p.gpsUtc + task.base + (task.summer ? 60 : 0) : p.taken);

/** La foto: una sala con el letrero del lugar; la miniatura, sin recortar, enseña además el reloj de pared. */
export function PhotoArt({ sign, seed, clock, crop, small, night }: { sign: string; seed: number; clock: number | null; crop: boolean; small?: boolean; night: boolean }) {
  const hues = [28, 200, 140, 340, 260, 50];
  const h = hues[seed % hues.length];
  const W = 320;
  const vb = crop ? `0 30 230 170` : `0 0 ${W} 200`;
  const hh = clock === null ? 0 : ((clock / 60) % 12) * 30;
  const mm = clock === null ? 0 : (clock % 60) * 6;
  const hand = (deg: number, len: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return { x2: 268 + Math.cos(a) * len, y2: 46 + Math.sin(a) * len };
  };
  const u = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const id = (k: string) => `${u}-${k}`;
  // Foto de móvil: luz que entra por la ventana (o de una lámpara de noche), sombras, ruido del sensor y viñeta.
  return (
    <svg className={`dig-art ${small ? 'small' : ''}`} viewBox={vb} preserveAspectRatio="xMidYMid slice" role="img" aria-label={sign} data-clock={clock ?? ''}>
      <defs>
        <radialGradient id={id('light')} cx={night ? '0.25' : '0.55'} cy={night ? '0.1' : '0.35'} r="0.8">
          <stop offset="0" stopColor={night ? '#ffd9a0' : '#fff6e0'} stopOpacity={night ? 0.12 : 0.18} />
          <stop offset="1" stopColor="#000" stopOpacity={night ? 0.45 : 0.25} />
        </radialGradient>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={night ? '#0b1426' : '#7fb3e0'} />
          <stop offset="1" stopColor={night ? '#1d2d4a' : '#d7e9f5'} />
        </linearGradient>
        <linearGradient id={id('floor')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.35" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={id('vig')} cx="0.5" cy="0.5" r="0.75">
          <stop offset="0.6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.5" />
        </radialGradient>
        <filter id={id('soft')} x="0" y="0" width="100%" height="100%">
          <feGaussianBlur stdDeviation="0.45" />
        </filter>
        <filter id={id('iso')} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed={seed % 97} />
          <feColorMatrix type="matrix" values={`1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 0 ${night ? 0.26 : 0.16}`} />
        </filter>
        <filter id={id('shadow')} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>
      <g filter={`url(#${id('soft')})`}>
      <rect x={0} y={0} width={W} height={200} fill={`hsl(${h} 25% 30%)`} />
      <rect x={0} y={140} width={W} height={60} fill={`hsl(${h} 18% 18%)`} />
      <rect x={0} y={140} width={W} height={60} fill={`url(#${id('floor')})`} />
      <rect x={0} y={137} width={W} height={4} fill="#000" opacity="0.25" />
      {/* Ventana: cielo y montañas (de noche, unas luces a lo lejos) */}
      <rect x={140} y={40} width={70} height={70} rx={4} fill={`url(#${id('sky')})`} stroke="#2a2018" strokeWidth={4} />
      <path d={`M142 ${night ? 96 : 92} L156 80 L166 88 L182 70 L196 84 L208 78 L208 108 L142 108 Z`} fill={night ? '#070b14' : '#6d8aa3'} opacity={night ? 1 : 0.8} />
      {night && [150, 163, 188, 199].map((x, k) => <circle key={x} cx={x} cy={100 + (k % 2) * 3} r={0.9} fill="#ffd27a" />)}
      <rect x={143} y={43} width={64} height={64} fill="#fff" opacity="0.06" />
      <line x1={175} y1={40} x2={175} y2={110} stroke="#2a2018" strokeWidth={3} />
      {!night && <polygon points="140,110 210,110 236,150 150,150" fill="#fff6e0" opacity="0.08" />}
      <ellipse cx={90} cy={157} rx={62} ry={4} fill="#000" opacity="0.4" filter={`url(#${id('shadow')})`} />
      <ellipse cx={230} cy={158} rx={18} ry={3} fill="#000" opacity="0.45" filter={`url(#${id('shadow')})`} />
      <rect x={16} y={44} width={108} height={26} rx={4} fill="#f1e8d0" />
      <text x={70} y={62} textAnchor="middle" className="dig-sign">
        {sign.length > 16 ? `${sign.slice(0, 15)}…` : sign}
      </text>
      <rect x={30} y={118} width={120} height={8} rx={2} fill="#6b4b2e" />
      <rect x={40} y={126} width={6} height={30} fill="#4d3520" />
      <rect x={134} y={126} width={6} height={30} fill="#4d3520" />
      <rect x={80} y={106} width={14} height={12} rx={2} fill="#eee" />
      <circle cx={230} cy={128} r={14} fill="#2f6b3a" />
      <rect x={224} y={138} width={12} height={20} fill="#7a4a2a" />
      {clock !== null && (
        <g className="dig-wallclock">
          <circle cx={268} cy={46} r={22} fill="#f8f4e8" stroke="#222" strokeWidth={3} />
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i * 30 * Math.PI) / 180;
            return <line key={i} x1={268 + Math.sin(a) * 17} y1={46 - Math.cos(a) * 17} x2={268 + Math.sin(a) * 20} y2={46 - Math.cos(a) * 20} stroke="#222" strokeWidth={1.5} />;
          })}
          <line x1={268} y1={46} {...hand(hh + mm / 12, 11)} stroke="#111" strokeWidth={3} strokeLinecap="round" />
          <line x1={268} y1={46} {...hand(mm, 17)} stroke="#111" strokeWidth={2} strokeLinecap="round" />
        </g>
      )}
      <rect x={0} y={0} width={W} height={200} fill={`url(#${id('light')})`} />
      </g>
      <rect x={0} y={0} width={W} height={200} filter={`url(#${id('iso')})`} style={{ mixBlendMode: 'overlay' }} />
      <rect x={0} y={0} width={W} height={200} fill={`url(#${id('vig')})`} />
    </svg>
  );
}
