// Retratos procedurales: foto de carné de los sospechosos, foto de la víctima y reseña del detenido.
import { useId, useRef } from 'react';
import type { Person } from '../game/types';
import { faceOf, type Face, type Mood } from './face';
import { Head, HeadBack } from './Head';
import { useHeadLive, useHeadPhoto } from '../head3d/client';
import { useLiveFace } from './LiveFace';
import { liveLook, type LiveSpec } from './faceMotion';

const d = (s: TemplateStringsArray, ...v: number[]) => s.reduce((a, x, i) => a + x + (i < v.length ? Math.round(v[i] * 100) / 100 : ''), '');

const TINTS = ['#2a3340', '#33302a', '#2c2a36', '#2b3430', '#36302f'];

/** Ropa: dibujada sobre el torso, alrededor del cuello (lo de abajo lo tapa la placa). */
function Outfit({ f, sw, nw, uid }: { f: Face; sw: number; nw: number; uid: string }) {
  const t = f.tone;
  const shirtV = (c: string, depth = 93) => <path d={d`M${50 - nw - 1.5} 78.6 L50 ${depth} L${50 + nw + 1.5} 78.6 Q50 81.2 ${50 - nw - 1.5} 78.6 Z`} fill={c} />;
  const collar = (c: string) => (
    <g fill={c} stroke="#0003" strokeWidth={0.3}>
      <path d={d`M${50 - nw - 1.8} 78 L${50 - 1.2} 85.5 L${50 - nw + 1.2} 86.6 L${50 - nw - 3.2} 80.6 Z`} />
      <path d={d`M${50 + nw + 1.8} 78 L${50 + 1.2} 85.5 L${50 + nw - 1.2} 86.6 L${50 + nw + 3.2} 80.6 Z`} />
    </g>
  );
  const tie = (c: string) => (
    <g fill={c}>
      <path d="M48.4 80.8 L51.6 80.8 L51 83.6 L49 83.6 Z" />
      <path d="M49 83.6 L51 83.6 L52.3 96 L50 98.5 L47.7 96 Z" />
      <path d="M49 83.6 L51 83.6 L51.5 88" stroke="#fff" strokeOpacity={0.12} strokeWidth={0.4} fill="none" />
    </g>
  );
  const bowtie = (c: string) => (
    <g fill={c}>
      <path d="M50 82 L45.4 79.8 L45.4 84.2 Z M50 82 L54.6 79.8 L54.6 84.2 Z" />
      <rect x={48.9} y={80.8} width={2.2} height={2.4} rx={0.5} />
    </g>
  );
  const lapels = (c: string) => (
    <g fill={c} stroke="#0007" strokeWidth={0.4}>
      <path d={d`M${50 - nw - 2.6} 78 L${50 - 1.6} 95 L${50 - 7} 92 L${50 - nw - 8.5} 83.5 L${50 - nw - 5.6} 80.6 Z`} />
      <path d={d`M${50 + nw + 2.6} 78 L${50 + 1.6} 95 L${50 + 7} 92 L${50 + nw + 8.5} 83.5 L${50 + nw + 5.6} 80.6 Z`} />
    </g>
  );
  const necklace = (pearls: boolean) => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 10; i++) {
      const k = i / 10;
      const x = (1 - k) * (1 - k) * (50 - nw - 1.5) + 2 * (1 - k) * k * 50 + k * k * (50 + nw + 1.5);
      const y = (1 - k) * (1 - k) * 79 + 2 * (1 - k) * k * 89 + k * k * 79;
      pts.push([x, y]);
    }
    return pearls ? (
      <g fill="#ece6da" stroke="#0004" strokeWidth={0.15}>
        {pts.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={0.75} />
        ))}
      </g>
    ) : (
      <g>
        <path d={d`M${50 - nw - 1.5} 79 Q50 89 ${50 + nw + 1.5} 79`} stroke="#d6b25a" strokeWidth={0.35} fill="none" />
        <circle cx={50} cy={84.2} r={1} fill="#d6b25a" />
      </g>
    );
  };
  switch (f.outfit) {
    case 'suit':
      return f.female ? (
        <>
          {shirtV('#e6e0d2', 90)}
          {lapels(t)}
          {necklace(false)}
        </>
      ) : (
        <>
          {shirtV('#dcd6c8')}
          {collar('#ece6d8')}
          {tie(f.accent)}
          {lapels(t)}
        </>
      );
    case 'evening':
      return f.female ? (
        <>
          <path d={d`M${50 - nw - 4.5} 78.4 L50 95 L${50 + nw + 4.5} 78.4 Q50 80.6 ${50 - nw - 4.5} 78.4 Z`} fill={f.skin} />
          <path d={d`M${50 - nw - 4.5} 78.4 L50 95 L${50 + nw + 4.5} 78.4`} stroke="#fff" strokeOpacity={0.18} strokeWidth={0.6} fill="none" />
          {necklace(true)}
        </>
      ) : (
        <>
          {shirtV('#ece8de')}
          {collar('#f4f0e8')}
          {bowtie('#0b0c0e')}
          {lapels('#26282d')}
        </>
      );
    case 'casual':
      return (
        <>
          {f.age % 2 === 0 && collar('#e2dccd')}
          <path d={d`M${50 - nw - 2.6} 78.6 Q50 84.6 ${50 + nw + 2.6} 78.6`} stroke={t} strokeWidth={2.8} fill="none" />
          <path d={d`M${50 - nw - 2.6} 78.6 Q50 84.6 ${50 + nw + 2.6} 78.6`} stroke="#000" strokeOpacity={0.25} strokeWidth={2.8} fill="none" />
          <path d={d`M${50 - nw - 2.6} 78.6 Q50 84.6 ${50 + nw + 2.6} 78.6`} stroke="#fff" strokeOpacity={0.12} strokeWidth={0.4} strokeDasharray="0.4 0.6" fill="none" />
        </>
      );
    case 'chef':
      return (
        <>
          <path d={d`M${50 - nw - 2} 76.4 L${50 - nw - 2.4} 80.2 Q50 82.8 ${50 + nw + 2.4} 80.2 L${50 + nw + 2} 76.4 Q50 79 ${50 - nw - 2} 76.4 Z`} fill="#f2eee6" stroke="#0002" strokeWidth={0.3} />
          <path d="M46 79.8 Q50 81.4 54 79.8 L50 86.5 Z" fill="#8b2f2f" />
          {[-5.5, 5.5].map((x) => [87, 92].map((y) => <circle key={`${x}${y}`} cx={50 + x} cy={y} r={0.9} fill="#d4cdbd" stroke="#0003" strokeWidth={0.2} />))}
        </>
      );
    case 'uniform':
      return (
        <>
          {shirtV('#e8e4dc')}
          {collar('#f2eee6')}
          {tie('#151a26')}
          {lapels(t)}
          <g stroke="#c9a640" strokeWidth={1.2} strokeLinecap="round">
            <path d={d`M${50 - sw + 5} 85 L${50 - sw + 13} 81.4`} />
            <path d={d`M${50 + sw - 5} 85 L${50 + sw - 13} 81.4`} />
          </g>
          <circle cx={44} cy={93} r={0.9} fill="#d6b25a" />
          <circle cx={56} cy={93} r={0.9} fill="#d6b25a" />
        </>
      );
    case 'sailor':
      return (
        <>
          <g clipPath={`url(#${uid}-torso)`} fill="#24344f">
            {Array.from({ length: 9 }, (_, i) => (
              <rect key={i} x={0} y={81.5 + i * 3.6} width={100} height={1.6} />
            ))}
          </g>
          <path d={d`M${50 - nw - 6} 79 Q50 82.6 ${50 + nw + 6} 79`} stroke="#24344f" strokeWidth={1.2} fill="none" />
        </>
      );
    case 'butler':
      return (
        <>
          <path d={d`M${50 - nw - 3.4} 79 L50 99 L${50 + nw + 3.4} 79 Z`} fill="#3a3c42" />
          <path d={d`M${50 - nw - 1} 78.6 L50 89 L${50 + nw + 1} 78.6 Z`} fill="#f2eee6" />
          <path d={d`M${50 - nw} 78.4 L${50 - 2} 81.5 L${50 - nw + 0.6} 82 Z M${50 + nw} 78.4 L${50 + 2} 81.5 L${50 + nw - 0.6} 82 Z`} fill="#fff" stroke="#0003" strokeWidth={0.2} />
          {bowtie('#0b0c0e')}
          {lapels('#1c1d21')}
          <circle cx={50} cy={92.5} r={0.6} fill="#c9c3b5" />
        </>
      );
    case 'doctor':
      return (
        <>
          {shirtV('#9fb6cc')}
          {collar('#b9cadb')}
          {!f.female && tie(f.accent)}
          {lapels(t)}
          <g stroke="#2b2f35" strokeWidth={1.3} fill="none" strokeLinecap="round">
            <path d={d`M${50 - nw - 3.4} 78.2 C${50 - nw - 5} 86 ${50 - 10} 91 ${50 - 7.5} 96`} />
            <path d={d`M${50 + nw + 3.4} 78.2 C${50 + nw + 5} 86 ${50 + 10} 91 ${50 + 7.5} 96`} />
          </g>
          <circle cx={50 + 11.5} cy={90.5} r={1.7} fill="#9aa3ad" stroke="#2b2f35" strokeWidth={0.6} />
        </>
      );
    case 'artist':
      return (
        <>
          <path d={d`M${50 - nw - 1.2} 68.6 L${50 - nw - 2.4} 80.2 Q50 83.2 ${50 + nw + 2.4} 80.2 L${50 + nw + 1.2} 68.6 Q50 71 ${50 - nw - 1.2} 68.6 Z`} fill={t} />
          <g stroke="#fff" strokeOpacity={0.09} strokeWidth={0.5} fill="none">
            <path d={d`M${50 - nw - 1.4} 72 Q50 74 ${50 + nw + 1.4} 72`} />
            <path d={d`M${50 - nw - 1.8} 75.5 Q50 77.6 ${50 + nw + 1.8} 75.5`} />
          </g>
        </>
      );
    case 'worker':
      return (
        <>
          <path d={d`M${50 - nw + 0.4} 78.6 L50 85 L${50 + nw - 0.4} 78.6 Z`} fill={f.skin} />
          {collar('#5b7593')}
          <path d="M50 85 L50 112" stroke="#0004" strokeWidth={0.5} />
          <path d={d`M${50 - nw - 4.6} 79.5 Q50 87.5 ${50 + nw + 4.6} 79.5`} stroke="#222" strokeWidth={2} fill="none" />
          {[-1, 1].map((s) => (
            <g key={s}>
              <ellipse cx={50 + s * (nw + 5.2)} cy={80} rx={3.2} ry={4} fill="#2a2a2a" />
              <ellipse cx={50 + s * (nw + 5.2)} cy={80} rx={1.9} ry={2.6} fill="#444" />
            </g>
          ))}
        </>
      );
    case 'sport':
      return (
        <>
          {[-1, 1].map((s) => (
            <path key={s} d={d`M${50 + s * (sw + 6)} 97 C${50 + s * (sw + 4)} 89 ${50 + s * (sw - 3)} 83.5 ${50 + s * (nw + 6)} 80.5 L${50 + s * (nw + 4)} 84.5 C${50 + s * (sw - 6)} 86.5 ${50 + s * (sw - 1)} 92 ${50 + s * sw} 99 Z`} fill="#000" opacity={0.2} />
          ))}
          <path d={d`M${50 - nw - 1.4} 69.6 L${50 - nw - 3} 80.4 Q50 83.4 ${50 + nw + 3} 80.4 L${50 + nw + 1.4} 69.6 Q50 72 ${50 - nw - 1.4} 69.6 Z`} fill={t} />
          <path d={d`M${50 - nw - 1.4} 69.6 L${50 - nw - 3} 80.4 Q50 83.4 ${50 + nw + 3} 80.4 L${50 + nw + 1.4} 69.6 Q50 72 ${50 - nw - 1.4} 69.6 Z`} fill="#000" opacity={0.15} />
          <path d="M50 71.6 L50 112" stroke="#d8d8d8" strokeWidth={0.7} strokeDasharray="0.6 0.5" />
          <rect x={49.2} y={77} width={1.6} height={3.2} rx={0.4} fill="#c9c9c9" />
        </>
      );
    case 'press':
      return (
        <>
          <path d={d`M${50 - nw + 0.4} 78.6 L50 85 L${50 + nw - 0.4} 78.6 Z`} fill={f.skin} />
          {collar('#ece8de')}
          <g stroke={f.accent} strokeWidth={1.1}>
            <path d={d`M${50 - nw - 1.2} 78.6 L47.4 96`} />
            <path d={d`M${50 + nw + 1.2} 78.6 L52.6 96`} />
          </g>
        </>
      );
    case 'guard':
      return (
        <>
          {shirtV('#1d1f24')}
          {tie('#0b0c0e')}
          {lapels('#1a1b1f')}
        </>
      );
    case 'photo':
      return (
        <>
          {shirtV('#c9c3b5')}
          {collar('#d8d2c4')}
          {lapels(t)}
          <path d={d`M${50 - sw + 8} 83 L${50 + sw - 7} 112`} stroke="#1a1a1a" strokeWidth={2.4} />
          <rect x={72} y={97} width={17} height={11} rx={1.5} fill="#1e1f22" />
          <circle cx={80.5} cy={103} r={4.2} fill="#2f3135" stroke="#555" strokeWidth={0.6} />
          <circle cx={80.5} cy={103} r={2.2} fill="#0d0e10" />
        </>
      );
    case 'detective':
      // Gabardina con las solapas anchas y el cuello subido, sobre camisa y corbata (o jersey de cuello alto).
      return (
        <>
          {f.female ? shirtV('#1c1d21', 92) : shirtV('#d8d2c4')}
          {!f.female && collar('#e6e0d2')}
          {!f.female && tie(f.accent)}
          <g fill={t} stroke="#0008" strokeWidth={0.45}>
            <path d={d`M${50 - nw - 1} 70.5 L${50 - nw - 6.4} 76 L${50 - nw - 10.5} 86 L${50 - 2} 97 L${50 - 7.5} 89 L${50 - nw - 3.4} 79.4 Z`} />
            <path d={d`M${50 + nw + 1} 70.5 L${50 + nw + 6.4} 76 L${50 + nw + 10.5} 86 L${50 + 2} 97 L${50 + 7.5} 89 L${50 + nw + 3.4} 79.4 Z`} />
          </g>
          <g stroke="#0006" strokeWidth={0.5} fill="none">
            <path d={d`M${50 - nw - 8.8} 84.6 L${50 - 6.4} 90`} />
            <path d={d`M${50 + nw + 8.8} 84.6 L${50 + 6.4} 90`} />
          </g>
          {[-1, 1].map((k) => (
            <circle key={k} cx={50 + k * 9.6} cy={101} r={1.1} fill="#2a2520" stroke="#0007" strokeWidth={0.3} />
          ))}
        </>
      );
    case 'smock':
      return (
        <>
          {collar('#e8e2d4')}
          <path d={d`M${50 - nw - 2.2} 79 L50 90 L${50 + nw + 2.2} 79`} stroke="#0004" strokeWidth={0.6} fill="none" />
          <rect x={50 - sw + 11} y={87.5} width={8} height={7} rx={0.6} fill={t} stroke="#0004" strokeWidth={0.4} />
          {[
            ['#8b2f2f', 0],
            ['#2f5f63', 2.2],
            ['#c9a640', 4.4],
          ].map(([c, dx]) => (
            <g key={c as string}>
              <path d={d`M${50 - sw + 13 + (dx as number)} 87.6 L${50 - sw + 12.4 + (dx as number)} 82.6`} stroke="#6b5640" strokeWidth={0.7} />
              <circle cx={50 - sw + 12.4 + (dx as number)} cy={82.2} r={0.55} fill={c as string} />
            </g>
          ))}
        </>
      );
  }
}

