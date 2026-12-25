// Fase 77: conseguir el papel antes de leerlo. El archivador (cajón y carpeta), el sobre (con el abrecartas), los
// trozos (se juntan) y el polvo (se limpia con el dedo). Al terminar, `onDone` y debajo queda el documento de siempre.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent, type ReactNode } from 'react';
import type { Doc } from '../game/types';
import { DRAWERS, drawerOf, folderName, foldersIn, type Unwrap as Kind } from '../game/unwrap';
import { useT } from '../i18n';
import { UNWRAP } from '../i18n/unwrap';
import { svgPoint } from '../lib/svgPoint';
import { DocView } from './Doc';
import { feedback } from './Kit';

type P = { doc: Doc; seed: string; people: string[]; onDone: () => void };

export function Unwrap({ kind, ...p }: P & { kind: Kind }) {
  const V = { drawer: Drawer, envelope: Envelope, torn: Torn, dust: Dust }[kind];
  return (
    <div className={`uw uw-${kind}`} data-uw={kind}>
      <V {...p} />
    </div>
  );
}

const enter = (fn: () => void) => (e: KeyboardEvent) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  fn();
};

// ——— El archivador ———

function Drawer({ doc, people, onDone }: P) {
  const { f, lang } = useT();
  const T = UNWRAP[lang];
  const name = folderName(doc.title, people);
  const [open, setOpen] = useState<number | null>(null);
  const [no, setNo] = useState<string | null>(null);
  const [out, setOut] = useState(false);
  useEffect(() => {
    if (!no) return;
    const t = setTimeout(() => setNo(null), 1100);
    return () => clearTimeout(t);
  }, [no]);
  const pull = (d: number) => {
    if (d !== drawerOf(name)) return feedback('tap', 15), setNo(`d${d}`);
    feedback('stamp', 25);
    setOpen(d);
    setNo(null);
  };
  const take = (x: string) => {
    if (out) return;
    if (x !== name) return feedback('tap', 15), setNo(x);
    feedback('clue');
    setOut(true);
    setTimeout(onDone, 850);
  };
  return (
    <>
      <p className="fbx-do" role="status">
        {no ? T.notThis : f(open === null ? T.drawer : T.folder, { name })}
      </p>
      {open === null ? (
        <div className="uw-cabinet">
          {DRAWERS.map((d, i) => (
            <button key={d} type="button" className={no === `d${i}` ? 'no' : ''} data-drawer={i} onClick={() => pull(i)}>
              <b>{d}</b>
              <i aria-hidden />
            </button>
          ))}
        </div>
      ) : (
        <div className={`uw-folders ${out ? 'out' : ''}`}>
          {foldersIn(open, name).map((x, i) => (
            <button key={x} type="button" className={`${x === name ? 'it' : ''} ${no === x ? 'no' : ''}`} style={{ ['--i' as string]: i }} data-folder={x} onClick={() => take(x)}>
              <span>{x}</span>
            </button>
          ))}
          <div className="uw-front" aria-hidden>
            <b>{DRAWERS[open]}</b>
            <i />
          </div>
        </div>
      )}
    </>
  );
}

// ——— El sobre ———

const EDGE = { x0: 34, x1: 366, y: 88 };

