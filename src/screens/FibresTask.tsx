// Pelos y fibras (fases 33 y 71), sin chuletas ni listas:
//  1. La cinta: se pasa por la manga y los pelos se le quedan pegados.
//  2. El microscopio: cada resto se arrastra bajo la lente hasta verle la raíz. La médula en escalera es de animal, el
//     hilo no tiene raíz y el pelo arrancado trae piel pegada. En manual se reparten a mano en cuatro bandejas.
//  3. Los mechones: el pelo arrancado, partido por la mitad con cada muestra, hasta que las dos mitades son iguales.
import { useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { FABRIC_INK, HAIR_INK, pulledTrace } from '../game/fibres';
import { FIBRE_TEXT } from '../game/fibresText';
import type { FabricId, FibreTask, FibreTrace, HairColour } from '../game/types';
import { useT } from '../i18n';
import { FIBX, type FibreTray } from '../i18n/fibx';
import { useDraft } from '../lib/draft';
import { svgPoint } from '../lib/svgPoint';
import { feedback, toast } from '../ui/Kit';
import { useSubmit } from './BallisticsTask';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const good = () => feedback('success', 15);
const bad = (msg: string) => (feedback('error', [60, 30, 60]), toast(msg, 'bad'));

const TRAYS: FibreTray[] = ['victim', 'animal', 'cloth', 'other'];
const trayOf = (t: FibreTrace): FibreTray => (t.kind === 'fibre' ? 'cloth' : t.kind === 'animal' ? 'animal' : t.from === 'victim' ? 'victim' : 'other');
const inkOf = (t: FibreTrace) => (t.kind === 'fibre' ? FABRIC_INK[t.fabric ?? 'cotton'] : HAIR_INK[t.colour ?? 'brown']);

export function FibreLab({ task, solved, onSubmit }: { task: FibreTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { f, lang } = useT();
  const X = FIBX[lang];
  const L = FIBRE_TEXT[lang];
  const d = task.fibres;
  const manual = d.calc === 'manual' && !solved;
  const ids = useMemo(() => d.traces.map((t) => t.id), [d]);
  const pulled = pulledTrace(d)!;

  const [got, setGot] = useDraft<string[]>('ftape', solved ? ids : [], !solved);
  const [cur, setCur] = useDraft<string | null>('fzoom', solved ? pulled.id : null, !solved);
  const [seen, setSeen] = useDraft<string[]>('fseen', solved ? ids : [], !solved);
  const [placed, setPlaced] = useDraft<string[]>('fplaced', solved ? ids : [], !solved);
  const [torn, setTorn] = useDraft<boolean>('ftorn', solved, !solved);
  const [pick, setPick] = useDraft<string | null>('fpick', solved ? task.answer : null, !solved);
  const { busy, shake, send } = useSubmit(onSubmit);

  const lifted = got.length === ids.length;
  const sorted = placed.length === ids.length;
  const strangers = d.traces.filter((t) => trayOf(t) === 'other');
  const found = sorted && (torn || strangers.length === 1);
  const t = d.traces.find((x) => x.id === cur) ?? null;
  const num = (x: FibreTrace) => d.traces.indexOf(x) + 1;
  const place = (x: FibreTrace) => (good(), setPlaced((p) => (p.includes(x.id) ? p : [...p, x.id])));

  const rooted = (x: FibreTrace) => {
    if (seen.includes(x.id)) return;
    feedback('tap', 12);
    setSeen((p) => [...p, x.id]);
    if (!manual) setTimeout(() => place(x), 700);
  };
  const drop = (tray: FibreTray) => {
    if (!t || placed.includes(t.id)) return;
    const right = trayOf(t);
    if (tray === right) return place(t);
    if (right === 'cloth') return bad(X.why.fibre);
    if (right === 'animal') return bad(X.why.animal);
    if (tray === 'animal' || tray === 'cloth') return bad(X.why.human);
    bad(right === 'victim' ? X.why.victim : t.from === 'culprit' ? X.why.pulled : X.why.other);
  };
  const saw = t && (t.kind === 'fibre' ? X.saw.fibre : t.kind === 'animal' ? X.saw.animal : t.root === 'pulled' ? X.saw.pulled : X.saw.shed);
  const colour = pick ? (pick.slice(2) as HairColour) : null;
  const same = colour === d.hair;

  return (
    <div className={`bpa fibres ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>

      {!lifted && (
        <section>
          <p className="fbx-do">
            {X.tape} <b data-got={got.length}>{f(X.got, { n: got.length, t: ids.length })}</b>
          </p>
          <Sleeve fabric={d.fabric} traces={d.traces} got={got} label={X.tape} onGot={(id) => setGot((g) => (g.includes(id) ? g : [...g, id]))} />
        </section>
      )}

      {lifted && !found && (
        <section>
          <p className="fbx-do">{sorted ? X.pulledQ : manual ? X.scopeManual : X.scopeAuto}</p>
          <Slide traces={sorted ? strangers : d.traces} cur={cur} placed={sorted ? [] : placed} num={num} name={(x) => f(X.trace, { n: num(x) })} onPick={(x) => (feedback('tap', 8), setCur(x.id))} />
          {t && <Scope key={t.id} t={t} open={seen.includes(t.id)} root={X.root} end={X.end} label={f(X.trace, { n: num(t) })} onRoot={() => rooted(t)} />}
          {t && !manual && !sorted && seen.includes(t.id) && (
            <p className="fbx-saw" role="status" data-saw={t.id}>
              {saw}
            </p>
          )}
          {!sorted ? (
            <div className="fbx-trays">
              {TRAYS.map((k) => (
                <button key={k} type="button" data-tray={k} disabled={!manual || !t || placed.includes(t.id)} onClick={() => drop(k)}>
                  <TrayArt k={k} hair={d.victimHair} fabric={d.fabric} />
                  <b>{X.trays[k]}</b>
                  <span className="fbx-in" aria-hidden="true">
                    {d.traces
                      .filter((x) => placed.includes(x.id) && trayOf(x) === k)
                      .map((x) => (
                        <i key={x.id} style={{ background: inkOf(x) }} />
                      ))}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <button
              className="btn btn-primary btn-block"
              data-act="torn"
              disabled={!t || trayOf(t) !== 'other'}
              onClick={() => (t === pulled ? (good(), setTorn(true)) : bad(X.shed))}
            >
              ✋ {t && trayOf(t) === 'other' ? f(X.trace, { n: num(t) }) : '…'}
            </button>
          )}
        </section>
      )}

      {found && (
        <section>
          <p className="fbx-do">
            <b>{task.question}</b> {!solved && X.lock}
          </p>
          <Match t={pulled} colour={colour} left={X.hair} right={X.sample} />
          <p className={`fbx-saw ${same ? 'ok' : ''}`} role="status" data-same={colour ? (same ? 1 : 0) : ''}>
            {!colour || manual ? '\u00a0' : same ? X.same : X.diff}
          </p>
          <div className="fbx-locks" data-q="hair" role="radiogroup" aria-label={task.question}>
            {task.options.map((o) => (
              <button key={o.id} type="button" role="radio" aria-checked={pick === o.id} data-opt={o.id} disabled={solved} onClick={() => (feedback('tap', 8), setPick(o.id))}>
                <LockArt c={o.id.slice(2) as HairColour} />
                {L.option(o.id.slice(2) as HairColour)}
              </button>
            ))}
          </div>
          {!solved && (
            <button className="btn btn-primary btn-block" data-act="check" disabled={busy || !pick} onClick={() => pick && send(pick)}>
              ✍️ {X.submit}
            </button>
          )}
        </section>
      )}
    </div>
  );
}

// ================================================================ 1. La manga y la cinta

const SW = 320;
const SH = 214;
/** Sitio de cada resto sobre la manga. */
const spot = (t: FibreTrace) => ({ x: 18 + (t.x / 100) * 256, y: 26 + (t.y / 100) * 162 });
const TAPE = { w: 96, h: 50 };

function Sleeve({ fabric, traces, got, label, onGot }: { fabric: FabricId; traces: FibreTrace[]; got: string[]; label: string; onGot: (id: string) => void }) {
  const id = `fb${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const svg = useRef<SVGSVGElement>(null);
  const [pos, setPos] = useState({ x: SW * 0.5, y: SH - 34 });
  const [off, setOff] = useState<Record<string, { x: number; y: number }>>({});
  const [press, setPress] = useState(false);
  const grab = useRef({ dx: 0, dy: 0 });
  const live = useRef(got);
  live.current = got;

  const go = (x: number, y: number) => {
    const p = { x: clamp(x, 30, SW - 30), y: clamp(y, 18, SH - 18) };
    setPos(p);
    for (const t of traces) {
      if (live.current.includes(t.id)) continue;
      const s = spot(t);
      if (Math.abs(s.x - p.x) > TAPE.w / 2 - 8 || Math.abs(s.y - p.y) > TAPE.h / 2 - 4) continue;
      live.current = [...live.current, t.id];
      setOff((o) => ({ ...o, [t.id]: { x: s.x - p.x, y: s.y - p.y } }));
      feedback(live.current.length === traces.length ? 'success' : 'tap', 14);
      // El último se ve un momento pegado en la cinta antes de pasar al microscopio
      if (live.current.length === traces.length) setTimeout(() => onGot(t.id), 650);
      else onGot(t.id);
    }
  };
  const ink = FABRIC_INK[fabric];
  const sleeve = `M-6 24 C 60 18, 150 22, 246 34 L 250 178 C 150 194, 60 196, -6 190 Z`;
  return (
    <svg
      ref={svg}
      className={`fbx-sleeve ${press ? 'press' : ''}`}
      viewBox={`0 0 ${SW} ${SH}`}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={traces.length}
      aria-valuenow={got.length}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        const p = svgPoint(svg.current!, e);
        const on = Math.abs(p.x - pos.x) < TAPE.w / 2 && Math.abs(p.y - pos.y) < TAPE.h / 2 + 12;
        grab.current = on ? { dx: pos.x - p.x, dy: pos.y - p.y } : { dx: 0, dy: -14 };
        setPress(true);
        go(p.x + grab.current.dx, p.y + grab.current.dy);
      }}
      onPointerMove={(e) => {
        if (!press) return;
        const p = svgPoint(svg.current!, e);
        go(p.x + grab.current.dx, p.y + grab.current.dy);
      }}
      onPointerUp={() => setPress(false)}
      onPointerCancel={() => setPress(false)}
      onKeyDown={(e) => {
        if (!e.key.startsWith('Arrow') && e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        const next = traces.find((t) => !live.current.includes(t.id));
        if (next) go(spot(next).x, spot(next).y);
      }}
    >
      <defs>
        <Weave id={`${id}w`} fabric={fabric} />
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".22" />
          <stop offset=".3" stopColor="#fff" stopOpacity="0" />
          <stop offset=".7" stopColor="#000" stopOpacity=".08" />
          <stop offset="1" stopColor="#000" stopOpacity=".55" />
        </linearGradient>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fffdf2" stopOpacity=".62" />
          <stop offset=".45" stopColor="#f3ecd4" stopOpacity=".34" />
          <stop offset=".55" stopColor="#fff" stopOpacity=".6" />
          <stop offset="1" stopColor="#efe6ca" stopOpacity=".4" />
        </linearGradient>
        <clipPath id={`${id}c`}>
          <path d={sleeve} />
        </clipPath>
      </defs>
      {/* Papel de la mesa de pruebas, con su regla */}
      <rect width={SW} height={SH} fill="#b99f74" />
      {Array.from({ length: 30 }, (_, i) => (
        <path key={i} d={`M${(i * 67) % SW} ${(i * 41) % SH} l${8 + (i % 5) * 4} ${(i % 3) - 1}`} stroke={i % 2 ? '#a88c61' : '#cbb48c'} strokeWidth=".7" />
      ))}
      <path d={sleeve} transform="translate(3 6)" fill="#0005" />
      <path d={sleeve} fill={`url(#${id}w)`} />
      <g clipPath={`url(#${id}c)`}>
        {/* Arrugas */}
        {[
          ['M40 14 C 62 60, 52 120, 74 200', 16],
          ['M118 14 C 104 70, 130 130, 116 200', 20],
          ['M186 14 C 204 60, 190 140, 206 200', 14],
        ].map(([p, w], i) => (
          <g key={i} fill="none">
            <path d={p as string} stroke="#0004" strokeWidth={w as number} opacity=".55" />
            <path d={p as string} transform="translate(9 0)" stroke="#fff" strokeWidth={(w as number) / 2} opacity=".1" />
          </g>
        ))}
        <path d={sleeve} fill={`url(#${id}s)`} />
        <path d="M-6 182 C 60 188, 150 186, 250 170" stroke="#fff8" strokeWidth=".9" strokeDasharray="4 3" fill="none" />
      </g>
      {/* El puño, con sus botones */}
      <path d="M246 30 L 300 36 Q 306 37 306 43 L 306 170 Q 306 176 300 177 L 250 183 Z" fill={ink} />
      <path d="M246 30 L 300 36 Q 306 37 306 43 L 306 170 Q 306 176 300 177 L 250 183 Z" fill={`url(#${id}s)`} stroke="#0006" strokeWidth="1" />
      <path d="M252 37 L 299 42 L 299 171 L 255 176 Z" fill="none" stroke="#fff7" strokeWidth=".9" strokeDasharray="4 3" />
      {[146, 122].map((y) => (
        <g key={y} transform={`translate(287 ${y})`}>
          <circle r="6.4" cx="1" cy="1.6" fill="#0006" />
          <circle r="6.4" fill="#e9dfc6" stroke="#8f8364" strokeWidth=".8" />
          <circle r="4.2" fill="none" stroke="#b5a988" strokeWidth=".8" />
          <path d="M-1.4 -1.4 L1.4 1.4 M1.4 -1.4 L-1.4 1.4" stroke="#5e543c" strokeWidth="1" />
        </g>
      ))}
      {traces
        .filter((t) => !off[t.id] && !got.includes(t.id))
        .map((t) => (
          <Stray key={t.id} t={t} x={spot(t).x} y={spot(t).y} glint />
        ))}
      {/* La cinta, con lo que se lleva */}
      <g className="fbx-tape" data-tape="" transform={`translate(${pos.x} ${pos.y})`}>
        <path d={tapePath(TAPE.w, TAPE.h)} transform="translate(2 5)" fill="#0006" className="sh" />
        <path d={tapePath(TAPE.w, TAPE.h)} fill={`url(#${id}t)`} stroke="#fff" strokeOpacity=".75" strokeWidth=".9" />
        {traces
          .filter((t) => off[t.id] || got.includes(t.id))
          .map((t, i) => (
            <Stray key={t.id} t={t} x={off[t.id]?.x ?? -30 + (i % 4) * 20} y={off[t.id]?.y ?? (i % 2 ? 10 : -10)} />
          ))}
        <path d="M-30 -17 L 10 -17" stroke="#fff" strokeOpacity=".7" strokeWidth="2.4" strokeLinecap="round" />
      </g>
    </svg>
  );
}

const tapePath = (w: number, h: number) => {
  const n = 7;
  const side = (x: number, dir: 1 | -1) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const k = dir > 0 ? i : n - i;
      return `L${(x + (i % 2 ? 2.6 : -0.6) * dir).toFixed(1)} ${(-h / 2 + (k / n) * h).toFixed(1)}`;
    }).join(' ');
  return `M${-w / 2} ${-h / 2} ${side(w / 2, 1)} ${side(-w / 2, -1)} Z`;
};

function Weave({ id, fabric }: { id: string; fabric: FabricId }) {
  const ink = FABRIC_INK[fabric];
  return (
    <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform={fabric === 'wool' ? '' : 'rotate(8)'}>
      <rect width="6" height="6" fill={ink} />
      {fabric === 'wool' && <path d="M0 1 L1.5 4.5 L3 1 L4.5 4.5 L6 1" stroke="#0005" strokeWidth="1" fill="none" />}
      {fabric === 'wool' && <path d="M0 -0.4 L1.5 3.1 L3 -0.4 L4.5 3.1 L6 -0.4" stroke="#fff2" strokeWidth=".6" fill="none" />}
      {fabric === 'cotton' && <path d="M-1 7 L7 -1 M2 7 L7 2 M-1 4 L4 -1" stroke="#fff3" strokeWidth=".8" />}
      {fabric === 'silk' && <path d="M0 3 H6" stroke="#fff4" strokeWidth=".7" />}
      {fabric === 'poly' && <path d="M0 0 H6 M0 3 H6 M0 0 V6 M3 0 V6" stroke="#0003" strokeWidth=".5" />}
    </pattern>
  );
}

/** Un pelo o un hilo suelto, visto a simple vista. */
function Stray({ t, x, y, glint = false }: { t: FibreTrace; x: number; y: number; glint?: boolean }) {
  const p = t.kind === 'fibre' ? 'M-13 2 C -8 -7, 0 8, 4 -2 S 12 -4, 14 3' : t.kind === 'animal' ? 'M-13 1 C -6 -4, 6 -4, 13 2' : 'M-22 3 C -10 -8, 6 8, 22 -4';
  const w = t.kind === 'animal' ? 1.5 : 1.15;
  return (
    <g transform={`translate(${x} ${y}) rotate(${t.angle})`} data-stray={glint ? t.id : undefined} data-stuck={glint ? undefined : t.id} fill="none" strokeLinecap="round" className="fbx-stray">
      <path d={p} transform="translate(.6 1.4)" stroke="#0007" strokeWidth={w} />
      <path d={p} stroke={inkOf(t)} strokeWidth={w + 0.3} />
      <path d={p} transform="translate(0 -.5)" stroke="#fff" strokeWidth=".45" opacity={glint ? 0.75 : 0.35} />
    </g>
  );
}

// ================================================================ 2. El portaobjetos y el microscopio

/** La cinta sobre el cristal, con los restos en fila. */
function Slide({ traces, cur, placed, num, name, onPick }: { traces: FibreTrace[]; cur: string | null; placed: string[]; num: (t: FibreTrace) => number; name: (t: FibreTrace) => string; onPick: (t: FibreTrace) => void }) {
  return (
    <div className="fbx-slide" style={{ gridTemplateColumns: `repeat(${traces.length}, minmax(0, 1fr))` }}>
      {traces.map((t) => (
        <button key={t.id} type="button" data-trace={t.id} data-done={placed.includes(t.id) ? 1 : 0} aria-pressed={cur === t.id} aria-label={name(t)} onClick={() => onPick(t)}>
          <svg viewBox="-20 -20 40 40" aria-hidden="true">
            <g transform="scale(.8)">
              <Stray t={{ ...t, angle: clamp(t.angle, -35, 35) + 60 }} x={0} y={0} />
            </g>
          </svg>
          <span>{placed.includes(t.id) ? '✓' : num(t)}</span>
        </button>
      ))}
    </div>
  );
}

const VW = 300;
const VH = 190;
const LONG = 620;
const FROM = 300;
const TO = -96;
const wave = (x: number) => VH / 2 + Math.sin(x / 95) * 9;
const along = (a: number, b: number, dy = 0, step = 10) => {
  let p = '';
  for (let x = a; x <= b; x += step) p += `${p ? 'L' : 'M'}${x} ${(wave(x) + dy).toFixed(1)}`;
  return p;
};

/** Bajo la lente: se arrastra el pelo de lado a lado, de la caña a la raíz. */
function Scope({ t, open, root, end, label, onRoot }: { t: FibreTrace; open: boolean; root: string; end: string; label: string; onRoot: () => void }) {
  const [x0, setX0] = useState(open ? TO : FROM);
  const live = useRef(x0);
  const drag = useRef<{ x: number; at: number } | null>(null);
  const told = useRef(open);
  const go = (x: number) => {
    live.current = clamp(x, TO, FROM);
    setX0(live.current);
    if (!told.current && live.current < -40) {
      told.current = true;
      onRoot();
    }
  };
  const seen = x0 < -40;
  return (
    <svg
      className="fbx-scope"
      viewBox={`0 0 ${VW} ${VH}`}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(((FROM - x0) / (FROM - TO)) * 100)}
      data-zoom={t.id}
      data-kind={t.kind}
      data-root={t.root ?? ''}
      data-seen={seen ? 1 : 0}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, at: live.current };
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        const k = (VW / e.currentTarget.getBoundingClientRect().width) * 1.7;
        go(drag.current.at - (e.clientX - drag.current.x) * k);
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={(e: KeyboardEvent) => {
        const k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!k) return;
        e.preventDefault();
        go(live.current - k * 60);
      }}
    >
      <Field>
        <g transform={`translate(${-x0} 0)`}>
          <Dust seed={t.id.length * 7 + t.x} />
          <Strand t={t} />
        </g>
      </Field>
      {!seen && (
        <g className="fbx-way" transform={`translate(14 ${VH - 18})`}>
          <path d="M8 -5 L0 0 L8 5 M0 0 H22" />
          <text x="28" y="4.5">
            {t.kind === 'fibre' ? end : root}
          </text>
        </g>
      )}
      <g transform={`translate(${VW - 66} ${VH - 16})`} className="fbx-bar">
        <path d="M0 -4 V0 H50 V-4" />
        <text x="25" y="-6">
          0,1 mm
        </text>
      </g>
    </svg>
  );
}