function Hat({ f }: { f: Face }) {
  const T = f.topY;
  const fw = f.fw;
  if (f.outfit === 'chef')
    return (
      <g>
        <path d={d`M${50 - fw + 0.5} ${T + 5} L${50 - fw + 1.5} ${T - 8} C${50 - fw - 3.5} ${T - 15} ${50 - 7} ${T - 21} 50 ${T - 18} C${50 + 7} ${T - 21} ${50 + fw + 3.5} ${T - 15} ${50 + fw - 1.5} ${T - 8} L${50 + fw - 0.5} ${T + 5} Z`} fill="#efebe3" stroke="#0002" strokeWidth={0.3} />
        <path d={d`M${50 - fw + 0.3} ${T + 0.6} L${50 + fw - 0.3} ${T + 0.6} L${50 + fw - 0.5} ${T + 5.4} L${50 - fw + 0.5} ${T + 5.4} Z`} fill="#e0dbd0" />
        {[-6, -2, 2, 6].map((x) => (
          <path key={x} d={d`M${50 + x} ${T - 7} L${50 + x * 1.05} ${T}`} stroke="#0001" strokeWidth={0.6} />
        ))}
      </g>
    );
  if (f.outfit === 'uniform')
    return (
      <g>
        <path d={d`M${50 - fw - 2.6} ${T + 6} C${50 - fw - 4} ${T - 4} ${50 - 8} ${T - 8} 50 ${T - 8} C${50 + 8} ${T - 8} ${50 + fw + 4} ${T - 4} ${50 + fw + 2.6} ${T + 6} Z`} fill={f.tone} />
        <path d={d`M${50 - fw - 1.7} ${T + 3} L${50 + fw + 1.7} ${T + 3} L${50 + fw + 1.2} ${T + 7.6} L${50 - fw - 1.2} ${T + 7.6} Z`} fill="#0f1522" />
        <path d={d`M${50 - fw - 1.6} ${T + 3.6} L${50 + fw + 1.6} ${T + 3.6}`} stroke="#c9a640" strokeWidth={0.6} />
        <path d={d`M50 ${T - 1.6} l2 1 l-0.6 2.6 l-1.4 0.9 l-1.4 -0.9 l-0.6 -2.6 Z`} fill="#d6b25a" />
        <path d={d`M${50 - fw + 0.4} ${T + 7.2} Q50 ${T + 12.6} ${50 + fw - 0.4} ${T + 7.2} Q50 ${T + 9.2} ${50 - fw + 0.4} ${T + 7.2} Z`} fill="#08090b" />
        <path d={d`M${50 - 6} ${T + 9.4} Q50 ${T + 10.6} ${50 + 6} ${T + 9.4}`} stroke="#fff" strokeOpacity={0.25} strokeWidth={0.5} fill="none" />
      </g>
    );
  if (f.outfit === 'detective')
    // Sombrero de fieltro: copa estrecha con el pellizco arriba, cinta oscura y ala que baja por delante.
    return (
      <g>
        <path d={d`M${50 - fw - 1.4} ${T + 7.6} L${50 - fw + 0.8} ${T - 4.6} Q${50 - fw + 1.6} ${T - 8.2} ${50 - 5.4} ${T - 7.8} Q50 ${T - 5.6} ${50 + 5.4} ${T - 7.8} Q${50 + fw - 1.6} ${T - 8.2} ${50 + fw - 0.8} ${T - 4.6} L${50 + fw + 1.4} ${T + 7.6} Z`} fill="#2b2826" />
        <path d={d`M${50 - 4.6} ${T - 7.2} Q50 ${T - 3.4} ${50 + 4.6} ${T - 7.2}`} stroke="#000a" strokeWidth={0.8} fill="none" />
        <path d={d`M${50 - fw + 2.6} ${T - 5.6} Q${50 - fw + 4} ${T - 1} ${50 - fw + 3.4} ${T + 3}`} stroke="#fff" strokeOpacity={0.08} strokeWidth={0.8} fill="none" />
        <path d={d`M${50 - fw - 0.9} ${T + 3.6} L${50 + fw + 0.9} ${T + 3.6} L${50 + fw + 1.3} ${T + 7.2} L${50 - fw - 1.3} ${T + 7.2} Z`} fill="#0d0c0c" />
        <path d={d`M${50 - fw - 10.5} ${T + 8.4} Q50 ${T + 3.8} ${50 + fw + 10.5} ${T + 8.4} Q${50 + fw + 5} ${T + 11.8} 50 ${T + 10.8} Q${50 - fw - 5} ${T + 11.8} ${50 - fw - 10.5} ${T + 8.4} Z`} fill="#1f1d1b" />
        <path d={d`M${50 - fw - 9} ${T + 8.6} Q50 ${T + 5} ${50 + fw + 9} ${T + 8.6}`} stroke="#fff" strokeOpacity={0.1} strokeWidth={0.5} fill="none" />
      </g>
    );
  return null;
}

