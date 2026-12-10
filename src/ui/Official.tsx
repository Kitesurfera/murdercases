// Papeles oficiales (fase 36, realismo): membrete del cuerpo que instruye, sello de tinta y firma del instructor.
// Emblema genérico (estrella en un escudo): no imita el de ningún cuerpo real.
import { useId } from 'react';
import type { Case } from '../game/types';
import { agencyOf, fileNo } from '../game/agency';
import { useT } from '../i18n';

function hash(s: string): number {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}
function rand(seed: number) {
  let a = seed || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Emblema genérico: escudo con una estrella de cinco puntas. */
function Emblem({ x, y, r, color }: { x: number; y: number; r: number; color: string }) {
  const star = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.26 : r * 0.62;
    return `${(x + rr * Math.cos(a)).toFixed(2)},${(y + 0.06 * r + rr * Math.sin(a)).toFixed(2)}`;
  }).join(' ');
  const w = r * 0.86;
  const shield = `M${x - w} ${y - r * 0.82} H${x + w} V${y + r * 0.05} Q${x + w} ${y + r * 0.72} ${x} ${y + r} Q${x - w} ${y + r * 0.72} ${x - w} ${y + r * 0.05} Z`;
  return (
    <g>
      <path d={shield} fill="none" stroke={color} strokeWidth={r * 0.09} />
      <polygon points={star} fill={color} />
    </g>
  );
}

/** Membrete del parte: cuerpo y unidad a la izquierda, número de diligencias y folio a la derecha. */
export function Letterhead({ c }: { c: Pick<Case, 'id'> }) {
  const { s, f } = useT();
  const ag = s.official.agency[agencyOf(c)];
  return (
    <div className="letterhead" data-agency={agencyOf(c)}>
      <svg viewBox="0 0 40 40" width={34} height={34} aria-hidden>
        <Emblem x={20} y={19} r={17} color="#2b2620" />
      </svg>
      <div className="lh-agency">
        <b>{ag.name}</b>
        <span>{ag.unit}</span>
      </div>
      <div className="lh-file">
        <span>{f(s.official.fileNo, { n: fileNo(c) })}</span>
        <span>{s.official.sheet}</span>
      </div>
    </div>
  );
}

/** Sello de tinta redondo, algo torcido y con la tinta desigual, con el nombre del cuerpo alrededor. */
export function InkSeal({ c, size = 92 }: { c: Pick<Case, 'id'>; size?: number }) {
  const { s } = useT();
  const uid = useId().replace(/:/g, '');
  const ag = s.official.agency[agencyOf(c)];
  const r = rand(hash(c.id + 'seal'));
  const rot = -18 + r() * 22;
  const ring = `${ag.name} · ${ag.unit}`.toUpperCase();
  const ink = '#33388f';
  return (
    <svg className="ink-seal" viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={`${s.official.seal}: ${ag.name}`} style={{ transform: `rotate(${rot.toFixed(1)}deg)` }}>
      <defs>
        <path id={`${uid}-arc`} d="M50 50 m-36 0 a36 36 0 1 1 72 0 a36 36 0 1 1 -72 0" />
        <filter id={`${uid}-ink`} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={Math.floor(r() * 90)} result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.55" result="holes" />
          <feComposite in="SourceGraphic" in2="holes" operator="in" />
        </filter>
      </defs>
      <g filter={`url(#${uid}-ink)`} opacity={0.9}>
        <circle cx={50} cy={50} r={46} fill="none" stroke={ink} strokeWidth={2.6} />
        <circle cx={50} cy={50} r={28} fill="none" stroke={ink} strokeWidth={1.4} />
        <text fill={ink} fontSize={ring.length > 44 ? 6.2 : ring.length > 34 ? 7.2 : 8.4} fontFamily="'Bebas Neue', 'Oswald', sans-serif" letterSpacing={0.6}>
          <textPath href={`#${uid}-arc`} startOffset="50%" textAnchor="middle">
            {ring}
          </textPath>
        </text>
        <Emblem x={50} y={49} r={17} color={ink} />
      </g>
    </svg>
  );
}

