// Balística (fases 16 y 70), sin tablas ni cuentas.
// Criminalista — trayectorias:
//  1. El raspón: la bala araña la pared antes de entrar; se gira la varilla hasta ponerla encima y su láser sale solo.
//  2. El tirador: un maniquí con pistola se lleva adonde se cruzan los láseres y se prueba de pie, agachado o tumbado.
//  3. El cristal (si lo hay): se le da la vuelta para ver por qué lado saltó y se repasan las grietas para ver cuál se para.
// Forense — distancia de disparo:
//  1. La gasa: el hollín se va al frotar; los puntitos de pólvora se quedan.
//  2. Disparos de prueba: se mueve el arma y se dispara hasta que las dos medias heridas son iguales.
import { Suspense, lazy, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent, type ReactElement } from 'react';
import {
  MUZZLE_BANDS,
  planDist,
  rangeLayout,
  rodGap,
  shooterSpot,
  trajectoryLayout,
  type GlassLayout,
  type Hole,
  type RangeLayout,
  type TrajectoryLayout,
  type WallId,
} from '../game/ballistics';
import { REACH } from '../game/blood';
import { WALL_T } from '../game/roomLayout';
import type { GunshotTask, Posture, RangeSpec, TrajectoryTask } from '../game/types';
import { useT } from '../i18n';
import { GUNX } from '../i18n/gunx';
import { useDraft } from '../lib/draft';
import { svgPoint } from '../lib/svgPoint';
import { Loading, feedback, toast } from '../ui/Kit';
import { Room3, mannequin, muzzleAt, type Cam, type Pose } from '../ui/Room3';
import { PoseIcon } from './BloodTask';
const DioramaView = lazy(() => import('../ar/DioramaView'));

const DEG = Math.PI / 180;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Hasta dónde se acepta el tirador respecto al cruce de los láseres (m). */
const NEAR = 0.35;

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

// ================================================================ Trayectorias (criminalista)

/** Hacia dónde sale la varilla vista de frente a la pared (rad, y hacia arriba) y cuánto se separa de ella (0–1). */
const rodFace = (h: Hole) => {
  const along = Math.cos(h.elev * DEG) * Math.cos(h.horiz * DEG);
  const up = Math.sin(h.elev * DEG);
  return { a: Math.atan2(up, along), flat: Math.hypot(along, up) };
};

