// El mapa de las antenas (fase 54): la ciudad en 3D (`cityEngine`) con los sitios y las antenas rotulados encima. Sin
// WebGL, el mismo mapa en plano.
import { useEffect, useRef, useState } from 'react';
import { MAP } from '../../game/antenna';
import type { AntennaSpec } from '../../game/types';
import type { Arc, CityEngine } from './cityEngine';

export interface CityPin {
  id: string;
  n: number;
  label: string;
  /** Tachado: ya no puede ser. */
  out?: boolean;
}

export function CityMap({
  d,
  arcs,
  pins = [],
  names,
  compass,
  pick,
  onPin,
  label,
  instant,
  big,
}: {
  d: AntennaSpec;
  /** Uno por antena, en el orden de `d.towers`. */
  arcs: Arc[];
  pins?: CityPin[];
  names: Record<string, string>;
  /** Norte, este, sur y oeste, en el borde. */
  compass: [string, string, string, string];
  pick?: string | null;
  onPin?: (id: string) => void;
  label: string;
  instant?: boolean;
  /** Rótulos grandes (la tele). */
  big?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const eng = useRef<CityEngine | null>(null);
  const cur = useRef(arcs);
  cur.current = arcs;
  // Dónde cae cada cosa en la pantalla (cambia con el tamaño); en plano, tal cual.
  const [view, setView] = useState<{ k: number; w: number; h: number; at: (x: number, y: number, h?: number) => { x: number; y: number } } | null>(null);
  const [flat, setFlat] = useState(false);

  useEffect(() => {
    let dead = false;
    let ro: ResizeObserver | undefined;
    void import('./cityEngine')
      .then(({ CityEngine }) => {
        if (dead || !canvas.current || !box.current) return;
        const e = new CityEngine(canvas.current, d.seed, d.towers, d.places);
        eng.current = e;
        const fit = () => {
          // El último aviso de tamaño puede llegar con el mapa ya cerrado
          const b = box.current;
          if (dead || !b) return;
          const r = b.getBoundingClientRect();
          const [w, h0] = [b.clientWidth, b.clientHeight];
          e.resize(r.width, r.height);
          setView((v) => ({ k: (v?.k ?? 0) + 1, w, h: h0, at: (x, y, h) => e.at(x, y, h) }));
        };
        e.set(cur.current, true);
        fit();
        ro = new ResizeObserver(fit);
        ro.observe(box.current);
      })
      .catch(() => !dead && setFlat(true));
    return () => {
      dead = true;
      ro?.disconnect();
      eng.current?.dispose();
      eng.current = null;
    };
  }, [d]);

  const key = JSON.stringify(arcs);
  useEffect(() => {
    eng.current?.set(cur.current, instant);
  }, [key, instant]);

  const at = flat ? (x: number, y: number) => ({ x: x / MAP, y: y / MAP }) : view?.at;
  const pos = (x: number, y: number, h?: number) => {
    const p = at!(x, y, h);
    return { left: `${p.x * 100}%`, top: `${p.y * 100}%` };
  };
  // Cada rótulo, al lado de su número donde menos pise a los demás (a la derecha, a la izquierda, debajo o encima).
  const sides: Record<string, Side> = {};
  // Encima o debajo, cerca del borde, el rótulo se corre hacia dentro.
  const shift: Record<string, number> = {};
  // En un mapa estrecho, los rótulos largos van en dos líneas.
  const lines = (s: string) => (!big && (view?.w || 340) < 320 ? twoLines(s) : [s]);
  if (at) {
    const [w, h] = [view?.w || 340, view?.h || 300];
    const [z, cw] = big ? [2, 20] : [1, CH];
    const taken: Box[] = [
      ...d.towers.map((t) => at(t.x, t.y, 12)).map((q) => ({ x: q.x * w - 15 * z, y: q.y * h - 16 * z, w: 30 * z, h: 30 * z })),
      ...pins.map((p) => d.places.find((q) => q.id === p.id)!).map((q) => at(q.x, q.y)).map((q) => ({ x: q.x * w - 14 * z, y: q.y * h - 14 * z, w: 28 * z, h: 28 * z })),
    ];
    const opts = pins.map((p): [Side, Box][] => {
      const pl = d.places.find((q) => q.id === p.id)!;
      const q = at(pl.x, pl.y);
      const ls = lines(p.label);
      const [x, y, lw] = [q.x * w, q.y * h, Math.max(...ls.map((l) => l.length)) * cw + 12 * z];
      const lh = (ls.length > 1 ? 36 : 22) * z;
      const bx = Math.max(3, Math.min(w - lw - 3, x - lw / 2));
      shift[p.id] = Math.round(bx - (x - lw / 2));
      return [
        ['r', { x: x + 16 * z, y: y - lh / 2, w: lw, h: lh }],
        ['l', { x: x - 16 * z - lw, y: y - lh / 2, w: lw, h: lh }],
        ['b', { x: bx, y: y + 15 * z, w: lw, h: lh }],
        ['t', { x: bx, y: y - 15 * z - lh, w: lw, h: lh }],
      ];
    });
    const alone = (b: Box) => taken.reduce((a, o) => a + over(b, o), 0) + 5 * (Math.max(0, 2 - b.x) + Math.max(0, b.x + b.w - w + 2)) * b.h + (b.y < 0 || b.y + b.h > h ? 4000 : 0);
    // Son tres o cuatro: se prueban todas las combinaciones.
    let best = Infinity;
    for (let c = 0; c < 4 ** pins.length; c++) {
      const pickd = opts.map((o, i) => o[Math.floor(c / 4 ** i) % 4]);
      let cost = 0;
      pickd.forEach(([k, b], i) => {
        cost += alone(b) + (k === 'r' ? 0 : k === 'l' ? 1 : 2);
        for (let j = 0; j < i; j++) cost += 2 * over(b, pickd[j][1]);
      });
      if (cost < best) {
        best = cost;
        pickd.forEach(([k], i) => (sides[pins[i].id] = k));
      }
    }
  }
  return (
    <div ref={box} className="city" role="group" aria-label={label} data-lit={arcs.filter((a) => a.state === 'lit').length}>
      {flat ? <FlatCity arcs={arcs} /> : <canvas ref={canvas} aria-hidden />}
      {at && (
        <>
          {compass.map((c, i) => (
            <span key={i} className={`city-c c${i}`} aria-hidden>
              {c}
            </span>
          ))}
          {d.towers.map((t, i) => (
            <span key={t.id} className={`city-t ${arcs[i]?.state ?? 'off'}`} data-tower={t.id} style={pos(t.x, t.y, 12)}>
              {names[t.id]}
            </span>
          ))}
          {pins.map((p) => {
            const pl = d.places.find((q) => q.id === p.id);
            if (!pl) return null;
            const side = sides[p.id] ?? 'r';
            const cls = `city-p ${side} ${p.out ? 'out' : ''} ${pick === p.id ? 'on' : ''}`;
            const body = (
              <>
                <i>{p.out ? '✕' : p.n}</i>
                <span className={lines(p.label).length > 1 ? 'two' : ''} style={(side === 'b' || side === 't') && shift[p.id] ? { marginLeft: shift[p.id] } : undefined}>{lines(p.label).join('\n')}</span>
              </>
            );
            return onPin ? (
              <button key={p.id} type="button" className={cls} data-pin={p.id} data-out={p.out ? 1 : 0} aria-pressed={pick === p.id} style={pos(pl.x, pl.y)} onClick={() => onPin(p.id)}>
                {body}
              </button>
            ) : (
              <span key={p.id} className={cls} data-pin={p.id} data-out={p.out ? 1 : 0} style={pos(pl.x, pl.y)}>
                {body}
              </span>
            );
          })}
        </>
      )}
    </div>
  );
}

/** El rótulo partido por el espacio que deja las dos líneas más parejas; si es corto, entero. */
function twoLines(s: string): string[] {
  if (s.length <= 11 || !s.includes(' ')) return [s];
  const cuts = [...s].flatMap((c, i) => (c === ' ' ? [i] : []));
  const i = cuts.reduce((a, b) => (Math.max(b, s.length - b) < Math.max(a, s.length - a) ? b : a));
  return [s.slice(0, i), s.slice(i + 1)];
}

type Side = 'r' | 'l' | 'b' | 't';
type Box = { x: number; y: number; w: number; h: number };
/** Ancho de una letra del rótulo. */
const CH = 7.3;
const over = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

const pt = (x: number, y: number, r: number, deg: number) => `${x + r * Math.sin((deg * Math.PI) / 180)} ${y - r * Math.cos((deg * Math.PI) / 180)}`;
/** El trozo que ilumina una antena, como contorno (dos arcos). */
export function arcPath(a: Arc): string {
  const r1 = a.dist === undefined ? 0 : Math.max(0, a.dist - (a.half ?? 2.75));
  const r2 = a.dist === undefined ? 170 : a.dist + (a.half ?? 2.75);
  const lo = (a.deg ?? 0) - (a.deg === undefined ? 179.9 : 22.5);
  const hi = (a.deg ?? 0) + (a.deg === undefined ? 179.9 : 22.5);
  const big = hi - lo > 180 ? 1 : 0;
  return `M ${pt(a.x, a.y, r2, lo)} A ${r2} ${r2} 0 ${big} 1 ${pt(a.x, a.y, r2, hi)} L ${pt(a.x, a.y, r1, hi)} A ${r1} ${r1} 0 ${big} 0 ${pt(a.x, a.y, r1, lo)} Z`;
}
function FlatCity({ arcs }: { arcs: Arc[] }) {
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
      <rect width="100" height="100" fill="#0d1420" />
      {Array.from({ length: 15 }, (_, i) => (
        <path key={i} d={`M${i * 7} 0V100M0 ${i * 7}H100`} stroke={i % 4 ? '#2a2119' : '#6b5232'} strokeWidth={i % 4 ? 0.5 : 0.9} />
      ))}
      {arcs.map((a, i) => (a.state === 'off' ? null : <path key={i} d={arcPath(a)} fill={a.state === 'lit' ? '#f2c230' : '#5db0ff'} fillOpacity={0.34} stroke={a.state === 'lit' ? '#f2c230' : '#5db0ff'} strokeWidth={0.6} />))}
      {arcs.map((a, i) => (
        <circle key={i} cx={a.x} cy={a.y} r={1.6} fill="#fff" />
      ))}
    </svg>
  );
}
