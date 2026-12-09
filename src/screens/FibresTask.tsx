// Pelos y fibras (fase 33), como en el laboratorio del criminalista:
//  1. Cinta: se frota la cinta adhesiva sobre la manga de la víctima (el gesto: pasar el dedo de lado a lado hasta
//     apretarla entera) y se levanta.
//  2. Microscopio: cada resto pegado se mira de cerca. Pelo humano (médula fina o ninguna), de animal (médula ancha en
//     escalera) o fibra (grosor uniforme, sin raíz); y la raíz: arrancada (estirada, con tejido) o caída (bulbo seco).
//     En automático la app etiqueta cada resto; en manual hay referencias (pelo y ropa de la víctima) y una chuleta.
import { useMemo, useRef, type PointerEvent as RPointerEvent } from 'react';
import { FABRIC_INK, HAIR_INK, pulledTrace } from '../game/fibres';
import { FIBRE_TEXT } from '../game/fibresText';
import type { FabricId, FibreTask, FibreTrace, HairColour } from '../game/types';
import { useT } from '../i18n';
import { useDraft } from '../lib/draft';
import { buzz, feedback } from '../ui/Kit';
import { Steps, useSubmit } from './BallisticsTask';
import { Question } from './BloodTask';

const COLS = 10;
const ROWS = 2;
const NEED = Math.ceil(COLS * ROWS * 0.75);

