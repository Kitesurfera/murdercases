// Insectos del cadáver (fases 23 y 68), en tres gestos y sin tablas:
//  1. La mosca: media es la que se atrapó y media la que se toca en la caja del laboratorio; si casan, es la misma.
//  2. Las larvas: cada plato va bajo la lupa y se pone en su sitio de la línea de la vida (en manual, a mano y midiendo
//     las grandes). La que queda más a la derecha es la más vieja, y es la que cuenta.
//  3. Rebobinar: se arrastra el tiempo hacia atrás. Cada tramo de 6 h le quita a la larva el calor de ese rato (lo que
//     pasa del umbral de su especie) y encoge; donde solo quedan huevos, llegaron las moscas.
import { useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent } from 'react';
import { BLOCK, SPECIES, SPECIES_IDS, STAGES, blockDate, blockId, blockStart, cumulative, insectBlock, oldest, sceneTemp, slitsOf, specimenAdh } from '../game/insects';
import { blockLabel } from '../game/insectText';
import type { FlySpecies, FlyStage, InsectSpecimen, InsectsTask } from '../game/types';
import { useT } from '../i18n';
import { INSX } from '../i18n/insx';
import { useDraft } from '../lib/draft';
import { feedback, toast } from '../ui/Kit';
import { svgPoint } from '../lib/svgPoint';
import { useSubmit } from './BallisticsTask';

