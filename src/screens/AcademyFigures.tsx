// Academia (fase 38): las figuras de las lecciones. Salen de los mismos instrumentos que las tareas (fotos con escala,
// planta y alzado de los hilos, nomograma, cromatograma, electroferograma…) con los datos de un ejercicio de ejemplo ya
// resuelto, y de unas gráficas de laboratorio propias de la lección (curvas, umbrales, grados-hora).
import { useId, useMemo, type ReactNode } from 'react';
import { bloodLayout, convergence, impactAngle, type Stain } from '../game/blood';
import { RANGE_LIMITS, interpolate, muzzleHeight, planDist, rangeLayout, shooterSpot, trajectoryLayout, type Hole } from '../game/ballistics';
import { COVERS, cfOf, crossX, nearestArc, nomogramReading, rectalAt, rulerAngle, signInterval } from '../game/deathtime';
import { SPECIES, SPECIES_IDS, blockAdh, cumulative, oldest, sceneTemp, specimenAdh } from '../game/insects';
import { SUBSTANCES, areaRatio, concentration, halvings } from '../game/tox';
import { TOX_TEXT } from '../game/toxText';
import { dnaFitCount, dnaFitsAt, dnaPeaks, dnaSample } from '../game/dna';
import { clockText } from '../game/forensicText';
import { GUNS, GUN_IDS, bestScore, evidenceMarks, matchGun, microAligned, microScore, sameClass } from '../game/microscope';
import { servingTower } from '../game/antenna';
import { enfError, maxOffset } from '../game/enf';
import type { CourseId } from '../game/diplomas';
import type { Exercise } from '../game/academy';
import type { AntennaTask, BloodTask, DeathTimeTask, DnaTask, EnfTask, GunRef, GunshotTask, InsectsTask, MicroTask, ToxTask, TrajectoryTask } from '../game/types';
import { useT } from '../i18n';
import { CastoffWall, PlanView, SideView, stainShape } from './BloodTask';
import { ChartPlot, GlassFaces, GlassPane, GunPlan, GunSide, Inclinometer, WallFace, WoundPhoto } from './BallisticsTask';
import { CrossChart, Nomogram } from './DeathTimeTask';
import { Fly, Lens } from './InsectsTask';
import { CalibPlot, Chromatogram } from './ToxTask';
import { Locus } from './DnaTask';
import { Base, FieldArt, MICRO_VH, MICRO_VW } from './MicroscopeTask';
import { CellMap } from './AntennaTask';
import { GridChart } from './EnfTask';

const noop = () => {};

/** La figura del paso `n` de la lección de un curso (null si ese paso no lleva). */
export function LessonFigure({ course, n, ex }: { course: CourseId; n: number; ex: Exercise }) {
  switch (course) {
    case 'blood':
      return <BloodFig task={ex.task as BloodTask} n={n} />;
    case 'gunshot':
      return <GunshotFig task={ex.task as GunshotTask} n={n} />;
    case 'deathtime':
      return <DeathFig task={ex.task as DeathTimeTask} n={n} />;
    case 'insects':
      return <InsectFig task={ex.task as InsectsTask} n={n} />;
    case 'tox':
      return <ToxFig task={ex.task as ToxTask} n={n} />;
    case 'dna':
      return <DnaFig task={ex.task as DnaTask} n={n} />;
    case 'trajectory':
      return <TrajectoryFig task={ex.task as TrajectoryTask} n={n} />;
    case 'microscope':
      return <MicroFig task={ex.task as MicroTask} n={n} />;
    case 'antenna':
      return <AntennaFig task={ex.task as AntennaTask} n={n} />;
    case 'enf':
      return <EnfFig task={ex.task as EnfTask} n={n} />;
    default:
      return null;
  }
}

function Frame({ children, caption, wide }: { children: ReactNode; caption?: string; wide?: boolean }) {
  return (
    <figure className={`lesson-fig tech-view ${wide ? 'wide' : ''}`}>
      {children}
      {caption && <figcaption className="lesson-cap">{caption}</figcaption>}
    </figure>
  );
}

function useNf() {
  const { lang } = useT();
  return (v: number, d = 1) => v.toLocaleString(lang, { minimumFractionDigits: d, maximumFractionDigits: d });
}

// ---------------------------------------------------------------- Sangre