export function FibreLab({ task, solved, onSubmit }: { task: FibreTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f, lang } = useT();
  const T = s.fibres;
  const X = FIBRE_TEXT[lang];
  const d = task.fibres;
  const auto = d.calc === 'auto';
  const all = useMemo(() => Array.from({ length: COLS * ROWS }, (_, i) => i), []);
  const [step, setStep] = useDraft<number>('fstep', solved ? 1 : 0, !solved);
  const [cells, setCells] = useDraft<number[]>('ftape', solved ? all : [], !solved);
  const [lifted, setLifted] = useDraft<boolean>('flift', solved, !solved);
  const [zoom, setZoom] = useDraft<string | null>('fzoom', solved ? (pulledTrace(d)?.id ?? null) : null, !solved);
  const [pick, setPick] = useDraft<string | null>('fpick', solved ? task.answer : null, !solved);
  const { busy, shake, send } = useSubmit(onSubmit);
  const pressed = Math.round((cells.length / (COLS * ROWS)) * 100);
  const ready = cells.length >= NEED;

  const label = (t: FibreTrace) =>
    t.kind === 'fibre'
      ? f(T.labFibre, { f: X.fabrics[t.fabric!] })
      : t.kind === 'animal'
        ? f(T.labAnimal, { a: X.animals[t.animal!] })
        : t.from === 'victim'
          ? T.labVictim
          : T.labForeign;

  // ---- Frotar la cinta ----
  const tape = useRef<HTMLDivElement>(null);
  const down = useRef(false);
  const press = (e: RPointerEvent<HTMLDivElement>) => {
    const el = tape.current;
    if (!el || lifted) return;
    const r = el.getBoundingClientRect();
    const fx = (e.clientX - r.left) / r.width;
    const fy = (e.clientY - r.top) / r.height;
    if (fx < 0 || fx > 1 || fy < 0 || fy > 1) return;
    const col = Math.min(COLS - 1, Math.floor(fx * COLS));
    // Un dedo es ancho: cerca de la línea del medio aprieta las dos filas.
    const rows = Math.abs(fy - 0.5) < 0.22 ? [0, 1] : [fy < 0.5 ? 0 : 1];
    const add = rows.map((row) => row * COLS + col).filter((c) => !cells.includes(c));
    if (!add.length) return;
    const next = [...cells, ...add];
    setCells(next);
    buzz(4);
    if (next.length >= NEED && cells.length < NEED) feedback('success', 15);
  };
  // Alternativa con teclado o un toque: aprieta la siguiente columna.
  const pressColumn = () => {
    const col = all.find((c) => !cells.includes(c));
    if (col === undefined) return;
    const k = col % COLS;
    const next = [...new Set([...cells, k, COLS + k])];
    setCells(next);
    feedback('tap');
  };
  const lift = () => {
    setLifted(true);
    feedback('success', 15);
    setStep(1);
  };

  const zoomed = d.traces.find((t) => t.id === zoom) ?? null;
  const num = (t: FibreTrace) => d.traces.indexOf(t) + 1;

  return (
    <div className={`bpa fibres ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <Steps labels={T.steps} step={step} unlocked={[true, lifted]} onGo={setStep} />

      {step === 0 && (
        <div className="bpa-pane">
          <h4>{T.tapeTitle}</h4>
          <div
            ref={tape}
            className={`fib-sleeve ${lifted ? 'lifted' : ''}`}
            data-pressed={pressed}
            role="button"
            tabIndex={0}
            aria-label={`${T.press} · ${f(T.pressed, { n: pressed })}`}
            onPointerDown={(e) => {
              down.current = true;
              (e.currentTarget as HTMLDivElement).setPointerCapture?.(e.pointerId);
              press(e);
            }}
            onPointerMove={(e) => down.current && press(e)}
            onPointerUp={() => (down.current = false)}
            onPointerCancel={() => (down.current = false)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                pressColumn();
              }
            }}
          >
            <Sleeve fabric={d.fabric} traces={d.traces} seed={d.seed} cells={cells} />
          </div>
          <div className="fib-meter" aria-hidden="true">
            <span style={{ width: `${pressed}%` }} />
          </div>
          <p className="muted small">
            {T.tapeHelp} {f(T.pressed, { n: pressed })}
          </p>
          {!lifted && (
            <div className="fib-actions">
              <button type="button" className="btn btn-ghost" data-act="fib-press" onClick={pressColumn} disabled={cells.length >= COLS * ROWS}>
                👆 {T.press}
              </button>
              <button type="button" className="btn btn-primary" data-act="fib-lift" disabled={!ready} onClick={lift}>
                🩹 {T.lift}
              </button>
            </div>
          )}
          {lifted && (
            <button className="btn btn-primary btn-block" data-act="bpa-next" onClick={() => setStep(1)}>
              {T.next} →
            </button>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="bpa-pane">
          <h4>{T.slideTitle}</h4>
          <p className="muted small">{auto ? T.autoSlide : T.slideHelp}</p>
          <div className="fib-slide">
            <Slide traces={d.traces} fabric={d.fabric} />
            {d.traces.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`fib-hit ${zoom === t.id ? 'on' : ''}`}
                style={{ left: `${t.x}%`, top: `${t.y}%` }}
                aria-pressed={zoom === t.id}
                aria-label={f(T.trace, { n: num(t) })}
                data-trace={t.id}
                onClick={() => {
                  setZoom(t.id);
                  feedback('tap');
                }}
              >
                {num(t)}
              </button>
            ))}
          </div>

          <div className="fib-scope-row">
            <div className="fib-scope">
              {zoomed ? (
                <>
                  <TraceZoom t={zoomed} uid={`z${task.id}`} />
                  <p className="fib-scope-cap" data-zoom={zoomed.id}>
                    {f(T.zoomTitle, { n: num(zoomed) })}
                    {auto && <span className={`fib-tag ${zoomed.from === 'culprit' ? 'hot' : ''}`}>{label(zoomed)}</span>}
                  </p>
                </>
              ) : (
                <p className="muted small fib-scope-empty">🔬 {T.tapTrace}</p>
              )}
            </div>
            {!auto && (
              <aside className="fib-refs">
                <h5>{T.refsTitle}</h5>
                <figure className="fib-ref">
                  <TraceZoom t={{ id: 'ref', kind: 'human', colour: d.victimHair, root: 'shed', from: 'victim', x: 0, y: 0, angle: 0 }} uid={`r${task.id}`} small />
                  <figcaption>
                    {T.victimHair}: {X.colours[d.victimHair]}
                  </figcaption>
                </figure>
                <p className="fib-cloth">
                  <i style={{ background: FABRIC_INK[d.fabric] }} aria-hidden="true" /> {f(T.victimCloth, { f: X.fabrics[d.fabric] })}
                </p>
                <h5>{T.keyTitle}</h5>
                <ul className="fib-key">
                  <li>{T.keyHuman}</li>
                  <li>{T.keyAnimal}</li>
                  <li>{T.keyFibre}</li>
                  <li>{T.keyPulled}</li>
                  <li>{T.keyShed}</li>
                </ul>
              </aside>
            )}
          </div>
          {auto && (
            <ol className="fib-list">
              {d.traces.map((t) => (
                <li key={t.id} className={zoom === t.id ? 'on' : ''}>
                  <button type="button" data-trace-row={t.id} onClick={() => setZoom(t.id)}>
                    {num(t)} · {label(t)}
                  </button>
                </li>
              ))}
            </ol>
          )}

          <Question q={task.question} options={task.options} value={pick} disabled={solved} name="hair" onPick={setPick} />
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

// ================================================================ Dibujos

/** La manga de la víctima con su tejido, los restos (apenas visibles) y la cinta encima, más clara donde ya se apretó. */
function Sleeve({ fabric, traces, seed, cells }: { fabric: FabricId; traces: FibreTrace[]; seed: number; cells: number[] }) {
  const VW = 300;
  const VH = 130;
  const ink = FABRIC_INK[fabric];
  const id = `slv-${fabric}-${seed}`;
  const tx = 20;
  const ty = 25;
  const tw = VW - 40;
  const th = VH - 50;
  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} role="img" aria-hidden="true">
      <defs>
        <pattern id={`${id}-p`} width="12" height="12" patternUnits="userSpaceOnUse">
          <rect width="12" height="12" fill={ink} />
          {fabric === 'wool' && <path d="M0 3 L3 9 L6 3 M6 3 L9 9 L12 3" stroke="#0004" strokeWidth="1.4" fill="none" />}
          {fabric === 'cotton' && <path d="M-3 12 L12 -3 M3 15 L15 3" stroke="#fff2" strokeWidth="1.6" />}
          {fabric === 'silk' && <path d="M0 6 Q6 3 12 6" stroke="#fff3" strokeWidth="1" fill="none" />}
          {fabric === 'poly' && <path d="M0 0 H12 M0 6 H12 M0 0 V12 M6 0 V12" stroke="#0003" strokeWidth=".8" />}
        </pattern>
        <linearGradient id={`${id}-fold`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0000" />
          <stop offset=".55" stopColor="#0000" />
          <stop offset="1" stopColor="#0007" />
        </linearGradient>
      </defs>
      <rect width={VW} height={VH} rx="12" fill={`url(#${id}-p)`} />
      <rect width={VW} height={VH} rx="12" fill={`url(#${id}-fold)`} />
      {/* restos sobre la tela, pequeños */}
      {traces.map((t) => (
        <path
          key={t.id}
          d={`M${tx + (t.x / 100) * tw - 9} ${ty + (t.y / 100) * th} q 9 ${t.angle / 12} 18 0`}
          transform={`rotate(${t.angle} ${tx + (t.x / 100) * tw} ${ty + (t.y / 100) * th})`}
          stroke={t.kind === 'fibre' ? '#ffffff55' : HAIR_INK[t.colour ?? 'brown']}
          strokeWidth="1.1"
          fill="none"
          opacity=".85"
        />
      ))}
      {/* la cinta: esmerilada donde aún no se ha apretado */}
      <rect x={tx} y={ty} width={tw} height={th} rx="3" className="fib-tape" />
      {Array.from({ length: COLS * ROWS }, (_, i) => {
        const c = i % COLS;
        const r = Math.floor(i / COLS);
        return (
          <rect
            key={i}
            x={tx + (c * tw) / COLS}
            y={ty + (r * th) / ROWS}
            width={tw / COLS + 0.5}
            height={th / ROWS + 0.5}
            className={cells.includes(i) ? 'fib-cell on' : 'fib-cell'}
          />
        );
      })}
      <rect x={tx} y={ty} width={tw} height={th} rx="3" className="fib-tape-edge" />
    </svg>
  );
}

/** La cinta ya levantada, sobre el portaobjetos: los restos se ven más grandes y nítidos. */
function Slide({ traces, fabric }: { traces: FibreTrace[]; fabric: FabricId }) {
  const VW = 300;
  const VH = 120;
  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} role="img" aria-hidden="true">
      <rect x="2" y="2" width={VW - 4} height={VH - 4} rx="6" className="fib-glass" />
      <rect x="14" y="12" width={VW - 28} height={VH - 24} rx="3" className="fib-glass-tape" />
      {traces.map((t) => {
        const cx = (t.x / 100) * VW;
        const cy = (t.y / 100) * VH;
        const col = t.kind === 'fibre' ? FABRIC_INK[fabric] : HAIR_INK[t.colour ?? 'brown'];
        const w = t.kind === 'animal' ? 2.4 : t.kind === 'fibre' ? 1.6 : 1.8;
        return (
          <g key={t.id} transform={`rotate(${t.angle} ${cx} ${cy})`}>
            <path d={`M${cx - 26} ${cy} C ${cx - 10} ${cy - 7}, ${cx + 8} ${cy + 7}, ${cx + 26} ${cy - 2}`} stroke={col} strokeWidth={w} fill="none" strokeLinecap="round" />
            {t.kind !== 'fibre' && <ellipse cx={cx - 26} cy={cy} rx={t.root === 'pulled' ? 4.5 : 2.6} ry={t.root === 'pulled' ? 1.8 : 2.2} fill={t.root === 'pulled' ? '#f3e6d6' : col} opacity=".9" />}
          </g>
        );
      })}
    </svg>
  );
}