/** El campo claro del microscopio, con la viñeta de la lente. */
function Field({ children }: { children: ReactNode }) {
  const id = `ff${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <>
      <defs>
        <radialGradient id={id} cx="48%" cy="44%" r="70%">
          <stop offset="0" stopColor="#fdf9ee" />
          <stop offset=".6" stopColor="#f0e6cf" />
          <stop offset="1" stopColor="#b7a47c" />
        </radialGradient>
        <radialGradient id={`${id}v`} cx="50%" cy="50%" r="66%">
          <stop offset=".72" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#1a1204" stopOpacity=".75" />
        </radialGradient>
      </defs>
      <rect width={VW} height={VH} fill={`url(#${id})`} />
      {children}
      <rect width={VW} height={VH} fill={`url(#${id}v)`} pointerEvents="none" />
    </>
  );
}

/** Motas y burbujas desenfocadas del preparado. */
function Dust({ seed }: { seed: number }) {
  return (
    <g>
      {Array.from({ length: 16 }, (_, i) => {
        const x = -90 + ((i * 97 + seed * 31) % (LONG + 90));
        const y = 12 + ((i * 61 + seed * 17) % (VH - 24));
        const r = 1.5 + ((i * 7) % 5);
        return i % 4 ? <circle key={i} cx={x} cy={y} r={r / 2} fill="#7a6740" opacity=".22" /> : <circle key={i} cx={x} cy={y} r={r + 3} fill="#fff" fillOpacity=".25" stroke="#8b7850" strokeOpacity=".35" strokeWidth="1.2" />;
      })}
    </g>
  );
}

