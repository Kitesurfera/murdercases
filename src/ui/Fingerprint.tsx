import { useId, useMemo } from 'react';
import { rng } from '../game/rng';
import type { PrintSpec } from '../game/types';

const CX = 50;
const CY = 64;

/** Crestas de una huella dactilar como trazos SVG (viewBox 100×130), según el patrón. */
function ridges(spec: PrintSpec): string[] {
  const r = rng(spec.seed);
  const j = (n: number) => (r.next() - 0.5) * n;
  const out: string[] = [];
  const spiral = (cx: number, cy: number, turns: number, a0: number, step: number, rot: number, squash = 1.25) => {
    let d = '';
    const n = Math.floor(turns * 48);
    for (let i = 0; i <= n; i++) {
      const th = (i / 48) * Math.PI * 2;
      const rr = a0 + (step * th) / (Math.PI * 2) + Math.sin(th * 3 + spec.seed) * 0.4;
      const x = cx + rr * Math.cos(th + rot);
      const y = cy + rr * squash * Math.sin(th + rot);
      d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)} `;
    }
    return d;
  };
  const arch = (k: number, peak: number, tented: boolean) => {
    const y = 128 - k * 6.2 + j(1.5);
    const p = peak * (0.35 + 0.65 * Math.min(1, k / 10));
    return tented
      ? `M-4 ${y} Q30 ${y - p * 0.25} ${50 + j(2)} ${y - p} Q70 ${y - p * 0.25} 104 ${y + j(2)}`
      : `M-4 ${y} C25 ${y - p * 0.9} 75 ${y - p * 0.9} 104 ${y + j(2)}`;
  };

  switch (spec.pattern) {
    case 'arch':
      for (let k = 0; k < 21; k++) out.push(arch(k, 16 + j(4), false));
      break;
    case 'tented':
      for (let k = 0; k < 21; k++) out.push(arch(k, 22 + j(4), k > 4 && k < 15));
      break;
    case 'whorl':
      out.push(spiral(CX + j(3), CY + j(3), 9.5, 1.5, 4.1, r.next() * 6));
      for (let k = 0; k < 4; k++) out.push(arch(k, 8, false));
      break;
    case 'double':
      out.push(spiral(CX - 6, CY - 6, 4.2, 1, 4, 0.3, 1.1));
      out.push(spiral(CX + 6, CY + 7, 4.2, 1, 4, 3.4, 1.1));
      for (let k = 0; k < 8; k++) {
        const w = 26 + k * 4.2;
        out.push(`M${CX - w} ${CY + w * 0.9} C${CX - w * 1.1} ${CY - w * 0.6} ${CX + w * 0.4} ${CY - w * 1.25} ${CX + w} ${CY - w * 0.5}`);
      }
      for (let k = 0; k < 4; k++) out.push(arch(k, 8, false));
      break;
    case 'loop': {
      const dir = r.bool() ? 1 : -1;
      for (let k = 0; k < 11; k++) {
        const w = 2.5 + k * 3.6;
        const top = CY - 4 - w * 1.15;
        const leg = CY + 70;
        out.push(
          `M${CX - dir * w} ${leg} L${CX - dir * w} ${CY} C${CX - dir * w} ${top} ${CX + dir * w} ${top} ${CX + dir * w} ${CY} L${CX + dir * w + dir * 3} ${leg - 6}`,
        );
      }
      for (let k = 17; k < 22; k++) out.push(arch(k, 20, false));
      break;
    }
  }
  return out;
}

/** Cuánto sale girada la huella en su tarjeta (grados): la latente, mucho; la de la ficha, casi nada. */
export function printTurn(spec: PrintSpec): number {
  const r = rng(spec.seed ^ 0x51);
  return spec.latent ? r.range(-28, 28) : r.range(-5, 5);
}

/** El calco de una latente: solo las crestas y en un color, para ponerlo encima de una ficha (el comparador). */
export function PrintTrace({ spec, color }: { spec: PrintSpec; color: string }) {
  const id = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const paths = useMemo(() => ridges(spec), [spec]);
  const r = rng(spec.seed ^ 0x51);
  const rot = r.range(-28, 28);
  const blobs = Array.from({ length: 5 }, () => ({ x: r.range(20, 80), y: r.range(25, 105), rx: r.range(16, 30), ry: r.range(18, 34) }));
  return (
    <svg viewBox="0 0 100 130" className="print-trace" aria-hidden>
      <defs>
        <clipPath id={`${id}-t`}>
          <ellipse cx={CX} cy={CY} rx="42" ry="58" />
        </clipPath>
        <mask id={`${id}-m`}>
          {blobs.map((b, i) => (
            <ellipse key={i} cx={b.x} cy={b.y} rx={b.rx} ry={b.ry} fill="white" />
          ))}
        </mask>
      </defs>
      <g clipPath={`url(#${id}-t)`} mask={`url(#${id}-m)`}>
        <g transform={`rotate(${rot} ${CX} ${CY})`}>
          {paths.map((d, i) => (
            <path key={i} d={d} fill="none" stroke={color} strokeWidth="1.7" strokeLinecap="round" strokeDasharray={`${6 + (i % 5) * 3} ${1 + (i % 3)}`} />
          ))}
        </g>
      </g>
    </svg>
  );
}