function BloodFig({ task, n }: { task: BloodTask; n: number }) {
  const { s } = useT();
  const B = s.bpa;
  const nf = useNf();
  const lay = useMemo(() => bloodLayout(task.room, task.blood), [task]);
  const conv = useMemo(() => convergence(lay.stains), [lay]);
  const dist = (st: Stain) => Math.hypot(st.x - conv.x, st.z - conv.z);
  const alpha = (k: number) => {
    const st = lay.stains.find((x) => x.n === k)!;
    return impactAngle(st.w, st.l);
  };
  if (n === 0) return <StainRow />;
  if (n === 1)
    return (
      <Frame>
        <PlanView
          lay={lay}
          conv={conv}
          strung={lay.stains.map((st) => st.n)}
          convOk
          solved
          fmt={(d) => `${nf(d, 2)} m`}
          onString={noop}
          onFix={noop}
          labels={{ fix: B.fixConv, left: '', plan: B.plan }}
        />
      </Frame>
    );
  if (n === 2)
    return (
      <Frame>
        <SideView lay={lay} dist={dist} alpha={alpha} h={(st) => dist(st) * Math.tan((alpha(st.n) * Math.PI) / 180)} labels={{ side: B.side, height: B.height }} fmt={(v) => nf(v, 1)} />
      </Frame>
    );
  if (n === 3 && lay.castoff.trails.length)
    return (
      <Frame>
        <CastoffWall lay={lay} color={task.room.palette[1]} label={B.wall} />
      </Frame>
    );
  return null;
}

/** Cuatro gotas sobre baldosa, de vertical a rasante: la mancha se alarga y la cola crece. */
function StainRow() {
  const fid = `ls${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  const ALPHAS = [90, 60, 35, 18];
  const CELL = 34;
  const H = 30;
  const cells = ALPHAS.map((a, i) => {
    const w = 6;
    const l = w / Math.sin((a * Math.PI) / 180);
    const tail = a >= 85 ? 0.01 : (l - w) * 0.45 + 1.2;
    const st: Stain = { n: i + 1, x: 0, z: 0, dir: 0, alpha: a, w, l, tail, seed: 9173 + i * 311 };
    const cx = i * CELL + 4 + l / 2;
    return { a, st, shape: stainShape(st, cx, 13) };
  });
  return (
    <figure className="lesson-fig lesson-paper">
      <svg viewBox={`0 0 ${CELL * ALPHAS.length} ${H}`} role="img" aria-label="α = 90°, 60°, 35°, 18°" className="lesson-stains">
        <defs>
          <radialGradient id={`${fid}-sg`} cx="40%" cy="38%" r="70%">
            <stop offset="0%" stopColor="#8e0d17" />
            <stop offset="70%" stopColor="#5b0610" />
            <stop offset="100%" stopColor="#3a0309" />
          </radialGradient>
        </defs>
        <rect width={CELL * ALPHAS.length} height={H} fill="#e3dccd" />
        {cells.map(({ a, shape }, i) => (
          <g key={a}>
            {i > 0 && <line x1={i * CELL} x2={i * CELL} y1={2} y2={H - 2} stroke="#b9ad93" strokeWidth={0.25} />}
            <g fill={`url(#${fid}-sg)`} stroke="#2c0307" strokeWidth={0.08}>
              {a < 85 && <path d={shape.tail} />}
              <path d={shape.body} />
              {a < 85 && shape.sats.map((p, k) => <circle key={k} cx={p.x} cy={p.y} r={p.r} />)}
            </g>
            <text x={i * CELL + CELL / 2} y={H - 2.2} textAnchor="middle" className="lesson-stain-a">
              α {a}°
            </text>
          </g>
        ))}
        <path d={`M${CELL * ALPHAS.length - 16} 3.2 h10`} stroke="#3b2f22" strokeWidth={0.5} markerEnd={`url(#${fid}-ar)`} />
        <defs>
          <marker id={`${fid}-ar`} viewBox="0 0 6 6" refX="5" refY="3" markerWidth="4" markerHeight="4" orient="auto">
            <path d="M0 0 L6 3 L0 6 Z" fill="#3b2f22" />
          </marker>
        </defs>
      </svg>
    </figure>
  );
}

// ---------------------------------------------------------------- Distancia de disparo