/** El pelo o el hilo entero, muy ampliado: la raíz en x = 0 y la caña hacia la derecha. */
function Strand({ t }: { t: FibreTrace }) {
  if (t.kind === 'fibre') return <Thread fabric={t.fabric ?? 'cotton'} />;
  const animal = t.kind === 'animal';
  const pulled = t.root === 'pulled';
  const w = animal ? 46 : 36;
  const y0 = wave(0);
  const from = pulled ? 26 : 10;
  const ink = HAIR_INK[t.colour ?? 'brown'];
  return (
    <g fill="none">
      <Shaft a={from} b={LONG} w={w} ink={ink} animal={animal} grey={t.colour === 'grey'} />
      {pulled ? <Pulled ink={ink} w={w} y={y0} /> : <Club ink={ink} w={w} y={y0} animal={animal} />}
    </g>
  );
}

function Shaft({ a, b, w, ink, animal, grey }: { a: number; b: number; w: number; ink: string; animal: boolean; grey: boolean }) {
  const core = along(a, b);
  const scales = Array.from({ length: Math.floor((b - a) / (animal ? 13 : 9)) }, (_, i) => a + 6 + i * (animal ? 13 : 9) + ((i * 5) % 4));
  return (
    <>
      <path d={core} stroke="#0006" strokeWidth={w + 2.4} />
      <path d={core} stroke={ink} strokeWidth={w} opacity={grey ? 0.75 : 0.97} />
      {/* El volumen: borde oscuro, centro con luz */}
      {[0.72, 0.5, 0.28].map((k) => (
        <path key={k} d={along(a, b, -w * 0.05)} stroke="#fff" strokeWidth={w * k} opacity=".08" />
      ))}
      {/* Vetas del pigmento */}
      {!grey &&
        [-0.36, -0.24, -0.12, 0.05, 0.17, 0.29, 0.38].map((k, i) => (
          <path key={k} d={along(a, b, w * k)} stroke="#000" strokeWidth={0.8 + (i % 3) * 0.5} strokeDasharray={`${14 + i * 7} ${5 + ((i * 3) % 7)} ${6 + i * 2} ${9 - i}`} opacity=".3" />
        ))}
      {/* Escamas de la cutícula */}
      <g stroke="#fff" strokeWidth=".9" opacity={animal ? 0.32 : 0.26}>
        {scales.map((x, i) => {
          const y = wave(x);
          return <path key={i} d={`M${x} ${(y - w / 2).toFixed(1)} q ${animal ? 9 : 6} ${w * 0.25} ${(i % 3) - 1} ${w * 0.5} t ${2 - (i % 4)} ${w * 0.48}`} />;
        })}
      </g>
      {/* La médula: en escalera en los animales; un hilo partido en las personas */}
      {animal ? (
        <>
          <path d={along(a + 14, b)} stroke="#140d07" strokeWidth={w * 0.56} opacity=".8" />
          <path d={along(a + 17, b)} stroke="#f6e9cb" strokeWidth={w * 0.44} strokeDasharray="6 5" opacity=".88" />
        </>
      ) : (
        !grey && <path d={along(a + 26, b)} stroke="#120b05" strokeWidth="3.4" strokeDasharray="34 16 18 26 9 12" opacity=".5" strokeLinecap="round" />
      )}
      <path d={along(a, b, -w * 0.3)} stroke="#fff" strokeWidth={w * 0.09} opacity=".34" />
    </>
  );
}