export function TrajectoryExam({ task, solved, onSubmit }: { task: TrajectoryTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f, lang } = useT();
  const X = GUNX[lang];
  const lay = useMemo(() => trajectoryLayout(task.room, task.gun), [task]);
  const spot = useMemo(() => shooterSpot(lay.holes), [lay]);
  const manual = task.gun.calc === 'manual' && !solved;
  const glass = lay.glass;
  const nums = lay.holes.map((h) => h.n);
  const [ansPosture, ansSide, ansFirst] = task.answer.split('-');
  // Quien disparó espera hacia el lado contrario de la sala.
  const start = useMemo(() => {
    const lim = lay.room.half - 0.4;
    const at = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => ({ x: clamp(spot.x + a, -lim, lim), z: clamp(spot.z + b, -lim, lim) }));
    return at.sort((p, q) => Math.hypot(q.x - spot.x, q.z - spot.z) - Math.hypot(p.x - spot.x, p.z - spot.z))[0];
  }, [lay, spot]);

  const [done, setDone] = useDraft<number[]>('rods2', solved ? nums : [], !solved);
  const [live, setLive] = useState<number | null>(null);
  const [man, setMan] = useDraft<{ x: number; z: number }>('gunman', solved ? spot : start, !solved);
  const [posture, setPosture] = useDraft<Posture | null>('gunpose', solved ? (ansPosture as Posture) : null, !solved);
  const [placed, setPlaced] = useDraft<boolean>('gunplaced', solved, !solved);
  const [side, setSide] = useDraft<string | null>('side', solved ? (ansSide ?? null) : null, !solved);
  const [first, setFirst] = useDraft<string | null>('first', solved ? (ansFirst ?? null) : null, !solved);
  const [show3d, setShow3d] = useState(false);
  const { busy, shake, send } = useSubmit(onSubmit);

  const cur = lay.holes.find((h) => !done.includes(h.n));
  const lit = !cur;
  const h = posture ? muzzleAt(posture as Pose) : 0;
  const near = Math.hypot(man.x - spot.x, man.z - spot.z) <= NEAR;
  const hits = posture ? lay.holes.filter((x) => rodGap(x, { x: man.x, y: h, z: man.z }) < REACH) : [];
  // Apunta hacia los agujeros, girado lo justo para que el cuerpo (que queda detrás) no atraviese la pared ni los muebles.
  const dirTo = useMemo(() => {
    const mean = Math.atan2(lay.holes.reduce((a, x) => a + x.z, 0) / lay.holes.length - spot.z, lay.holes.reduce((a, x) => a + x.x, 0) / lay.holes.length - spot.x);
    const lim = lay.room.half - 0.2;
    const len = posture === 'floor' ? 2.05 : 1.1;
    const out = (d: number) =>
      [0.35, 0.65, 1].reduce((a, k) => {
        const [x, z] = [man.x - Math.cos(d) * len * k, man.z - Math.sin(d) * len * k];
        const inProp = lay.room.props.some(({ rect: [x0, x1, z0, z1] }) => x > x0 - 0.1 && x < x1 + 0.1 && z > z0 - 0.1 && z < z1 + 0.1);
        return a + Math.max(0, Math.abs(x) - lim) + Math.max(0, Math.abs(z) - lim) + (inProp ? 0.12 : 0);
      }, 0);
    const cand = Array.from({ length: 19 }, (_, k) => mean + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.15);
    return cand.reduce((a, b) => (out(b) < out(a) - 0.02 ? b : a));
  }, [lay, spot, man, posture]);

  const confirmPose = () => {
    if (!near) {
      feedback('error', [60, 30, 60]);
      return toast(X.notCross, 'bad');
    }
    if (!glass) return send(`${posture}`);
    feedback('success', 20);
    setPlaced(true);
  };

  /** El láser de un agujero. Mientras se gira la varilla, el rayo gira con ella por la pared. */
  const beam = (cam: Cam, x: Hole, face: number | null) => {
    let v: [number, number, number];
    if (face === null) v = [Math.cos(x.dir) * Math.cos(x.elev * DEG), Math.sin(x.elev * DEG), Math.sin(x.dir) * Math.cos(x.elev * DEG)];
    else {
      const { flat } = rodFace(x);
      const n = Math.sqrt(1 - flat * flat);
      const u = Math.cos(face) * flat;
      v = x.wall === 'back' ? [u, Math.sin(face) * flat, n] : [n, Math.sin(face) * flat, -u];
    }
    // Hasta un poco más allá del tirador, sin atravesar el suelo ni salir de la sala
    const lim = lay.room.half;
    let len = face === null ? planDist(x, spot) / Math.cos(x.elev * DEG) + 0.45 : 9;
    for (const [p, d, lo, hi] of [[x.x, v[0], -lim, lim], [x.y, v[1], 0, lay.room.wallH], [x.z, v[2], -lim, lim]]) if (Math.abs(d) > 1e-6) len = Math.min(len, ((d > 0 ? hi : lo) - p) / d);
    const a = cam.p(x.x, x.y, x.z);
    const b = cam.p(x.x + v[0] * len, x.y + v[1] * len, x.z + v[2] * len);
    const good = !manual && hits.includes(x);
    return (
      <g key={`b${x.n}`} className={`r3-beam ${face === null ? '' : 'live'} ${good ? 'good' : ''}`}>
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="glow" />
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
      </g>
    );
  };

  return (
    <div className={`bpa gun ${shake ? 'shake' : ''}`} data-lit={done.length} data-near={near ? 1 : 0}>
      <p className="lock-prompt">{task.prompt}</p>

      {cur && (
        <>
          <p className="bug-say">
            {X.rod} <b className="nowrap">{f(X.count, { n: done.length + 1, m: nums.length })}</b>
          </p>
          <Scrape
            key={cur.n}
            hole={cur}
            color={task.room.palette[1]}
            tol={manual ? 9 : 13}
            say={X}
            label={f(X.count, { n: done.length + 1, m: nums.length })}
            onTurn={setLive}
            onDone={() => {
              feedback('success', 20);
              setLive(null);
              setDone([...done, cur.n]);
            }}
          />
        </>
      )}
      {lit && !placed && <p className="bug-say">{X.place}</p>}

      <Room3
        spec={task.room}
        layout={lay.room}
        label={X.room}
        data-pose={posture ?? ''}
        data-man={`${man.x.toFixed(3)},${man.z.toFixed(3)}`}
        grab={
          lit && !placed && !solved
            ? {
                y: h,
                at: man,
                onMove: setMan,
                // En automático, al soltarlo cerca del cruce se coloca justo en él.
                onEnd: () => {
                  feedback('tap', 8);
                  if (!manual && near) setMan(spot);
                },
              }
            : undefined
        }
        under={(cam) => (
          <>
            {glass && <WindowOnWall cam={cam} gl={glass} z={-(lay.room.half - WALL_T)} />}
            {lay.holes.map((x) => {
              const p = cam.p(x.x, x.y, x.z);
              return <circle key={x.n} cx={p.x} cy={p.y} r={0.05 * p.s} className="r3-hole" />;
            })}
          </>
        )}
        solids={(cam) => {
          if (!lit || !posture) return [];
          const body = mannequin(cam, { pose: posture as Pose, wound: 'muzzle', x: man.x, z: man.z, dir: dirTo });
          return placed || solved ? body : body.map((b, i) => ({ ...b, el: <g key={`g${i}`} data-grab="">{b.el}</g> }));
        }}
        over={(cam) => (
          <>
            {lay.holes.filter((x) => done.includes(x.n)).map((x) => beam(cam, x, null))}
            {cur && live !== null && beam(cam, cur, live)}
            {lay.holes.map((x) => {
              const p = cam.p(x.x, x.y + 0.2, x.z);
              return (
                <g key={x.n} className={`r3-tag ${done.includes(x.n) ? 'on' : ''} ${cur?.n === x.n ? 'cur' : ''}`} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`}>
                  <circle r="8" />
                  <text y="4">{x.n}</text>
                </g>
              );
            })}
            {/* Asa por encima de los muebles: la pistola siempre se puede coger */}
            {lit && !placed && !solved && posture && (
              <circle data-grab="" className="r3-grip" cx={cam.p(man.x, h, man.z).x} cy={cam.p(man.x, h, man.z).y} r="20" />
            )}
            {lit && !placed && !solved && !posture && (
              <g data-grab="" className="r3-spot" transform={`translate(${cam.p(man.x, 0, man.z).x} ${cam.p(man.x, 0, man.z).y})`}>
                <ellipse rx="22" ry="12" />
                <path d="M-9,0 h18 M0,-5 v10" />
              </g>
            )}
          </>
        )}
      />

      {lit && (
        <>
          <fieldset className="gore-poses" data-q="posture" disabled={solved || placed}>
            <legend>{s.traj.postureQ}</legend>
            {task.options.map((o) => (
              <button key={o.id} type="button" data-opt={o.id} className={posture === o.id ? 'on' : ''} aria-pressed={posture === o.id} onClick={() => (feedback('tap', 8), setPosture(o.id as Posture))}>
                <PoseIcon pose={o.id as Posture} gun />
                <span>{o.label}</span>
              </button>
            ))}
          </fieldset>
          {posture && !manual && (
            <p className={`gore-hits ${hits.length === nums.length ? 'all' : ''}`} role="status" data-hits={hits.length}>
              🔴 {!near ? X.far : hits.length === nums.length ? X.all : X.cross}
            </p>
          )}
          {!placed && !solved && (
            <button className="btn btn-primary btn-block" data-act="pose-ok" disabled={!posture || busy} onClick={confirmPose}>
              {glass ? X.poseOk : `✍️ ${s.bpa.submit}`}
            </button>
          )}
        </>
      )}

      {placed && glass && (
        <GlassStep gl={glass} solved={solved} side={side} first={first} onSide={setSide} onFirst={setFirst}>
          {!solved && (
            <>
              <button className="btn btn-primary btn-block" data-act="check" disabled={busy || !side || !first} onClick={() => send(`${posture}-${side}-${first}`)}>
                ✍️ {s.bpa.submit}
              </button>
              <button type="button" className="btn btn-ghost btn-block" data-act="pose-back" onClick={() => setPlaced(false)}>
                ↩ {X.back}
              </button>
            </>
          )}
        </GlassStep>
      )}

      {lit && (
        <>
          <button className="btn btn-ghost btn-block" data-act="gun-3d" onClick={() => setShow3d((v) => !v)}>
            🔴 {s.traj.view3d}
          </button>
          {show3d && (
            <Suspense fallback={<Loading />}>
              <DioramaView spec={task.room} gun={task.gun} real arLabel={s.play.arRealBtn} alt={task.title} />
              <p className="muted small center">{f(s.play.realHint, { m: 4 })}</p>
            </Suspense>
          )}
        </>
      )}
    </div>
  );
}

/** Primer plano de un agujero en la pared con su arañazo, y la varilla que se gira hasta ponerla encima. */
function Scrape({
  hole,
  color,
  tol,
  say,
  label,
  onTurn,
  onDone,
}: {
  hole: Hole;
  color: string;
  tol: number;
  say: { turn: string; letGo: string; fits: string };
  label: string;
  onTurn: (a: number) => void;
  onDone: () => void;
}) {
  const goal = rodFace(hole).a;
  const [a, setA] = useState(() => goal + (hole.seed % 2 ? 2.2 : -2.2));
  const [ok, setOk] = useState(false);
  const live = useRef(a);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef(false);
  const id = `sc${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  const off = Math.abs(Math.atan2(Math.sin(a - goal), Math.cos(a - goal))) / DEG;
  const put = (v: number) => {
    if (ok) return;
    live.current = v;
    setA(v);
    onTurn(v);
  };
  const check = () => {
    if (ok || Math.abs(Math.atan2(Math.sin(live.current - goal), Math.cos(live.current - goal))) / DEG > tol) return;
    setOk(true);
    live.current = goal;
    setA(goal);
    onTurn(goal);
    feedback('stamp', 16);
    setTimeout(onDone, 750);
  };
  const at = (e: RPointerEvent) => {
    const p = svgPoint(svg.current!, e);
    if (Math.hypot(p.x, p.y) > 6) put(Math.atan2(-p.y, p.x));
  };
  const key = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    put(live.current + d * 5 * DEG);
  };
  // Yeso saltado alrededor del agujero, siempre igual en cada uno
  const rnd = seeded(hole.seed);
  const chip = Array.from({ length: 26 }, (_, i) => {
    const t = (i / 26) * Math.PI * 2;
    const r = 15 + rnd() * 6;
    return `${(Math.cos(t) * r).toFixed(1)},${(Math.sin(t) * r).toFixed(1)}`;
  }).join(' ');
  const cracks = Array.from({ length: 6 }, (_, i) => {
    const t = (i / 6) * Math.PI * 2 + rnd() * 0.8;
    const r = 26 + rnd() * 26;
    return `M${Math.cos(t) * 15},${Math.sin(t) * 15} L${(Math.cos(t + 0.1) * r * 0.6).toFixed(1)},${(Math.sin(t + 0.1) * r * 0.6).toFixed(1)} L${(Math.cos(t - 0.05) * r).toFixed(1)},${(Math.sin(t - 0.05) * r).toFixed(1)}`;
  });
  return (
    <div className={`gore-ring gun-scrape ${ok ? 'ok' : ''}`} data-scrape={hole.n} data-ok={ok ? 1 : 0} data-goal={(goal / DEG).toFixed(1)}>
      <svg
        ref={svg}
        viewBox="-114 -77 228 154"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round((((a / DEG) % 360) + 360) % 360)}
        aria-valuetext={off <= tol ? say.letGo : say.turn}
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
          <filter id={`${id}-p`} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.16" numOctaves="4" seed={hole.seed % 91} result="n" />
            <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.5 0 0 0 -0.16" />
          </filter>
          <radialGradient id={`${id}-l`} cx="30%" cy="18%" r="95%">
            <stop offset="0" stopColor="#fff" stopOpacity=".34" />
            <stop offset=".5" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity=".46" />
          </radialGradient>
          <linearGradient id={`${id}-g`}>
            <stop offset="0" stopColor="#1c1612" />
            <stop offset=".55" stopColor="#4d4036" stopOpacity=".85" />
            <stop offset="1" stopColor="#6d5e50" stopOpacity="0" />
          </linearGradient>
          <radialGradient id={`${id}-h`} cx="42%" cy="38%">
            <stop offset="0" stopColor="#000" />
            <stop offset=".72" stopColor="#0d0a08" />
            <stop offset="1" stopColor="#3a3028" />
          </radialGradient>
          <linearGradient id={`${id}-r`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff6d2" />
            <stop offset=".35" stopColor="#e2b53d" />
            <stop offset="1" stopColor="#7a5a10" />
          </linearGradient>
        </defs>
        <rect x="-114" y="-77" width="228" height="154" fill={color} />
        <rect x="-114" y="-77" width="228" height="154" fill="#efe8da" opacity=".5" />
        <rect x="-114" y="-77" width="228" height="154" filter={`url(#${id}-p)`} />
        {cracks.map((d, i) => (
          <path key={i} d={d} className="fissure" />
        ))}
        <polygon points={chip} fill="#d8cdb9" stroke="#8c7f6b" strokeWidth="1" />
        <polygon points={chip} fill="#b3a68f" transform="scale(.74)" />
        {/* El arañazo: ancho junto al agujero y afilado hacia donde venía la bala */}
        <g transform={`rotate(${-goal / DEG})`}>
          <path d="M2,-8.5 C18,-9 38,-5 58,-0.8 L58,0.8 C38,5 18,9 2,8.5 Z" fill={`url(#${id}-g)`} />
          <path d="M12,-4 L46,-1.2 M12,3.4 L50,0.9 M16,0 L52,0" stroke="#efe6d4" strokeOpacity=".5" strokeWidth=".7" />
        </g>
        <circle r="9.5" fill={`url(#${id}-h)`} stroke="#5b4d3e" strokeWidth="1" />
        <rect x="-114" y="-77" width="228" height="154" fill={`url(#${id}-l)`} />
        <g transform={`rotate(${-a / DEG})`} className="gun-rod">
          {ok && <line x1="63" x2="260" y1="0" y2="0" className="ray" />}
          <rect x="0" y="-1" width="64" height="8" rx="4" fill="#0006" />
          <rect x="-2" y="-3.4" width="64" height="6.8" rx="3.4" fill={`url(#${id}-r)`} stroke="#4d3808" strokeWidth=".6" />
          {[14, 28, 42, 56].map((x) => (
            <line key={x} x1={x} x2={x} y1="-3" y2="3" stroke="#4d3808" strokeWidth=".8" />
          ))}
          <circle cx="63" r="10" className="knob" />
          <circle cx="63" r="3.4" className={ok ? 'led on' : 'led'} />
        </g>
      </svg>
      <div className="gore-lean">
        <b role="status">{ok ? say.fits : off <= tol ? say.letGo : say.turn}</b>
      </div>
    </div>
  );
}

/** La ventana con sus dos agujeros, puesta en la pared del fondo de la sala. */
function WindowOnWall({ cam, gl, z }: { cam: Cam; gl: GlassLayout; z: number }) {
  if (cam.p(gl.u, 1.4, z).z < cam.p(gl.u, 1.4, 0).z) return null;
  const x0 = gl.u - gl.w / 2;
  const at = (x: number, y: number) => {
    const p = cam.p(x0 + x, gl.y0 + y, z);
    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  };
  const box = (m: number) => [at(-m, -m), at(gl.w + m, -m), at(gl.w + m, gl.h + m), at(-m, gl.h + m)].join(' ');
  return (
    <g className="r3-window">
      <polygon points={box(0.06)} className="frame" />
      <polygon points={box(0)} className="pane" />
      {gl.cracks.map((c, i) => (
        <polyline key={i} points={c.pts.map(([x, y]) => at(x, y)).join(' ')} />
      ))}
    </g>
  );
}

/** Unidades del dibujo por metro de cristal. */
const U = 100;

/** El cristal en la mano: se le da la vuelta para ver por dónde saltó y se repasan las grietas con el dedo. */
function GlassStep({
  gl,
  solved,
  side,
  first,
  onSide,
  onFirst,
  children,
}: {
  gl: GlassLayout;
  solved: boolean;
  side: string | null;
  first: string | null;
  onSide: (v: string) => void;
  onFirst: (v: string) => void;
  children: ReactElement | false;
}) {
  const { s, f, lang } = useT();
  const X = GUNX[lang];
  const T = s.traj;
  const [face, setFace] = useState<'in' | 'out'>('in');
  const [lit, setLit] = useState<number[]>([]);
  const last = lit[lit.length - 1];
  const drag = useRef(false);
  const svg = useRef<SVGSVGElement>(null);
  const radials = gl.cracks.map((c, i) => ({ c, i })).filter((x) => x.c.kind === 'radial');
  const crater = gl.crater === face;
  // Vista desde fuera, el cristal se ve del revés.
  const mx = (x: number) => (face === 'in' ? x : gl.w - x);
  const touch = (e: RPointerEvent) => {
    const q = svgPoint(svg.current!, e);
    const p = { x: q.x / U, y: q.y / U };
    let best = -1;
    let bd = 0.035;
    for (const { c, i } of radials)
      for (let k = 1; k < c.pts.length; k++) {
        const [ax, ay] = c.pts[k - 1];
        const [bx, by] = c.pts[k];
        for (let t = 0.2; t <= 1; t += 0.2) {
          const d = Math.hypot(mx(ax + (bx - ax) * t) - p.x, gl.h - (ay + (by - ay) * t) - p.y);
          if (d < bd) [bd, best] = [d, i];
        }
      }
    if (best >= 0 && best !== last) {
      feedback('tap', 6);
      setLit((l) => [...l.filter((x) => x !== best), best]);
    }
  };
  const pad = 0.05;
  return (
    <section className="bug-part" data-glass={face}>
      <p className="bug-say">{X.flip}</p>
      <div className={`gun-pane ${face}`} key={face}>
        <svg
          ref={svg}
          viewBox={[-pad, -pad, gl.w + 2 * pad, gl.h + 2 * pad].map((v) => (v * U).toFixed(2)).join(' ')}
          role="group"
          aria-label={face === 'in' ? T.faceIn : T.faceOut}
          data-crater={crater ? 1 : 0}
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = true;
            touch(e);
          }}
          onPointerMove={(e) => drag.current && touch(e)}
          onPointerUp={() => (drag.current = false)}
          onPointerCancel={() => (drag.current = false)}
        >
          <g transform={`scale(${U})`}>
          <rect x={-pad} y={-pad} width={gl.w + 2 * pad} height={gl.h + 2 * pad} className="frame" />
          <rect width={gl.w} height={gl.h} className={`glass ${face}`} />
          <line x1={gl.w * 0.1} y1={gl.h * 0.95} x2={gl.w * 0.45} y2={gl.h * 0.05} className="sheen" />
          {gl.cracks.map((c, i) => {
            const on = lit.includes(i);
            const end = c.pts[c.pts.length - 1];
            return (
              <g key={i} className={`${c.kind} ${on ? (c.stopped ? 'stop' : 'free') : ''}`} data-crack={c.kind === 'radial' ? i : undefined} data-stopped={c.stopped ? 1 : 0}>
                <polyline points={c.pts.map(([x, y]) => `${mx(x)},${gl.h - y}`).join(' ')} />
                {on && c.stopped && <circle cx={mx(end[0])} cy={gl.h - end[1]} r="0.016" />}
              </g>
            );
          })}
            {gl.holes.map((h) => (
              <g key={h.id} transform={`translate(${mx(h.x)} ${gl.h - h.y})`}>
                {crater && <Chips seed={h.seed} />}
                <circle r="0.014" className="bore" />
              </g>
            ))}
          </g>
          {/* Las letras, fuera de la escala: con cuerpos de letra menores de 1 px los navegadores las descolocan */}
          {gl.holes.map((h) => (
            <g key={h.id} transform={`translate(${(mx(h.x) + 0.085) * U} ${(gl.h - h.y - 0.07) * U})`} className={`letter ${first === h.id ? 'on' : ''}`}>
              <circle r="4.6" />
              <text y="2.1">{h.id}</text>
            </g>
          ))}
        </svg>
        <span className="gun-face">{face === 'in' ? T.faceIn : T.faceOut}</span>
        <button type="button" className="r3-top" data-act="flip" onClick={() => (feedback('tap', 10), setFace((v) => (v === 'in' ? 'out' : 'in')))}>
          🔄 {X.flipBtn}
        </button>
      </div>
      {crater && (
        <p className="gore-hits all" role="status">
          {X.crater}
        </p>
      )}
      <fieldset className="gore-poses two" data-q="side" disabled={solved}>
        <legend>{T.sideQ}</legend>
        {(['in', 'out'] as const).map((v) => (
          <button key={v} type="button" data-opt={v} className={side === v ? 'on' : ''} aria-pressed={side === v} onClick={() => (feedback('tap', 8), onSide(v))}>
            <svg viewBox="0 0 60 40" aria-hidden="true">
              {/* La casa a la izquierda, el cristal en medio y la bala que lo cruza */}
              <path d="M4,36 V16 L15,7 L26,16 V36 Z" />
              <path d="M36,4 V36" className="pane" />
              <path d={v === 'in' ? 'M20,24 H52 M46,18 L53,24 L46,30' : 'M56,24 H24 M30,18 L23,24 L30,30'} className="arrow" />
            </svg>
            <span>{v === 'in' ? T.fromIn : T.fromOut}</span>
          </button>
        ))}
      </fieldset>
      <p className="bug-say">{X.cracks}</p>
      <p className={`gore-hits ${last !== undefined && gl.cracks[last].stopped ? 'stop' : ''}`} role="status" data-lit={lit.length}>
        {last === undefined ? ' ' : gl.cracks[last].stopped ? `✋ ${X.stops}` : `→ ${X.runs}`}
      </p>
      <fieldset className="gore-poses two" data-q="first" disabled={solved}>
        <legend>{X.firstQ}</legend>
        {(['A', 'B'] as const).map((v) => (
          <button key={v} type="button" data-opt={v} className={first === v ? 'on' : ''} aria-pressed={first === v} onClick={() => (feedback('tap', 8), onFirst(v))}>
            <span>{f(T.firstX, { x: v })}</span>
          </button>
        ))}
      </fieldset>
      {children}
    </section>
  );
}

/** El cristal saltado alrededor del agujero, en la cara por donde salió la bala. */
function Chips({ seed }: { seed: number }) {
  const rnd = seeded(seed);
  const ring = (r0: number, r1: number) =>
    Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      const r = r0 + rnd() * (r1 - r0);
      return `${(Math.cos(a) * r).toFixed(4)},${(Math.sin(a) * r).toFixed(4)}`;
    }).join(' ');
  return (
    <g className="burst">
      <polygon points={ring(0.045, 0.062)} />
      <polygon points={ring(0.03, 0.04)} className="in" />
    </g>
  );
}

// ================================================================ Figuras de la Academia: alzado, planta y perfil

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

/** Distancia (cm) de una opción del informe. */
const cmOf = (id: string) => (id === 'contact' ? 0 : id === 'distant' ? 300 : Number(id.slice(1)));

export function GunshotExam({ task, solved, onSubmit }: { task: GunshotTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, lang } = useT();
  const G = s.gsr;
  const X = GUNX[lang];
  const spec = task.range;
  const lay = useMemo(() => rangeLayout(spec), [spec]);
  const manual = spec.calc === 'manual' && !solved;
  const [clean, setClean] = useDraft<boolean>('gauze', solved, !solved);
  const [at, setAt] = useDraft<string>('gunat', solved ? task.answer : task.options[task.options.length - 1].id, !solved);
  const [fired, setFired] = useDraft<string | null>('fired', solved ? task.answer : null, !solved);
  const [flash, setFlash] = useState(0);
  const { busy, shake, send } = useSubmit(onSubmit);

  // Cuánto se parecen: se compara la pólvora que se ve, no la respuesta.
  const like = useMemo(() => {
    if (!fired) return 0;
    const t = rangeLayout({ ...spec, cm: cmOf(fired), seed: spec.seed + 977 });
    if (t.kind === 'contact' || lay.kind === 'contact') return t.kind === lay.kind ? 2 : 0;
    if (!t.diameter || !lay.diameter) return t.diameter === lay.diameter ? 2 : 0;
    const d = Math.abs(t.diameter - lay.diameter);
    return d < 14 ? 2 : d < 42 ? 1 : 0;
  }, [fired, lay, spec]);

  const fire = () => {
    feedback('stamp', [18, 30, 40]);
    setFlash((v) => v + 1);
    setFired(at);
  };

  return (
    <div className={`bpa gsr ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      {!clean && <p className="bug-say">{X.gauze}</p>}
      {!clean && <Gauze lay={lay} spec={spec} label={X.gauze} onDone={() => (feedback('success', 20), setClean(true))} />}

      {clean && (
        <ul className="gsr-found" data-kind={lay.kind}>
          <li className={lay.soot > 0 ? 'yes' : ''}>
            <i className={`swab ${lay.soot > 0 ? 'black' : ''}`} aria-hidden="true" />
            {lay.soot > 0 ? X.sootYes : X.sootNo}
          </li>
          <li className={lay.dots.length ? 'yes' : ''}>
            <i className={`specks ${lay.dots.length ? 'on' : ''}`} aria-hidden="true" />
            {lay.dots.length ? X.dotsYes : X.dotsNo}
          </li>
          {lay.imprint && (
            <li className="yes">
              <i className="muzzle" aria-hidden="true" />
              {X.markYes}
            </li>
          )}
        </ul>
      )}

      {clean && (
        <section className="bug-part">
          <p className="bug-say">{X.test}</p>
          <Halves lay={lay} spec={spec} fired={fired} wound={X.wound} mine={X.mine} />
          {fired && !manual && (
            <p className={`gore-hits ${like === 2 ? 'all' : ''}`} role="status" data-like={like}>
              {X.like[like]}
            </p>
          )}
          <Range spec={spec} ids={task.options.map((o) => o.id)} labels={task.options.map((o) => o.label)} at={at} flash={flash} locked={solved} label={G.distanceQ} onAt={setAt} />
          <p className="gun-at" aria-live="polite">
            <b>{task.options.find((o) => o.id === at)?.label}</b>
          </p>
          {!solved && (
            <>
              <button type="button" className={`btn btn-block ${fired === at ? 'btn-ghost' : 'btn-primary'}`} data-act="fire" onClick={fire}>
                💥 {X.fire}
              </button>
              <button type="button" className={`btn btn-block ${fired === at ? 'btn-primary' : 'btn-ghost'}`} data-act="check" disabled={busy || !fired || fired !== at} onClick={() => fired && send(fired)}>
                ✍️ {X.submit}
              </button>
            </>
          )}
          <p className="muted small">{task.caveat ?? G.caveat}</p>
        </section>
      )}
    </div>
  );
}

/** La herida como llegó y una gasa que se frota con el dedo: el hollín se va y ensucia la gasa; los puntitos, no. */
function Gauze({ lay, spec, label, onDone }: { lay: RangeLayout; spec: RangeSpec; label: string; onDone: () => void }) {
  const { W, H } = photoBox(lay);
  const svg = useRef<SVGSVGElement>(null);
  const [pos, setPos] = useState({ x: W * 0.3, y: H * 0.24 });
  const [rub, setRub] = useState(0);
  const drag = useRef<{ dx: number; dy: number } | null>(null);
  const end = useRef(false);
  // Lo que hay que frotar por encima de la herida (mm)
  const need = W * 2.4;
  const done = Math.min(1, rub / need);
  useEffect(() => {
    if (done < 1 || end.current) return;
    end.current = true;
    const t = setTimeout(onDone, 500);
    return () => clearTimeout(t);
  }, [done >= 1]); // eslint-disable-line react-hooks/exhaustive-deps
  const go = (x: number, y: number) => {
    const n = { x: clamp(x, -W / 2, W / 2), y: clamp(y, -H / 2, H / 2) };
    const d = Math.hypot(n.x - pos.x, n.y - pos.y);
    if (Math.hypot((n.x + pos.x) / 2, (n.y + pos.y) / 2) < W * 0.32) setRub((v) => v + d);
    setPos(n);
  };
  const r = W * 0.15;
  const rnd = seeded(spec.seed + 5);
  const cloth = Array.from({ length: 18 }, (_, i) => {
    const a = (i / 18) * Math.PI * 2;
    const q = r * (0.9 + rnd() * 0.22);
    return `${(Math.cos(a) * q).toFixed(1)},${(Math.sin(a) * q * 0.86).toFixed(1)}`;
  }).join(' ');
  return (
    <svg
      ref={svg}
      className="wound-photo gauze-photo"
      viewBox={`${-W / 2} ${-H / 2} ${W} ${H}`}
      style={{ ['--k' as any]: W / 100 }}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(done * 100)}
      data-wipe={done.toFixed(2)}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        const p = svgPoint(svg.current!, e);
        // Se coge la gasa si se toca; si no, viene al dedo.
        const on = Math.hypot(p.x - pos.x, p.y - pos.y) < r * 1.2;
        drag.current = on ? { dx: pos.x - p.x, dy: pos.y - p.y } : { dx: 0, dy: 0 };
        if (!on) setPos({ x: p.x, y: p.y });
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        const p = svgPoint(svg.current!, e);
        go(p.x + drag.current.dx, p.y + drag.current.dy);
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={(e) => {
        if (!e.key.startsWith('Arrow')) return;
        e.preventDefault();
        go(pos.x > 0 ? -W * 0.14 : W * 0.14, 0);
      }}
    >
      <WoundArt lay={lay} spec={spec} cleaned={false} fade={1 - done} />
      <g transform={`translate(${pos.x} ${pos.y})`} className="gauze">
        <polygon points={cloth} transform={`translate(${r * 0.07} ${r * 0.11})`} className="shadow" />
        <polygon points={cloth} className="cloth" />
        {[-0.6, -0.36, -0.12, 0.12, 0.36, 0.6].map((v) => (
          <path key={v} d={`M${-r * 0.8},${v * r} Q0,${(v + 0.07) * r} ${r * 0.8},${v * r} M${v * r},${-r * 0.7} Q${(v + 0.07) * r},0 ${v * r},${r * 0.7}`} className="weave" />
        ))}
        {lay.soot > 0 && <ellipse rx={r * 0.68} ry={r * 0.52} className="stain" opacity={done * 0.9} />}
      </g>
    </svg>
  );
}

/** Dos medias fotos a la misma escala: la herida y el disparo de prueba. */
function Halves({ lay, spec, fired, wound, mine }: { lay: RangeLayout; spec: RangeSpec; fired: string | null; wound: string; mine: string }) {
  const W = Math.max(84, lay.diameter + 34);
  const H = Math.round(W * 0.74);
  const id = `hv${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  const test = useMemo(() => (fired ? { ...spec, cm: cmOf(fired), seed: spec.seed + 977 } : null), [fired, spec]);
  const tl = useMemo(() => (test ? rangeLayout(test) : null), [test]);
  return (
    <figure className="gun-halves" data-fired={fired ?? ''}>
      <svg className="wound-photo" viewBox={`${-W / 2} ${-H / 2} ${W} ${H}`} style={{ ['--k' as any]: W / 100 }} role="img" aria-label={`${wound} / ${mine}`}>
        <clipPath id={`${id}-l`}>
          <rect x={-W / 2} y={-H / 2} width={W / 2} height={H} />
        </clipPath>
        <clipPath id={`${id}-r`}>
          <rect x="0" y={-H / 2} width={W / 2} height={H} />
        </clipPath>
        <g clipPath={`url(#${id}-l)`}>
          <WoundArt lay={lay} spec={spec} cleaned={false} fade={0.5} box={{ W, H }} />
        </g>
        {test && tl ? (
          <g clipPath={`url(#${id}-r)`} key={fired} className="test-shot">
            <WoundArt lay={tl} spec={test} cleaned={false} fade={0.5} box={{ W, H }} />
          </g>
        ) : (
          <g>
            <rect x="0" y={-H / 2} width={W / 2} height={H} className="empty" />
            <text x={W / 4} y={H * 0.07} className="ask" fontSize={H * 0.24}>
              ?
            </text>
          </g>
        )}
        <line x1="0" x2="0" y1={-H / 2} y2={H / 2} className="cut" strokeWidth={W / 110} />
      </svg>
      <figcaption>
        <span>{wound}</span>
        <span>{mine}</span>
      </figcaption>
    </figure>
  );
}

/** La galería de tiro de lado: el arma corre por el carril y se para en cada distancia. */
function Range({
  spec,
  ids,
  labels,
  at,
  flash,
  locked,
  label,
  onAt,
}: {
  spec: RangeSpec;
  ids: string[];
  labels: string[];
  at: string;
  flash: number;
  locked: boolean;
  label: string;
  onAt: (id: string) => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<number | null>(null);
  const X0 = 34;
  const max = Math.max(...ids.filter((v) => v[0] === 'd' && v !== 'distant').map(cmOf));
  const pos = (id: string) => (id === 'distant' ? 236 : X0 + (cmOf(id) / max) * 142);
  const [free, setFree] = useState<number | null>(null);
  const near = (x: number) => ids.reduce((a, b) => (Math.abs(pos(b) - x) < Math.abs(pos(a) - x) ? b : a));
  const x = free ?? pos(at);
  const i = ids.indexOf(at);
  const go = (id: string) => {
    if (id === at) return;
    feedback('tap', 8);
    onAt(id);
  };
  return (
    <svg
      ref={svg}
      className={`gun-range ${locked ? 'locked' : ''}`}
      viewBox="0 0 360 118"
      role="slider"
      tabIndex={locked ? -1 : 0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={ids.length - 1}
      aria-valuenow={i}
      aria-valuetext={labels[i]}
      data-q="distance"
      data-at={at}
      onPointerDown={(e) => {
        if (locked) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        const p = svgPoint(svg.current!, e);
        // Tocar el carril lleva el arma a esa marca; tocar el arma la coge.
        if (p.y > 78) return go(near(p.x));
        drag.current = p.x - x;
        setFree(x);
      }}
      onPointerMove={(e) => {
        if (drag.current === null) return;
        const v = clamp(svgPoint(svg.current!, e).x - drag.current, X0, 236);
        setFree(v);
        go(near(v));
      }}
      onPointerUp={() => ((drag.current = null), setFree(null))}
      onPointerCancel={() => ((drag.current = null), setFree(null))}
      onKeyDown={(e) => {
        const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
        if (!d || locked) return;
        e.preventDefault();
        go(ids[clamp(i + d, 0, ids.length - 1)]);
      }}
    >
      <rect width="360" height="118" className="back" />
      <rect y="78" width="360" height="40" className="bench" />
      {/* La piel de prueba en su soporte */}
      <path d="M6,84 h30 v6 h-30 z M14,22 h6 v64 h-6 z" className="stand" />
      <rect x="20" y="16" width="14" height="60" rx="4" className="skin" />
      <rect x="31" y="18" width="3" height="56" rx="1.5" className="skin-lit" />
      {/* El carril, con el corte de «lejos» */}
      <path d={`M${X0},88 H214 M228,88 H346`} className="rail" />
      <path d="M212,94 l6,-12 M222,94 l6,-12" className="rail thin" />
      {ids.map((id) => (
        <g key={id} transform={`translate(${pos(id)} 0)`} className={`stop ${id === at ? 'on' : ''}`} data-stop={id}>
          <rect x="-13" y="80" width="26" height="36" fill="transparent" />
          <line y1="82" y2="94" />
          <text y="109">{id === 'contact' ? '0' : id === 'distant' ? '> 1 m' : cmOf(id)}</text>
        </g>
      ))}
      <g transform={`translate(${x} 45)`} className="weapon">
        <Weapon kind={spec.weapon} />
        {flash > 0 && (
          <g key={flash} className="flash">
            <path d="M0,0 L-13,-6 L-9,-1.6 L-22,0 L-9,1.6 L-13,6 Z" />
          </g>
        )}
      </g>
    </svg>
  );
}

/** El arma de lado, apuntando a la izquierda, con la boca del cañón en (0,0). */
function Weapon({ kind }: { kind: RangeSpec['weapon'] }) {
  if (kind === 'revolver')
    return (
      <>
        <path d="M0,-4 H46 L52,-8 H78 L84,-2 L82,8 L92,30 L78,35 L68,14 H52 L46,8 H30 V4 H0 Z" className="steel" />
        <path d="M80,6 L92,30 L78,35 L69,14 Z" className="grip" />
        <rect x="46" y="-6" width="22" height="16" rx="4" className="drum" />
        <path d="M48,-1 H66 M48,5 H66 M2,-4 V-8 H7 L10,-4 M50,14 C50,26 66,26 66,14" className="line" />
        <path d="M0,-2 H44" className="shine" />
      </>
    );
  if (kind === 'rifle')
    return (
      <>
        <path d="M0,-2.5 H58 V-5 H102 V8 H40 V2.5 H0 Z" className="steel" />
        <path d="M34,1 H70 V8 H34 Z M100,-3 L124,2 V20 L112,16 L96,8 Z" className="grip" />
        <path d="M70,8 h12 v14 h-9 z" className="drum" />
        <path d="M4,-2.5 V-7 M62,-5 V-9 H82 V-5 M84,8 C84,18 96,18 95,8" className="line" />
        <path d="M0,-1 H56" className="shine" />
      </>
    );
  return (
    <>
      <path d="M0,-6 H74 V8 L82,36 H64 L58,14 H36 V8 H0 Z" className="steel" />
      <path d="M57,9 H74 L82,36 H64 Z" className="grip" />
      <path d="M0,1 H74 M58,-5 V0 M62,-5 V0 M66,-5 V0 M70,-5 V0 M40,10 C40,22 58,22 56,10" className="line" />
      <path d="M2,-4 H54" className="shine" />
    </>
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
function WoundArt({ lay, spec, cleaned, fade = 1, box }: { lay: RangeLayout; spec: RangeSpec; cleaned: boolean; fade?: number; box?: { W: number; H: number } }) {
  const { W, H } = box ?? photoBox(lay);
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
      {!cleaned && lay.soot > 0 && <circle cx={0.6} cy={-0.4} r={lay.soot} fill={`url(#${gid})`} className="soot" opacity={fade} filter={`url(#${fid}-ragged)`} />}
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
