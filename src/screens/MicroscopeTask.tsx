// Microscopio de comparación (fase 34). El campo del ocular está partido por una raya: a la izquierda, la bala sacada
// del cuerpo; a la derecha, la bala de prueba del arma que esté en la platina. El gesto es rodar la bala de prueba
// arrastrándola arriba o abajo: sus estrías suben o bajan, y con el arma buena, en un solo giro, cada raya sigue al otro
// lado con su mismo grosor.
//  · Automático (Novato/Detective): la app tacha las armas de otra clase, mide la concordancia y la bala se engancha
//    cuando está cerca.
//  · Manual (Inspector/Leyenda): la clase se saca a ojo (campos de la base, inclinación de las marcas) y la bala del
//    cuerpo viene deformada en un tramo.
import { useMemo, useRef, type KeyboardEvent as RKeyboardEvent, type PointerEvent as RPointerEvent } from 'react';
import { GUNS, WINDOW, angDist, evidenceMarks, landCentres, matchGun, microAligned, microScore, sameClass, testMarks, type Stria } from '../game/microscope';
import type { GunRef, MicroTask } from '../game/types';
import { useT } from '../i18n';
import { useDraft } from '../lib/draft';
import { buzz, feedback } from '../ui/Kit';
import { useSubmit } from './BallisticsTask';

// Campo del ocular (unidades del SVG).
const VW = 300;
const VH = 260;
const CX = VW / 2;
const CY = VH / 2;
const R = 126;
/** Píxeles por grado de bala. */
const PPD = 2.2;
const TOP = CY - (WINDOW * PPD) / 2;
const mod = (a: number) => ((a % 360) + 360) % 360;
export const MICRO_VW = VW;
export const MICRO_VH = VH;