const good = () => feedback('success', 15);
const bad = (msg: string) => (feedback('error', [60, 30, 60]), toast(msg, 'bad'));
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function InsectsExam({ task, solved, onSubmit }: { task: InsectsTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f, lang } = useT();
  const X = INSX[lang];
  const d = task.insects;
  const sp = SPECIES[d.species];
  const manual = d.calc === 'manual' && !solved;
  const old = useMemo(() => oldest(d.specimens), [d.specimens]);
  const right = useMemo(() => insectBlock(d), [d]);

  const [fly, setFly] = useDraft<FlySpecies | null>('fly', solved ? d.species : null, !solved);
  const [seen, setSeen] = useDraft<string | null>('dish', solved ? old.id : null, !solved);
  const [placed, setPlaced] = useDraft<string[]>('placed', solved ? d.specimens.map((x) => x.id) : [], !solved);
  const [stage, setStage] = useDraft<string[]>('stage', [], !solved);
  const [off, setOff] = useDraft<boolean>('off', !manual, !solved);
  const [k, setK] = useDraft<number>('back', solved ? right + 1 : 0, !solved);
  const { busy, shake, send } = useSubmit(onSubmit);

  const flyOk = fly === d.species;
  const all = d.specimens.every((x) => placed.includes(x.id));
  const cur = d.specimens.find((x) => x.id === seen);
  const n = (x: InsectSpecimen) => d.specimens.indexOf(x) + 1;
  const place = (x: InsectSpecimen) => (good(), setPlaced((p) => [...p, x.id]));

  const pickFly = (id: FlySpecies) => {
    setFly(id);
    if (id === d.species) good();
    else feedback('error', 20);
  };
  const look = (x: InsectSpecimen) => {
    feedback('tap', 8);
    setSeen(x.id);
    if (!manual && !placed.includes(x.id)) setTimeout(() => setPlaced((p) => (p.includes(x.id) ? p : [...p, x.id])), 500);
  };
  const slot = (st: FlyStage) => {
    if (!cur || placed.includes(cur.id) || stage.includes(cur.id)) return;
    if (st !== cur.stage) return bad(X.wrongSlot);
    if (st === 'l3') return good(), setStage([...stage, cur.id]);
    place(cur);
  };

  return (
    <div className={`bug ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>

      {/* 1. La mosca */}
      <p className="bug-say">{flyOk ? `🪰 ${f(X.isFly, { sp: s.ins.species[d.species] })}` : X.flyHelp}</p>
      <FlyPair caught={d.species} other={fly} caption={X.caught} />
      {!flyOk && fly && (
        <p className="bug-no" role="status" data-diff={flyDiff(d.species, fly)}>
          <b>{X.noMatch}</b> {X.diff[flyDiff(d.species, fly)]}
        </p>
      )}
      {!flyOk && (
        <ul className="bug-box" aria-label={X.box}>
          {SPECIES_IDS.map((id) => (
            <li key={id}>
              <button type="button" className={fly === id ? 'on' : ''} aria-pressed={fly === id} data-fly-card={id} onClick={() => pickFly(id)}>
                <Fly species={id} label="" />
                <span>{s.ins.species[id].replace(/^.*\((.*)\)$/, '$1')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* 2. Las larvas */}
      {flyOk && (
        <section className="bug-part" data-species={d.species}>
          {!all && <p className="bug-say">{X.dishHelp}</p>}
          <ul className="bug-dishes">
            {d.specimens.map((x) => (
              <li key={x.id}>
                <button
                  type="button"
                  className={`bug-dish ${seen === x.id && !all ? 'on' : ''} ${all && x.id === old.id ? 'old' : ''}`}
                  data-specimen={x.id}
                  data-done={placed.includes(x.id) ? 1 : 0}
                  aria-pressed={seen === x.id}
                  onClick={() => look(x)}
                >
                  <Dish x={x} />
                  <span>
                    {f(X.look, { n: n(x) })}
                    {placed.includes(x.id) && ' ✓'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {cur && !all && (
            <Scope key={cur.id} x={cur} measuring={stage.includes(cur.id) && !placed.includes(cur.id)} onMeasured={() => place(cur)} />
          )}
          {cur && !all && !placed.includes(cur.id) && !stage.includes(cur.id) && manual && <p className="bug-say">{X.line}</p>}
          <ol className="bug-line" data-line={placed.length}>
            {STAGES.filter((st) => sp.adh[st] !== undefined).map((st) => {
              const here = d.specimens.filter((x) => x.stage === st && placed.includes(x.id)).sort((a, b) => a.mm - b.mm);
              return (
                <li key={st} className={old.stage === st && all ? 'old' : ''}>
                  <button type="button" data-stage={st} disabled={!manual || all || !cur || placed.includes(cur.id) || stage.includes(cur.id)} onClick={() => slot(st)}>
                    <svg viewBox="-24 -14 48 28" aria-hidden="true">
                      <Bug stage={st} mm={{ egg: 1, l1: 3, l2: 6, l3: 11, post: 11, pupa: 9 }[st]} px={3.6} still />
                    </svg>
                    <span>{X.stages[st]}</span>
                    <b>{here.map((x) => <i key={x.id}>{n(x)}</i>)}</b>
                  </button>
                </li>
              );
            })}
          </ol>
          {all && (
            <p className="bug-say strong" data-oldest={old.id}>
              👑 {f(X.oldest, { n: n(old) })}
            </p>
          )}
        </section>
      )}

      {/* 3. Rebobinar */}
      {flyOk && all && (
        <section className="bug-part">
          <p className="bug-note">
            <b>{X.scene}</b> {task.scene}
          </p>
          {!off ? (
            <>
              <p className="bug-say">{X.adjust}</p>
              <div className="bug-temps">
                {[...new Set([-Math.abs(d.offset || 3), 0, Math.abs(d.offset || 3)])].map((v) => (
                  <button key={v} type="button" data-offset={v} onClick={() => (v === d.offset ? (good(), setOff(true)) : bad(X.wrongAdjust))}>
                    <Thermo v={v} />
                    <span>{v === 0 ? X.same : `${v > 0 ? '+' : '−'}${Math.abs(v)} °C`}</span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              {!solved && <p className="bug-say">{X.rewind}</p>}
              <Rewind task={task} old={old} k={k} solved={solved} onMove={setK} />
              {!solved && (
                <button className="btn btn-primary btn-block" data-act="check" disabled={busy || k < 1} onClick={() => send(blockId(blockStart(d, k - 1)))}>
                  ✍️ {k < 1 ? X.signEmpty : f(X.sign, { b: blockLabel(d.date, blockStart(d, k - 1)) })}
                </button>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}

/** En qué se nota que dos moscas no son la misma: lo primero que salta a la vista. */
function flyDiff(a: FlySpecies, b: FlySpecies): 'metallic' | 'color' | 'bands' {
  const x = SPECIES[a].look;
  const y = SPECIES[b].look;
  return x.metallic !== y.metallic ? 'metallic' : x.color !== y.color ? 'color' : 'bands';
}

// ================================================================ La mosca

/** Media mosca atrapada y media de la caja, bajo la misma lupa. */
function FlyPair({ caught, other, caption }: { caught: FlySpecies; other: FlySpecies | null; caption: string }) {
  const id = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const ok = caught === other;
  return (
    <div className={`bug-pair ${ok ? 'ok' : other ? 'no' : ''}`} data-pair={other ?? ''}>
      <svg viewBox="0 0 220 190" role="img" aria-label={caption} data-fly={caught}>
        <defs>
          <clipPath id={`${id}-l`}>
            <rect x="0" y="0" width="110" height="190" />
          </clipPath>
          <clipPath id={`${id}-r`}>
            <rect x="110" y="0" width="110" height="190" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${id}-l)`}>
          <FlyBody species={caught} />
        </g>
        {other && (
          <g clipPath={`url(#${id}-r)`} key={other} className="bug-other">
            <FlyBody species={other} />
          </g>
        )}
        {!other && (
          <text x="162" y="112" className="bug-q">
            ?
          </text>
        )}
        <line x1="110" y1="6" x2="110" y2="184" className="bug-seam" />
      </svg>
      <span>{caption}</span>
    </div>
  );
}

