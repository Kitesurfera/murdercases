// Microscopio de comparación (fases 34 y 73). Dos medias balas partidas por una raya: a la izquierda, la que se sacó
// del cuerpo; a la derecha, la de prueba del arma que se elija.
//  1. El tanque: al elegir un arma, el laboratorio la dispara en agua y recupera la bala entera.
//  2. Girar: se arrastra la bala de prueba arriba o abajo. Con el arma buena, en un solo giro, cada raya sigue al otro
//     lado y las dos mitades parecen una sola bala. El anillo de la esquina va pintando lo que ya se ha girado.
// En automático la app descarta las de otra clase de cañón y las que han dado la vuelta entera, y la buena se engancha al
// pasar cerca. En manual todo es a ojo, y la bala del cuerpo viene aplastada en un tramo.
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as RKeyboardEvent } from 'react';
import { GUNS, WINDOW, angDist, evidenceMarks, landCentres, matchGun, microAligned, microScore, sameClass, testMarks, type Stria } from '../game/microscope';
import type { GunRef, MicroTask } from '../game/types';
import { useT } from '../i18n';
import { MICROX } from '../i18n/microx';
import { useDraft } from '../lib/draft';
import { svgPoint } from '../lib/svgPoint';
import { buzz, feedback } from '../ui/Kit';
import { useSubmit } from './BallisticsTask';

const VW = 320;
const VH = 240;
const CX = VW / 2;
/** Unidades del dibujo por grado de bala. */
const PPD = 2;
const TOP = (VH - WINDOW * PPD) / 2;
const BOT = TOP + WINDOW * PPD;
const mod = (a: number) => ((a % 360) + 360) % 360;
export const MICRO_VW = VW;
export const MICRO_VH = VH;
/** La vuelta entera se cuenta en tramos de 10°. */
const BINS = 36;