/** Los grupos que mueven la cabeza de la cara viva; sin ella, los hijos tal cual. */
function HeadRig({ live, children }: { live?: boolean; children: React.ReactNode }) {
  if (!live) return <>{children}</>;
  return (
    <g className="lf-breathe">
      <g className="lf-sway">
        <g className="lf-nod">{children}</g>
      </g>
    </g>
  );
}

/** El grano de la foto, en una capa aparte encima de la cara viva. */
export function Grain({ seed, light }: { seed: number; light: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9-]/g, '');
  return (
    <svg className="mug-grain" viewBox="0 0 100 110" aria-hidden>
      <filter id={`${uid}-g`} x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={seed} stitchTiles="stitch" />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width="100" height="110" filter={`url(#${uid}-g)`} opacity={light ? 0.05 : 0.09} />
    </svg>
  );
}

/**
 * Tipo de foto (fase 36, realismo): «id», la foto de carné de un sospechoso (fondo claro y liso, luz de frente);
 * «photo», la foto de la víctima que da la familia; «booking», la reseña policial del detenido (regla de estatura y
 * cartel), que solo sale cuando el culpable ya está detenido.
 */
export type PhotoKind = 'id' | 'photo' | 'booking';

export function Portrait({
  f,
  mood,
  uid,
  placard,
  kind = 'booking',
  live,
}: {
  f: Face;
  mood?: Mood;
  uid: string;
  placard?: string;
  kind?: PhotoKind;
  /** Fase 41A: cara viva. El grano va entonces en una capa aparte (no se repinta con cada respiración). */
  live?: boolean;
}) {
  const light = kind === 'id';
  const sw = (f.female ? 30 : 34) * f.build;
  const nw = f.female ? 5.6 : 7.2;
  const tint = TINTS[Math.floor(f.fw * 10) % TINTS.length];
  const torso = d`M${50 - sw - 8} 112 C${50 - sw - 6} 92 ${50 - sw} 83 ${50 - nw - 5} 78.5 Q50 81 ${50 + nw + 5} 78.5 C${50 + sw} 83 ${50 + sw + 6} 92 ${50 + sw + 8} 112 Z`;
  return (
    <>
      <defs>
        <linearGradient id={`${uid}-bg`} x1="0" x2="0" y1="0" y2="1">
          {kind === 'id' ? (
            <>
              <stop offset="0" stopColor="#e4e7ea" />
              <stop offset="1" stopColor="#c6ccd3" />
            </>
          ) : kind === 'photo' ? (
            <>
              <stop offset="0" stopColor="#8c8478" />
              <stop offset="1" stopColor="#3f3b36" />
            </>
          ) : (
            <>
              <stop offset="0" stopColor={tint} />
              <stop offset="1" stopColor="#0e1115" />
            </>
          )}
        </linearGradient>
        <radialGradient id={`${uid}-spot`} cx="50%" cy="36%" r="48%">
          <stop offset="0" stopColor="#fff" stopOpacity={light ? 0.35 : 0.16} />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        {/* sombra suave de la cabeza en la pared del fotomatón (la luz entra algo por la izquierda) */}
        <radialGradient id={`${uid}-shadow`} cx="58%" cy="46%" r="34%">
          <stop offset="0" stopColor="#000" stopOpacity="0.2" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-vig`} cx="50%" cy="45%" r="75%">
          <stop offset="0.6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity={light ? 0.16 : kind === 'photo' ? 0.4 : 0.55} />
        </radialGradient>
        <linearGradient id={`${uid}-neck`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={f.shade} />
          <stop offset="0.7" stopColor={f.skin} />
        </linearGradient>
        <linearGradient id={`${uid}-cloth`} x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity={f.light > 0 ? 0.35 : 0} />
          <stop offset="1" stopColor="#000" stopOpacity={f.light > 0 ? 0 : 0.35} />
        </linearGradient>
        <clipPath id={`${uid}-torso`}>
          <path d={torso} />
        </clipPath>
        <filter id={`${uid}-grain`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={Math.round(f.fw * 7)} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
      </defs>
      <rect width="100" height="110" fill={`url(#${uid}-bg)`} />
      <rect width="100" height="110" fill={`url(#${uid}-spot)`} />
      {light && <rect width="100" height="110" fill={`url(#${uid}-shadow)`} />}
      {kind === 'booking' &&
        [20, 35, 50, 65, 80, 95].map((y) => (
          <g key={y}>
            <line x1="0" x2="100" y1={y} y2={y} stroke="#ffffff1c" strokeWidth="0.6" />
            <line x1="0" x2="8" y1={y} y2={y} stroke="#ffffff55" strokeWidth="0.8" />
          </g>
        ))}
      <g transform="translate(50 64) scale(1.15) translate(-50 -64)">
        {/* Con la cara viva, la cabeza respira, se balancea y da respingos (lf-breathe, lf-sway, lf-nod) y el pecho
            sube y baja (lf-chest); el pelo de detrás va con la cabeza aunque se pinte antes que el cuello. */}
        <HeadRig live={live}>
          <HeadBack f={f} />
        </HeadRig>
        <g className={live ? 'lf-chest' : undefined}>
          <path d={d`M${50 - nw} 58 C${50 - nw} 66 ${50 - nw - 0.6} 74 ${50 - nw - 1.8} 80 L${50 + nw + 1.8} 80 C${50 + nw + 0.6} 74 ${50 + nw} 66 ${50 + nw} 58 Z`} fill={`url(#${uid}-neck)`} />
          {live && (
            // La nuez que sube y baja al tragar saliva (lf-swallow).
            <g className="lf-throat">
              <ellipse cx={50} cy={71.5} rx={f.female ? 1.1 : 1.5} ry={f.female ? 0.7 : 1} fill={f.shade} opacity={0.75} />
              <ellipse cx={50 + f.light * 0.3} cy={70.8} rx={f.female ? 0.7 : 1} ry={0.35} fill="#fff" opacity={0.22} />
            </g>
          )}
          <path d={torso} fill={f.tone} />
          <Outfit f={f} sw={sw} nw={nw} uid={uid} />
          <path d={torso} fill={`url(#${uid}-cloth)`} />
        </g>
        <HeadRig live={live}>
          <Head f={f} uid={uid} mood={mood} live={live} />
          <Hat f={f} />
          {f.outfit === 'guard' && (
            <path d={d`M${50 - f.fw - 0.4} 52 c-1.2 3 1.2 4 0 7 c-1.2 3 1.2 4 0 7 L${50 - f.fw - 2} 80`} stroke="#d6dde4" strokeWidth={0.45} fill="none" opacity={0.75} />
          )}
        </HeadRig>
      </g>
      <rect width="100" height="110" fill={`url(#${uid}-vig)`} />
      {!live && <rect width="100" height="110" filter={`url(#${uid}-grain)`} opacity={light ? 0.05 : 0.09} />}
      {placard && kind === 'booking' && <Placard text={placard} />}
    </>
  );
}

/** La foto 3D ya revelada (o su fondo, mientras tanto) y, en la reseña, el cartel con el número. */
function Print({ url, kind, placard }: { url: string | null; kind: PhotoKind; placard: string }) {
  const bg = kind === 'id' ? '#ccd2d8' : kind === 'photo' ? '#5d574f' : '#1b2129';
  return (
    <>
      <rect width="100" height="110" fill={bg} />
      {url && <image className="mug-print" href={url} width="100" height="110" preserveAspectRatio="none" />}
      {url && kind === 'booking' && <Placard text={placard} />}
    </>
  );
}

function Placard({ text }: { text: string }) {
  return (
    <>
      <rect x="31" y="95" width="38" height="11" rx="1.2" fill="#d8d2c2" />
      <text x="50" y="102.8" textAnchor="middle" fontSize="6.4" fontFamily="Courier Prime, monospace" fill="#111">
        {text}
      </text>
    </>
  );
}

/** Ficha policial con retrato. No muestra rasgos que sean pistas (color de pelo, altura, tabaco…). */
export function Mugshot({
  person,
  name,
  label,
  size = 84,
  marked,
  mood,
  victim,
  booking,
  photo,
  live,
}: {
  person: Pick<Person, 'gender' | 'avatar' | 'age' | 'outfit'>;
  name?: string;
  label?: string;
  size?: number;
  marked?: 'cleared' | 'suspect';
  mood?: Mood;
  victim?: boolean;
  /** Reseña policial: solo para el culpable ya detenido (resultado y final en la tele). */
  booking?: boolean;
  /** Fuerza el fondo: «photo» es una pared, para la cámara de la sala de interrogatorios. */
  photo?: PhotoKind;
  /** Fase 41A: la cara viva del interrogatorio y el careo (respira, parpadea, mira, suda con los nervios). */
  live?: LiveSpec;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const f = faceOf(person);
  const kind: PhotoKind = photo ?? (booking ? 'booking' : victim ? 'photo' : 'id');
  const svg = useRef<SVGSVGElement>(null);
  useLiveFace(svg, live, mood === 'angry');
  const look = live ? liveLook(live.nerves) : null;
  // Fase 50: la cara en 3D. Mientras se revela la foto, solo el fondo; si el aparato no puede, el dibujo de siempre.
  const shot = { kind, mood: mood ?? 'calm' } as const;
  const print = useHeadPhoto(person, shot, size);
  const cv = useRef<HTMLCanvasElement>(null);
  const moving = useHeadLive(cv, svg, !!live && print !== false, person, shot, look);
  const px = Math.min(720, Math.round(size * (typeof window === 'undefined' ? 1 : Math.min(2, window.devicePixelRatio || 1))));
  const drawn = print === false;
  const placard = String((person.avatar % 9000) + 1000);
  const vars = look ? ({ '--breath': `${look.breath}s`, '--sway': look.sway, '--sweat': look.sweat, '--flush': look.flush } as React.CSSProperties) : undefined;
  return (
    <div className={`mugshot ${marked ?? ''} ${victim ? 'victim' : ''}`} data-photo={kind} data-live={live ? Math.round(live.nerves) : undefined} data-head={drawn ? undefined : moving ? 'live' : print ? 'photo' : 'wait'} style={{ width: size }}>
      <svg
        ref={svg}
        className={live ? (drawn ? 'live-face' : 'live-head') : undefined}
        style={vars}
        viewBox="0 0 100 110"
        width={size}
        height={size * 1.1}
        {...(name || label ? { role: 'img', 'aria-label': name ?? label } : { 'aria-hidden': true })}
      >
        {drawn ? <Portrait f={f} uid={uid} mood={mood} kind={kind} placard={placard} live={!!live} /> : <Print url={print} kind={kind} placard={placard} />}
      </svg>
      {live && !drawn && <canvas ref={cv} className="mug-live" width={px} height={Math.round(px * 1.1)} data-on={moving || undefined} aria-hidden />}
      {live && <Grain seed={Math.round(f.fw * 7)} light={kind === 'id'} />}
      {name && <div className="mugshot-name">{name}</div>}
      {marked === 'cleared' && <div className="mug-x" aria-hidden />}
      {marked === 'suspect' && <div className="mug-ring" aria-hidden />}
    </div>
  );
}