function Envelope({ doc, onDone }: P) {
  const { lang } = useT();
  const T = UNWRAP[lang];
  const [cut, setCut] = useState(0);
  const [open, setOpen] = useState(false);
  const held = useRef(false);
  const svg = useRef<SVGSVGElement>(null);
  const go = (v: number) => {
    if (open) return;
    // El corte no salta: avanza lo que avanza el abrecartas.
    const n = Math.max(cut, Math.min(1, v, cut + 0.3));
    if (n === cut) return;
    setCut(n);
    if (n < 0.985) return;
    setCut(1);
    setOpen(true);
    feedback('stamp', [15, 30, 15]);
    setTimeout(onDone, 1250);
  };
  const at = (e: RPointerEvent<SVGSVGElement>) => (svgPoint(svg.current!, e).x - EDGE.x0) / (EDGE.x1 - EDGE.x0);
  const kx = EDGE.x0 + cut * (EDGE.x1 - EDGE.x0);
  return (
    <>
      <p className="fbx-do">{T.envelope}</p>
      <svg
        ref={svg}
        viewBox="0 0 400 330"
        className={`uw-env ${open ? 'open' : ''}`}
        onPointerDown={(e) => {
          e.preventDefault();
          held.current = Math.abs(at(e) - cut) < 0.24;
          if (held.current) svg.current!.setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => held.current && go(at(e))}
        onPointerUp={() => (held.current = false)}
        onPointerCancel={() => (held.current = false)}
      >
        <defs>
          <linearGradient id="uw-kraft" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#d9b982" />
            <stop offset=".55" stopColor="#c9a469" />
            <stop offset="1" stopColor="#b08a50" />
          </linearGradient>
          <linearGradient id="uw-steel" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#f4f8fb" />
            <stop offset=".5" stopColor="#a9b4bd" />
            <stop offset="1" stopColor="#6c7780" />
          </linearGradient>
          <filter id="uw-grain" x="0" y="0" width="1" height="1">
            <feTurbulence type="fractalNoise" baseFrequency=".9 .5" numOctaves="2" seed="4" />
            <feColorMatrix values="0 0 0 0 .35  0 0 0 0 .24  0 0 0 0 .1  0 0 0 .34 -.08" />
            <feComposite in2="SourceGraphic" operator="in" />
          </filter>
        </defs>
        <ellipse cx="200" cy="312" rx="180" ry="12" fill="#000" opacity=".45" />
        {/* La hoja, que sale al abrirlo */}
        <g className="uw-sheet">
          <rect x="52" y="96" width="296" height="196" fill="#f7f1e1" />
          <text x="200" y="128" textAnchor="middle" className="uw-sheet-t">
            {doc.title.length > 30 ? `${doc.title.slice(0, 29)}…` : doc.title}
          </text>
          {[150, 168, 186, 204].map((y, i) => (
            <rect key={y} x="76" y={y} width={[248, 232, 248, 140][i]} height="5" rx="2.5" fill="#1a151055" />
          ))}
        </g>
        <path d={`M30 88 H370 V300 H30 Z`} fill="url(#uw-kraft)" />
        <path d="M30 88 H370 V300 H30 Z" fill="#fff" filter="url(#uw-grain)" />
        <path d="M30 300 L172 184 M370 300 L228 184" stroke="#7c5c2c" strokeWidth="1.6" opacity=".55" fill="none" />
        {/* Sello, matasellos y dirección */}
        <g transform="translate(308 108)">
          <path d="M0 0 h44 v54 h-44 Z" fill="#f2ead6" stroke="#fff" strokeWidth="3" strokeDasharray="4 3" />
          <rect x="5" y="5" width="34" height="44" fill="#7d2b35" />
          <path d="M22 13 l4 9 10 1 -7 7 2 10 -9 -5 -9 5 2 -10 -7 -7 10 -1 Z" fill="#f2d79b" />
        </g>
        <g fill="none" stroke="#1b1b2a" strokeWidth="2" opacity=".6">
          <circle cx="286" cy="140" r="25" />
          <circle cx="286" cy="140" r="17" />
          <path d="M312 128 q9 -6 18 0 t18 0 M312 140 q9 -6 18 0 t18 0 M312 152 q9 -6 18 0 t18 0" />
        </g>
        {[218, 236, 254].map((y, i) => (
          <path key={y} d={`M112 ${y} q22 -7 44 0 t44 0 t${[44, 30, 18][i]} 0`} stroke="#1d2446" strokeWidth="2.6" fill="none" opacity=".75" strokeLinecap="round" />
        ))}
        {/* El borde: cerrado a la derecha del abrecartas, abierto (y con flecos) a la izquierda */}
        <path d={`M${kx} 88 H370 V97 H${kx} Z`} fill="#e3c792" stroke="#8a6733" strokeWidth=".8" />
        {cut > 0 && (
          <path
            d={`M30 90 ${Array.from({ length: Math.round((kx - 30) / 7) }, (_, i) => `L${30 + i * 7} ${i % 2 ? 87 : 92}`).join(' ')} L${kx} 90`}
            stroke="#3a280f"
            strokeWidth="3"
            fill="none"
          />
        )}
        {!open && cut === 0 && <path className="uw-way" d="M92 58 H214 M202 49 L215 58 L202 67" />}
        {!open && (
          <g
            transform={`translate(${kx} ${EDGE.y})`}
            className="uw-knife"
            role="slider"
            tabIndex={0}
            aria-label={T.knife}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(cut * 100)}
            data-act="knife"
            onKeyDown={(e) => {
              if (e.key !== 'ArrowRight' && e.key !== 'ArrowUp') return;
              e.preventDefault();
              go(cut + 0.1);
            }}
          >
            <circle r="34" fill="transparent" />
            <g transform="rotate(-38)">
              <path d="M0 0 L22 -7 H80 V7 H22 Z" fill="url(#uw-steel)" stroke="#444c54" strokeWidth=".8" />
              <path d="M8 0 H78" stroke="#fff" strokeWidth="1" opacity=".7" />
              <path d="M84 -8 h52 q9 8 0 16 h-52 q-6 -8 0 -16 Z" fill="#43230f" stroke="#1c0d04" />
              <path d="M88 -4 h44" stroke="#a56a37" strokeWidth="2" strokeLinecap="round" />
              <rect x="78" y="-10" width="8" height="20" rx="2" fill="#c89a3c" />
            </g>
          </g>
        )}
      </svg>
    </>
  );
}