/** Firma manuscrita del instructor: un garabato fijo para cada caso, en tinta azul de bolígrafo. */
export function Signature({ c, width = 120 }: { c: Pick<Case, 'id'>; width?: number }) {
  const r = rand(hash(c.id + 'sig'));
  const n = (v: number) => v.toFixed(1);
  // Inicial grande: un bucle alto que baja a la línea, como una mayúscula cursiva.
  const base = 40;
  let x = 12 + r() * 4;
  let y = base;
  const top = 8 + r() * 6;
  let p = `M${n(x - 4)} ${n(base - 6)} C${n(x - 8)} ${n(top + 10)} ${n(x + 6)} ${n(top - 2)} ${n(x + 9)} ${n(top + 6)} C${n(x + 12)} ${n(top + 16)} ${n(x + 2)} ${n(base + 2)} ${n(x - 1)} ${n(base)}`;
  p += ` C${n(x - 3)} ${n(base - 6)} ${n(x + 10)} ${n(base - 9)} ${n(x + 14)} ${n(base - 2)}`;
  x += 14;
  // Letras ligadas: arcos bajos (n, m), algún bucle alto (l, d) y una caída (g, y), cada vez distintas.
  const letters = 5 + Math.floor(r() * 4);
  for (let i = 0; i < letters; i++) {
    const kind = r();
    const w = 5 + r() * 5;
    y = base + (r() - 0.5) * 3;
    if (kind < 0.22) {
      const h = 16 + r() * 8;
      p += ` C${n(x + w * 0.9)} ${n(y - h)} ${n(x - w * 0.2)} ${n(y - h)} ${n(x + w * 0.4)} ${n(y)} Q${n(x + w * 0.7)} ${n(y + 2)} ${n(x + w)} ${n(y - 2)}`;
    } else if (kind < 0.34) {
      const h = 9 + r() * 6;
      p += ` Q${n(x + w * 0.5)} ${n(y - 5)} ${n(x + w * 0.6)} ${n(y)} C${n(x + w * 0.7)} ${n(y + h)} ${n(x - w * 0.3)} ${n(y + h)} ${n(x + w)} ${n(y - 1)}`;
    } else {
      const h = 4 + r() * 6;
      p += ` Q${n(x + w * 0.25)} ${n(y - h)} ${n(x + w * 0.5)} ${n(y)} Q${n(x + w * 0.75)} ${n(y - h * 0.8)} ${n(x + w)} ${n(y)}`;
    }
    x += w;
  }
  // Rúbrica: el trazo que sale de la última letra, vuelve por debajo del nombre y cierra con un gancho.
  const back = 6 + r() * 10;
  const tail = `M${n(x)} ${n(y)} C${n(x + 16)} ${n(y - 6)} ${n(x + 12)} ${n(base + 12)} ${n(x - 12)} ${n(base + 11)} C${n(x * 0.55)} ${n(base + 10)} ${n(back + 18)} ${n(base + 8 + r() * 4)} ${n(back)} ${n(base + 13)} Q${n(back + 6)} ${n(base + 16)} ${n(back + 14)} ${n(base + 10)}`;
  const vbw = Math.max(120, x + 22);
  return (
    <svg className="signature" viewBox={`0 0 ${vbw.toFixed(0)} 60`} width={width} height={(width * 60) / vbw} aria-hidden>
      <path d={p} fill="none" stroke="#1d3a8a" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" opacity={0.92} />
      <path d={tail} fill="none" stroke="#1d3a8a" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" opacity={0.86} />
    </svg>
  );
}

/** Pie del parte: «El instructor», la firma y el sello encima, como se estampa de verdad. */
export function SignOff({ c }: { c: Pick<Case, 'id'> }) {
  const { s } = useT();
  return (
    <div className="sign-off">
      <div className="so-sign">
        <span>{s.official.instructor}</span>
        <Signature c={c} />
      </div>
      <InkSeal c={c} />
    </div>
  );
}