/** Un resto a 100 aumentos, en el campo claro del microscopio. */
function TraceZoom({ t, uid, small }: { t: FibreTrace; uid: string; small?: boolean }) {
  const id = `fz-${uid}-${t.id}`.replace(/[^a-zA-Z0-9-]/g, '');
  return (
    <svg className={`fib-zoom ${small ? 'small' : ''}`} viewBox="0 0 200 200" role="img" aria-hidden="true" data-kind={t.kind} data-root={t.root ?? ''}>
      <defs>
        <clipPath id={`${id}-c`}>
          <circle cx="100" cy="100" r="94" />
        </clipPath>
        <radialGradient id={`${id}-f`} cx="50%" cy="46%" r="60%">
          <stop offset="0" stopColor="#fbf6ea" />
          <stop offset=".75" stopColor="#ece2cc" />
          <stop offset="1" stopColor="#b9ab8c" />
        </radialGradient>
      </defs>
      <g clipPath={`url(#${id}-c)`}>
        <rect width="200" height="200" fill={`url(#${id}-f)`} />
        <g transform="rotate(-16 100 100)">{t.kind === 'fibre' ? <FibreShaft fabric={t.fabric ?? 'cotton'} /> : <HairShaft t={t} />}</g>
      </g>
      <circle cx="100" cy="100" r="95" fill="none" stroke="#0b0c0d" strokeWidth="6" />
    </svg>
  );
}