// ——— El papel a escala ———

/** El documento entero, encogido para que quepa en la mesa: se recompone o se limpia a la vista y luego se lee en grande. */
function useSheet(max: number) {
  const box = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const [m, setM] = useState({ w: 0, h: 0, k: 1 });
  useLayoutEffect(() => {
    const fit = () => {
      const W = box.current?.clientWidth ?? 0;
      const w = Math.min(W * 0.86, 460);
      const p = page.current;
      if (!p || !W) return;
      p.style.width = `${w}px`;
      // Un documento muy largo enseña solo su principio: entero saldría como una tira estrecha.
      const h = Math.min(p.scrollHeight, w * 1.4);
      const k = Math.min(1, max / h);
      setM((x) => (Math.abs(x.w - w) < 1 && Math.abs(x.h - h) < 1 ? x : { w, h, k }));
    };
    fit();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null;
    if (box.current) ro?.observe(box.current);
    return () => ro?.disconnect();
  }, []);
  return { box, page, ...m };
}
const tall = () => Math.max(230, Math.min(440, (typeof innerHeight === 'number' ? innerHeight : 800) * 0.5));

const rnd = (seed: string) => {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
};

// ——— Los trozos ———

/** Por dónde se rompió: una raja de arriba abajo y dos de lado a lado, irregulares (en tantos por uno del papel). */
function tear(seed: string): { poly: [number, number][]; at: [number, number] }[] {
  const r = rnd(seed);
  const N = 9;
  const v = Array.from({ length: 3 * N + 1 }, () => 0.5 + (r() - 0.5) * 0.09);
  const hs = [1 / 3, 2 / 3].map((y) => Array.from({ length: 2 * N + 1 }, () => y + (r() - 0.5) * 0.035));
  const vAt = (i: number): [number, number] => [v[i], i / (3 * N)];
  const out: { poly: [number, number][]; at: [number, number] }[] = [];
  // Los cruces: la raja vertical pasa por el punto medio de cada horizontal.
  const cross = hs.map((h, k): [number, number] => [v[(k + 1) * N], h[N]]);
  const hLine = (k: number, side: 0 | 1): [number, number][] => {
    const xs = hs[k].map((y, i): [number, number] => [i / (2 * N), y]);
    return side === 0 ? [...xs.slice(0, N), cross[k]] : [cross[k], ...xs.slice(N + 1)];
  };
  for (let row = 0; row < 3; row++)
    for (const side of [0, 1] as const) {
      const top: [number, number][] = row === 0 ? (side === 0 ? [[0, 0], vAt(0)] : [vAt(0), [1, 0]]) : hLine(row - 1, side);
      const bot: [number, number][] = row === 2 ? (side === 0 ? [[0, 1], vAt(3 * N)] : [vAt(3 * N), [1, 1]]) : hLine(row, side);
      const mid = Array.from({ length: N - 1 }, (_, i) => vAt(row * N + i + 1));
      out.push({ poly: side === 0 ? [...top, ...mid, ...[...bot].reverse()] : [...top, ...[...bot].reverse(), ...[...mid].reverse()], at: [side ? 0.75 : 0.25, (row + 0.5) / 3] });
    }
  return out;
}