/** Raíz de un pelo arrancado: estirada, retorcida y con su vaina de piel. */
function Pulled({ ink, w, y }: { ink: string; w: number; y: number }) {
  const h = w / 2;
  return (
    <g>
      <path
        d={`M46 ${y - h - 3} C 14 ${y - h - 13}, -14 ${y - h - 9}, -36 ${y - 19} C -58 ${y - 25}, -78 ${y - 8}, -74 ${y + 7} C -71 ${y + 22}, -50 ${y + 17}, -36 ${y + 24} C -12 ${y + h + 13}, 16 ${y + h + 9}, 46 ${y + h + 3} L 39 ${y + h * 0.5} L 47 ${y + 2} L 40 ${y - h * 0.5} Z`}
        fill="#f0cdb4"
        stroke="#a9745a"
        strokeWidth="1.6"
        opacity=".94"
      />
      <path d={`M-66 ${y - 2} C -40 ${y - 12}, -20 ${y - 18}, 24 ${y - h - 3} M-64 ${y + 11} C -40 ${y + 10}, -16 ${y + 22}, 24 ${y + h + 4}`} stroke="#c98f76" strokeWidth="1.5" opacity=".8" />
      <path d={`M-74 ${y + 7} q -12 5 -17 -2 M-71 ${y - 7} q -12 -6 -16 2 M-60 ${y + 17} q -10 11 -19 9`} stroke="#c0836b" strokeWidth="2.4" strokeLinecap="round" />
      {Array.from({ length: 22 }, (_, i) => (
        <circle key={i} cx={-62 + ((i * 23) % 96)} cy={y - 15 + ((i * 17) % 31)} r={1 + (i % 3) * 0.6} fill="#b06a55" opacity=".45" />
      ))}
      <path d={`M45 ${y - h + 1} C 14 ${y - h + 3}, -10 ${y - 9}, -34 ${y - 7} C -46 ${y - 5}, -52 ${y + 3}, -44 ${y + 7} C -28 ${y + 9}, -12 ${y + 12}, 6 ${y + h - 4} L 45 ${y + h + 1}`} fill={ink} stroke="#0005" strokeWidth="1" />
      <path d={`M36 ${y - h * 0.4} C 8 ${y - 7}, -14 ${y - 3}, -40 ${y}`} stroke="#fff" strokeWidth="2.4" opacity=".3" />
    </g>
  );
}