function HairShaft({ t }: { t: FibreTrace }) {
  const animal = t.kind === 'animal';
  const col = HAIR_INK[(t.colour ?? 'brown') as HairColour];
  const w = animal ? 17 : 12;
  const x0 = 62;
  const y = 100;
  return (
    <g>
      {/* raíz */}
      {t.root === 'pulled' ? (
        <g className="fz-root pulled">
          {/* vaina de tejido, translúcida, envolviendo una raíz estirada y torcida */}
          <path d={`M${x0} ${y - w} C ${x0 - 18} ${y - w - 4}, 30 ${y - 14}, 8 ${y - 6} C 0 ${y}, 4 ${y + 8}, 10 ${y + 10} C 30 ${y + 14}, ${x0 - 18} ${y + w + 5}, ${x0} ${y + w} Z`} fill="#f1e1cf" stroke="#b79b7d" strokeWidth="1.2" opacity=".9" />
          <path d={`M${x0} ${y - w * 0.8} C ${x0 - 16} ${y - 8}, 36 ${y - 5}, 18 ${y + 1} C 34 ${y + 6}, ${x0 - 16} ${y + 8}, ${x0} ${y + w * 0.8} Z`} fill={col} opacity=".75" />
        </g>
      ) : (
        <g className="fz-root shed">
          {/* bulbo seco en forma de maza */}
          <ellipse cx={x0 - 8} cy={y} rx={animal ? 9 : 11} ry={animal ? w * 0.75 : w + 3} fill={col} opacity=".55" stroke={col} strokeWidth="1.2" />
          {Array.from({ length: 5 }, (_, i) => (
            <line key={i} x1={x0 - 16} y1={y - 6 + i * 3} x2={x0 - 22} y2={y - 8 + i * 4} stroke={col} strokeWidth=".8" opacity=".6" />
          ))}
        </g>
      )}
      {/* caña */}
      <path d={`M${x0} ${y - w} L 230 ${y - w + (animal ? 2 : 1)} L 230 ${y + w - (animal ? 2 : 1)} L ${x0} ${y + w} Z`} fill={col} opacity={t.colour === 'grey' ? 0.55 : 0.82} stroke="#0004" strokeWidth="1" />
      {/* pigmento */}
      {Array.from({ length: 26 }, (_, i) => (
        <circle key={i} cx={x0 + 8 + ((i * 53) % 150)} cy={y - w + 3 + ((i * 29) % (w * 2 - 6))} r={0.9 + (i % 3) * 0.4} fill="#0006" />
      ))}
      {/* escamas de la cutícula */}
      {Array.from({ length: 22 }, (_, i) => {
        const x = x0 + 6 + i * 8;
        return animal ? (
          <path key={i} d={`M${x} ${y - w} q 3 ${w} 0 ${w * 2}`} stroke="#0003" strokeWidth="1" fill="none" />
        ) : (
          <g key={i} stroke="#fff5" strokeWidth=".8" fill="none">
            <path d={`M${x} ${y - w} l 4 2`} />
            <path d={`M${x} ${y + w} l 4 -2`} />
          </g>
        );
      })}
      {/* médula */}
      {animal ? (
        <g className="fz-medulla wide">
          <rect x={x0 + 4} y={y - w * 0.55} width={170} height={w * 1.1} fill="#1a1410" opacity=".55" />
          {Array.from({ length: 24 }, (_, i) => (
            <rect key={i} x={x0 + 6 + i * 7} y={y - w * 0.5} width={4.2} height={w} fill="#efe3c9" opacity=".75" />
          ))}
        </g>
      ) : t.colour === 'grey' ? null : (
        <line className="fz-medulla thin" x1={x0 + 10} y1={y} x2={226} y2={y} stroke="#1a1410" strokeWidth="2.4" strokeDasharray="14 9 6 12" opacity=".6" />
      )}
    </g>
  );
}

