// Balística (fase 16), paso a paso como en un laboratorio.
// Criminalista — trayectorias:
//  1. Varillas en los orificios de la pared: el inclinómetro da el ángulo vertical (lo da la app o lo lee el jugador).
//  2. Láser hacia atrás desde cada varilla: en la planta, los rayos se cruzan donde estaba el tirador.
//  3. Altura de la boca del cañón = altura del orificio + distancia × tan(ángulo) → postura del tirador.
//  4. Cristal (si lo hay): el cráter en la cara de salida dice de qué lado vino; las grietas que se paran, el orden.
// Forense — distancia de disparo:
//  1. Lo que hay alrededor de la herida (anillo de contusión, hollín, tatuaje de pólvora, marca del cañón).
//  2. Calibre sobre el tatuaje. 3. Disparos de prueba e interpolación. 4. Informe.
import { Suspense, lazy, useId, useMemo, useRef, useState, type PointerEvent as RPointerEvent, type ReactElement } from 'react';
import {
  GUN_TOL,
  MUZZLE_BANDS,
  RANGE_TOL,
  interpolate,
  muzzleHeight,
  planDist,
  rangeLayout,
  shooterSpot,
  trajectoryLayout,
  type GlassLayout,
  type Hole,
  type RangeLayout,
  type TrajectoryLayout,
  type WallId,
} from '../game/ballistics';
import { WALL_T } from '../game/roomLayout';
import type { GunshotTask, Posture, RangeSpec, TrajectoryTask } from '../game/types';
import { useT } from '../i18n';
import { useDraft } from '../lib/draft';
import { Loading, feedback, toast } from '../ui/Kit';
import { Calculator, NumInput, Question } from './BloodTask';
const DioramaView = lazy(() => import('../ar/DioramaView'));

const DEG = Math.PI / 180;
const r1 = (v: number) => Math.round(v * 10) / 10;