/** Raíz de un pelo que se cayó solo: seca y redonda. */
function Club({ ink, w, y, animal }: { ink: string; w: number; y: number; animal: boolean }) {
  const rx = animal ? 24 : 27;
  const ry = w * (animal ? 0.52 : 0.72);
  return (
    <g>
      <path d={`M30 ${y - w / 2} C 16 ${y - w / 2}, 14 ${y - ry}, ${-4} ${y - ry} C ${-rx - 8} ${y - ry}, ${-rx - 8} ${y + ry}, ${-4} ${y + ry} C 14 ${y + ry}, 16 ${y + w / 2}, 30 ${y + w / 2}`} fill={ink} stroke="#0006" strokeWidth="1.6" />
      <ellipse cx="-6" cy={y} rx={rx * 0.74} ry={ry * 0.72} fill="#fff" opacity=".22" />
      <ellipse cx="-10" cy={y - ry * 0.3} rx={rx * 0.42} ry={ry * 0.26} fill="#fff" opacity=".3" />
    </g>
  );
}

function Thread({ fabric }: { fabric: FabricId }) {
  const ink = FABRIC_INK[fabric];
  const w = fabric === 'silk' ? 24 : 32;
  const y0 = wave(0);
  const cut = [-0.42, -0.2, 0.02, 0.2, 0.4].map((k, i) => <path key={k} d={`M2 ${y0 + w * k} l ${-8 - ((i * 7) % 12)} ${(k * 16).toFixed(1)}`} stroke={ink} strokeWidth="4" strokeLinecap="round" />);
  if (fabric === 'cotton') {
    const n = Math.floor(LONG / 44);
    return (
      <g fill="none">
        {cut}
        {Array.from({ length: n }, (_, i) => {
          const x = i * 44;
          const y = wave(x + 22);
          return (
            <g key={i}>
              <path d={`M${x} ${wave(x) - 9} C ${x + 14} ${y - 22}, ${x + 30} ${y - 22}, ${x + 46} ${wave(x + 44) - 9} L ${x + 46} ${wave(x + 44) + 9} C ${x + 30} ${y + 22}, ${x + 14} ${y + 22}, ${x} ${wave(x) + 9} Z`} fill={ink} stroke="#0004" strokeWidth="1.2" />
              <path d={`M${x + 4} ${y + 12} C ${x + 16} ${y - 2}, ${x + 26} ${y - 14}, ${x + 42} ${y - 12}`} stroke="#fff" strokeWidth="3.6" opacity=".34" />
              <path d={`M${x + 2} ${y + 4} C ${x + 14} ${y - 8}, ${x + 22} ${y - 18}, ${x + 34} ${y - 17}`} stroke="#000" strokeWidth="1.4" opacity=".28" />
            </g>
          );
        })}
      </g>
    );
  }
  return (
    <g fill="none">
      {cut}
      <path d={along(0, LONG)} stroke="#0005" strokeWidth={w + 2} />
      <path d={along(0, LONG)} stroke={ink} strokeWidth={w} />
      <path d={along(0, LONG, -w * 0.2)} stroke="#fff" strokeWidth={w * 0.3} opacity={fabric === 'silk' ? 0.45 : 0.2} />
      {fabric === 'wool' &&
        Array.from({ length: 46 }, (_, i) => {
          const x = 8 + i * 13;
          return <path key={i} d={`M${x} ${wave(x) - w / 2} q 8 ${w / 2} ${(i % 3) - 1} ${w}`} stroke="#0008" strokeWidth="1.3" />;
        })}
      {fabric === 'poly' &&
        Array.from({ length: 90 }, (_, i) => {
          const x = 4 + ((i * 151.7) % (LONG - 8));
          return <circle key={i} cx={x} cy={wave(x) + Math.sin(i * 12.9) * w * 0.4} r={0.8 + (i % 3) * 0.4} fill="#000" opacity=".5" />;
        })}
      {fabric === 'silk' && [-0.3, 0.1, 0.34].map((k) => <path key={k} d={along(0, LONG, w * k)} stroke="#0003" strokeWidth="1" />)}
    </g>
  );
}

