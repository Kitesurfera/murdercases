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

export function Fingerprint({ spec, size = 120, label }: { spec: PrintSpec; size?: number; label?: string }) {
  const id = useId().replace(/:/g, '');
  const paths = useMemo(() => ridges(spec), [spec]);
  const r = rng(spec.seed ^ 0x51);
  const rot = spec.latent ? r.range(-28, 28) : r.range(-5, 5);
  const blobs = spec.latent
    ? Array.from({ length: 5 }, () => ({ x: r.range(20, 80), y: r.range(25, 105), rx: r.range(16, 30), ry: r.range(18, 34) }))
    : [];
  return (
    <figure className={`print ${spec.latent ? 'latent' : ''}`} style={{ width: size }}>
      <svg viewBox="0 0 100 130" width={size} height={size * 1.3} role="img" aria-label={label ?? 'fingerprint'}>
        <defs>
          <clipPath id={`${id}-tip`}>
            <ellipse cx={CX} cy={CY} rx="42" ry="58" />
          </clipPath>
          {spec.latent && (
            <mask id={`${id}-part`}>
              <rect width="100" height="130" fill="black" />
              {blobs.map((b, i) => (
                <ellipse key={i} cx={b.x} cy={b.y} rx={b.rx} ry={b.ry} fill="white" />
              ))}
            </mask>
          )}
        </defs>
        <rect width="100" height="130" rx="6" className="print-bg" />
        <g clipPath={`url(#${id}-tip)`} mask={spec.latent ? `url(#${id}-part)` : undefined}>
          <g transform={`rotate(${rot} ${CX} ${CY})`}>
            {paths.map((d, i) => (
              <path key={i} d={d} className="ridge" strokeDasharray={spec.latent ? `${6 + (i % 5) * 3} ${1 + (i % 3)}` : undefined} />
            ))}
          </g>
        </g>
      </svg>
      {label && <figcaption>{label}</figcaption>}
    </figure>
  );
}