export function MicroLab({ task, solved, onSubmit }: { task: MicroTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f } = useT();
  const T = s.micro;
  const d = task.micro;
  const auto = d.calc === 'auto';
  const ev = useMemo(() => matchGun(d), [d]);
  const evMarks = useMemo(() => evidenceMarks(d), [d]);
  const nameOf = (id: string) => task.options.find((o) => o.id === id)?.label ?? id;
  const [gunId, setGunId] = useDraft<string>('microGun', solved ? d.match : d.guns[0].id, !solved);
  const [rolls, setRolls] = useDraft<Record<string, number>>('microRolls', solved ? { [d.match]: d.offset } : {}, !solved);
  const gun = d.guns.find((g) => g.id === gunId) ?? d.guns[0];
  const roll = rolls[gun.id] ?? 0;
  const score = Math.round(microScore(d, gun.id, roll) * 100);
  const aligned = microAligned(d, gun.id, roll);
  const offClass = (g: GunRef) => auto && !sameClass(g, ev);
  const { busy, shake, send } = useSubmit(onSubmit);

  const setRoll = (v: number) => {
    const r = mod(Math.round(v));
    setRolls((m) => ({ ...m, [gun.id]: r }));
    return r;
  };
  /** Al soltar: en automático, si la buena está a pocos grados, se engancha. */
  const settle = (r: number) => {
    if (auto && gun.id === d.match && angDist(r, d.offset) <= 4 && r !== d.offset) {
      setRoll(d.offset);
      feedback('clue', 12);
      return;
    }
    if (microAligned(d, gun.id, r)) feedback('clue', 12);
  };

  // Arrastrar la bala de prueba (la mitad derecha del campo, o el campo entero) arriba o abajo para rodarla.
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ y: number; roll: number; scale: number } | null>(null);
  const lastTick = useRef(roll);
  const down = (e: RPointerEvent<SVGSVGElement>) => {
    const el = svg.current;
    if (!el) return;
    el.setPointerCapture?.(e.pointerId);
    const box = el.getBoundingClientRect();
    drag.current = { y: e.clientY, roll, scale: VH / box.height };
    lastTick.current = roll;
  };
  const move = (e: RPointerEvent<SVGSVGElement>) => {
    const g = drag.current;
    if (!g) return;
    // Arrastrar hacia abajo baja las marcas (el giro disminuye).
    const r = setRoll(g.roll - ((e.clientY - g.y) * g.scale) / PPD);
    if (Math.abs(r - lastTick.current) >= 3) {
      lastTick.current = r;
      buzz(4);
    }
  };
  const up = () => {
    if (!drag.current) return;
    drag.current = null;
    settle(roll);
  };
  const step = (n: number) => {
    const r = setRoll(roll + n);
    feedback('tap', 6);
    settle(r);
  };
  const onKey = (e: RKeyboardEvent) => {
    if (e.key === 'ArrowUp') step(e.shiftKey ? 10 : 1);
    else if (e.key === 'ArrowDown') step(e.shiftKey ? -10 : -1);
    else return;
    e.preventDefault();
  };

  const twistWord = (g: GunRef) => (GUNS[g.model].twist === 'R' ? T.twistR : T.twistL);
  const classLine = (g: GunRef) => `${f(T.lands, { n: GUNS[g.model].lands })} · ${twistWord(g)}`;

  return (
    <div className={`bpa micro ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <div className="tech-view micro-view" data-gun={gun.id} data-roll={roll} data-score={score} data-aligned={aligned ? 1 : 0}>
        <div className="micro-heads">
          <span>{T.evidence}</span>
          <span>{f(T.test, { gun: GUNS[gun.model].name })}</span>
        </div>
        <svg
          ref={svg}
          className="micro-field"
          viewBox={`0 0 ${VW} ${VH}`}
          role="slider"
          tabIndex={0}
          aria-label={T.rollHelp}
          aria-valuemin={0}
          aria-valuemax={359}
          aria-valuenow={roll}
          aria-valuetext={f(T.roll, { n: roll })}
          data-act="micro-field"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onKeyDown={onKey}
        >
          <FieldArt ev={ev} evMarks={evMarks} offset={d.offset} damage={d.damage} gun={gun} roll={roll} aligned={aligned} />
        </svg>
        <div className="micro-controls">
          <button type="button" className="btn btn-ghost micro-roll" data-act="roll-up" aria-label={T.rollUp} onClick={() => step(1)}>
            ▲
          </button>
          <span className="micro-readout">
            {f(T.roll, { n: roll })}
            {auto && <b className={`micro-score ${aligned ? 'ok' : ''}`}>{f(T.score, { n: score })}</b>}
          </span>
          <button type="button" className="btn btn-ghost micro-roll" data-act="roll-down" aria-label={T.rollDown} onClick={() => step(-1)}>
            ▼
          </button>
        </div>
        <div className="micro-bases">
          <Base gun={ev} turn={d.offset} label={T.evidence} show={auto ? classLine(ev) : T.base} />
          <Base gun={gun} turn={roll} label={GUNS[gun.model].name} show={classLine(gun)} />
        </div>
      </div>
      <p className="muted small">{aligned ? `✓ ${T.aligned}` : auto ? T.autoHelp : T.manualHelp}</p>

      <p className="dna-refs-title">{T.gunsTitle}</p>
      <div className="micro-guns">
        {d.guns.map((g) => (
          <button
            key={g.id}
            type="button"
            className={`micro-gun ${g.id === gun.id ? 'on' : ''} ${offClass(g) ? 'off' : ''}`}
            aria-pressed={g.id === gun.id}
            data-gun={g.id}
            onClick={() => {
              setGunId(g.id);
              feedback('tap', 6);
            }}
          >
            <span className="micro-gun-owner">{f(T.owner, { name: nameOf(g.id) })}</span>
            <span className="micro-gun-model">{GUNS[g.model].name}</span>
            <span className="micro-gun-class">{offClass(g) ? `✗ ${T.classOff}` : classLine(g)}</span>
          </button>
        ))}
      </div>

      {!auto && (
        <aside className="fib-refs micro-key">
          <h5>{T.keyTitle}</h5>
          <ul className="fib-key">
            <li>{T.keyLands}</li>
            <li>{T.keyTwistR}</li>
            <li>{T.keyTwistL}</li>
            <li>{T.keyFine}</li>
          </ul>
        </aside>
      )}

      {solved ? (
        <p className="bpa-origin" data-match={d.match}>
          🔬 {f(T.matched, { name: nameOf(d.match) })}
        </p>
      ) : (
        <button className="btn btn-primary btn-block" data-act="micro-pick" data-pick={gun.id} disabled={busy} onClick={() => send(gun.id)}>
          🔬 {f(T.pick, { name: nameOf(gun.id) })}
        </button>
      )}
    </div>
  );
}

/** Lo que se ve por el ocular: las dos medias balas partidas por la raya, con la viñeta del campo. */
export function FieldArt({ ev, evMarks, offset, damage, gun, roll, aligned }: { ev: GunRef; evMarks: Stria[]; offset: number; damage: [number, number][]; gun: GunRef; roll: number; aligned: boolean }) {
  return (
    <>
      <defs>
        <clipPath id="micro-eye">
          <circle cx={CX} cy={CY} r={R} />
        </clipPath>
        <linearGradient id="micro-cyl" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a2412" />
          <stop offset="0.18" stopColor="#8d5a2b" />
          <stop offset="0.5" stopColor="#d79a5c" />
          <stop offset="0.82" stopColor="#8d5a2b" />
          <stop offset="1" stopColor="#3a2412" />
        </linearGradient>
        <radialGradient id="micro-vig" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0.72" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.75" />
        </radialGradient>
      </defs>
      <circle cx={CX} cy={CY} r={R + 6} className="micro-rim" />
      <g clipPath="url(#micro-eye)">
        <rect x={0} y={0} width={VW} height={VH} fill="#0c0a08" />
        <Half side="L" marks={evMarks} lands={landCentres(ev, offset)} landsN={GUNS[ev.model].lands} twist={GUNS[ev.model].twist} damage={damage} />
        <Half side="R" marks={testMarks(gun, roll)} lands={landCentres(gun, roll)} landsN={GUNS[gun.model].lands} twist={GUNS[gun.model].twist} damage={[]} />
        <rect x={0} y={0} width={VW} height={VH} fill="url(#micro-vig)" />
      </g>
      <line x1={CX} x2={CX} y1={CY - R} y2={CY + R} className="micro-split" />
      {aligned && <circle cx={CX} cy={CY} r={R - 2} className="micro-ok" />}
    </>
  );
}

/** Media bala en el campo: el cilindro con sus campos, las estrías finas (inclinadas por el giro) y, en la dubitada, el
 *  tramo deformado por el impacto. */
function Half({ side, marks, lands, landsN, twist, damage }: { side: 'L' | 'R'; marks: Stria[]; lands: number[]; landsN: number; twist: 'R' | 'L'; damage: [number, number][] }) {
  const x0 = side === 'L' ? CX - R : CX;
  const x1 = side === 'L' ? CX : CX + R;
  const y = (deg: number) => TOP + deg * PPD;
  // Las marcas suben hacia la derecha con giro a la derecha (/), y bajan con giro a la izquierda (\).
  const tilt = (twist === 'R' ? -1 : 1) * 5;
  const landW = (360 / landsN) * 0.42 * PPD;
  return (
    <g className={`micro-half ${side}`}>
      <rect x={x0} y={TOP} width={x1 - x0} height={WINDOW * PPD} fill="url(#micro-cyl)" />
      {lands.map((c) => (
        <polygon
          key={c.toFixed(1)}
          className="micro-land"
          points={`${x0},${y(c) - landW / 2 - tilt} ${x1},${y(c) - landW / 2 + tilt} ${x1},${y(c) + landW / 2 + tilt} ${x0},${y(c) + landW / 2 - tilt}`}
        />
      ))}
      {marks.map((m) => (
        <line
          key={m.y}
          className="micro-stria"
          data-y={m.y}
          x1={x0}
          x2={x1}
          y1={y(m.y) - tilt}
          y2={y(m.y) + tilt}
          strokeWidth={m.w === 1 ? 0.7 : m.w === 2 ? 1.4 : 2.3}
        />
      ))}
      {damage.map(([a, b]) => (
        <path
          key={a}
          className="micro-damage"
          d={`M${x0} ${y(a)} Q${(x0 + x1) / 2} ${y(a) - 6} ${x1} ${y(a) + 3} L${x1} ${y(b) - 2} Q${(x0 + x1) / 2} ${y(b) + 7} ${x0} ${y(b)} Z`}
        />
      ))}
    </g>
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