/** Lo que hay que buscar en cada bandeja, dibujado. */
function TrayArt({ k, hair, fabric }: { k: FibreTray; hair: HairColour; fabric: FabricId }) {
  if (k === 'other')
    return (
      <svg viewBox="0 0 64 36" aria-hidden="true">
        <path d="M18 36 C 18 25, 46 25, 46 36 Z M32 5 a8.4 8.4 0 1 1 -.01 0 Z" fill="#6c7480" />
        <text x="32" y="18.6" textAnchor="middle" fontSize="13" fontWeight="700" fill="#14171c">
          ?
        </text>
      </svg>
    );
  if (k === 'cloth')
    return (
      <svg viewBox="0 0 64 36" aria-hidden="true">
        <g fill="none" stroke={FABRIC_INK[fabric]} strokeWidth="6">
          <path d="M8 22 C 22 10, 38 32, 58 14" />
          <path d="M8 22 C 22 10, 38 32, 58 14" stroke="#fff" strokeWidth="1.6" opacity=".45" />
          <path d="M8 22 l-5 -3 M8 22 l-6 2 M58 14 l4 -4 M58 14 l5 1" strokeWidth="2" />
        </g>
      </svg>
    );
  const ink = k === 'victim' ? HAIR_INK[hair] : '#8d7a5d';
  return (
    <svg viewBox="0 0 64 36" aria-hidden="true">
      <circle cx="11" cy="18" r={k === 'victim' ? 9 : 7} fill={ink} />
      <path d="M12 18 H64" stroke={ink} strokeWidth="12" />
      {k === 'animal' ? (
        <>
          <path d="M22 18 H64" stroke="#140d07" strokeWidth="7.4" />
          <path d="M24 18 H64" stroke="#f6e9cb" strokeWidth="5.6" strokeDasharray="3 3" />
        </>
      ) : (
        <path d="M14 14.6 H64" stroke="#fff" strokeWidth="1.6" opacity=".45" />
      )}
      <circle cx="9" cy="15" r="3" fill="#fff" opacity=".35" />
    </svg>
  );
}