/** La mosca adulta vista desde arriba: el color y el brillo salen de la especie. */
export function Fly({ species, label }: { species: FlySpecies; label: string }) {
  return (
    <svg className="ins-fly" viewBox="0 0 220 190" {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
      <FlyBody species={species} />
    </svg>
  );
}

const FLY_TONES = { blue: ['#0d1b45', '#2a55b8', '#9cc4ff'], green: ['#0a3a20', '#1f9a55', '#b9ffcf'], grey: ['#3a3b3d', '#85868a', '#cfd0d2'] };

function FlyBody({ species }: { species: FlySpecies }) {
  const id = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const { metallic, color, bands } = SPECIES[species].look;
  const [dark, mid, light] = FLY_TONES[color];
  // Medio cuerpo dibujado a la derecha del eje (x = 0) y reflejado.
  const half = (
    <>
      {/* Patas: fémur, tibia y tarso, con pelillos */}
      <g fill="none" stroke="#17140f" strokeLinecap="round" strokeLinejoin="round">
        {[
          ['M11,-32 L30,-46 L41,-70', 'L45,-82'],
          ['M14,-20 L44,-18 L62,2', 'L70,12'],
          ['M12,-8 L36,14 L48,48', 'L55,62'],
        ].map(([a, b]) => (
          <g key={a}>
            <path d={a} strokeWidth={3.4} />
            <path d={`${a} ${b}`} strokeWidth={1.9} />
            <path d={a} strokeWidth={6.5} strokeDasharray="0.7 4.2" strokeLinecap="butt" opacity="0.7" />
          </g>
        ))}
      </g>
      {/* Tórax */}
      <path d="M0,-49 C14,-50 23,-40 23,-27 C23,-13 14,-4 0,-3 Z" fill={`url(#${id}-t)`} />
      {!metallic && <path d="M5.5,-47 L6,-6 M14,-43 L14.5,-10" stroke="#1d1d1f" strokeWidth="3.4" opacity="0.8" />}
      {metallic && <path d="M7,-46 L7.5,-8" stroke={dark} strokeWidth="1.4" opacity="0.55" />}
      {/* Abdomen en cuatro anillos */}
      <path d="M0,-7 C19,-8 30,8 29,27 C28,45 15,58 0,61 Z" fill={`url(#${id}-a)`} />
      <g fill="none" stroke={dark} strokeWidth={bands ? 6.5 : 1.3} opacity={bands ? 0.92 : 0.6}>
        <path d="M0,13 Q16,13 28,8" />
        <path d="M0,29 Q17,29 29.5,24" />
        <path d="M0,45 Q14,44 25,39" />
      </g>
      {!metallic && (
        <g fill="#232326" opacity="0.72">
          <path d="M1,0 h8 v11 h-8 Z M10,14 h9 v12 h-9 Z M1,30 h8 v12 h-8 Z M10,45 h6 v7 h-6 Z M21,1 l5,7 h-5 Z" />
        </g>
      )}
      {!metallic && <path d="M0,54 Q8,54 9,56 Q6,60 0,61 Z" fill="#a5301f" />}
      {/* Pelos del tórax y el abdomen */}
      <g stroke="#0f0d0a" strokeWidth="0.9" strokeLinecap="round" opacity="0.85">
        <path d="M22,-34 l7,-5 M23,-26 l8,-1 M21,-16 l7,4 M9,-10 l3,8 M16,-42 l4,-7 M28,14 l6,1 M29,30 l6,3 M25,43 l5,5 M16,53 l3,6 M6,59 l1,6" />
      </g>
      {/* Cabeza: ojo rojo de facetas y banda plateada */}
      <path d="M0,-66 C9,-67 15,-61 15,-55 C14,-49 8,-46 0,-46 Z" fill="#8d8b84" />
      <path d="M4,-66 C15,-69 22,-60 20,-52 C17,-45 9,-46 6,-50 C3,-55 2,-62 4,-66 Z" fill={`url(#${id}-e)`} />
      <path d="M2.4,-67 q2,-7 5,-8" fill="none" stroke="#1a1712" strokeWidth="1.8" strokeLinecap="round" />
      {/* Ala: membrana con venas */}
      <g transform="translate(14 -30) rotate(-24)">
        <path d="M0,0 C15,3 30,34 29,66 C28,86 19,95 10,90 C0,82 -5,40 -3,8 Z" fill={`url(#${id}-w)`} stroke="#5d5442" strokeWidth="1.1" />
        <g fill="none" stroke="#5d5442" strokeWidth="0.9" opacity="0.85">
          <path d="M0,2 C16,14 26,42 27,74 M0,3 C11,22 18,52 17,91 M-1,5 C5,30 9,60 8,87 M-2,8 C0,32 1,52 3,72" />
          <path d="M10,34 L19,31 M8,58 L18,55 M17,70 L26,60" />
        </g>
        <path d="M4,10 C15,26 21,46 20,66" fill="none" stroke="#fff" strokeWidth="3" opacity="0.28" />
      </g>
      {/* Brillo de la quitina */}
      {metallic && <path d="M7,-43 C14,-41 17,-33 15,-24 M9,0 C19,3 23,15 21,30" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" opacity="0.42" />}
    </>
  );
  return (
    <g transform="translate(110 88) scale(1.18)">
      <defs>
        <radialGradient id={`${id}-t`} gradientUnits="userSpaceOnUse" cx="9" cy="-36" r="38">
          <stop offset="0" stopColor={light} />
          <stop offset={metallic ? '0.3' : '0.7'} stopColor={mid} />
          <stop offset="1" stopColor={dark} />
        </radialGradient>
        <radialGradient id={`${id}-a`} gradientUnits="userSpaceOnUse" cx="11" cy="6" r="58">
          <stop offset="0" stopColor={light} />
          <stop offset={metallic ? '0.26' : '0.7'} stopColor={mid} />
          <stop offset="1" stopColor={dark} />
        </radialGradient>
        <radialGradient id={`${id}-e`} gradientUnits="userSpaceOnUse" cx="10" cy="-61" r="15">
          <stop offset="0" stopColor="#ff9a7d" />
          <stop offset="0.35" stopColor="#b8321f" />
          <stop offset="1" stopColor="#4d0f08" />
        </radialGradient>
        <linearGradient id={`${id}-w`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f4ecd6" stopOpacity="0.75" />
          <stop offset="0.5" stopColor="#cfe3e6" stopOpacity="0.42" />
          <stop offset="1" stopColor="#e4d3e8" stopOpacity="0.5" />
        </linearGradient>
      </defs>
      <ellipse cx="4" cy="66" rx="42" ry="9" fill="#000" opacity="0.12" />
      <g>{half}</g>
      <g transform="scale(-1 1)">{half}</g>
    </g>
  );
}

// ================================================================ Las larvas

/** Un bicho centrado en el origen, a `px` píxeles por milímetro. Las larvas se retuercen (salvo `still`). */
function Bug({ stage, mm, px, still = false }: { stage: FlyStage; mm: number; px: number; still?: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9-]/g, '');
  if (stage === 'egg') {
    const w = Math.max(3.2, px * 0.62);
    return (
      <g className="bug-eggs">
        {[[-2, 0], [-1, 0.6], [0, -0.2], [1, 0.5], [2, -0.1], [-1.5, -1], [-0.4, -1.3], [0.7, -1], [1.7, -1.2], [-0.4, 1.6], [0.8, 1.5]].map(([x, y], i) => (
          <ellipse key={i} cx={x * w * 1.5} cy={y * w * 0.86} rx={w} ry={w * 0.42} transform={`rotate(${((i * 37) % 40) - 20} ${x * w * 1.5} ${y * w * 0.86})`} />
        ))}
      </g>
    );
  }
  const L = mm * px;
  const h = L * (stage === 'pupa' ? 0.21 : 0.13);
  if (stage === 'pupa')
    return (
      <g className="bug-pupa">
        <defs>
          <linearGradient id={`${id}-p`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#c07440" />
            <stop offset="0.35" stopColor="#8a4520" />
            <stop offset="1" stopColor="#3f1c0b" />
          </linearGradient>
        </defs>
        <rect x={-L / 2} y={-h} width={L} height={h * 2} rx={h} fill={`url(#${id}-p)`} />
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
          const x = -L / 2 + (L * i) / 9;
          const y = h * (i === 1 || i === 8 ? 0.8 : 0.96);
          return <path key={i} d={`M${x},${-y} Q${x + L * 0.02},0 ${x},${y}`} fill="none" stroke="#2c1206" strokeWidth={Math.max(0.6, L * 0.008)} opacity="0.7" />;
        })}
        <path d={`M${-L * 0.36},${-h * 0.55} H${L * 0.34}`} stroke="#ffd9b0" strokeWidth={h * 0.22} strokeLinecap="round" opacity="0.4" />
      </g>
    );
  // Larva: la cabeza fina a la izquierda, con los ganchos; la parte ancha detrás, con los espiráculos.
  const y0 = -L / 2;
  return (
    <g className={`bug-larva ${still ? '' : 'alive'}`} style={{ ['--w' as string]: `${L * 0.02}px` }}>
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fffbe9" />
          <stop offset="0.5" stopColor={stage === 'post' ? '#ead28f' : '#efe2bd'} />
          <stop offset="1" stopColor={stage === 'post' ? '#a88545' : '#b49a68'} />
        </linearGradient>
      </defs>
      <path
        d={`M${y0},0 C${y0 + L * 0.06},${-h * 0.45} ${y0 + L * 0.3},${-h * 0.95} ${y0 + L * 0.66},${-h} L${y0 + L * 0.94},${-h * 0.92} Q${y0 + L},${-h * 0.5} ${y0 + L},0 Q${y0 + L},${h * 0.5} ${y0 + L * 0.94},${h * 0.92} L${y0 + L * 0.66},${h} C${y0 + L * 0.3},${h * 0.95} ${y0 + L * 0.06},${h * 0.45} ${y0},0 Z`}
        fill={`url(#${id}-g)`}
        stroke="#7d6536"
        strokeWidth={Math.max(0.5, L * 0.007)}
      />
      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => {
        const x = y0 + (L * i) / 11;
        const y = h * Math.min(0.97, 0.3 + i * 0.105);
        return <path key={i} d={`M${x},${-y} Q${x + L * 0.018},0 ${x},${y}`} fill="none" stroke="#8d7440" strokeWidth={Math.max(0.4, L * 0.006)} opacity="0.65" />;
      })}
      {stage !== 'post' && <ellipse cx={y0 + L * 0.34} cy={0} rx={L * 0.09} ry={h * 0.42} fill="#4a1f16" opacity="0.62" />}
      <path d={`M${y0 + L * 0.015},0 l${L * 0.05},${-h * 0.14} M${y0 + L * 0.015},0 l${L * 0.05},${h * 0.14}`} stroke="#1c120a" strokeWidth={Math.max(0.7, L * 0.012)} strokeLinecap="round" />
      <circle cx={y0 + L * 0.965} cy={-h * 0.24} r={Math.max(0.7, h * 0.13)} fill="#5a3315" />
      <circle cx={y0 + L * 0.965} cy={h * 0.24} r={Math.max(0.7, h * 0.13)} fill="#5a3315" />
    </g>
  );
}