export function Fingerprint({ spec, size = 120, label }: { spec: PrintSpec; size?: number; label?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const paths = useMemo(() => ridges(spec), [spec]);
  const r = rng(spec.seed ^ 0x51);
  const rot = spec.latent ? r.range(-28, 28) : r.range(-5, 5);
  const blobs = spec.latent
    ? Array.from({ length: 5 }, () => ({ x: r.range(20, 80), y: r.range(25, 105), rx: r.range(16, 30), ry: r.range(18, 34) }))
    : [];
  const seed = spec.seed % 997;
  const lift = spec.latent;
  // Levantamiento con polvo: tarjeta blanca con regla bajo la cinta. Ficha: tinta sobre cartulina.
  const H = lift ? 142 : 130;
  return (
    <figure className={`print ${lift ? 'latent' : ''}`} style={{ width: size }}>
      <svg viewBox={`0 0 100 ${H}`} width={size} height={(size * H) / 100} role="img" aria-label={label ?? 'fingerprint'}>
        <defs>
          <clipPath id={`${id}-tip`}>
            <ellipse cx={CX} cy={CY} rx="42" ry="58" />
          </clipPath>
          {lift && (
            <mask id={`${id}-part`}>
              <rect width="100" height="130" fill="black" />
              {blobs.map((b, i) => (
                <ellipse key={i} cx={b.x} cy={b.y} rx={b.rx} ry={b.ry} fill="white" />
              ))}
            </mask>
          )}
          {/* Trazo de tinta o de polvo: borde tembloroso, poros y presión desigual. */}
          <filter id={`${id}-ink`} x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency="0.22" numOctaves="2" seed={seed} result="w" />
            <feDisplacementMap in="SourceGraphic" in2="w" scale={lift ? 2.2 : 1.4} xChannelSelector="R" yChannelSelector="G" result="d" />
            <feTurbulence type="fractalNoise" baseFrequency={lift ? 0.95 : 0.7} numOctaves="1" seed={seed + 7} result="p" />
            <feColorMatrix
              in="p"
              type="matrix"
              values={lift ? '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -6 4.2' : '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -7 5.6'}
              result="pores"
            />
            <feComposite in="d" in2="pores" operator="in" result="g" />
            <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed={seed + 3} result="pr" />
            <feColorMatrix in="pr" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.6 0.15" result="press" />
            <feComposite in="g" in2="press" operator="in" />
          </filter>
          <radialGradient id={`${id}-roll`} cx="50%" cy="48%" r="55%">
            <stop offset="0.55" stopColor="white" />
            <stop offset="1" stopColor="#555" />
          </radialGradient>
          <mask id={`${id}-fade`}>
            <ellipse cx={CX} cy={CY} rx="42" ry="58" fill={`url(#${id}-roll)`} />
          </mask>
          <filter id={`${id}-paper`} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={seed + 11} />
            <feColorMatrix type="matrix" values={lift ? '0 0 0 0 0.3  0 0 0 0 0.3  0 0 0 0 0.3  0 0 0 0.22 -0.06' : '0 0 0 0 0.35  0 0 0 0 0.28  0 0 0 0 0.18  0 0 0 0.3 -0.08'} />
          </filter>
          {lift && (
            <>
              <filter id={`${id}-dust`} x="0" y="0" width="100%" height="100%">
                <feTurbulence type="turbulence" baseFrequency="2.2" numOctaves="1" seed={seed + 5} result="g" />
                <feColorMatrix in="g" type="matrix" values="0 0 0 0 0.12  0 0 0 0 0.12  0 0 0 0 0.12  0 0 0 2.4 -0.2" result="grain" />
                <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed={seed + 9} result="c" />
                <feColorMatrix in="c" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.1 -0.42" result="cloud" />
                <feComposite in="grain" in2="cloud" operator="in" />
              </filter>
              <radialGradient id={`${id}-halo`} cx="50%" cy="46%" r="52%">
                <stop offset="0.35" stopColor="white" />
                <stop offset="1" stopColor="black" />
              </radialGradient>
              <mask id={`${id}-dustm`}>
                <rect width="100" height="130" fill={`url(#${id}-halo)`} />
              </mask>
              <linearGradient id={`${id}-glare`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0.3" stopColor="#fff" stopOpacity="0" />
                <stop offset="0.42" stopColor="#fff" stopOpacity="0.35" />
                <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
                <stop offset="0.7" stopColor="#fff" stopOpacity="0" />
                <stop offset="0.74" stopColor="#fff" stopOpacity="0.18" />
                <stop offset="0.8" stopColor="#fff" stopOpacity="0" />
              </linearGradient>
            </>
          )}
        </defs>
        <rect width="100" height={H} rx={lift ? 2 : 6} className="print-bg" />
        <rect width="100" height={H} filter={`url(#${id}-paper)`} />
        {!lift && <rect x="3" y="3" width="94" height="124" rx="3" className="print-frame" />}
        {lift && <rect width="100" height="130" filter={`url(#${id}-dust)`} mask={`url(#${id}-dustm)`} />}
        <g clipPath={`url(#${id}-tip)`} mask={lift ? `url(#${id}-part)` : `url(#${id}-fade)`}>
          <g filter={`url(#${id}-ink)`}>
            <g transform={`rotate(${rot} ${CX} ${CY})`}>
              {paths.map((d, i) => (
                <path key={i} d={d} className="ridge" strokeDasharray={lift ? `${6 + (i % 5) * 3} ${1 + (i % 3)}` : undefined} />
              ))}
            </g>
          </g>
        </g>
        {lift && (
          <g className="lift-scale">
            <rect x="6" y="131" width="88" height="8" className="lift-rule" />
            {Array.from({ length: 18 }, (_, k) => (
              <line key={k} x1={8 + k * 5} x2={8 + k * 5} y1="131" y2={k % 5 === 0 ? 136 : 133.5} />
            ))}
            <text x="91" y="138" textAnchor="end">mm</text>
          </g>
        )}
        {lift && (
          <>
            <rect x="2.5" y="4" width="95" height="134" className="lift-tape" />
            <rect x="2.5" y="4" width="95" height="134" fill={`url(#${id}-glare)`} />
          </>
        )}
      </svg>
      {label && <figcaption>{label}</figcaption>}
    </figure>
  );
}