// ================================================================ 3. Los mechones

/** Medio pelo de la prueba y medio de la muestra: si son del mismo color, parecen uno solo. */
function Match({ t, colour, left, right }: { t: FibreTrace; colour: HairColour | null; left: string; right: string }) {
  const id = `fm${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const shift = `translate(-170 0)`;
  return (
    <svg className="fbx-scope still" viewBox={`0 0 ${VW} ${VH}`} role="img" aria-label={`${left} · ${right}`}>
      <defs>
        <clipPath id={`${id}l`}>
          <rect width={VW / 2} height={VH} />
        </clipPath>
        <clipPath id={`${id}r`}>
          <rect x={VW / 2} width={VW / 2} height={VH} />
        </clipPath>
      </defs>
      <Field>
        <g clipPath={`url(#${id}l)`}>
          <g transform={shift}>
            <Strand t={t} />
          </g>
        </g>
        {colour && (
          <g clipPath={`url(#${id}r)`} key={colour} className="fbx-slidein">
            <g transform={shift}>
              <Strand t={{ ...t, colour }} />
            </g>
          </g>
        )}
      </Field>
      <path d={`M${VW / 2} 0 V${VH}`} stroke="#fff" strokeWidth="2" />
      <g className="fbx-cap">
        <text x={VW / 4} y={VH - 12}>
          {left}
        </text>
        <text x={(VW * 3) / 4} y={VH - 12}>
          {right}
        </text>
      </g>
    </svg>
  );
}