export function MicroLab({ task, solved, onSubmit }: { task: MicroTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { lang } = useT();
  const X = MICROX[lang];
  const d = task.micro;
  const auto = d.calc === 'auto' && !solved;
  const ev = useMemo(() => matchGun(d), [d]);
  const evMarks = useMemo(() => evidenceMarks(d), [d]);
  const [gunId, setGunId] = useDraft<string>('microGun', solved ? d.match : '', !solved);
  const [fired, setFired] = useDraft<string[]>('microFired', solved ? [d.match] : [], !solved);
  const [rolls, setRolls] = useDraft<Record<string, number>>('microRolls', solved ? { [d.match]: d.offset } : {}, !solved);
  const [seen, setSeen] = useDraft<Record<string, number[]>>('microSeen', {}, !solved);
  const gun = d.guns.find((g) => g.id === gunId) ?? null;
  const ready = !!gun && fired.includes(gun.id);
  const roll = gun ? (rolls[gun.id] ?? 0) : 0;
  const aligned = !!gun && ready && microAligned(d, gun.id, roll);
  const { busy, shake, send } = useSubmit(onSubmit);
  const root = useRef<HTMLDivElement>(null);
  const live = useRef(roll);
  live.current = roll;

  const turned = (g: GunRef) => (seen[g.id]?.length ?? 0) >= BINS;
  const out = (g: GunRef) => auto && fired.includes(g.id) && (!sameClass(g, ev) || (g.id !== d.match && turned(g)));

  const setRoll = (v: number) => {
    if (!gun) return;
    let r = mod(Math.round(v));
    // En automático, la buena se engancha al pasar cerca
    if (auto && gun.id === d.match && angDist(r, d.offset) <= 5) r = d.offset;
    if (r === live.current) return;
    // Lo que se ha girado de golpe también cuenta
    const step = ((r - live.current + 540) % 360) - 180;
    const bins = new Set(seen[gun.id] ?? []);
    for (let k = 0; k <= Math.abs(step); k += 5) bins.add(Math.floor(mod(live.current + Math.sign(step) * k) / 10));
    bins.add(Math.floor(r / 10));
    if (bins.size !== (seen[gun.id]?.length ?? 0)) setSeen((m) => ({ ...m, [gun.id]: [...bins] }));
    live.current = r;
    setRolls((m) => ({ ...m, [gun.id]: r }));
    if (microAligned(d, gun.id, r)) feedback('clue', 14);
    else if (r % 6 === 0) buzz(3);
  };
  const choose = (id: string) => {
    setGunId(id);
    feedback('tap', 8);
    requestAnimationFrame(() => {
      const v = root.current?.querySelector('.mcx-view');
      const b = v?.getBoundingClientRect();
      if (b && (b.top < 60 || b.bottom > window.innerHeight)) v!.scrollIntoView({ block: 'center' });
    });
  };
  const says = !gun || !ready || !auto ? null : !sameClass(gun, ev) ? X.other : aligned ? X.all : out(gun) ? X.turned : null;

  return (
    <div
      ref={root}
      className={`bpa micro ${shake ? 'shake' : ''}`}
      data-gun={gunId}
      data-fired={ready ? 1 : 0}
      data-roll={roll}
      data-score={gun ? Math.round(microScore(d, gun.id, roll) * 100) : 0}
      data-aligned={aligned ? 1 : 0}
    >
      <p className="lock-prompt">{task.prompt}</p>
      {!solved && <p className="fbx-do">{ready ? X.roll : X.choose}</p>}

      {gun && !ready ? (
        <Tank key={gun.id} label={X.fire} onDone={() => setFired((x) => (x.includes(gun.id) ? x : [...x, gun.id]))} />
      ) : (
        <Scope ev={ev} evMarks={evMarks} offset={d.offset} damage={d.damage} gun={ready ? gun : null} roll={roll} aligned={aligned} seen={gun ? (seen[gun.id] ?? []) : []} labels={[X.body, X.test]} hint={X.roll} still={solved || !gun} onRoll={setRoll} at={live} />
      )}
      <p className={`fbx-saw ${aligned ? 'ok' : ''}`} role="status">
        {says ?? '\u00a0'}
      </p>

      <div className="tmk-rack">
        {d.guns.map((g) => (
          <button key={g.id} type="button" data-card={g.id} data-out={out(g) ? 1 : 0} aria-pressed={g.id === gunId} disabled={solved} onClick={() => choose(g.id)}>
            <Pistol model={g.model} />
            <b>{GUNS[g.model].name}</b>
            <span>{task.options.find((o) => o.id === g.id)?.label ?? g.id}</span>
          </button>
        ))}
      </div>

      {!solved && (
        <button className="btn btn-primary btn-block" data-act="micro-pick" data-pick={gunId} disabled={busy || !ready} onClick={() => gun && send(gun.id)}>
          🔬 {X.submit}
        </button>
      )}
    </div>
  );
}

// ================================================================ 1. El tanque de agua

function Tank({ label, onDone }: { label: string; onDone: () => void }) {
  useEffect(() => {
    feedback('stamp', 30);
    const t = setTimeout(onDone, 1250);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const id = `tk${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg className="fbx-scope still mcx-view mcx-tank" viewBox={`0 0 ${VW} ${VH}`} role="img" aria-label={label}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7cc4d8" />
          <stop offset="1" stopColor="#0f3f58" />
        </linearGradient>
      </defs>
      <rect width={VW} height={VH} fill="#1b2025" />
      <path d={`M0 ${VH - 34} H${VW} V${VH} H0 Z`} fill="#2d2a26" />
      <rect x="58" y="42" width="258" height="166" rx="5" fill={`url(#${id})`} opacity=".92" />
      <path d="M58 50 q 16 -6 32 0 t 32 0 t 32 0 t 32 0 t 32 0 t 32 0 t 32 0 t 34 0" stroke="#e6fbff" strokeWidth="2.4" fill="none" opacity=".8" />
      <path d="M80 60 L120 200 M150 58 L176 204" stroke="#fff" strokeWidth="14" opacity=".08" />
      <rect x="58" y="34" width="258" height="174" rx="5" fill="none" stroke="#cfe3ea" strokeWidth="3" opacity=".75" />
      {/* El arma, metida en su soporte */}
      <path d="M-4 100 H44 Q50 100 50 106 V122 Q50 126 44 126 H-4 Z" fill="#3c444c" stroke="#111" />
      <path d="M-4 104 H48" stroke="#fff" strokeWidth="2" opacity=".3" />
      <circle cx="58" cy="113" r="8" fill="#0a0c0e" stroke="#cfe3ea" strokeWidth="2.4" />
      <path className="flash" d="M52 113 l26 -16 l-8 14 l24 2 l-24 4 l8 14 Z" fill="#ffd76a" />
      <g className="trail" fill="none" stroke="#eafcff" strokeWidth="1.3">
        {Array.from({ length: 22 }, (_, i) => (
          <circle key={i} cx={76 + i * 7.4} cy={113 + (((i * 7) % 5) - 2) * 2.1} r={2 + ((i * 3) % 4) * 1.1} style={{ animationDelay: `${i * 22}ms` }} />
        ))}
      </g>
      <g className="slug">
        <path d="M0 -8 H16 C 27 -8, 33 -3, 33 0 C 33 3, 27 8, 16 8 H0 Z" fill="#c9854a" stroke="#4a260d" strokeWidth="1.2" />
        <path d="M2 -4 H20" stroke="#fff" strokeWidth="2" opacity=".55" />
      </g>
    </svg>
  );
}

// ================================================================ 2. Las dos medias balas

function Scope({
  ev,
  evMarks,
  offset,
  damage,
  gun,
  roll,
  aligned,
  seen,
  labels,
  hint,
  still,
  onRoll,
  at,
}: {
  ev: GunRef;
  evMarks: Stria[];
  offset: number;
  damage: [number, number][];
  gun: GunRef | null;
  roll: number;
  aligned: boolean;
  seen: number[];
  labels: [string, string];
  hint: string;
  still: boolean;
  onRoll: (r: number) => void;
  at: { current: number };
}) {
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ y: number; roll: number } | null>(null);
  const [held, setHeld] = useState(false);
  const key = (e: RKeyboardEvent) => {
    const n = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0;
    if (!n) return;
    e.preventDefault();
    onRoll(at.current + n * (e.shiftKey ? 10 : 1));
  };
  return (
    <svg
      ref={svg}
      className={`fbx-scope mcx-view ${still ? 'still' : ''}`}
      viewBox={`0 0 ${VW} ${VH}`}
      role={still ? 'img' : 'slider'}
      tabIndex={still ? undefined : 0}
      aria-label={hint}
      aria-valuemin={still ? undefined : 0}
      aria-valuemax={still ? undefined : 359}
      aria-valuenow={still ? undefined : roll}
      data-act="micro-field"
      onPointerDown={(e) => {
        if (still) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { y: svgPoint(svg.current!, e).y, roll: at.current };
        setHeld(true);
      }}
      // Hacia abajo bajan las rayas (el giro disminuye)
      onPointerMove={(e) => drag.current && onRoll(drag.current.roll - (svgPoint(svg.current!, e).y - drag.current.y) / PPD)}
      onPointerUp={() => ((drag.current = null), setHeld(false))}
      onPointerCancel={() => ((drag.current = null), setHeld(false))}
      onKeyDown={still ? undefined : key}
    >
      <FieldArt ev={ev} evMarks={evMarks} offset={offset} damage={damage} gun={gun} roll={roll} aligned={aligned} />
      <Ring x={25} y={VH - 25} gun={ev} turn={offset} />
      {gun && <Ring x={VW - 25} y={VH - 25} gun={gun} turn={roll} seen={seen} />}
      <g className="fbx-cap tmk-cap">
        <text x="8" y="17">
          {labels[0]}
        </text>
        {gun && (
          <text x={VW - 8} y="17" style={{ textAnchor: 'end' }}>
            {labels[1]}
          </text>
        )}
      </g>
      {gun && !held && !still && !aligned && seen.length < 3 && (
        <g className="fbx-way tmk-up" transform={`translate(${CX + 62} ${VH / 2})`}>
          <path d="M0 24 V-24 M-9 -15 L0 -25 L9 -15 M-9 15 L0 25 L9 15" />
        </g>
      )}
    </svg>
  );
}

/** Lo que se ve por el ocular: las dos medias balas partidas por la raya. Sin arma, la mitad derecha queda vacía. */
export function FieldArt({ ev, evMarks, offset, damage, gun, roll, aligned }: { ev: GunRef; evMarks: Stria[]; offset: number; damage: [number, number][]; gun: GunRef | null; roll: number; aligned: boolean }) {
  const id = `mf${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  // La punta de la del cuerpo se abrió como una seta; la de prueba está entera.
  const left = `M${CX} ${TOP} H46 C 40 ${TOP - 2}, 38 ${TOP - 12}, 24 ${TOP - 10} C 6 ${TOP - 4}, 14 ${TOP + 22}, 5 ${TOP + 40} C -2 ${TOP + 62}, 12 ${TOP + 76}, 6 ${TOP + 100} C 0 ${TOP + 128}, 15 ${TOP + 138}, 8 ${TOP + 162} C 4 ${TOP + 186}, 14 ${BOT + 12}, 30 ${BOT + 9} C 42 ${BOT + 6}, 38 ${BOT}, 48 ${BOT} H${CX} Z`;
  const right = `M${CX} ${TOP} H238 C 282 ${TOP}, 312 ${TOP + 52}, 313 ${VH / 2} C 312 ${BOT - 52}, 282 ${BOT}, 238 ${BOT} H${CX} Z`;
  return (
    <>
      <defs>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b1d0a" />
          <stop offset="0.12" stopColor="#8a4e24" />
          <stop offset="0.36" stopColor="#e2a066" />
          <stop offset="0.46" stopColor="#ffd9ae" />
          <stop offset="0.58" stopColor="#d28b4e" />
          <stop offset="0.86" stopColor="#7c4219" />
          <stop offset="1" stopColor="#2f1606" />
        </linearGradient>
        <radialGradient id={`${id}b`} cx="50%" cy="45%" r="75%">
          <stop offset="0" stopColor="#39434b" />
          <stop offset="1" stopColor="#0c0f12" />
        </radialGradient>
        <linearGradient id={`${id}n`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity=".6" />
          <stop offset=".34" stopColor="#000" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}m`} x1="1" x2="0" y1="0" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity=".65" />
          <stop offset=".45" stopColor="#000" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${id}l`}>
          <path d={left} />
        </clipPath>
        <clipPath id={`${id}r`}>
          <path d={right} />
        </clipPath>
      </defs>
      <rect width={VW} height={VH} fill={`url(#${id}b)`} />
      <g clipPath={`url(#${id}l)`}>
        <rect width={CX} height={VH} fill={`url(#${id}c)`} />
        <Side x0={0} x1={CX} marks={evMarks} lands={landCentres(ev, offset)} model={ev.model} from={44} to={CX} />
        {damage.map(([a, b]) => (
          <Crush key={a} y0={TOP + a * PPD} y1={TOP + b * PPD} />
        ))}
        <path d={`M44 ${TOP - 4} C 30 ${TOP + 40}, 52 ${TOP + 70}, 36 ${TOP + 104} C 30 ${TOP + 140}, 50 ${TOP + 160}, 42 ${BOT + 6} L-4 ${BOT + 20} V${TOP - 20} Z`} fill="#6d3714" opacity=".55" />
        <path d={`M44 ${TOP - 4} C 30 ${TOP + 40}, 52 ${TOP + 70}, 36 ${TOP + 104} C 30 ${TOP + 140}, 50 ${TOP + 160}, 42 ${BOT + 6} M16 ${TOP + 30} l22 10 M10 ${TOP + 84} l24 4 M14 ${TOP + 150} l24 -8`} stroke="#2a1105" strokeWidth="2.2" fill="none" opacity=".8" />
        <rect width={CX} height={VH} fill={`url(#${id}n)`} />
      </g>
      <path d={left} fill="none" stroke="#1b0b03" strokeWidth="1.6" />
      {gun ? (
        <g>
          <g clipPath={`url(#${id}r)`}>
            <rect x={CX} width={CX} height={VH} fill={`url(#${id}c)`} />
            <Side x0={CX} x1={VW} marks={testMarks(gun, roll)} lands={landCentres(gun, roll)} model={gun.model} from={CX} to={236} />
            <rect x={CX} width={CX} height={VH} fill={`url(#${id}m)`} />
            <path d={`M238 ${TOP} C 246 ${TOP + 60}, 246 ${BOT - 60}, 238 ${BOT}`} stroke="#2a1105" strokeWidth="1.6" fill="none" opacity=".6" />
          </g>
          <path d={right} fill="none" stroke="#1b0b03" strokeWidth="1.6" />
        </g>
      ) : (
        <path d={right} fill="#ffffff0a" stroke="#fff" strokeOpacity=".45" strokeWidth="2" strokeDasharray="7 7" />
      )}
      <path d={`M${CX} 0 V${VH}`} className={`mcx-split ${aligned ? 'ok' : ''}`} />
    </>
  );
}

/** Los surcos del cañón y las rayas finas de una mitad. Se inclinan según el giro del cañón y siguen de lado a lado. */
function Side({ x0, x1, marks, lands, model, from, to }: { x0: number; x1: number; marks: Stria[]; lands: number[]; model: string; from: number; to: number }) {
  const { lands: n, twist } = GUNS[model];
  // Con giro a la derecha las marcas suben hacia la derecha; con giro a la izquierda, bajan.
  const lean = (twist === 'R' ? -1 : 1) * 0.075;
  const y = (deg: number, x: number) => TOP + deg * PPD + (x - CX) * lean;
  const half = ((360 / n) * 0.42 * PPD) / 2;
  const band = (c: number, a: number, b: number) => `${x0},${y(c, x0) + a} ${x1},${y(c, x1) + a} ${x1},${y(c, x1) + b} ${x0},${y(c, x0) + b}`;
  return (
    <g>
      {lands.map((c) => (
        <g key={c.toFixed(1)}>
          <polygon points={band(c, -half, half)} fill="#2a1105" opacity=".3" />
          <polygon points={band(c, -half - 1.6, -half + 0.6)} fill="#160802" opacity=".75" />
          <polygon points={band(c, half - 0.6, half + 1.4)} fill="#ffe2bd" opacity=".6" />
        </g>
      ))}
      {marks.map((m) => {
        const w = m.w === 1 ? 0.9 : m.w === 2 ? 1.9 : 3.3;
        return (
          <g key={m.y} data-y={m.y}>
            <line x1={from} x2={to} y1={y(m.y, from) + w * 0.6} y2={y(m.y, to) + w * 0.6} stroke="#ffe8c8" strokeWidth={w * 0.5} opacity=".5" />
            <line x1={from} x2={to} y1={y(m.y, from)} y2={y(m.y, to)} stroke="#210d03" strokeWidth={w} opacity=".88" />
          </g>
        );
      })}
    </g>
  );
}

/** El tramo aplastado por el impacto: ahí no quedan rayas. */
function Crush({ y0, y1 }: { y0: number; y1: number }) {
  const h = y1 - y0;
  return (
    <g className="micro-damage">
      <path d={`M46 ${y0 + h * 0.5} C 50 ${y0 + 2}, 76 ${y0 - 6}, 104 ${y0 + 3} S 140 ${y0 - 3}, ${CX + 4} ${y0 - 1} V${y1 + 2} C 128 ${y1 - 5}, 82 ${y1 + 8}, 58 ${y1 - 3} Q 44 ${y1 - 6} 46 ${y0 + h * 0.5} Z`} fill="#8e5023" stroke="#2a1105" strokeWidth="1.4" />
      {Array.from({ length: 9 }, (_, i) => (
        <path key={i} d={`M${56 + i * 11.4} ${y0 + 4 + ((i * 7) % 5)} l${7 - ((i * 5) % 13)} ${h * 0.4} l${((i * 3) % 9) - 3} ${h * 0.42}`} stroke={i % 2 ? '#3c1c09' : '#e9ab70'} strokeWidth={1.4 + (i % 3) * 0.5} fill="none" opacity=".6" />
      ))}
    </g>
  );
}

/** La bala vista de frente: un diente por surco. En la de prueba se pinta lo que ya se ha girado. */
function Ring({ x, y, gun, turn, seen }: { x: number; y: number; gun: GunRef; turn: number; seen?: number[] }) {
  const n = GUNS[gun.model].lands;
  const R = 15;
  const at = (deg: number, r: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
  };
  return (
    <g transform={`translate(${x} ${y})`} className="mcx-ring" data-lands={n}>
      <circle r={R + 7} fill="#0009" />
      {seen?.map((b) => (
        <path key={b} d={`M${at(b * 10 - 0.5, R + 4)} A${R + 4} ${R + 4} 0 0 1 ${at(b * 10 + 10.5, R + 4)}`} stroke="var(--tape)" strokeWidth="3.4" fill="none" />
      ))}
      <circle r={R} fill="#c9854a" stroke="#3b1d0a" strokeWidth="1.2" />
      <circle r={R * 0.55} fill="#a3602c" />
      {Array.from({ length: n }, (_, k) => {
        const a = gun.phase - turn + (k * 360) / n;
        return <path key={k} d={`M${at(a, R * 0.7)} L${at(a, R + 0.6)}`} stroke="#1b0b03" strokeWidth="3.4" />;
      })}
    </g>
  );
}

/** Silueta de cada pistola requisada. */
function Pistol({ model }: { model: string }) {
  const steel = { brenner: '#3d454d', orsa: '#59626a', kessler: '#2a2f35', corvo: '#4b4a4c', vigo: '#6a7178' }[model] ?? '#3d454d';
  const grip = { brenner: '#1c1f23', orsa: '#7a4a26', kessler: '#1a1c1f', corvo: '#8a5327', vigo: '#26292d' }[model] ?? '#1c1f23';
  if (model === 'corvo')
    return (
      <svg viewBox="0 0 140 74" aria-hidden="true">
        <g stroke="#0008" strokeWidth="1.2" strokeLinejoin="round">
          <path d="M92 32 L118 36 C 126 48, 126 62, 118 70 C 110 72, 102 70, 98 64 C 98 50, 94 44, 88 40 Z" fill={grip} />
          <path d="M4 17 H50 V13 H112 L122 9 V24 L116 34 H72 V52 H48 V26 H4 Z" fill={steel} />
          <path d="M74 34 C 74 48, 92 48, 90 34" fill="none" stroke={steel} strokeWidth="3.4" />
          <path d="M8 19 H50 M54 16 H110" stroke="#fff" strokeWidth="1.6" opacity=".4" />
          <path d="M54 34 V48 M60 34 V48 M66 34 V48" stroke="#0007" strokeWidth="1.4" />
        </g>
      </svg>
    );
  const long = model === 'orsa' ? 8 : model === 'kessler' ? 24 : 14;
  return (
    <svg viewBox="0 0 140 74" aria-hidden="true">
      <g stroke="#0008" strokeWidth="1.2" strokeLinejoin="round">
        <path d={model === 'vigo' ? 'M86 34 L116 34 L124 70 L98 70 Z' : 'M88 34 L118 34 C 118 46, 126 58, 128 70 L102 71 C 98 60, 92 50, 88 42 Z'} fill={grip} />
        <path d={`M${long} 28 H120 L116 38 H${long + 8} Q${long} 38 ${long} 32 Z`} fill={steel} />
        <path d="M66 38 C 66 56, 90 56, 88 38" fill="none" stroke={steel} strokeWidth="3.8" />
        <path d="M78 38 q -4 8 2 11" fill="none" stroke="#0a0a0a" strokeWidth="2.6" />
        <path d={model === 'kessler' ? `M${long - 2} 10 H112 Q122 10 123 20 V28 H${long - 2} Z` : `M${long - 2} 11 H118 V28 H${long - 2} Z`} fill={steel} />
        <path d={`M${long + 2} 14 H112`} stroke="#fff" strokeWidth="1.8" opacity=".42" />
        <path d="M98 14 V26 M102 14 V26 M106 14 V26 M110 14 V26" stroke="#000" strokeWidth="1.5" opacity=".5" />
        <rect x="62" y="14" width="18" height="7" rx="1" fill="#0009" stroke="none" />
        <path d={`M${long + 3} 11 v-4 h4 v4 M110 11 v-4 h6 v4`} fill={steel} />
        {model === 'orsa' && <path d="M96 42 L120 62 M100 58 L118 44" stroke="#0005" />}
        {model === 'vigo' && <path d={`M${long - 6} 16 h6 v8 h-6 Z`} fill="#8d959c" />}
      </g>
    </svg>
  );
}

/** La base de la bala vista de frente: las muescas de los campos alrededor (giran con la bala). */
export function Base({ gun, turn, label, show }: { gun: GunRef; turn: number; label: string; show: string }) {
  const n = GUNS[gun.model].lands;
  const notches = Array.from({ length: n }, (_, k) => ((gun.phase - turn + (k * 360) / n) * Math.PI) / 180);
  return (
    <figure className="micro-base" data-lands={n}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx={32} cy={32} r={27} className="micro-base-rim" />
        <circle cx={32} cy={32} r={19} className="micro-base-core" />
        {notches.map((a, i) => (
          <line key={i} x1={32 + Math.cos(a) * 20} y1={32 + Math.sin(a) * 20} x2={32 + Math.cos(a) * 27} y2={32 + Math.sin(a) * 27} className="micro-base-notch" />
        ))}
      </svg>
      <figcaption>
        <b>{label}</b>
        <span>{show}</span>
      </figcaption>
    </figure>
  );
}