function GunshotFig({ task, n }: { task: GunshotTask; n: number }) {
  const { s, f } = useT();
  const G = s.gsr;
  const lim = RANGE_LIMITS[task.range.weapon];
  const at = (cm: number) => ({ ...task.range, cm });
  const close = at(Math.round(lim.soot * 0.5));
  const mid = at(Math.round((lim.soot + lim.stipple) / 2));
  const contact = at(0);
  const far = at(300);
  const layClose = useMemo(() => rangeLayout(close), [close.cm, close.seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const layMid = useMemo(() => rangeLayout(mid), [mid.cm, mid.seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const layContact = useMemo(() => rangeLayout(contact), [contact.seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const layFar = useMemo(() => rangeLayout(far), [far.seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const cm = (v: number) => `${v} cm`;
  if (n === 0)
    return (
      <Frame caption={cm(close.cm)}>
        <WoundPhoto lay={layClose} spec={close} cleaned={false} label={G.photoHelp} />
      </Frame>
    );
  if (n === 1)
    return (
      <div className="lesson-pair">
        <Frame caption={G.asIs}>
          <WoundPhoto lay={layClose} spec={close} cleaned={false} label={G.asIs} />
        </Frame>
        <Frame caption={G.clean}>
          <WoundPhoto lay={layClose} spec={close} cleaned label={G.clean} />
        </Frame>
      </div>
    );
  if (n === 2)
    return (
      <Frame caption={f(G.testFire, { w: G[task.range.weapon] })}>
        <ChartPlot lay={layMid} diam={layMid.diameter} est={interpolate(layMid.chart, layMid.diameter)} label={f(G.testFire, { w: G[task.range.weapon] })} />
      </Frame>
    );
  if (n === 3)
    return (
      <div className="lesson-pair">
        <Frame caption={cm(0)}>
          <WoundPhoto lay={layContact} spec={contact} cleaned={false} label={G.readContact} />
        </Frame>
        <Frame caption={cm(far.cm)}>
          <WoundPhoto lay={layFar} spec={far} cleaned={false} label={G.readFar} />
        </Frame>
      </div>
    );
  return null;
}

// ---------------------------------------------------------------- Gráficas de laboratorio de la lección

interface Series {
  pts: [number, number][];
  cls: string;
  label?: string;
}

/** Gráfica sencilla sobre papel milimetrado: ejes, rejilla, series, líneas guía y marcas. */
function Plot({
  x,
  y,
  series,
  guides = [],
  marks = [],
  xLabel,
  yLabel,
  label,
  caption,
}: {
  x: [number, number, number];
  y: [number, number, number];
  series: Series[];
  guides?: { v: number; axis: 'x' | 'y'; cls: string; text?: string; at?: 'start' | 'end' }[];
  marks?: { x: number; y: number; text?: string }[];
  xLabel: string;
  yLabel: string;
  label: string;
  caption?: string;
}) {
  const W = 320;
  const H = 180;
  const L = 34;
  const R = 10;
  const T = 12;
  const B = 28;
  const px = (v: number) => L + ((v - x[0]) / (x[1] - x[0])) * (W - L - R);
  const py = (v: number) => H - B - ((v - y[0]) / (y[1] - y[0])) * (H - T - B);
  const ticks = (a: [number, number, number]) => Array.from({ length: Math.floor((a[1] - a[0]) / a[2] + 1e-9) + 1 }, (_, i) => a[0] + i * a[2]);
  const nf = useNf();
  const fmt = (v: number) => nf(v, Math.abs(v - Math.round(v)) > 1e-9 ? 1 : 0);
  return (
    <figure className="lesson-fig lesson-paper">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="lesson-plot">
        {ticks(x).map((v) => (
          <g key={`x${v}`}>
            <line className="grid" x1={px(v)} x2={px(v)} y1={T} y2={H - B} />
            <text className="tick" x={px(v)} y={H - B + 11} textAnchor="middle">
              {fmt(v)}
            </text>
          </g>
        ))}
        {ticks(y).map((v) => (
          <g key={`y${v}`}>
            <line className="grid" x1={L} x2={W - R} y1={py(v)} y2={py(v)} />
            <text className="tick" x={L - 4} y={py(v) + 3} textAnchor="end">
              {fmt(v)}
            </text>
          </g>
        ))}
        <line className="axis" x1={L} x2={W - R} y1={H - B} y2={H - B} />
        <line className="axis" x1={L} x2={L} y1={T} y2={H - B} />
        <text className="axis-label" x={(L + W - R) / 2} y={H - 4} textAnchor="middle">
          {xLabel}
        </text>
        <text className="axis-label" x={8} y={(T + H - B) / 2} textAnchor="middle" transform={`rotate(-90 8 ${(T + H - B) / 2})`}>
          {yLabel}
        </text>
        {guides.map((g, i) =>
          g.axis === 'y' ? (
            <g key={i} className={g.cls}>
              <line x1={L} x2={W - R} y1={py(g.v)} y2={py(g.v)} />
              {g.text && (
                <text x={g.at === 'start' ? L + 4 : W - R - 2} y={py(g.v) - 3} textAnchor={g.at === 'start' ? 'start' : 'end'}>
                  {g.text}
                </text>
              )}
            </g>
          ) : (
            <g key={i} className={g.cls}>
              <line x1={px(g.v)} x2={px(g.v)} y1={T} y2={H - B} />
              {g.text && (
                <text x={px(g.v) + 3} y={T + 9}>
                  {g.text}
                </text>
              )}
            </g>
          ),
        )}
        {series.map((sr, i) => (
          <g key={i} className={`series ${sr.cls}`}>
            <polyline points={sr.pts.map(([a, b]) => `${px(a).toFixed(1)},${py(b).toFixed(1)}`).join(' ')} />
            {sr.label && (
              <text x={px(sr.pts[sr.pts.length - 1][0]) - 2} y={py(sr.pts[sr.pts.length - 1][1]) - 5} textAnchor="end">
                {sr.label}
              </text>
            )}
          </g>
        ))}
        {marks.map((m, i) => {
          // La etiqueta va al lado con sitio: a la izquierda cerca del borde derecho, debajo si toca el techo.
          const right = px(m.x) > W * 0.6;
          const low = py(m.y) < T + 12;
          return (
            <g key={i} className="mark">
              <circle cx={px(m.x)} cy={py(m.y)} r={3.2} />
              {m.text && (
                <text x={px(m.x) + (right ? -6 : 6)} y={py(m.y) + (low ? 12 : -5)} textAnchor={right ? 'end' : 'start'}>
                  {m.text}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {caption && <figcaption className="lesson-cap">{caption}</figcaption>}
    </figure>
  );
}

// ---------------------------------------------------------------- Hora de la muerte

function DeathFig({ task, n }: { task: DeathTimeTask; n: number }) {
  const { s, lang } = useT();
  const T = s.dtod;
  const A = s.academy;
  const nf = useNf();
  const d = task.death;
  const rd = useMemo(() => nomogramReading(d), [d]);
  const wc = d.weight * cfOf(d.cover);
  const curve = (w: number) => Array.from({ length: 37 }, (_, i) => [i, rectalAt(i, d.ambient, w)] as [number, number]);
  const yRange: [number, number, number] = [Math.floor(d.ambient / 5) * 5, 40, 5];
  if (n === 0)
    return (
      <Plot
        x={[0, 36, 6]}
        y={yRange}
        series={[{ pts: curve(wc), cls: 'main' }]}
        guides={[{ v: d.ambient, axis: 'y', cls: 'guide', text: `${T.ambient} ${nf(d.ambient)} °C` }]}
        marks={[{ x: rd.hours, y: d.rectal, text: `${nf(d.rectal)} °C · ${nf(rd.hours)} h` }]}
        xLabel={A.axis.hours}
        yLabel={A.axis.rectal}
        label={A.figs.cooling}
      />
    );
  if (n === 1) {
    const naked = COVERS.find((c) => c.id === 'naked-draught')!;
    const coat = COVERS.find((c) => c.id === 'coat')!;
    return (
      <Plot
        x={[0, 36, 6]}
        y={yRange}
        series={[
          { pts: curve(d.weight * naked.cf), cls: 'alt', label: `× ${nf(naked.cf, 2)}` },
          { pts: curve(d.weight), cls: 'main', label: '× 1' },
          { pts: curve(d.weight * coat.cf), cls: 'warm', label: `× ${nf(coat.cf, 2)}` },
        ]}
        guides={[{ v: d.ambient, axis: 'y', cls: 'guide' }]}
        xLabel={A.axis.hours}
        yLabel={A.axis.rectal}
        label={`${T.covers['naked-draught']} · ${T.covers.coat}`}
      />
    );
  }
  if (n === 2) {
    const target = rulerAngle(crossX(d.rectal, d.ambient));
    return (
      <Frame>
        <Nomogram
          tr={d.rectal}
          ta={d.ambient}
          ang={target}
          arc={nearestArc(wc)}
          manual={false}
          tempsOk
          target={target}
          labels={{ rectal: T.scaleRectal, ambient: T.scaleAmbient, pivot: T.pivot }}
          nf={nf}
          onTr={noop}
          onTa={noop}
          onAng={noop}
        />
      </Frame>
    );
  }
  if (n === 3) {
    const lo = Math.max(0, rd.hours - rd.limit, ...d.signs.map((x) => signInterval(x)[0]));
    const his = d.signs.map((x) => signInterval(x)[1]).filter((x): x is number => x !== null);
    const hi = Math.min(rd.hours + rd.limit, ...his);
    return (
      <Frame>
        <CrossChart
          at={d.at}
          rows={[{ label: `🌡️ ${T.nomogramRow}`, iv: [Math.max(0, rd.hours - rd.limit), rd.hours + rd.limit] }, ...d.signs.map((x) => ({ label: T.signs[x.kind], iv: signInterval(x) }))]}
          lo={lo}
          hi={hi}
          showEdges
          overlap={T.overlap}
          clock={(h) => clockText(lang, Math.round((d.at - h * 60) / 5) * 5)}
        />
      </Frame>
    );
  }
  return null;
}

// ---------------------------------------------------------------- Insectos

function InsectFig({ task, n }: { task: InsectsTask; n: number }) {
  const { s, f } = useT();
  const I = s.ins;
  const A = s.academy;
  const nf = useNf();
  const d = task.insects;
  const base = SPECIES[d.species].base;
  if (n === 0)
    return (
      <div className="lesson-grid">
        {SPECIES_IDS.map((sp) => (
          <Frame key={sp} caption={I.species[sp]}>
            <Fly species={sp} label={I.species[sp]} />
          </Frame>
        ))}
      </div>
    );
  if (n === 1)
    return (
      <div className="lesson-grid three">
        {(['l1', 'l2', 'l3'] as const).map((st, i) => (
          <Frame key={st} caption={I.slits[i]}>
            <Lens x={{ id: st, stage: st, mm: 4 + i * 4, where: 'body' }} />
          </Frame>
        ))}
      </div>
    );
  const blocks = Math.min(d.temps.length, 16);
  if (n === 2) {
    const temps = Array.from({ length: blocks }, (_, k) => sceneTemp(d, k));
    const top = Math.ceil(Math.max(...temps, base + 6) / 5) * 5;
    const b1 = f(A.figs.block, { b: 1 });
    const first = b1.charAt(0).toUpperCase() + b1.slice(1);
    return (
      <Plot
        x={[0, blocks, 4]}
        y={[0, top, 5]}
        series={[{ pts: temps.flatMap((t, k) => [[k, t], [k + 1, t]] as [number, number][]), cls: 'main' }]}
        guides={[{ v: base, axis: 'y', cls: 'guide', text: f(I.base, { t: nf(base, 0) }) }]}
        marks={[{ x: 0.5, y: temps[0] }]}
        xLabel={A.axis.blocks}
        yLabel={A.axis.temp}
        label={A.figs.adh}
        caption={`${first}: (${nf(temps[0], temps[0] % 1 ? 1 : 0)} − ${nf(base, 0)}) × 6 = ${nf(blockAdh(temps[0], base), 0)} ${I.adhBlock}`}
      />
    );
  }
  if (n === 3) {
    const cum = cumulative(d, base);
    const need = specimenAdh(d.species, oldest(d.specimens));
    const hit = cum.findIndex((c) => c >= need);
    const shown = Math.min(cum.length, Math.max(hit + 3, 8));
    const top = Math.ceil(Math.max(need, cum[shown - 1]) / 500) * 500;
    return (
      <Plot
        x={[0, shown, Math.max(1, Math.round(shown / 6))]}
        y={[0, top, top / 5]}
        series={[{ pts: [[0, 0], ...cum.slice(0, shown).map((c, k) => [k + 1, c] as [number, number])], cls: 'main' }]}
        guides={[{ v: need, axis: 'y', cls: 'guide', text: `${nf(need, 0)} ${I.adhBlock}`, at: 'start' }]}
        marks={hit >= 0 ? [{ x: hit + 1, y: cum[hit], text: f(A.figs.block, { b: hit + 1 }) }] : []}
        xLabel={A.axis.blocks}
        yLabel={I.adhCol}
        label={A.figs.adhSum}
        caption={f(I.need, { n: nf(need, 0) })}
      />
    );
  }
  return null;
}

// ---------------------------------------------------------------- Toxicología

function ToxFig({ task, n }: { task: ToxTask; n: number }) {
  const { s, lang } = useT();
  const T = s.tox;
  const A = s.academy;
  const nf = useNf();
  const d = task.tox;
  const sub = SUBSTANCES[d.target];
  const c = concentration(d);
  const name = TOX_TEXT[lang].names[d.target];
  if (n === 0)
    return (
      <Frame>
        <Chromatogram d={d} selected={d.peaks.findIndex((p) => p.sub === d.target)} label={T.chart} isShort={T.isShort} />
      </Frame>
    );
  if (n === 1)
    return (
      <Frame>
        <CalibPlot d={d} ratio={areaRatio(d)} conc={c} label={T.steps[1]} />
      </Frame>
    );
  if (n === 2 && sub.toxic && sub.lethal) {
    // Escala logarítmica, como en las tablas de niveles en sangre: la franja terapéutica no queda aplastada.
    const lo = Math.log(sub.toxic / 8);
    const hi = Math.log(sub.lethal * 3);
    const pos = (v: number) => Math.min(100, Math.max(0, ((Math.log(Math.max(v, 1e-6)) - lo) / (hi - lo)) * 100));
    return (
      <figure className="lesson-fig lesson-paper">
        <div className="lesson-levels" role="img" aria-label={`${name}: ${nf(c, 2)} mg/L`}>
          <div className="lv therapeutic" style={{ width: `${pos(sub.toxic)}%` }}>
            {T.levels.therapeutic}
          </div>
          <div className="lv toxic" style={{ width: `${pos(sub.lethal) - pos(sub.toxic)}%` }}>
            {T.levels.toxic}
          </div>
          <div className="lv lethal" style={{ width: `${100 - pos(sub.lethal)}%` }}>
            {T.levels.lethal}
          </div>
          <i className="lesson-needle" style={{ left: `${pos(c)}%` }} />
        </div>
        <div className="lesson-scale">
          <span style={{ left: `${pos(sub.toxic)}%` }}>{nf(sub.toxic, sub.toxic < 1 ? 2 : 0)}</span>
          <span style={{ left: `${pos(sub.lethal)}%` }}>{nf(sub.lethal, sub.lethal < 1 ? 2 : 0)}</span>
        </div>
        <figcaption className="lesson-cap">
          {name}: {nf(c, 2)} mg/L
        </figcaption>
      </figure>
    );
  }
  if (n === 3 && sub.half) {
    const half = sub.half;
    const k = Math.max(1, halvings(d));
    const span = half * (k + 1);
    const pts = Array.from({ length: 41 }, (_, i) => {
      const t = (span * i) / 40;
      return [t, d.c0 * 0.5 ** (t / half)] as [number, number];
    });
    const step = span <= 6 ? 1 : span <= 24 ? 4 : 12;
    return (
      <Plot
        x={[0, Math.ceil(span / step) * step, step]}
        y={[0, Math.ceil(d.c0 / niceStep(d.c0)) * niceStep(d.c0), niceStep(d.c0)]}
        series={[{ pts, cls: 'main' }]}
        guides={Array.from({ length: k }, (_, i) => ({ v: half * (i + 1), axis: 'x' as const, cls: 'guide', text: `½${'⁰¹²³⁴⁵⁶⁷⁸⁹'[i + 1] ?? ''}` }))}
        marks={[
          { x: 0, y: d.c0, text: `${nf(d.c0, 2)} mg/L` },
          { x: half * k, y: d.c0 * 0.5 ** k, text: `${nf(c, 2)} mg/L` },
        ]}
        xLabel={A.axis.hoursIn}
        yLabel={A.axis.conc}
        label={A.figs.half}
      />
    );
  }
  return null;
}

function niceStep(top: number) {
  const raw = top / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
}

// ---------------------------------------------------------------- ADN

function DnaFig({ task, n }: { task: DnaTask; n: number }) {
  const { s, f } = useT();
  const T = s.dna;
  const A = s.academy;
  const d = task.dna;
  const sample = useMemo(() => dnaSample(d), [d]);
  const peaks = useMemo(() => dnaPeaks(d), [d]);
  const match = d.refs.find((r) => r.id === d.match)!;
  const nameOf = (id: string) => task.options.find((o) => o.id === id)?.label ?? id;
  // El primer marcador en el que otra referencia no cabe (para enseñar un descarte).
  const other = d.refs.find((r) => r.id !== d.match && d.loci.some((_, i) => !dnaFitsAt(d, r, i, sample)));
  const miss = other ? d.loci.findIndex((_, i) => !dnaFitsAt(d, other, i, sample)) : -1;
  const loc = (i: number, alleles: [number, number], auto = true) => (
    <Locus id={d.loci[i]} peaks={peaks[i]} refAlleles={alleles} sample={sample[i]} auto={auto} fit={dnaFitsAt(d, { alleles: d.loci.map(() => alleles) }, i, sample)} />
  );
  if (n === 0)
    return (
      <Frame caption={f(A.figs.ref, { name: nameOf(match.id) })}>
        <div className="dna-loci lesson-loci">{[0, 1].map((i) => <div key={i}>{loc(i, match.alleles[i])}</div>)}</div>
      </Frame>
    );
  if (n === 1)
    return (
      <Frame caption={d.mixed ? T.victim : T.chart}>
        <div className="dna-loci lesson-loci">{[0, 1].map((i) => <div key={i}>{loc(i, d.victim[i], false)}</div>)}</div>
      </Frame>
    );
  if (n === 2)
    return (
      <div className="lesson-pair">
        <Frame caption={`✓ ${nameOf(match.id)}`}>
          <div className="dna-loci lesson-loci">{loc(Math.max(0, miss), match.alleles[Math.max(0, miss)])}</div>
        </Frame>
        {other && miss >= 0 && (
          <Frame caption={`✗ ${nameOf(other.id)}`}>
            <div className="dna-loci lesson-loci">{loc(miss, other.alleles[miss])}</div>
          </Frame>
        )}
      </div>
    );
  if (n === 3)
    return (
      <figure className="lesson-fig lesson-paper">
        <ul className="lesson-fits">
          {d.refs.map((r) => {
            const k = dnaFitCount(d, r);
            return (
              <li key={r.id} className={k === d.loci.length ? 'fit' : ''} data-fit={k}>
                <b>{nameOf(r.id)}</b>
                <span>{k === d.loci.length ? `✓ ${T.fitsAll}` : f(T.fits, { n: k, m: d.loci.length })}</span>
                <i className="track">
                  <i className="bar" style={{ width: `${(k / d.loci.length) * 100}%` }} />
                </i>
              </li>
            );
          })}
        </ul>
      </figure>
    );
  return null;
}

// ---------------------------------------------------------------- Trayectoria de bala

function TrajectoryFig({ task, n }: { task: TrajectoryTask; n: number }) {
  const { s, f } = useT();
  const T = s.traj;
  const B = s.bpa;
  const nf = useNf();
  const lay = useMemo(() => trajectoryLayout(task.room, task.gun), [task]);
  const spot = useMemo(() => shooterSpot(lay.holes), [lay]);
  const nums = lay.holes.map((h) => h.n);
  const dist = (h: Hole) => planDist(h, spot);
  const height = (h: Hole) => muzzleHeight(h.y, dist(h), h.elev);
  // Con ventana o sin ella: si el ejemplo no trae cristal, se dibuja el de un disparo desde fuera.
  const glassLay = useMemo(() => lay.glass ?? trajectoryLayout({ ...task.room, kind: 'room' }, { ...task.gun, glass: { from: 'out', first: 'A' } }).glass, [lay, task]);
  if (n === 0) {
    // La pared con más orificios, y el inclinómetro sobre su primera varilla.
    const wall = lay.holes.filter((h) => h.wall === 'back').length > lay.holes.filter((h) => h.wall === 'left').length ? 'back' : 'left';
    const first = lay.holes.find((h) => h.wall === wall) ?? lay.holes[0];
    return (
      <>
        <Frame>
          <WallFace lay={lay} wall={wall} rods={nums} cur={first.n} color={task.room.palette[1]} labels={{ wall: wall === 'left' ? T.wallLeft : T.wallBack, window: T.window }} onHole={noop} />
        </Frame>
        <Frame caption={`${T.elev}: ${first.elev >= 0 ? '+' : '−'}${nf(Math.abs(first.elev), 1)}°`}>
          <Inclinometer elev={first.elev} title={f(T.inclinometer, { n: first.n })} />
        </Frame>
      </>
    );
  }
  if (n === 1)
    return (
      <Frame>
        <GunPlan
          lay={lay}
          spot={spot}
          lasers={nums}
          spotOk
          solved
          elevator={task.room.kind === 'elevator'}
          fmt={(d) => `${nf(d, 2)} m`}
          onLaser={noop}
          onFix={noop}
          labels={{ fix: T.fix, left: '', plan: B.plan, shooter: T.shooter }}
        />
      </Frame>
    );
  if (n === 2) {
    const muzzle = lay.holes.reduce((a, h) => a + height(h), 0) / lay.holes.length;
    return (
      <Frame caption={f(T.muzzleAt, { h: nf(muzzle, 2) })}>
        <GunSide lay={lay} dist={dist} h={height} bands fmt={(v) => nf(v, 1)} label={B.side} />
      </Frame>
    );
  }
  if (n === 3 && glassLay)
    return (
      <>
        <Frame caption={T.pane}>
          <GlassPane gl={glassLay} label={T.pane} />
        </Frame>
        <Frame caption={`${glassLay.crater === 'out' ? T.fromIn : T.fromOut} · ${f(T.firstX, { x: glassLay.first })}`}>
          <GlassFaces gl={glassLay} labels={{ in: T.faceIn, out: T.faceOut }} />
        </Frame>
      </>
    );
  return null;
}

// ---------------------------------------------------------------- Microscopio de comparación

function MicroFig({ task, n }: { task: MicroTask; n: number }) {
  const { s, f } = useT();
  const T = s.micro;
  const d = task.micro;
  const ev = useMemo(() => matchGun(d), [d]);
  const evMarks = useMemo(() => evidenceMarks(d), [d]);
  const twistWord = (g: GunRef) => (GUNS[g.model].twist === 'R' ? T.twistR : T.twistL);
  const classLine = (g: GunRef) => `${f(T.lands, { n: GUNS[g.model].lands })} · ${twistWord(g)}`;
  const field = (gun: GunRef, roll: number, caption: string) => {
    const aligned = microAligned(d, gun.id, roll);
    return (
      <Frame caption={caption}>
        <div className="micro-heads">
          <span>{T.evidence}</span>
          <span>{f(T.test, { gun: GUNS[gun.model].name })}</span>
        </div>
        <svg className="micro-field lesson-micro" viewBox={`0 0 ${MICRO_VW} ${MICRO_VH}`} role="img" aria-label={caption}>
          <FieldArt ev={ev} evMarks={evMarks} offset={d.offset} damage={d.damage} gun={gun} roll={roll} aligned={aligned} />
        </svg>
      </Frame>
    );
  };
  const pct = (gun: GunRef, roll: number) => f(T.score, { n: Math.round(microScore(d, gun.id, roll) * 100) });
  if (n === 0) {
    const other = d.guns.find((g) => !sameClass(g, ev)) ?? { ...ev, id: 'other', model: GUN_IDS.find((m) => GUNS[m].lands !== GUNS[ev.model].lands)! };
    return (
      <div className="lesson-pair">
        <Frame>
          <Base gun={ev} turn={d.offset} label={T.evidence} show={classLine(ev)} />
        </Frame>
        <Frame caption={`✗ ${T.classOff}`}>
          <Base gun={other} turn={0} label={GUNS[other.model].name} show={classLine(other)} />
        </Frame>
      </div>
    );
  }
  if (n === 1) {
    const roll = (d.offset + 40) % 360;
    return field(ev, roll, `${f(T.roll, { n: roll })} · ${pct(ev, roll)}`);
  }
  if (n === 2) return field(ev, d.offset, `✓ ${T.aligned} · ${pct(ev, d.offset)}`);
  if (n === 3) {
    const twin = d.guns.find((g) => g.id !== d.match && sameClass(g, ev)) ?? d.guns.find((g) => g.id !== d.match)!;
    const best = bestScore(d, twin.id);
    return field(twin, best.roll, `${f(T.owner, { name: task.options.find((o) => o.id === twin.id)?.label ?? twin.id })} · ${pct(twin, best.roll)}`);
  }
  return null;
}

// ---------------------------------------------------------------- Antenas

function AntennaFig({ task, n }: { task: AntennaTask; n: number }) {
  const { s, lang } = useT();
  const T = s.antenna;
  const A = s.academy;
  const d = task.antenna;
  const scene = useMemo(() => d.places.find((p) => p.id === d.answer)!, [d]);
  const serving = useMemo(() => servingTower(d), [d]);
  // Con letras (los sitios del mapa van con números), de la más cercana a la más lejana, como en el registro de la operadora.
  const byDist = useMemo(() => [...d.towers].sort((a, b) => a.dist - b.dist), [d]);
  const names = useMemo(() => Object.fromEntries(byDist.map((t, i) => [t.id, 'ABCDEFGH'[i]])), [byDist]);
  // Para explicar el sector y el anillo, la antena del medio: su anillo se ve entero sin salirse del mapa.
  const mid = byDist[Math.min(1, byDist.length - 1)];
  const km = (m: number) => `${(m / 1000).toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`;
  const all = d.towers.map((t) => t.id);
  const map = (center: string, wedges: string[], rings: string[], zone: boolean, pins: boolean, caption?: string) => (
    <Frame caption={caption}>
      <CellMap d={d} scene={scene} serving={center} rings={new Set(rings)} wedges={wedges} zone={zone} pins={pins ? task.options : []} label={T.map} names={names} />
    </Frame>
  );
  if (n === 0) return map(mid.id, [mid.id], [], false, false, `📡 ${names[mid.id]} · ${A.figs.sector} ${T.sectors[mid.sector]}`);
  if (n === 1) return map(mid.id, [mid.id], [mid.id], false, false, `📡 ${names[mid.id]} · ${T.ta} ${mid.ta} × ${d.step} m ≈ ${km(mid.dist)}`);
  if (n === 2) return map(serving.id, all, all, true, true, T.crossIs);
  if (n === 3)
    return (
      <figure className="lesson-fig lesson-paper">
        <table className="lesson-cdr">
          <caption>{A.figs.cdr}</caption>
          <thead>
            <tr>
              <th>{A.figs.tower}</th>
              <th>{A.figs.sector}</th>
              <th>{T.ta}</th>
              <th>{A.figs.dist}</th>
            </tr>
          </thead>
          <tbody>
            {byDist.map((t, i) => (
              <tr key={t.id} className={i === 0 ? 'serving' : ''} data-tower={t.id}>
                <td>📡 {names[t.id]}</td>
                <td>{T.sectors[t.sector]}</td>
                <td>{t.ta}</td>
                <td>≈ {km(t.dist)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <figcaption className="lesson-cap">{`${T.serving}: 📡 ${names[serving.id]} · ${T.sectors[serving.sector]} · ≈ ${km(serving.dist)}`}</figcaption>
      </figure>
    );
  return null;
}

// ---------------------------------------------------------------- Zumbido de la red

function EnfFig({ task, n }: { task: EnfTask; n: number }) {
  const { s, f } = useT();
  const T = s.enf;
  const A = s.academy;
  const d = task.enf;
  const chart = (off: number, fit: boolean, rec: boolean, marks: boolean, caption: string) => (
    <Frame caption={caption}>
      <GridChart d={d} off={off} fit={fit} showRec={rec} showMarks={marks} marks={task.options} startLabel={T.startLabel} label={T.chart} />
    </Frame>
  );
  if (n === 0) {
    // Espectro de la grabación: el zumbido de la red y sus armónicos sobre el ruido de fondo.
    const peak = (x: number, c: number, a: number) => a * Math.exp(-(((x - c) / 2.2) ** 2));
    const pts = Array.from({ length: 201 }, (_, x) => {
      const noise = 0.05 + 0.03 * Math.sin(x * 1.7) * Math.sin(x * 0.31);
      return [x, noise + peak(x, d.base, 0.85) + peak(x, d.base * 2, 0.35) + peak(x, d.base * 3, 0.18)] as [number, number];
    });
    return (
      <Plot
        x={[0, 200, 50]}
        y={[0, 1, 0.2]}
        series={[{ pts, cls: 'main' }]}
        marks={[{ x: d.base, y: 0.9, text: `${d.base} Hz` }]}
        xLabel={A.axis.freq}
        yLabel={A.axis.level}
        label={A.figs.spectrum}
        caption={f(T.humIs, { n: d.base, g: T.grids[d.base === 50 ? 0 : 1] })}
      />
    );
  }
  if (n === 1) return chart(d.truth, false, false, false, T.logLabel);
  if (n === 2) {
    // Una posición que no casa, bien separada de la buena y sin pegarse a los bordes del registro.
    const wrong = d.truth > maxOffset() / 2 ? Math.max(2, d.truth - 10) : Math.min(maxOffset() - 2, d.truth + 10);
    return (
      <>
        {chart(wrong, false, true, false, f(T.mismatch, { n: enfError(d.log, d.rec, wrong) }))}
        {chart(d.truth, true, true, false, T.fits)}
      </>
    );
  }
  if (n === 3) return chart(d.truth, true, true, true, f(T.offIs, { n: d.truth }));
  return null;
}