function Torn({ doc, seed, onDone }: P) {
  const { f, lang } = useT();
  const T = UNWRAP[lang];
  const { box, page, w, h, k } = useSheet(tall());
  const bits = useMemo(() => tear(seed), [seed]);
  // Cada trozo, dónde está respecto a su sitio (en tantos por uno) y torcido.
  const [pos, setPos] = useState(() => {
    const r = rnd(`${seed}*`);
    const order = [0, 1, 2, 3, 4, 5].sort(() => r() - 0.5);
    // Cada uno, en el hueco de otro: se ven todos y ninguno sale de la mesa.
    return bits.map((b, i) => {
      const to = bits[order[i] === i ? (i + 3) % 6 : order[i]].at;
      return { x: to[0] - b.at[0] + (r() - 0.5) * 0.08, y: to[1] - b.at[1] + (r() - 0.5) * 0.05, r: (r() - 0.5) * 26, ok: false };
    });
  });
  const [top, setTop] = useState<number[]>([0, 1, 2, 3, 4, 5]);
  const drag = useRef<{ i: number; x: number; y: number; px: number; py: number } | null>(null);
  const W = w * k;
  const H = h * k;
  const settle = (i: number) => {
    feedback('stamp', 18);
    setPos((ps) => ps.map((p, j) => (j === i ? { x: 0, y: 0, r: 0, ok: true } : p)));
  };
  const all = pos.every((p) => p.ok);
  useEffect(() => {
    if (!all) return;
    const t = setTimeout(onDone, 900);
    return () => clearTimeout(t);
  }, [all]);
  const move = (e: RPointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const x = d.px + (e.clientX - d.x) / W;
    const y = d.py + (e.clientY - d.y) / H;
    if (Math.hypot(x * W, y * H) < 24) {
      drag.current = null;
      return settle(d.i);
    }
    setPos((ps) => ps.map((p, j) => (j === d.i ? { ...p, x, y, r: p.r * 0.94 } : p)));
  };
  return (
    <>
      <p className="fbx-do">{T.torn}</p>
      <div ref={box} className={`uw-table ${all ? 'whole' : ''}`} style={{ height: H || undefined }} onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}>
        <div className="uw-measure" ref={page} aria-hidden>
          <DocView doc={doc} />
        </div>
        {W > 0 && <i className="uw-ghost" style={{ width: W, height: H }} aria-hidden />}
        {W > 0 &&
          bits.map((b, i) => (
            <div
              key={i}
              className={`uw-bit ${pos[i].ok ? 'ok' : ''}`}
              style={{ width: W, height: H, zIndex: pos[i].ok ? 0 : 1 + top.indexOf(i), transform: `translate(calc(-50% + ${pos[i].x * W}px), ${pos[i].y * H}px)` }}
            >
              <div
                className="uw-cut"
                role={pos[i].ok ? undefined : 'button'}
                tabIndex={pos[i].ok ? undefined : 0}
                aria-label={pos[i].ok ? undefined : f(T.piece, { n: i + 1 })}
                aria-hidden={pos[i].ok || undefined}
                data-bit={i}
                data-ok={pos[i].ok ? 1 : 0}
                style={{ clipPath: `polygon(${b.poly.map(([x, y]) => `${(x * 100).toFixed(2)}% ${(y * 100).toFixed(2)}%`).join(',')})`, transformOrigin: `${b.at[0] * 100}% ${b.at[1] * 100}%`, transform: `rotate(${pos[i].r}deg)` }}
                onPointerDown={(e) => {
                  if (pos[i].ok) return;
                  e.preventDefault();
                  drag.current = { i, x: e.clientX, y: e.clientY, px: pos[i].x, py: pos[i].y };
                  setTop((xs) => [...xs.filter((x) => x !== i), i]);
                  (e.currentTarget.parentElement!.parentElement as HTMLElement).setPointerCapture?.(e.pointerId);
                }}
                onKeyDown={enter(() => settle(i))}
              >
                <div className="uw-scale" style={{ width: w, transform: `scale(${k})` }} aria-hidden>
                  <DocView doc={doc} />
                </div>
              </div>
            </div>
          ))}
      </div>
    </>
  );
}

// ——— El polvo ———

const GX = 9;
const GY = 12;