/** Un mechón de muestra, atado con un hilo. */
function LockArt({ c }: { c: HairColour }) {
  const ink = HAIR_INK[c];
  return (
    <svg viewBox="0 0 60 78" aria-hidden="true">
      <g fill="none" strokeLinecap="round">
        <path d="M30 14 C 12 30, 50 44, 32 70" stroke="#0008" strokeWidth="24" transform="translate(1.5 3)" />
        <path d="M30 14 C 12 30, 50 44, 32 70" stroke={ink} strokeWidth="22" />
        {[-9, -6, -3, 0, 3, 6, 9].map((k, i) => (
          <path key={k} d={`M${30 + k * 0.5} 8 C ${12 + k} 30, ${50 + k} 44, ${32 + k * 1.1} ${74 - Math.abs(k)}`} stroke={i % 2 ? '#fff' : '#000'} strokeWidth={i % 2 ? 1.1 : 1.3} opacity={i % 2 ? 0.28 : 0.3} />
        ))}
        <path d="M17 34 C 22 40, 36 42, 41 47" stroke="#fff" strokeWidth="5" opacity=".16" />
        <path d="M21 15 H39" stroke="#b3202e" strokeWidth="5" />
        <path d="M30 15 L20 5 M30 15 L41 6" stroke="#b3202e" strokeWidth="2.6" />
      </g>
    </svg>
  );
}