function Dish({ x }: { x: InsectSpecimen }) {
  return (
    <svg viewBox="-50 -50 100 100" aria-hidden="true">
      <circle r="47" className="bug-glass" />
      <circle r="40" className="bug-gel" />
      <g transform={`rotate(${x.mm * 23})`}>
        <Bug stage={x.stage} mm={x.mm} px={3.6} />
      </g>
      <path d="M-33,-24 A41,41 0 0 1 -8,-40" className="bug-shine" />
    </svg>
  );
}

/** Milímetros por unidad de la regla de la lupa. */
const MM = 15;
const RULER_X = 16;

/** El plato bajo la lupa: la larva sobre la regla y, al lado, sus espiráculos ampliados. */
function Scope({ x, measuring, onMeasured }: { x: InsectSpecimen; measuring: boolean; onMeasured: () => void }) {
  const { lang } = useT();
  const X = INSX[lang];
  const svg = useRef<SVGSVGElement>(null);
  const [mark, setMark] = useState(2);
  const n = slitsOf(x.stage);
  const at = (e: RPointerEvent) => {
    if (!measuring || (e.type === 'pointermove' && !e.buttons)) return;
    if (e.type === 'pointerdown') {
      e.preventDefault();
      svg.current!.setPointerCapture(e.pointerId);
    }
    setMark(clamp(Math.round((svgPoint(svg.current!, e).x - RULER_X) / MM), 0, 21));
  };
  const check = (mm: number) => (mm === x.mm ? onMeasured() : bad(X.notEnd));
  const key = (e: KeyboardEvent) => {
    if (!measuring) return;
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (step) (e.preventDefault(), setMark((m) => clamp(m + step, 0, 21)));
    else if (e.key === 'Enter' || e.key === ' ') (e.preventDefault(), check(mark));
  };
  const mm = x.stage === 'egg' ? 2 : x.mm;
  return (
    <div className="bug-scope" data-obs={x.stage}>
      <svg className="bug-lens" viewBox="-50 -50 100 100" data-slits={n} aria-hidden="true">
        <Spiracles x={x} />
      </svg>
      <p>
        <b>{X.marks[n]}</b>
        {n > 0 && <span>{x.stage === 'post' ? X.empty : X.crop}</span>}
      </p>
      <svg
        ref={svg}
        className={`bug-ruler ${measuring ? 'live' : ''}`}
        viewBox={`0 0 ${RULER_X * 2 + 21 * MM} 96`}
        data-mm={x.mm}
        data-mark={mark}
        {...(measuring ? { role: 'slider', tabIndex: 0, 'aria-label': X.ruler, 'aria-valuemin': 0, 'aria-valuemax': 21, 'aria-valuenow': mark, 'aria-valuetext': `${mark} mm` } : { 'aria-hidden': true })}
        onPointerDown={at}
        onPointerMove={at}
        onPointerUp={() => measuring && check(mark)}
        onKeyDown={key}
      >
        <g transform={`translate(${RULER_X + (mm * MM) / 2} 30)`}>
          <Bug stage={x.stage} mm={mm} px={MM} still={measuring} />
        </g>
        <rect x="0" y="60" width={RULER_X * 2 + 21 * MM} height="36" className="bug-rule" />
        {Array.from({ length: 22 }, (_, i) => (
          <g key={i}>
            <line x1={RULER_X + i * MM} y1="60" x2={RULER_X + i * MM} y2={i % 5 ? 67 : 73} stroke="#2b2416" strokeWidth="1.2" />
            {i % 5 === 0 && (
              <text x={RULER_X + i * MM} y="89" textAnchor="middle">
                {i}
              </text>
            )}
          </g>
        ))}
        {measuring && (
          <g className="bug-mark" transform={`translate(${RULER_X + mark * MM} 0)`}>
            <line x1="0" y1="4" x2="0" y2="74" />
            <circle cx="0" cy="8" r="7" />
          </g>
        )}
      </svg>
      {measuring && <p className="bug-say wide">{X.measure}</p>}
    </div>
  );
}