function Dust({ doc, seed, onDone }: P) {
  const { lang } = useT();
  const T = UNWRAP[lang];
  const { box, page, w, h, k } = useSheet(tall());
  const W = Math.round(w * k);
  const H = Math.round(h * k);
  const cv = useRef<HTMLCanvasElement>(null);
  const clean = useRef(new Set<number>());
  const last = useRef<[number, number] | null>(null);
  const [part, setPart] = useState(0);
  const gone = part >= 0.72;
  useEffect(() => {
    const x = cv.current?.getContext('2d');
    if (!x || !W) return;
    const r = rnd(seed);
    clean.current.clear();
    setPart(0);
    x.globalCompositeOperation = 'source-over';
    x.clearRect(0, 0, W, H);
    x.fillStyle = 'rgba(146,135,116,.94)'; // se adivina que debajo hay algo escrito
    x.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) {
      const [cx, cy, s] = [r() * W, r() * H, 20 + r() * 70];
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, s);
      const c = r() > 0.5 ? '176,166,146' : '96,88,74';
      g.addColorStop(0, `rgba(${c},.32)`);
      g.addColorStop(1, `rgba(${c},0)`);
      x.fillStyle = g;
      x.fillRect(cx - s, cy - s, 2 * s, 2 * s);
    }
    for (let i = 0; i < W * H * 0.05; i++) {
      x.fillStyle = r() > 0.55 ? 'rgba(220,212,194,.35)' : 'rgba(50,44,34,.3)';
      x.fillRect(r() * W, r() * H, 1.4, 1.4);
    }
    x.strokeStyle = 'rgba(225,218,202,.4)';
    x.lineWidth = 0.8;
    for (let i = 0; i < 26; i++) {
      const [a, b] = [r() * W, r() * H];
      x.beginPath();
      x.moveTo(a, b);
      x.quadraticCurveTo(a + (r() - 0.5) * 30, b + (r() - 0.5) * 30, a + (r() - 0.5) * 46, b + (r() - 0.5) * 46);
      x.stroke();
    }
  }, [W, H]);
  const wipe = (x: number, y: number, R: number) => {
    const c = cv.current?.getContext('2d');
    if (!c || gone) return;
    const [ax, ay] = last.current ?? [x, y];
    c.globalCompositeOperation = 'destination-out';
    const n = Math.max(1, Math.ceil(Math.hypot(x - ax, y - ay) / (R / 3)));
    for (let i = 0; i <= n; i++) {
      const [px, py] = [ax + ((x - ax) * i) / n, ay + ((y - ay) * i) / n];
      const g = c.createRadialGradient(px, py, 0, px, py, R);
      g.addColorStop(0, 'rgba(0,0,0,.75)');
      g.addColorStop(0.6, 'rgba(0,0,0,.4)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(px - R, py - R, 2 * R, 2 * R);
      for (let gx = 0; gx < GX; gx++)
        for (let gy = 0; gy < GY; gy++) if (Math.hypot(((gx + 0.5) / GX) * W - px, ((gy + 0.5) / GY) * H - py) < R * 0.8) clean.current.add(gy * GX + gx);
    }
    last.current = [x, y];
    setPart(clean.current.size / (GX * GY));
  };
  useEffect(() => {
    if (!gone) return;
    feedback('clue');
    const t = setTimeout(onDone, 750);
    return () => clearTimeout(t);
  }, [gone]);
  const at = (e: RPointerEvent): [number, number] => {
    const b = cv.current!.getBoundingClientRect();
    return [((e.clientX - b.left) / b.width) * W, ((e.clientY - b.top) / b.height) * H];
  };
  const R = Math.max(26, W * 0.13);
  const bands = useRef(0);
  return (
    <>
      <p className="fbx-do">{T.dust}</p>
      <div ref={box} className={`uw-table ${gone ? 'whole' : ''}`} style={{ height: H || undefined }}>
        <div className="uw-measure" ref={page} aria-hidden>
          <DocView doc={doc} />
        </div>
        {W > 0 && (
          <div className="uw-page" style={{ width: W, height: H }}>
            <div className="uw-scale" style={{ width: w, transform: `scale(${k})` }} aria-hidden>
              <DocView doc={doc} />
            </div>
            <canvas
              ref={cv}
              width={W}
              height={H}
              role="button"
              tabIndex={0}
              aria-label={T.wipe}
              data-act="wipe"
              data-part={part.toFixed(2)}
              onPointerDown={(e) => {
                e.preventDefault();
                cv.current!.setPointerCapture?.(e.pointerId);
                last.current = null;
                wipe(...at(e), R);
              }}
              onPointerMove={(e) => last.current && wipe(...at(e), R)}
              onPointerUp={() => (last.current = null)}
              onPointerCancel={() => (last.current = null)}
              onKeyDown={enter(() => {
                // Con el teclado, a pasadas de lado a lado.
                const y = ((bands.current++ % 5) + 0.5) * (H / 5);
                last.current = [0, y];
                wipe(W, y, H / 6);
                last.current = null;
              })}
            />
          </div>
        )}
      </div>
    </>
  );
}

/** Lo que se ve al tener ya el papel: el documento entra en la mesa. */
export const Got = ({ children }: { children: ReactNode }) => <div className="uw-got">{children}</div>;