function seeded(seed: number) {
  let s = Math.max(1, Math.floor(seed) % 2147483647);
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

export function Steps({ labels, step, unlocked, onGo }: { labels: string[]; step: number; unlocked: boolean[]; onGo: (i: number) => void }) {
  return (
    <ol className="bpa-steps" role="tablist">
      {labels.map((l, i) => {
        // Riel con progreso: cada paso es «hecho», «actual», «siguiente» (alcanzable) o «bloqueado».
        const state = i === step ? 'cur' : i < step ? 'done' : unlocked[i] ? 'next' : 'lock';
        return (
          <li key={i} role="presentation" className={`rstep ${state} ${step === i ? 'active' : ''} ${unlocked[i] ? '' : 'locked'}`}>
            {i > 0 && <span className={`rseg ${i <= step ? 'fill' : ''}`} aria-hidden="true" />}
            <button
              type="button"
              role="tab"
              aria-selected={step === i}
              className={state}
              disabled={!unlocked[i]}
              data-step={i}
              onClick={() => unlocked[i] && onGo(i)}
            >
              <span className="bpa-num" aria-hidden="true">{state === 'done' ? '✓' : i + 1}</span> <span className="bpa-label">{l}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export function useSubmit(onSubmit: (a: string) => Promise<boolean>) {
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const send = async (a: string) => {
    setBusy(true);
    const ok = await onSubmit(a);
    setBusy(false);
    if (!ok) {
      setShake(true);
      setTimeout(() => setShake(false), 500);
    }
  };
  return { busy, shake, send };
}

/** Coordenada en el SVG de un toque (para arrastrar). */
export function svgPoint(svg: SVGSVGElement, e: RPointerEvent) {
  const pt = svg.createSVGPoint();
  pt.x = e.clientX;
  pt.y = e.clientY;
  return pt.matrixTransform(svg.getScreenCTM()!.inverse());
}

// ================================================================ Trayectorias (criminalista)

export function TrajectoryExam({ task, solved, onSubmit }: { task: TrajectoryTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f, lang } = useT();
  const T = s.traj;
  const B = s.bpa;
  const nf = (v: number, d: number) => v.toLocaleString(lang, { minimumFractionDigits: d, maximumFractionDigits: d });
  const lay = useMemo(() => trajectoryLayout(task.room, task.gun), [task]);
  const spot = useMemo(() => shooterSpot(lay.holes), [lay]);
  const manual = task.gun.calc === 'manual' && !solved;
  const glass = lay.glass;
  const nums = lay.holes.map((h) => h.n);
  const [ansPosture, ansSide, ansFirst] = task.answer.split('-');

  const [step, setStep] = useDraft<number>('step', 0, !solved);
  const [rods, setRods] = useDraft<number[]>('rods', solved ? nums : [], !solved);
  const [elevs, setElevs] = useDraft<Record<number, number>>('elevs', {}, !solved);
  const [lasers, setLasers] = useDraft<number[]>('lasers', solved ? nums : [], !solved);
  const [spotOk, setSpotOk] = useDraft<boolean>('spotok', solved, !solved);
  const [heights, setHeights] = useDraft<Record<number, number>>('heights', {}, !solved);
  const [posture, setPosture] = useDraft<Posture | null>('posture', solved ? (ansPosture as Posture) : null, !solved);
  const [side, setSide] = useDraft<string | null>('side', solved ? (ansSide ?? null) : null, !solved);
  const [first, setFirst] = useDraft<string | null>('first', solved ? (ansFirst ?? null) : null, !solved);
  const [cur, setCur] = useState<number>(nums[0] ?? 1);
  const [show3d, setShow3d] = useState(false);
  const { busy, shake, send } = useSubmit(onSubmit);

  const elevOf = (h: Hole) => (manual ? elevs[h.n] : h.elev);
  const isRead = (h: Hole) => rods.includes(h.n) && elevOf(h) !== undefined;
  const rodsDone = lay.holes.every(isRead);
  const dist = (h: Hole) => planDist(h, spot);
  const calcH = (h: Hole) => muzzleHeight(h.y, dist(h), elevOf(h) ?? h.elev);
  const hOf = (h: Hole) => (manual ? heights[h.n] : calcH(h));
  const heightsDone = rodsDone && spotOk && lay.holes.every((h) => hOf(h) !== undefined);
  const muzzle = heightsDone ? lay.holes.reduce((a, h) => a + hOf(h)!, 0) / lay.holes.length : 0;

  const labels = glass ? T.steps : T.steps.slice(0, 3);
  const unlocked = [true, rodsDone, rodsDone && spotOk, heightsDone && !!posture];
  const ready = !!posture && (!glass || (!!side && !!first));
  const answer = glass ? `${posture}-${side}-${first}` : `${posture}`;
  const elevText = (v: number) => `${v >= 0 ? '▲' : '▼'} ${nf(Math.abs(v), 1)}°`;
  const curHole = lay.holes.find((h) => h.n === cur);

  return (
    <div className={`bpa gun ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <Steps labels={labels} step={step} unlocked={unlocked} onGo={setStep} />

      {step === 0 && (
        <div className="bpa-pane">
          <p className="muted small">{T.rodsHelp}</p>
          {(['left', 'back'] as WallId[]).map((w) => (
            <WallFace
              key={w}
              lay={lay}
              wall={w}
              rods={rods}
              cur={cur}
              color={task.room.palette[1]}
              labels={{ wall: w === 'left' ? T.wallLeft : T.wallBack, window: T.window }}
              onHole={(n) => {
                setCur(n);
                if (!rods.includes(n)) {
                  feedback('tap', 10);
                  setRods((r) => [...r, n]);
                }
              }}
            />
          ))}
          {rods.length < nums.length && <p className="muted small center">📍 {f(T.rodsLeft, { n: nums.length - rods.length })}</p>}
          {rods.length > 0 && <p className="muted small">{manual ? T.readManual : T.readAuto}</p>}
          {manual && curHole && rods.includes(cur) && <Inclinometer elev={curHole.elev} title={f(T.inclinometer, { n: cur })} />}
          {rods.length > 0 && (
            <table className="bpa-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>{T.elev}</th>
                  <th>{T.horiz}</th>
                </tr>
              </thead>
              <tbody>
                {lay.holes
                  .filter((h) => rods.includes(h.n))
                  .map((h) => (
                    <tr key={h.n} className={cur === h.n ? 'cur' : ''} onClick={() => setCur(h.n)}>
                      <td>{h.n}</td>
                      <td>
                        {manual ? (
                          <NumInput
                            id={`e${h.n}`}
                            label={`${T.elev} ${h.n}`}
                            unit="°"
                            value={elevs[h.n]}
                            check={(v) => Math.abs(v - h.elev) <= GUN_TOL.elev + 1e-9}
                            bad={f(T.angleBad, { n: h.n })}
                            okLabel={B.check}
                            format={(v) => nf(v, 1)}
                            onOk={(v) => setElevs((e) => ({ ...e, [h.n]: v }))}
                          />
                        ) : (
                          <span data-elev={h.elev}>{elevText(h.elev)}</span>
                        )}
                      </td>
                      <td>{nf(h.horiz, 1)}°</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
          {rodsDone && (
            <button className="btn btn-primary btn-block" data-act="bpa-next" onClick={() => setStep(1)}>
              {B.next} →
            </button>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="bpa-pane">
          <p className="muted small">{T.laserHelp}</p>
          <GunPlan
            lay={lay}
            spot={spot}
            lasers={lasers}
            spotOk={spotOk}
            solved={solved}
            elevator={task.room.kind === 'elevator'}
            fmt={(d) => `${nf(d, 2)} m`}
            onLaser={(n) => {
              if (!lasers.includes(n)) {
                feedback('tap', 10);
                setLasers((xs) => [...xs, n]);
              }
            }}
            onFix={(p) => {
              if (Math.hypot(p.x - spot.x, p.z - spot.z) <= GUN_TOL.spot) {
                feedback('success', 25);
                setSpotOk(true);
                toast(T.fixOk);
              } else {
                feedback('error', [80, 40, 80]);
                toast(T.fixBad, 'bad');
              }
            }}
            labels={{ fix: T.fix, left: f(T.lasersLeft, { n: nums.length - lasers.length }), plan: B.plan, shooter: T.shooter }}
          />
          {spotOk && (
            <button className="btn btn-primary btn-block" data-act="bpa-next" onClick={() => setStep(2)}>
              {B.next} →
            </button>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="bpa-pane">
          <p className="muted small">{manual ? T.heightManual : T.heightAuto}</p>
          <table className="bpa-table">
            <thead>
              <tr>
                <th>#</th>
                <th>{T.holeH}</th>
                <th>{T.distance}</th>
                <th>{T.angle}</th>
                <th>{T.muzzle}</th>
              </tr>
            </thead>
            <tbody>
              {lay.holes.map((h) => (
                <tr key={h.n}>
                  <td>{h.n}</td>
                  <td>{nf(h.y, 2)} m</td>
                  <td>{nf(dist(h), 2)} m</td>
                  <td>{nf(elevOf(h) ?? h.elev, 1)}°</td>
                  <td>
                    {manual ? (
                      <NumInput
                        id={`h${h.n}`}
                        label={`${T.muzzle} ${h.n}`}
                        unit="m"
                        value={heights[h.n]}
                        check={(v) => Math.abs(v - calcH(h)) <= Math.max(GUN_TOL.height, Math.abs(calcH(h)) * 0.05)}
                        bad={f(T.heightBad, { n: h.n })}
                        okLabel={B.check}
                        format={(v) => nf(v, 2)}
                        onOk={(v) => setHeights((x) => ({ ...x, [h.n]: v }))}
                      />
                    ) : (
                      `${nf(calcH(h), 2)} m`
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {manual && <Calculator title={B.calc} />}
          <GunSide lay={lay} dist={dist} h={hOf} bands={!manual} fmt={(v) => nf(v, 1)} label={B.side} />
          <p className="muted small">{T.straight}</p>
          {heightsDone && (
            <>
              <p className="bpa-origin" data-muzzle={muzzle.toFixed(2)}>
                🎯 <b>{f(T.muzzleAt, { h: nf(muzzle, 2) })}</b>
              </p>
              <button className="btn btn-ghost btn-block" data-act="gun-3d" onClick={() => setShow3d((v) => !v)}>
                🔴 {T.view3d}
              </button>
              {show3d && (
                <Suspense fallback={<Loading />}>
                  <DioramaView spec={task.room} gun={task.gun} real arLabel={s.play.arRealBtn} alt={task.title} />
                  <p className="muted small center">{f(s.play.realHint, { m: 4 })}</p>
                </Suspense>
              )}
              <Question
                q={T.postureQ}
                options={task.options.map((o) => ({ id: o.id, label: o.label }))}
                value={posture}
                disabled={solved}
                name="posture"
                onPick={(v) => setPosture(v as Posture)}
              />
              {glass ? (
                <button className="btn btn-primary btn-block" data-act="bpa-next" disabled={!posture} onClick={() => setStep(3)}>
                  {B.next} →
                </button>
              ) : (
                !solved && (
                  <button className="btn btn-primary btn-block" data-act="check" disabled={busy || !ready} onClick={() => send(answer)}>
                    ✍️ {B.submit}
                  </button>
                )
              )}
            </>
          )}
        </div>
      )}

      {step === 3 && glass && (
        <div className="bpa-pane">
          <p className="muted small">{T.glassHelp}</p>
          <GlassPane gl={glass} label={T.pane} />
          <GlassFaces gl={glass} labels={{ in: T.faceIn, out: T.faceOut }} />
          <Question
            q={T.sideQ}
            options={[
              { id: 'in', label: T.fromIn },
              { id: 'out', label: T.fromOut },
            ]}
            value={side}
            disabled={solved}
            name="side"
            onPick={setSide}
          />
          <Question q={T.firstQ} options={['A', 'B'].map((x) => ({ id: x, label: f(T.firstX, { x }) }))} value={first} disabled={solved} name="first" onPick={setFirst} />
          {!solved && (
            <button className="btn btn-primary btn-block" data-act="check" disabled={busy || !ready} onClick={() => send(answer)}>
              ✍️ {B.submit}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Una pared vista de frente desde dentro, con los orificios, las varillas y, en la del fondo, la ventana. */
export function WallFace({
  lay,
  wall,
  rods,
  cur,
  color,
  labels,
  onHole,
}: {
  lay: TrajectoryLayout;
  wall: WallId;
  rods: number[];
  cur: number;
  color: string;
  labels: { wall: string; window: string };
  onHole: (n: number) => void;
}) {
  const inner = lay.room.half - WALL_T;
  const H = lay.room.wallH;
  const gl = wall === 'back' ? lay.glass : undefined;
  const R = 0.36; // lo que asoma la varilla (m)
  const X0 = -inner - 0.3;
  return (
    <figure className="gun-wall-fig">
      <svg className="gun-wall" viewBox={`${X0} ${-H - 0.04} ${2 * inner + 0.34} ${H + 0.1}`} role="group" aria-label={labels.wall} data-wall={wall}>
        <defs>
          {/* Yeso: moteado y grano finos (unidades del muro en metros) */}
          <filter id={`plaster-${wall}`} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="9" numOctaves="4" seed={7} result="n" />
            <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.3 0 0 0 -0.09" />
          </filter>
        </defs>
        <rect x={-inner} y={-H} width={2 * inner} height={H} fill={color} />
        <rect x={-inner} y={-H} width={2 * inner} height={H} filter={`url(#plaster-${wall})`} pointerEvents="none" />
        <rect x={-inner} y={-H} width={2 * inner} height={H} className="wall-shade" />
        {[0.5, 1, 1.5, 2].map((y) => (
          <g key={y} className="wall-scale">
            <line x1={-inner - 0.08} x2={-inner} y1={-y} y2={-y} />
            <text x={-inner - 0.1} y={-y + 0.04}>
              {y}
            </text>
          </g>
        ))}
        <text x={-inner - 0.1} y={-0.02} className="wall-scale-unit">
          m
        </text>
        {gl && (
          <g transform={`translate(${gl.u - gl.w / 2} ${-(gl.y0 + gl.h)})`} className="gun-win">
            <rect x={-0.04} y={-0.04} width={gl.w + 0.08} height={gl.h + 0.08} className="frame" />
            <rect width={gl.w} height={gl.h} className="glass" />
            {gl.cracks.map((c, i) => (
              <polyline key={i} points={c.pts.map(([x, y]) => `${x},${gl.h - y}`).join(' ')} className={c.kind} />
            ))}
            <text x={gl.w / 2} y={gl.h / 2} className="win-label">
              {labels.window}
            </text>
          </g>
        )}
        <rect x={-inner} y={-0.08} width={2 * inner} height={0.08} className="wall-skirting" />
        {lay.holes
          .filter((h) => h.wall === wall)
          .map((h) => {
            const x = h.u;
            const y = -h.y;
            const on = rods.includes(h.n);
            const dx = R * Math.cos(h.elev * DEG) * Math.cos(h.horiz * DEG);
            const dy = -R * Math.sin(h.elev * DEG);
            // Sin perspectiva, una varilla casi perpendicular a la pared se vería como un punto: se le da un poco.
            const px = dx + R * 0.18 * Math.sin(h.horiz * DEG);
            const py = dy + R * 0.18 * Math.sin(h.horiz * DEG);
            // Grietas radiales del impacto, deterministas por orificio (el yeso se astilla al entrar la bala).
            const cseed = Math.abs(Math.round(h.u * 97) + h.n * 13);
            const cracks = Array.from({ length: 7 }, (_, i) => {
              const a = (i / 7) * Math.PI * 2 + (((cseed * (i + 1)) % 20) / 20) * 0.7;
              const len = 0.1 + (((cseed * (i + 3)) % 10) / 10) * 0.13;
              return { x2: x + Math.cos(a) * len, y2: y + Math.sin(a) * len };
            });
            return (
              <g
                key={h.n}
                className={`gun-hole ${on ? 'rod' : ''} ${cur === h.n ? 'cur' : ''}`}
                data-hole={h.n}
                role="button"
                tabIndex={0}
                aria-label={`#${h.n}`}
                aria-pressed={on}
                onClick={() => onHole(h.n)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onHole(h.n)}
              >
                <circle cx={x} cy={y} r={0.23} className="hit" />
                <g className="crack" aria-hidden="true">
                  {cracks.map((c, i) => (
                    <line key={i} x1={x} y1={y} x2={c.x2} y2={c.y2} />
                  ))}
                </g>
                <circle cx={x} cy={y} r={0.07} className="pit" />
                <circle cx={x} cy={y} r={0.045} className="halo" />
                <circle cx={x} cy={y} r={0.022} className="bore" />
                {on && (
                  <>
                    <line x1={x} y1={y} x2={x + px} y2={y + py} className="rod" />
                    <circle cx={x + px} cy={y + py} r={0.025} className="rod-end" />
                  </>
                )}
                <text x={x} y={y - 0.09} className="num">
                  {h.n}
                </text>
              </g>
            );
          })}
      </svg>
      <figcaption className="muted small">{labels.wall}</figcaption>
    </figure>
  );
}

/** Inclinómetro analógico: la aguja marca el ángulo vertical de la varilla, con la escala ampliada (cada raya, 1°). */
export function Inclinometer({ elev, title }: { elev: number; title: string }) {
  const K = 2.5;
  const R = 88;
  const ticks: ReactElement[] = [];
  for (let v = -30; v <= 30; v++) {
    const a = v * K * DEG;
    const big = v % 5 === 0;
    const r0 = R - (big ? 14 : 7);
    ticks.push(<line key={v} x1={R * Math.sin(a)} y1={-R * Math.cos(a)} x2={r0 * Math.sin(a)} y2={-r0 * Math.cos(a)} className={big ? 'big' : ''} />);
    if (v % 10 === 0)
      ticks.push(
        <text key={`t${v}`} x={(R - 26) * Math.sin(a)} y={-(R - 26) * Math.cos(a) + 4}>
          {Math.abs(v)}
        </text>,
      );
  }
  const a = elev * K * DEG;
  const e = 80 * DEG;
  return (
    <figure className="incl" data-incl={elev}>
      <svg viewBox="-100 -100 200 116" role="img" aria-label={title}>
        <path d={`M0,0 L${-R * Math.sin(e) - 8},${-R * Math.cos(e) - 2} A${R + 8},${R + 8} 0 0 1 ${R * Math.sin(e) + 8},${-R * Math.cos(e) - 2} Z`} className="face" />
        {ticks}
        <text x={-62} y={8} className="sign">
          ▼ −
        </text>
        <text x={62} y={8} className="sign">
          + ▲
        </text>
        <line x1={0} y1={0} x2={(R - 3) * Math.sin(a)} y2={-(R - 3) * Math.cos(a)} className="needle" />
        <circle r={6} className="hub" />
      </svg>
      <figcaption className="muted small">{title}</figcaption>
    </figure>
  );
}

/** Planta: varillas, láseres hacia atrás y el aro para fijar dónde se cruzan. */
export function GunPlan({
  lay,
  spot,
  lasers,
  spotOk,
  solved,
  elevator,
  fmt,
  onLaser,
  onFix,
  labels,
}: {
  lay: TrajectoryLayout;
  spot: { x: number; z: number };
  lasers: number[];
  spotOk: boolean;
  solved: boolean;
  elevator: boolean;
  fmt: (d: number) => string;
  onLaser: (n: number) => void;
  onFix: (p: { x: number; z: number }) => void;
  labels: { fix: string; left: string; plan: string; shooter: string };
}) {
  const L = lay.room;
  const h = L.half;
  const [ring, setRing] = useState<{ x: number; z: number }>({ x: 0, z: 0 });
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const allOn = lay.holes.every((x) => lasers.includes(x.n));
  const canRing = allOn && !spotOk && !solved;
  const at = spotOk ? spot : ring;
  const toRoom = (e: RPointerEvent) => {
    const p = svgPoint(svgRef.current!, e);
    return { x: Math.max(-h, Math.min(h, p.x)), z: Math.max(-h, Math.min(h, p.y)) };
  };
  const head = L.head;
  const feet = L.feet;
  const ang = Math.atan2(feet.z - head.z, feet.x - head.x);
  const len = Math.hypot(feet.x - head.x, feet.z - head.z);
  return (
    <>
      <svg
        ref={svgRef}
        className="bpa-plan gun-plan"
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
        <rect x={-h} y={-h} width={2 * h} height={2 * h} className="plan-floor" />
        {Array.from({ length: Math.floor((2 * h) / 0.5) + 1 }, (_, i) => -h + i * 0.5).map((v) => (
          <g key={v} className="plan-grid">
            <line x1={v} x2={v} y1={-h} y2={h} />
            <line y1={v} y2={v} x1={-h} x2={h} />
          </g>
        ))}
        <rect x={-h} y={-h} width={2 * h} height={WALL_T} className="plan-wall" />
        <rect x={-h} y={-h} width={WALL_T} height={2 * h} className="plan-wall" />
        {elevator && <rect x={h - WALL_T} y={-h} width={WALL_T} height={2 * h} className="plan-wall" />}
        {lay.glass && <rect x={lay.glass.u - lay.glass.w / 2} y={-h} width={lay.glass.w} height={WALL_T} className="plan-window" />}
        {L.props.map((p, i) => (
          <rect key={i} x={p.rect[0]} y={p.rect[2]} width={p.rect[1] - p.rect[0]} height={p.rect[3] - p.rect[2]} className="plan-prop" rx={0.04} />
        ))}
        <g className="plan-body" transform={`translate(${head.x} ${head.z}) rotate(${(ang * 180) / Math.PI})`}>
          <circle cx={-0.02} cy={0} r={0.13} />
          <rect x={0.12} y={-0.2} width={len - 0.12} height={0.4} rx={0.18} />
        </g>
        {lay.holes
          .filter((x) => lasers.includes(x.n))
          .map((x) => {
            const far = spotOk ? planDist(x, spot) : 8;
            const cx = Math.cos(x.dir);
            const cz = Math.sin(x.dir);
            return (
              <g key={`l${x.n}`}>
                <line className="plan-laser glow" x1={x.x} y1={x.z} x2={x.x + cx * far} y2={x.z + cz * far} />
                <line className="plan-laser" x1={x.x} y1={x.z} x2={x.x + cx * far} y2={x.z + cz * far} />
                {spotOk && (
                  <text className="plan-dist" x={x.x + cx * far * 0.55} y={x.z + cz * far * 0.55 - 0.05}>
                    {fmt(far)}
                  </text>
                )}
              </g>
            );
          })}
        {lay.holes.map((x) => (
          <g
            key={x.n}
            className={`plan-hole ${lasers.includes(x.n) ? 'on' : ''}`}
            data-plan-hole={x.n}
            onPointerDown={(e) => {
              e.stopPropagation();
              onLaser(x.n);
            }}
            role="button"
            aria-label={`#${x.n}`}
          >
            <circle cx={x.x + Math.cos(x.dir) * 0.12} cy={x.z + Math.sin(x.dir) * 0.12} r={0.24} className="hit" />
            <line className="plan-rod" x1={x.x} y1={x.z} x2={x.x + Math.cos(x.dir) * 0.3} y2={x.z + Math.sin(x.dir) * 0.3} />
            <circle cx={x.x} cy={x.z} r={0.025} className="plan-bore" />
            <text x={x.x + Math.cos(x.dir) * 0.42} y={x.z + Math.sin(x.dir) * 0.42 + 0.03} className="plan-num">
              {x.n}
            </text>
          </g>
        ))}
        {(allOn || spotOk) && (
          <g className={`plan-ring ${spotOk ? 'ok' : ''}`}>
            <circle cx={at.x} cy={at.z} r={0.2} />
            <line x1={at.x - 0.06} x2={at.x + 0.06} y1={at.z} y2={at.z} />
            <line y1={at.z - 0.06} y2={at.z + 0.06} x1={at.x} x2={at.x} />
            {spotOk && (
              <text x={at.x} y={at.z + 0.32} className="plan-dist">
                {labels.shooter}
              </text>
            )}
          </g>
        )}
      </svg>
      {!allOn && <p className="muted small center">🔴 {labels.left}</p>}
      {canRing && (
        <button className="btn btn-primary btn-block" data-act="fix-spot" onClick={() => onFix(ring)}>
          🎯 {labels.fix}
        </button>
      )}
    </>
  );
}

/** Alzado: cada orificio a su distancia del tirador y su altura; la recta de la bala llega a la boca del cañón. */
export function GunSide({
  lay,
  dist,
  h,
  bands,
  fmt,
  label,
}: {
  lay: TrajectoryLayout;
  dist: (x: Hole) => number;
  h: (x: Hole) => number | undefined;
  bands: boolean;
  fmt: (v: number) => string;
  label: string;
}) {
  const maxD = Math.max(...lay.holes.map(dist), 1);
  const X0 = -0.5;
  const W = maxD + 0.8;
  const H = 2.3;
  const known = lay.holes.map((x) => h(x)).filter((v): v is number => v !== undefined);
  const mean = known.length === lay.holes.length ? known.reduce((a, b) => a + b, 0) / known.length : null;
  const icon = { standing: '🧍', low: '🧎', floor: '🛌' } as const;
  return (
    <svg className="bpa-side gun-side" viewBox={`${X0} ${-H} ${W} ${H + 0.25}`} role="img" aria-label={label}>
      <rect x={X0} y={-H} width={W} height={H} className="side-wall" />
      {[0.5, 1, 1.5, 2].map((y) => (
        <g key={y} className="side-grid">
          <line x1={X0} x2={X0 + W} y1={-y} y2={-y} />
          <text x={X0 + W - 0.28} y={-y - 0.03}>
            {fmt(y)} m
          </text>
        </g>
      ))}
      {bands &&
        (Object.keys(MUZZLE_BANDS) as Posture[]).map((p) => {
          const [lo, hi] = MUZZLE_BANDS[p];
          return (
            <g key={p} className={`side-band ${p}`}>
              <rect x={X0} y={-hi} width={0.4} height={hi - lo} />
              <text x={X0 + 0.2} y={-(lo + hi) / 2 + 0.06}>
                {icon[p]}
              </text>
            </g>
          );
        })}
      <line x1={0} x2={0} y1={0} y2={-H} className="side-axis" />
      <line x1={X0} x2={X0 + W} y1={0} y2={0} className="side-floor" />
      {lay.holes.map((x) => {
        const d = dist(x);
        const hh = h(x);
        return (
          <g key={x.n}>
            {hh !== undefined && <line className="side-string side-bullet" x1={d} y1={-x.y} x2={0} y2={-hh} />}
            <line x1={d} x2={d} y1={0} y2={-x.y - 0.12} className="side-wallmark" />
            <circle cx={d} cy={-x.y} r={0.035} className="side-stain" />
            <text x={d + 0.07} y={-x.y + 0.03} className="side-num">
              {x.n}
            </text>
          </g>
        );
      })}
      {mean !== null && <circle cx={0} cy={-mean} r={0.07} className="side-origin" />}
    </svg>
  );
}

/** La ventana vista desde dentro: los dos orificios y sus grietas. */
export function GlassPane({ gl, label }: { gl: GlassLayout; label: string }) {
  const pad = 0.05;
  return (
    <svg className="glass-pane" viewBox={`${-pad} ${-pad} ${gl.w + 2 * pad} ${gl.h + 2 * pad}`} role="img" aria-label={label}>
      <rect x={-pad} y={-pad} width={gl.w + 2 * pad} height={gl.h + 2 * pad} className="frame" />
      <rect width={gl.w} height={gl.h} className="glass" />
      <line x1={gl.w * 0.1} y1={gl.h * 0.95} x2={gl.w * 0.45} y2={gl.h * 0.05} className="sheen" />
      {gl.cracks.map((c, i) => (
        <polyline key={i} points={c.pts.map(([x, y]) => `${x},${gl.h - y}`).join(' ')} className={c.kind} />
      ))}
      {gl.holes.map((hh) => (
        <g key={hh.id} data-glass-hole={hh.id}>
          <circle cx={hh.x} cy={gl.h - hh.y} r={0.012} className="hole" />
          <text x={hh.x + 0.035} y={gl.h - hh.y - 0.03} className="lbl">
            {hh.id}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** Las dos caras del cristal de cerca: el cráter (bisel) se abre en la cara por donde salió la bala. */
export function GlassFaces({ gl, labels }: { gl: GlassLayout; labels: { in: string; out: string } }) {
  return (
    <div className="glass-faces">
      {(['in', 'out'] as const).map((face) => (
        <figure key={face} data-face={face}>
          <svg viewBox="-1.25 -0.75 2.5 1.5" role="img" aria-label={labels[face]}>
            <rect x={-1.25} y={-0.75} width={2.5} height={1.5} className="glass" />
            {gl.holes.map((hh, i) => (
              <HoleCloseUp key={hh.id} cx={i ? 0.62 : -0.62} crater={gl.crater === face} seed={hh.seed} id={hh.id} />
            ))}
          </svg>
          <figcaption className="small">{labels[face]}</figcaption>
        </figure>
      ))}
    </div>
  );
}

function HoleCloseUp({ cx, crater, seed, id }: { cx: number; crater: boolean; seed: number; id: string }) {
  const rnd = seeded(seed);
  const radials = Array.from({ length: 9 }, (_, i) => (i / 9) * Math.PI * 2 + rnd() * 0.5);
  if (crater) {
    // Cráter: un desconchado ancho y escalonado alrededor del orificio.
    const n = 22;
    const pts = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      const r = 0.36 + rnd() * 0.14;
      return `${(cx + Math.cos(a) * r).toFixed(3)},${(Math.sin(a) * r).toFixed(3)}`;
    });
    return (
      <g className="closeup crater" data-crater="1">
        <polygon points={pts.join(' ')} className="chip" />
        {[0.3, 0.22, 0.15].map((r, i) => (
          <circle key={i} cx={cx} cy={0} r={r} className="ripple" />
        ))}
        {radials.map((a, i) => (
          <line key={i} x1={cx + Math.cos(a) * 0.4} y1={Math.sin(a) * 0.4} x2={cx + Math.cos(a) * 0.68} y2={Math.sin(a) * 0.68} className="crack" />
        ))}
        <circle cx={cx} cy={0} r={0.09} className="bore" />
        <text x={cx} y={-0.58} className="lbl">
          {id}
        </text>
      </g>
    );
  }
  return (
    <g className="closeup clean">
      {radials.map((a, i) => (
        <line key={i} x1={cx + Math.cos(a) * 0.09} y1={Math.sin(a) * 0.09} x2={cx + Math.cos(a) * 0.68} y2={Math.sin(a) * 0.68} className="crack" />
      ))}
      <circle cx={cx} cy={0} r={0.09} className="bore" />
      <circle cx={cx} cy={0} r={0.115} className="edge" />
      <text x={cx} y={-0.58} className="lbl">
        {id}
      </text>
    </g>
  );
}

// ================================================================ Distancia de disparo (forense)

type Feature = 'collar' | 'soot' | 'stipple' | 'imprint';
const FEATURES: Feature[] = ['collar', 'soot', 'stipple', 'imprint'];

export function GunshotExam({ task, solved, onSubmit }: { task: GunshotTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f, lang } = useT();
  const G = s.gsr;
  const B = s.bpa;
  const nf = (v: number, d: number) => v.toLocaleString(lang, { minimumFractionDigits: d, maximumFractionDigits: d });
  const spec = task.range;
  const lay = useMemo(() => rangeLayout(spec), [spec]);
  const manual = spec.calc === 'manual' && !solved;
  const marks = lay.dots.length > 0;
  const truth: Record<Feature, boolean> = { collar: true, soot: lay.soot > 0, stipple: marks, imprint: lay.imprint };

  const [step, setStep] = useDraft<number>('step', 0, !solved);
  const [feat, setFeat] = useDraft<Partial<Record<Feature, boolean>>>('feat', solved ? truth : {}, !solved);
  const [featOk, setFeatOk] = useDraft<boolean>('featok', solved, !solved);
  const [diam, setDiam] = useDraft<number | null>('diam', solved && marks ? lay.diameter : null, !solved);
  const [est, setEst] = useDraft<number | null>('est', null, !solved);
  const [pick, setPick] = useDraft<string | null>('pick', solved ? task.answer : null, !solved);
  const [cleaned, setCleaned] = useState(false);
  const { busy, shake, send } = useSubmit(onSubmit);

  const estimate = diam !== null ? interpolate(lay.chart, diam) : null;
  const estDone = !marks || (diam !== null && (!manual || est !== null));
  const unlocked = [true, featOk && marks, featOk && marks && diam !== null, featOk && estDone];
  const reading = { contact: G.readContact, close: G.readClose, intermediate: G.readMid, distant: G.readFar }[lay.kind];

  const checkFeatures = () => {
    if (FEATURES.every((k) => !!feat[k] === truth[k])) {
      feedback('success', 20);
      setFeatOk(true);
    } else {
      feedback('error', [80, 40, 80]);
      toast(G.featuresBad, 'bad');
    }
  };

  return (
    <div className={`bpa gsr ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <Steps labels={G.steps} step={step} unlocked={unlocked} onGo={setStep} />

      {step === 0 && (
        <div className="bpa-pane">
          <p className="muted small">{G.photoHelp}</p>
          <div className="seg" role="group">
            <button type="button" className={!cleaned ? 'active' : ''} aria-pressed={!cleaned} data-act="as-is" onClick={() => setCleaned(false)}>
              📷 {G.asIs}
            </button>
            <button type="button" className={cleaned ? 'active' : ''} aria-pressed={cleaned} data-act="clean" onClick={() => setCleaned(true)}>
              🧽 {G.clean}
            </button>
          </div>
          <WoundPhoto lay={lay} spec={spec} cleaned={cleaned} label={G.photoHelp} />
          <fieldset className="bpa-q" data-q="features">
            <legend>{G.featuresQ}</legend>
            <div className="gsr-feats">
              {FEATURES.map((k) => (
                <button
                  key={k}
                  type="button"
                  className={`btn btn-ghost ${feat[k] ? 'picked' : ''}`}
                  aria-pressed={!!feat[k]}
                  disabled={featOk}
                  data-feat={k}
                  onClick={() => setFeat((x) => ({ ...x, [k]: !x[k] }))}
                >
                  {feat[k] ? '☑' : '☐'} {G[k]}
                </button>
              ))}
            </div>
          </fieldset>
          {!featOk ? (
            <button className="btn btn-primary btn-block" data-act="check-features" onClick={checkFeatures}>
              🔎 {G.check}
            </button>
          ) : (
            <>
              <p className="bpa-origin" data-kind={lay.kind}>
                {reading}
              </p>
              <button className="btn btn-primary btn-block" data-act="bpa-next" onClick={() => setStep(marks ? 1 : 3)}>
                {B.next} →
              </button>
            </>
          )}
        </div>
      )}

      {step === 1 && marks && (
        <StippleMeasure
          lay={lay}
          spec={spec}
          diam={diam}
          solved={solved}
          onRecord={(v) => {
            setDiam(v);
            feedback('success', 20);
          }}
          onNext={() => setStep(2)}
        />
      )}

      {step === 2 && marks && diam !== null && estimate !== null && (
        <div className="bpa-pane">
          <p className="muted small">{manual ? G.chartManual : G.chartAuto}</p>
          <p className="bpa-origin">📏 {f(G.yourD, { d: nf(diam, 1) })}</p>
          <ChartTable lay={lay} diam={diam} highlight={!manual} title={f(G.testFire, { w: G[spec.weapon] })} labels={{ d: G.chartDist, diam: G.chartDiam, soot: G.chartSoot, yes: G.yes, no: G.no }} />
          <ChartPlot lay={lay} diam={diam} est={manual ? est : estimate} label={f(G.testFire, { w: G[spec.weapon] })} />
          {manual ? (
            <p className="gsr-est">
              {G.chartDist}:{' '}
              <NumInput
                id="cm"
                label={G.chartDist}
                unit="cm"
                value={est ?? undefined}
                check={(v) => Math.abs(v - estimate) <= RANGE_TOL.cm}
                bad={G.estimateBad}
                okLabel={B.check}
                format={(v) => nf(v, 0)}
                onOk={(v) => setEst(v)}
              />
            </p>
          ) : (
            <p className="bpa-origin" data-estimate={estimate.toFixed(1)}>
              🎯 <b>{f(G.estimate, { n: nf(estimate, 0) })}</b>
            </p>
          )}
          {manual && <Calculator title={B.calc} />}
          {estDone && (
            <button className="btn btn-primary btn-block" data-act="bpa-next" onClick={() => setStep(3)}>
              {B.next} →
            </button>
          )}
        </div>
      )}

      {step === 3 && (
        <div className="bpa-pane">
          <p className="muted small">{reading}</p>
          {marks && (estimate !== null || est !== null) && (
            <p className="bpa-origin">🎯 {f(G.estimate, { n: nf(manual ? (est ?? 0) : (estimate ?? 0), 0) })}</p>
          )}
          <p className="muted small">{task.caveat ?? G.caveat}</p>
          <Question q={G.distanceQ} options={task.options.map((o) => ({ id: o.id, label: o.label }))} value={pick} disabled={solved} name="distance" onPick={setPick} />
          {!solved && (
            <button className="btn btn-primary btn-block" data-act="check" disabled={busy || !pick} onClick={() => pick && send(pick)}>
              ✍️ {B.submit}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const SKIN = '#d6a58b';

/** Dimensiones de la foto de la herida (mm, centro en el orificio). */
function photoBox(lay: RangeLayout) {
  const W = lay.field;
  const H = Math.round(W * 0.72);
  return { W, H };
}

/** Lo que se ve en la foto: piel, hollín (si no se ha limpiado), tatuaje, anillo de contusión, marca del cañón.
 *  Solo presentación: los puntos del tatuaje se dibujan donde dice el modelo (los extremos marcan el diámetro). */
function WoundArt({ lay, spec, cleaned }: { lay: RangeLayout; spec: RangeSpec; cleaned: boolean }) {
  const { W, H } = photoBox(lay);
  const k = Math.max(1, W / 110);
  const rnd = seeded(spec.seed * 7 + 3);
  const fid = `wa${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  const gid = `${fid}-soot`;
  const tears =
    lay.stellate &&
    Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2 + rnd() * 0.6;
      const L = 6 + rnd() * 4;
      const w = 0.5 + rnd() * 0.4;
      const p = (r: number, da: number) => `${(Math.cos(a + da) * r).toFixed(2)},${(Math.sin(a + da) * r).toFixed(2)}`;
      return `M${p(2.4, -w)} L${p(L, 0)} L${p(2.4, w)} Z`;
    });
  // Cada punto del tatuaje: una pequeña erosión con halo rojizo, algo irregular (gira y se estira un poco).
  const dots = lay.dots.map((d) => ({ ...d, rot: Math.round(rnd() * 180), sq: 0.7 + rnd() * 0.3 }));
  return (
    <>
      <defs>
        <radialGradient id={gid}>
          <stop offset="0%" stopColor="#141210" stopOpacity={lay.sootK} />
          <stop offset="55%" stopColor="#24201c" stopOpacity={lay.sootK * 0.7} />
          <stop offset="100%" stopColor="#2a2622" stopOpacity={0} />
        </radialGradient>
        {/* Hollín con borde deshilachado: el gas lo deja a manchones, no en un círculo perfecto */}
        <filter id={`${fid}-ragged`} x="-30%" y="-30%" width="160%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.18" numOctaves="2" seed={spec.seed % 89} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale={4} xChannelSelector="R" yChannelSelector="G" />
        </filter>
        {/* Piel: moteado rosado y poros (unidades en mm) */}
        <filter id={`${fid}-mottle`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="3" seed={spec.seed % 83} result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.72  0 0 0 0 0.34  0 0 0 0 0.28  1.3 0 0 0 -0.52" />
        </filter>
        {/* Surcos de la piel: ruido estirado en horizontal, como las líneas finas de la epidermis */}
        <filter id={`${fid}-furrows`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="turbulence" baseFrequency="0.07 0.5" numOctaves="1" seed={spec.seed % 61} result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.45  0 0 0 0 0.24  0 0 0 0 0.18  -0.7 0 0 0 0.2" />
        </filter>
        <filter id={`${fid}-pores`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={spec.seed % 71} result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.35  0 0 0 0 0.18  0 0 0 0 0.13  0.6 0 0 0 -0.32" />
        </filter>
        {/* Luz del flash anular: centro claro, bordes que caen con la curva del cuerpo */}
        <radialGradient id={`${fid}-lit`} cx="46%" cy="44%" r="72%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.16" />
          <stop offset="55%" stopColor="#fff" stopOpacity="0" />
          <stop offset="100%" stopColor="#4a2418" stopOpacity="0.32" />
        </radialGradient>
        {/* Anillo de contusión: oscuro junto al orificio, se aclara hacia fuera */}
        <radialGradient id={`${fid}-collar`}>
          <stop offset="0%" stopColor="#3a0d08" />
          <stop offset="58%" stopColor="#6e2416" />
          <stop offset="84%" stopColor="#9a4532" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#b8664e" stopOpacity="0" />
        </radialGradient>
        {/* Enrojecimiento alrededor de la entrada */}
        <radialGradient id={`${fid}-bruise`}>
          <stop offset="0%" stopColor="#8a2a2a" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#8a2a2a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${fid}-hole`}>
          <stop offset="0%" stopColor="#000" />
          <stop offset="70%" stopColor="#130303" />
          <stop offset="100%" stopColor="#3a0c08" />
        </radialGradient>
      </defs>
      <rect x={-W / 2} y={-H / 2} width={W} height={H} fill={SKIN} />
      <rect x={-W / 2} y={-H / 2} width={W} height={H} filter={`url(#${fid}-mottle)`} />
      <rect x={-W / 2} y={-H / 2} width={W} height={H} filter={`url(#${fid}-pores)`} />
      {/* Las líneas de la piel se cruzan en rombos: dos capas finas giradas */}
      {[28, -34].map((a) => (
        <rect key={a} x={-W} y={-H} width={2 * W} height={2 * H} filter={`url(#${fid}-furrows)`} transform={`rotate(${a})`} opacity={0.75} />
      ))}
      <ellipse rx={10} ry={9} fill={`url(#${fid}-bruise)`} />
      {dots.map((d, i) => (
        <g key={i} transform={`translate(${d.x} ${d.y}) rotate(${d.rot})`}>
          <circle r={d.r * k * 1.9} className="stipple-halo" />
          <ellipse rx={d.r * k} ry={d.r * k * d.sq} className="stipple" />
        </g>
      ))}
      {!cleaned && lay.soot > 0 && <circle cx={0.6} cy={-0.4} r={lay.soot} fill={`url(#${gid})`} className="soot" filter={`url(#${fid}-ragged)`} />}
      {lay.imprint &&
        (spec.weapon === 'revolver' ? (
          <g className="imprint">
            <circle r={6.4} />
            <circle cx={0} cy={9.2} r={2.4} />
          </g>
        ) : spec.weapon === 'rifle' ? (
          <g className="imprint">
            <circle r={5.2} />
            <rect x={-1.2} y={-9.6} width={2.4} height={3.8} rx={0.5} />
          </g>
        ) : (
          <g className="imprint">
            <rect x={-6.8} y={-5.6} width={13.6} height={20} rx={1.8} />
            <circle cx={0} cy={8.4} r={2.1} />
          </g>
        ))}
      {tears && tears.map((d, i) => <path key={i} d={d} className="tear" />)}
      <ellipse cx={0.25} cy={0} rx={4.1} ry={3.8} fill={`url(#${fid}-collar)`} className="collar" />
      {lay.kind === 'contact' && <circle r={3.3} className="seared" />}
      <circle r={2.5} fill={`url(#${fid}-hole)`} className="wound" />
      {/* Borde invertido del orificio, con un brillo húmedo del lado de la luz */}
      <path d="M-2.2 -1.1 A2.5 2.5 0 0 1 1.3 -2.15" className="wound-lip" />
      <rect x={-W / 2} y={-H / 2} width={W} height={H} fill={`url(#${fid}-lit)`} pointerEvents="none" />
    </>
  );
}

function Ruler({ W, H }: { W: number; H: number }) {
  const step = W > 150 ? 2 : 1;
  const every = W > 150 ? 20 : 10;
  const x0 = -W / 2 + 4;
  const ticks: ReactElement[] = [];
  for (let x = 0; x0 + x <= W / 2 - 3; x += step) {
    const big = x % (every / 2) === 0;
    ticks.push(<line key={`t${x}`} x1={x0 + x} x2={x0 + x} y1={H / 2 - 9} y2={H / 2 - 9 + (big ? 3 : 1.6)} />);
    if (x % every === 0 && x > 0 && x0 + x < W / 2 - 10)
      ticks.push(
        <text key={`n${x}`} x={x0 + x} y={H / 2 - 3} className="ruler-num">
          {x}
        </text>,
      );
  }
  return (
    <g className="ruler">
      <rect x={-W / 2 + 2} y={H / 2 - 9} width={W - 4} height={7.5} rx={0.6} />
      {/* Banda de centímetros en blanco y negro, como en las escalas de fotografía forense */}
      {Array.from({ length: Math.floor((W - 8) / 10) }, (_, i) =>
        i % 2 === 0 ? <rect key={`b${i}`} className="blk" x={x0 + i * 10} y={H / 2 - 2.6} width={10} height={1} /> : null,
      )}
      <g className="ruler-ticks">{ticks}</g>
      <text x={W / 2 - 4} y={H / 2 - 3} className="ruler-num unit">
        mm
      </text>
    </g>
  );
}

export function WoundPhoto({ lay, spec, cleaned, label }: { lay: RangeLayout; spec: RangeSpec; cleaned: boolean; label: string }) {
  const { W, H } = photoBox(lay);
  return (
    <svg className="wound-photo" viewBox={`${-W / 2} ${-H / 2} ${W} ${H}`} role="img" aria-label={label} data-photo={cleaned ? 'clean' : 'raw'} style={{ ['--k' as any]: W / 100 }}>
      <WoundArt lay={lay} spec={spec} cleaned={cleaned} />
      <Ruler W={W} H={H} />
    </svg>
  );
}

/** Paso 2: calibre en horizontal sobre los puntos del tatuaje más alejados. */
function StippleMeasure({
  lay,
  spec,
  diam,
  solved,
  onRecord,
  onNext,
}: {
  lay: RangeLayout;
  spec: RangeSpec;
  diam: number | null;
  solved: boolean;
  onRecord: (v: number) => void;
  onNext: () => void;
}) {
  const { s, lang } = useT();
  const G = s.gsr;
  const B = s.bpa;
  const nf = (v: number, d: number) => v.toLocaleString(lang, { minimumFractionDigits: d, maximumFractionDigits: d });
  const { W, H } = photoBox(lay);
  const [jaws, setJaws] = useState<number[]>(() => (diam !== null ? [-diam / 2, diam / 2] : [r1(-W / 2 + 8), r1(W / 2 - 8)]));
  const [sel, setSel] = useState(0);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<number | null>(null);
  const reading = r1(Math.abs(jaws[1] - jaws[0]));
  const locked = solved || diam !== null;
  const down = (e: RPointerEvent<SVGSVGElement>) => {
    if (locked) return;
    const v = svgPoint(svgRef.current!, e).x;
    const i = Math.abs(v - jaws[0]) <= Math.abs(v - jaws[1]) ? 0 : 1;
    drag.current = i;
    setSel(i);
    e.currentTarget.setPointerCapture(e.pointerId);
    setJaws((j) => j.map((x, k) => (k === i ? r1(v) : x)));
  };
  const move = (e: RPointerEvent<SVGSVGElement>) => {
    if (drag.current === null) return;
    const v = svgPoint(svgRef.current!, e).x;
    const i = drag.current;
    setJaws((j) => j.map((x, k) => (k === i ? r1(v) : x)));
  };
  const up = () => (drag.current = null);
  const nudge = (d: number) => setJaws((j) => j.map((x, k) => (k === sel ? r1(x + d) : x)));
  const record = () => {
    if (Math.abs(reading - lay.diameter) <= RANGE_TOL.mm + 1e-9) onRecord(reading);
    else {
      feedback('error', [80, 40, 80]);
      toast(G.measureBad, 'bad');
    }
  };
  return (
    <div className="bpa-pane">
      <p className="muted small">{G.measureHelp}</p>
      <div className="caliper-display" aria-live="polite" data-reading={reading.toFixed(1)}>
        <span className="lcd">{nf(reading, 1)}</span> mm
      </div>
      <svg
        ref={svgRef}
        className="wound-photo stain-photo"
        viewBox={`${-W / 2} ${-H / 2} ${W} ${H}`}
        data-field={W}
        style={{ ['--k' as any]: W / 100 }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        role="img"
        aria-label={G.diameter}
      >
        <WoundArt lay={lay} spec={spec} cleaned />
        <Ruler W={W} H={H} />
        <g className="caliper">
          {jaws.map((x, i) => (
            <line key={i} className={`jaw ${sel === i ? 'sel' : ''}`} x1={x} x2={x} y1={-H / 2 + 2} y2={H / 2 - 10} style={{ strokeWidth: W / 180 }} />
          ))}
        </g>
      </svg>
      {!locked && (
        <>
          <div className="caliper-ctrl">
            <div className="seg" role="group">
              {[0, 1].map((i) => (
                <button key={i} type="button" className={sel === i ? 'active' : ''} aria-pressed={sel === i} data-jaw={i} onClick={() => setSel(i)}>
                  {B.jaw.replace('{n}', String(i + 1))}
                </button>
              ))}
            </div>
            <button type="button" className="btn btn-sm" data-act="nudge-" onClick={() => nudge(-0.5)}>
              −0,5
            </button>
            <button type="button" className="btn btn-sm" data-act="nudge+" onClick={() => nudge(0.5)}>
              +0,5
            </button>
          </div>
          <button className="btn btn-primary btn-block" data-act="record" onClick={record}>
            📏 {G.record} · {nf(reading, 1)} mm
          </button>
        </>
      )}
      {diam !== null && (
        <>
          <p className="muted small center">
            ✓ {G.diameter}: {nf(diam, 1)} mm
          </p>
          <button className="btn btn-primary btn-block" data-act="bpa-next" onClick={onNext}>
            {B.next} →
          </button>
        </>
      )}
    </div>
  );
}

function ChartTable({
  lay,
  diam,
  highlight,
  title,
  labels,
}: {
  lay: RangeLayout;
  diam: number;
  highlight: boolean;
  title: string;
  labels: { d: string; diam: string; soot: string; yes: string; no: string };
}) {
  const i = lay.chart.findIndex((c, k) => k < lay.chart.length - 1 && diam >= c.d && diam <= lay.chart[k + 1].d);
  return (
    <table className="bpa-table gsr-chart">
      <caption>🎯 {title}</caption>
      <thead>
        <tr>
          <th>{labels.d}</th>
          <th>{labels.diam}</th>
          <th>{labels.soot}</th>
        </tr>
      </thead>
      <tbody>
        {lay.chart.map((c, k) => (
          <tr key={c.cm} className={highlight && i >= 0 && (k === i || k === i + 1) ? 'hl' : ''}>
            <td>{c.cm} cm</td>
            <td>{c.d} mm</td>
            <td>{c.soot ? labels.yes : labels.no}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Gráfica de los disparos de prueba: tu diámetro, en horizontal; dónde corta, la distancia. */
export function ChartPlot({ lay, diam, est, label }: { lay: RangeLayout; diam: number; est: number | null; label: string }) {
  const maxCm = lay.chart[lay.chart.length - 1].cm;
  const maxD = Math.max(lay.chart[lay.chart.length - 1].d, diam) * 1.08;
  const X = (cm: number) => 12 + (cm / maxCm) * 84;
  const Y = (d: number) => 54 - (d / maxD) * 48;
  return (
    <svg className="gsr-plot" viewBox="0 0 100 62" role="img" aria-label={label}>
      <line x1={12} x2={97} y1={54} y2={54} className="axis" />
      <line x1={12} x2={12} y1={4} y2={54} className="axis" />
      {lay.chart.map((c) => (
        <text key={c.cm} x={X(c.cm)} y={59.5} className="tick">
          {c.cm}
        </text>
      ))}
      <text x={97} y={51.5} className="tick end">
        cm
      </text>
      <text x={11} y={Y(diam) + 1.2} className="tick end">
        {Math.round(diam)}
      </text>
      <text x={13} y={6} className="tick start">
        mm
      </text>
      <polyline points={[{ cm: 0, d: 0 }, ...lay.chart].map((c) => `${X(c.cm)},${Y(c.d)}`).join(' ')} className="curve" />
      {lay.chart.map((c) => (
        <circle key={c.cm} cx={X(c.cm)} cy={Y(c.d)} r={1.1} className={`pt ${c.soot ? 'soot' : ''}`} />
      ))}
      <line x1={12} x2={est !== null ? X(est) : 97} y1={Y(diam)} y2={Y(diam)} className="yours" />
      {est !== null && <line x1={X(est)} x2={X(est)} y1={Y(diam)} y2={54} className="yours" />}
      {est !== null && <circle cx={X(est)} cy={Y(diam)} r={1.5} className="hit" />}
    </svg>
  );
}