/** Los espiráculos de la larva por el ocular: dos placas con una, dos o tres ranuras. */
function Spiracles({ x }: { x: Pick<InsectSpecimen, 'stage' | 'mm'> }) {
  const n = slitsOf(x.stage);
  return (
    <>
      <circle r="48" className="bug-field" />
      {n > 0 ? (
        [-1, 1].map((sd) => (
          <g key={sd} transform={`translate(${sd * 20} 0) rotate(${sd * 16})`}>
            <circle r="16.5" className="bug-plate" />
            {Array.from({ length: n }, (_, i) => (
              <rect key={i} x="-10" y={(i - (n - 1) / 2) * 8.4 - 2} width="20" height="4" rx="2" className="bug-slit" />
            ))}
            <circle cx={-sd * 13} cy="9" r="1.8" className="bug-slit" />
          </g>
        ))
      ) : (
        <Bug stage={x.stage} mm={x.stage === 'pupa' ? 9 : 1} px={x.stage === 'pupa' ? 8.4 : 10} still />
      )}
      <circle r="47" className="bug-rim" />
    </>
  );
}

/** Lo que se ve con la lupa (para las lecciones de la Academia). */
export function Lens({ x }: { x: InsectSpecimen }) {
  return (
    <svg className="bug-lens lesson" viewBox="-50 -50 100 100" aria-hidden="true" data-slits={slitsOf(x.stage)}>
      <Spiracles x={x} />
    </svg>
  );
}