function FibreShaft({ fabric }: { fabric: FabricId }) {
  const col = FABRIC_INK[fabric];
  const y = 100;
  if (fabric === 'cotton') {
    // cinta aplanada y retorcida
    const pts: string[] = [];
    const back: string[] = [];
    for (let x = 30; x <= 230; x += 5) {
      const w = 5 + Math.abs(Math.sin(x / 18)) * 6;
      pts.push(`${x},${(y - w).toFixed(1)}`);
      back.unshift(`${x},${(y + w).toFixed(1)}`);
    }
    return (
      <g>
        <polygon points={[...pts, ...back].join(' ')} fill={col} opacity=".8" stroke="#0005" strokeWidth="1" />
        {Array.from({ length: 11 }, (_, i) => (
          <line key={i} x1={30 + i * 18 + 9} y1={y - 8} x2={30 + i * 18 + 13} y2={y + 8} stroke="#fff6" strokeWidth="1" />
        ))}
        <line x1="30" y1={y - 6} x2="30" y2={y + 6} stroke="#0008" strokeWidth="1.5" />
      </g>
    );
  }
  if (fabric === 'wool') {
    // con escamas y rizo, pero sin médula ni raíz
    let d = '';
    for (let x = 30; x <= 230; x += 4) d += `${x === 30 ? 'M' : 'L'}${x} ${(y + Math.sin(x / 22) * 6).toFixed(1)} `;
    return (
      <g>
        <path d={d} stroke={col} strokeWidth="20" fill="none" opacity=".82" strokeLinecap="butt" />
        {Array.from({ length: 24 }, (_, i) => {
          const x = 34 + i * 8;
          const yy = y + Math.sin(x / 22) * 6;
          return <path key={i} d={`M${x} ${yy - 10} q 3 10 0 20`} stroke="#0004" strokeWidth="1" fill="none" />;
        })}
      </g>
    );
  }
  const w = fabric === 'silk' ? 5 : 8;
  return (
    <g>
      <rect x="30" y={y - w} width="200" height={w * 2} fill={col} opacity={fabric === 'silk' ? 0.6 : 0.85} stroke="#0005" strokeWidth="1" />
      <line x1="30" y1={y - w / 2} x2="230" y2={y - w / 2} stroke="#fff6" strokeWidth="1.2" />
      {fabric === 'poly' &&
        Array.from({ length: 18 }, (_, i) => <circle key={i} cx={38 + ((i * 47) % 190)} cy={y - w + 2 + ((i * 13) % (w * 2 - 4))} r=".9" fill="#0009" />)}
    </g>
  );
}