// ================================================================ Rebobinar

function Thermo({ v }: { v: number }) {
  const h = 26 + v * 3.4;
  return (
    <svg viewBox="0 0 40 74" aria-hidden="true">
      <rect x="14" y="4" width="12" height="54" rx="6" className="bug-tube" />
      <circle cx="20" cy="60" r="11" className="bug-tube" />
      <circle cx="20" cy="60" r="7.5" fill={v > 0 ? '#ef5a3c' : v < 0 ? '#4c9be8' : '#e0a93c'} />
      <rect x="17" y={58 - h} width="6" height={h} rx="3" fill={v > 0 ? '#ef5a3c' : v < 0 ? '#4c9be8' : '#e0a93c'} />
      <path d="M28,18 h6 M28,30 h6 M28,42 h6" stroke="#9aa3ad" strokeWidth="1.6" />
    </svg>
  );
}

/** Colores del cielo por tramo: madrugada, mañana, tarde y noche. */
const SKY = [
  ['#0a1024', '#1d2a4d'],
  ['#5f9fd6', '#cfe6f2'],
  ['#4a8ccb', '#f6d9a8'],
  ['#141735', '#5a3a5e'],
];
const W = 360;
const CH = { x: 8, y: 178, w: 344, h: 92 };

function Rewind({ task, old, k, solved, onMove }: { task: InsectsTask; old: InsectSpecimen; k: number; solved: boolean; onMove: (k: number) => void }) {
  const { lang } = useT();
  const X = INSX[lang];
  const id = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const d = task.insects;
  const sp = SPECIES[d.species];
  const svg = useRef<SVGSVGElement>(null);
  const N = d.temps.length;
  const need = specimenAdh(d.species, old);
  const cum = useMemo(() => cumulative(d, sp.base), [d, sp.base]);
  const sum = k ? cum[k - 1] : 0;
  const before = k > 1 && cum[k - 2] >= need;
  const born = k > 0 && sum >= need && !before;
  const left = Math.max(0, need - sum);
  const viviparous = sp.adh.egg === undefined;

  // El bicho a estas alturas: la fase y la talla que le tocan con el calor que le queda.
  const st: FlyStage = born ? (viviparous ? 'l1' : 'egg') : k === 0 ? old.stage : ([...STAGES].reverse().find((x) => sp.adh[x] !== undefined && sp.adh[x]! <= left) ?? 'l1');
  const lerp = (a: number, b: number, x0: number, x1: number) => a + clamp((left - x0) / Math.max(1, x1 - x0), 0, 1) * (b - a);
  const mm = k === 0 ? old.mm : st === 'l3' ? lerp(sp.l3[0], sp.l3[1], sp.adh.l3!, sp.adh.post!) : st === 'l2' ? lerp(4, sp.l3[0], sp.adh.l2!, sp.adh.l3!) : st === 'l1' ? lerp(2, 4, sp.adh.l1!, sp.adh.l2!) : st === 'post' ? sp.l3[1] : 9;

  const bw = CH.w / N;
  const temps = d.temps.map((_, i) => sceneTemp(d, i));
  const top = Math.max(...temps, sp.base) + 2;
  const low = Math.min(0, ...temps);
  const y = (t: number) => CH.y + CH.h - ((t - low) / (top - low)) * CH.h;
  const xOf = (i: number) => CH.x + CH.w - (i + 1) * bw; // el bloque 0 (el último) queda a la derecha
  const start = k ? blockStart(d, k - 1) : d.at;
  const hour = (((start % 1440) + 1440) % 1440) / 60;
  const mid = k ? (hour + BLOCK / 2) % 24 : hour;
  const sky = SKY[Math.floor(mid / 6) % 4];
  const day = mid >= 6 && mid < 20;
  const sunT = day ? (mid - 6) / 14 : ((mid + 4) % 24) / 10;
  const sx = 60 + sunT * 210;
  const sy = 78 - Math.sin(sunT * Math.PI) * 52;
  const date = blockDate(d.date, start);
  const dayName = new Intl.DateTimeFormat(lang, { weekday: 'long', day: 'numeric', timeZone: 'UTC' }).format(Date.UTC(date.y, date.m - 1, date.d));
  const p2 = (n: number) => String(n).padStart(2, '0');
  const clock = k ? `${p2(hour)}:00 – ${p2(hour + BLOCK)}:00` : `${p2(hour)}:00`;
  const say = k === 0 ? X.now : before ? X.before : born ? (viviparous ? X.born : X.eggs) : X.larva;
  const fill = clamp(sum / need, 0, 1);
  const hx = CH.x + CH.w - k * bw;

  const go = (v: number) => {
    const n = clamp(v, 0, N);
    if (n === k) return;
    const hit = n > 0 && cum[n - 1] >= need && (n < 2 || cum[n - 2] < need);
    feedback(hit ? 'success' : 'tap', hit ? 20 : 4);
    onMove(n);
  };
  const at = (e: RPointerEvent) => {
    if (solved || (e.type === 'pointermove' && !e.buttons)) return;
    if (e.type === 'pointerdown') {
      e.preventDefault();
      svg.current!.setPointerCapture(e.pointerId);
    }
    go(Math.round((CH.x + CH.w - svgPoint(svg.current!, e).x) / bw));
  };
  const key = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0;
    if (step && !solved) (e.preventDefault(), go(k + step));
  };

  return (
    <div className={`bug-rewind ${born ? 'born' : before ? 'before' : ''}`} data-back={k} data-need={need} data-sum={sum} data-born={born ? 1 : 0} data-blocks={N}>
      <svg
        ref={svg}
        viewBox={`0 0 ${W} 286`}
        role="slider"
        tabIndex={solved ? -1 : 0}
        aria-label={X.drag}
        aria-valuemin={0}
        aria-valuemax={N}
        aria-valuenow={k}
        aria-valuetext={`${dayName}, ${clock}. ${say}`}
        aria-disabled={solved}
        onPointerDown={at}
        onPointerMove={at}
        onKeyDown={key}
      >
        <defs>
          <linearGradient id={`${id}-s`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={sky[0]} />
            <stop offset="1" stopColor={sky[1]} />
          </linearGradient>
          <linearGradient id={`${id}-h`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffd75e" />
            <stop offset="1" stopColor="#f0642d" />
          </linearGradient>
          <clipPath id={`${id}-c`}>
            <rect x="0" y="0" width={W} height="160" rx="12" />
          </clipPath>
          <clipPath id={`${id}-t`}>
            <path d="M318,28 h24 v92 a12,12 0 0 1 -24,0 Z" />
          </clipPath>
        </defs>

        {/* El cielo de ese rato y el plato con la larva */}
        <g clipPath={`url(#${id}-c)`}>
          <rect width={W} height="160" fill={`url(#${id}-s)`} />
          {!day && [[30, 20], [70, 44], [120, 14], [176, 34], [214, 12], [262, 40], [286, 18], [150, 58], [48, 70]].map(([a, b], i) => <circle key={i} cx={a} cy={b} r={i % 3 ? 0.9 : 1.4} fill="#fff" opacity="0.8" />)}
          <g className="bug-orb" style={{ transform: `translate(${sx}px, ${sy}px)` }}>
            <circle r="26" fill={day ? '#fff3b0' : '#cfd9ff'} opacity="0.22" />
            <circle r="13" fill={day ? '#ffe27a' : '#eef1ff'} />
            {!day && <circle cx="5" cy="-3" r="11" fill={sky[0]} opacity="0.85" />}
          </g>
          <path d={`M0,118 Q90,108 190,117 T${W},112 V160 H0 Z`} fill={day ? '#3d4a34' : '#11160f'} />
          <ellipse cx="160" cy="138" rx="96" ry="19" className="bug-glass" />
          <ellipse cx="160" cy="136" rx="87" ry="14.5" className="bug-gel" />
          {before ? (
            <text x="160" y="143" textAnchor="middle" className="bug-none">
              ∅
            </text>
          ) : (
            <g transform="translate(160 131)" data-bug={st}>
              {born && <circle r="46" className="bug-flash" />}
              <Bug stage={st} mm={st === 'egg' ? 1 : mm} px={st === 'egg' ? 8 : 8} still={solved} />
            </g>
          )}
        </g>
        <text x="14" y="24" className="bug-day">
          {dayName}
        </text>
        <text x="14" y="45" className="bug-clock">
          {clock}
        </text>

        {/* El calor que lleva sumado, frente al que necesita la larva */}
        <g>
          <path d="M318,28 h24 v92 a12,12 0 0 1 -24,0 Z" className="bug-tube" />
          <g clipPath={`url(#${id}-t)`}>
            <rect x="318" width="24" y={132 - fill * 100} height="110" fill={`url(#${id}-h)`} className="bug-fill" />
          </g>
          <line x1="312" y1="32" x2="348" y2="32" className={`bug-goal ${fill >= 1 ? 'on' : ''}`} />
          <text x="330" y="152" textAnchor="middle" className="bug-small">
            {X.heat}
          </text>
        </g>

        {/* Las temperaturas, con las noches en sombra */}
        <rect x={CH.x} y={CH.y - 6} width={CH.w} height={CH.h + 6} rx="6" className="bug-chart" />
        {temps.map((t, i) => {
          const h0 = ((((d.at - (i + 1) * BLOCK * 60) % 1440) + 1440) % 1440) / 60;
          const x = xOf(i);
          const on = i < k;
          const yb = y(sp.base);
          return (
            <g key={i} data-block={i} data-on={on ? 1 : 0}>
              {(h0 < 6 || h0 >= 18) && <rect x={x} y={CH.y - 6} width={bw + 0.3} height={CH.h + 6} className="bug-night" />}
              <rect x={x + 0.7} y={Math.max(y(t), yb)} width={Math.max(1, bw - 1.4)} height={CH.y + CH.h - Math.max(y(t), yb)} className="bug-cold" opacity={on ? 1 : 0.45} />
              {t > sp.base && <rect x={x + 0.7} y={y(t)} width={Math.max(1, bw - 1.4)} height={yb - y(t)} fill={on ? `url(#${id}-h)` : '#6b7480'} opacity={on ? 1 : 0.55} />}
            </g>
          );
        })}
        <line x1={CH.x} y1={y(sp.base)} x2={CH.x + CH.w} y2={y(sp.base)} className="bug-base" />
        <text x={CH.x + 5} y={y(sp.base) + 13} className="bug-small base">
          {sp.base} °C: {X.threshold}
        </text>
        <g className="bug-handle" transform={`translate(${hx} 0)`}>
          <line x1="0" y1={CH.y - 8} x2="0" y2={CH.y + CH.h + 2} />
          <g transform={`translate(${clamp(0, 18 - hx, W - 18 - hx)} ${CH.y - 8})`}>
            <rect x="-17" y="-10" width="34" height="20" rx="10" />
            <path d="M-4,-5 L-9,0 L-4,5 M4,-5 L9,0 L4,5" />
          </g>
        </g>
      </svg>
      <div className="bug-steps">
        <button type="button" className="btn btn-ghost" data-act="back" aria-label={X.back} disabled={solved || k >= N} onClick={() => go(k + 1)}>
          ◀
        </button>
        <p role="status">{say}</p>
        <button type="button" className="btn btn-ghost" data-act="forward" aria-label={X.forward} disabled={solved || k <= 0} onClick={() => go(k - 1)}>
          ▶
        </button>
      </div>
    </div>
  );
}
