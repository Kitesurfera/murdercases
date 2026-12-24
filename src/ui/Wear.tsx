// La ropa y los sombreros de los retratos: la de cada oficio (personajes) y la que se elige en el avatar.
import { mixHex, type Face, type Wear } from './face';
import { d, hatOf } from './Hair';

const wearOf = (f: Face): Wear => f.wear ?? f.outfit;

/** ¿La prenda tiene su propio color (bata, chaquetilla, rayas, esmoquin…)? Entonces el editor no ofrece colores. */
export const ownColour = (w: Wear, female: boolean) => w === 'chef' || w === 'sailor' || w === 'doctor' || w === 'butler' || (w === 'evening' && !female);

/** Color del torso: en las prendas que tienen su propio color (bata, chaquetilla, rayas…), ese. */
export function torsoTone(f: Face): string {
  if (!f.wear) return f.tone;
  const fixed: Partial<Record<Wear, string>> = { chef: '#e4e0d6', sailor: '#e6e2d8', doctor: '#e8e6e0', butler: '#121316' };
  return fixed[f.wear] ?? (f.wear === 'evening' && !f.female ? '#141518' : f.tone);
}

/** Ropa: dibujada sobre el torso, alrededor del cuello (lo de abajo lo tapa la placa). */
export function Outfit({ f, sw, nw, uid }: { f: Face; sw: number; nw: number; uid: string }) {
  const t = torsoTone(f);
  const w = wearOf(f);
  const deep = mixHex(t.length === 7 ? t : '#333333', '#000000', 0.42);
  const pale = mixHex(t.length === 7 ? t : '#333333', '#ffffff', 0.2);
  const shirtV = (c: string, depth = 93) => (
    <g>
      <path d={d`M${50 - nw - 1.5} 78.6 L50 ${depth} L${50 + nw + 1.5} 78.6 Q50 81.2 ${50 - nw - 1.5} 78.6 Z`} fill={c} />
      <path d={d`M${50 - nw - 0.6} 79 Q50 84.6 ${50 + nw + 0.6} 79 L50 ${depth - 3} Z`} fill="#000" opacity={0.1} />
    </g>
  );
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
      <path d="M48.8 83.5 L51.2 83.5 L51 84.4 L49 84.4 Z" fill="#000" opacity={0.35} />
      <path d="M48.4 80.8 L49.6 80.8 L49.5 83.4 L49 83.4 Z M49.2 84.6 L50 84.6 L49.8 96.6 L48.3 95.6 Z" fill="#fff" opacity={0.16} />
      <path d="M48.9 87 L51.6 85.8 M48.5 90 L52 88.4 M48.2 93 L52.3 91.2 M48.6 95.8 L52.3 94.2" stroke="#fff" strokeOpacity={0.22} strokeWidth={0.4} fill="none" />
    </g>
  );
  const bowtie = (c: string) => (
    <g fill={c}>
      <path d="M50 82 L45.4 79.8 L45.4 84.2 Z M50 82 L54.6 79.8 L54.6 84.2 Z" />
      <rect x={48.9} y={80.8} width={2.2} height={2.4} rx={0.5} />
    </g>
  );
  const lapels = (c: string) => {
    const side = (s: 1 | -1) =>
      d`M${50 + s * (nw + 2.4)} 78 C${50 + s * (nw + 1.4)} 85 ${50 + s * 5} 90 ${50 + s * 1.4} 97.5 L${50 + s * 7.4} 91.6 L${50 + s * (nw + 5.4)} 87.4 L${50 + s * (nw + 4.6)} 85.4 L${50 + s * (nw + 9)} 84.4 C${50 + s * (nw + 8)} 81.6 ${50 + s * (nw + 6.6)} 80.6 ${50 + s * (nw + 5)} 79.6 Z`;
    return (
      <g>
        <path d={side(-1)} fill="#000" opacity={0.3} transform="translate(-0.7 1)" />
        <path d={side(1)} fill="#000" opacity={0.3} transform="translate(0.7 1)" />
        <path d={side(-1)} fill={mixHex(c, '#ffffff', f.light < 0 ? 0.12 : 0.03)} stroke="#0008" strokeWidth={0.3} />
        <path d={side(1)} fill={mixHex(c, '#ffffff', f.light > 0 ? 0.12 : 0.03)} stroke="#0008" strokeWidth={0.3} />
        <path d={d`M50.6 97.6 L50.6 112`} stroke="#000" strokeWidth={0.5} opacity={0.5} />
        <circle cx={51.8} cy={102} r={0.95} fill="#0b0b0c" stroke="#fff" strokeOpacity={0.18} strokeWidth={0.2} />
      </g>
    );
  };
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
  switch (w) {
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
          <path d={d`M${50 + nw + 12} 95.6 l1.4 -2.6 l1.5 1.4 l1.6 -2 l1.6 3 Z`} fill="#e8e2d4" />
          <path d={d`M${50 + nw + 11.6} 95.6 l6.8 -0.3`} stroke="#000" strokeWidth={0.45} opacity={0.5} />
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
          {lapels(f.wear ? t : '#26282d')}
        </>
      );
    case 'casual':
      return (
        <>
          {f.age % 2 === 0 && collar('#e2dccd')}
          <path d={d`M${50 - nw - 2.6} 78.6 Q50 84.6 ${50 + nw + 2.6} 78.6`} stroke={t} strokeWidth={2.8} fill="none" />
          <path d={d`M${50 - nw - 2.6} 78.6 Q50 84.6 ${50 + nw + 2.6} 78.6`} stroke="#000" strokeOpacity={0.25} strokeWidth={2.8} fill="none" />
          <path d={d`M${50 - nw - 2.6} 78.6 Q50 84.6 ${50 + nw + 2.6} 78.6`} stroke="#fff" strokeOpacity={0.12} strokeWidth={2.4} strokeDasharray="0.35 0.75" fill="none" />
        </>
      );
    case 'turtle':
      return (
        <>
          <path d={d`M${50 - nw - 1.2} 68.4 L${50 - nw - 3} 80.4 Q50 84 ${50 + nw + 3} 80.4 L${50 + nw + 1.2} 68.4 Q50 71 ${50 - nw - 1.2} 68.4 Z`} fill={t} />
          <path d={d`M${50 - nw - 1.7} 73.4 Q50 76.6 ${50 + nw + 1.7} 73.4 L${50 + nw + 1.5} 75 Q50 78.4 ${50 - nw - 1.5} 75 Z`} fill="#000" opacity={0.28} />
          <path d={Array.from({ length: 9 }, (_, i) => d`M${50 - nw + (i * nw) / 4} ${69.6 + Math.sin((i / 8) * Math.PI) * 1.2} l${(i - 4) * 0.22} 10.6 `).join('')} stroke={deep} strokeWidth={0.4} fill="none" opacity={0.55} />
        </>
      );
    case 'tee':
      return (
        <>
          <path d={d`M${50 - nw - 3.4} 78.2 Q50 88 ${50 + nw + 3.4} 78.2 Q50 80.6 ${50 - nw - 3.4} 78.2 Z`} fill={f.skin} />
          <path d={d`M${50 - nw - 3} 78.8 Q50 82.6 ${50 + nw + 3} 78.8 Q50 85 ${50 - nw - 3} 78.8 Z`} fill={f.shade} opacity={0.5} />
          <path d={d`M${50 - nw - 3.6} 78.2 Q50 88.4 ${50 + nw + 3.6} 78.2`} stroke={deep} strokeWidth={1.3} fill="none" />
          <path d={d`M${50 - nw - 3.9} 78.6 Q50 89.4 ${50 + nw + 3.9} 78.6`} stroke={pale} strokeWidth={0.35} fill="none" opacity={0.6} />
        </>
      );
    case 'hoodie':
      return (
        <>
          <path d={d`M${50 - nw - 8} 80.6 C${50 - nw - 7} 72 ${50 - nw - 3} 69 ${50 - nw - 0.4} 68.4 C${50 - nw - 1} 78 ${50 - 4} 84 50 86.6 C${50 + 4} 84 ${50 + nw + 1} 78 ${50 + nw + 0.4} 68.4 C${50 + nw + 3} 69 ${50 + nw + 7} 72 ${50 + nw + 8} 80.6 C${50 + nw + 4} 87 ${50 + 3} 90 50 91.4 C${50 - 3} 90 ${50 - nw - 4} 87 ${50 - nw - 8} 80.6 Z`} fill={pale} />
          <path d={d`M${50 - nw - 0.4} 68.4 C${50 - nw - 1} 78 ${50 - 4} 84 50 86.6 C${50 + 4} 84 ${50 + nw + 1} 78 ${50 + nw + 0.4} 68.4 C${50 + nw - 0.4} 76 ${50 + 3.4} 81 50 83.4 C${50 - 3.4} 81 ${50 - nw + 0.4} 76 ${50 - nw - 0.4} 68.4 Z`} fill={deep} />
          <path d={d`M${50 - nw - 6.6} 82 C${50 - nw - 3} 86 ${50 - 3} 88.6 50 90 C${50 + 3} 88.6 ${50 + nw + 3} 86 ${50 + nw + 6.6} 82`} stroke={deep} strokeWidth={0.5} fill="none" opacity={0.7} />
          <path d="M46.4 87.6 C46 92 46.8 96 46 100.4 M53.6 87.6 C54 92 53.2 95 54 98.6" stroke="#ece6da" strokeWidth={0.95} fill="none" strokeLinecap="round" />
          <path d="M46 100.2 v2 M54 98.4 v2" stroke="#8a8478" strokeWidth={1.1} strokeLinecap="round" />
        </>
      );
    case 'leather':
      return (
        <>
          <path d={d`M${50 - nw - 2.4} 78.4 Q50 86 ${50 + nw + 2.4} 78.4 L${50 + 4} 112 L${50 - 4} 112 Z`} fill="#dcd6c8" />
          <path d={d`M${50 - nw - 2} 79 Q50 86.6 ${50 + nw + 2} 79`} stroke="#0003" strokeWidth={1.2} fill="none" />
          {([-1, 1] as const).map((s) => (
            <g key={s}>
              <path d={d`M${50 + s * (nw + 1.6)} 76 L${50 + s * (nw + 5.4)} 79 L${50 + s * (nw + 11)} 90.4 L${50 + s * (nw + 5.4)} 92 L${50 + s * 3.6} 100 L${50 + s * 3.6} 112 L${50 + s * 8} 112 L${50 + s * 8} 99 Z`} fill={pale} stroke="#0009" strokeWidth={0.4} />
              <path d={d`M${50 + s * (nw + 2)} 77.4 L${50 + s * (nw + 6.6)} 88.6 L${50 + s * 4.2} 98`} stroke="#fff" strokeWidth={0.55} fill="none" opacity={0.28} />
              <path d={d`M${50 + s * 4.4} 101 V112`} stroke="#c4c9ce" strokeWidth={0.7} strokeDasharray="0.5 0.45" />
              <circle cx={50 + s * (nw + 8.6)} cy={89.2} r={0.65} fill="#c4c9ce" />
              <path d={d`M${50 + s * (sw - 4)} 86 C${50 + s * (sw - 1)} 92 ${50 + s * (sw + 1)} 100 ${50 + s * (sw + 1)} 111 M${50 + s * (sw - 10)} 84.4 q${s * 3} 0.6 ${s * 5} 2.4`} stroke="#fff" strokeWidth={0.8} fill="none" strokeLinecap="round" opacity={0.16} />
            </g>
          ))}
        </>
      );
    case 'denim':
      return (
        <>
          <path d={d`M${50 - nw + 0.4} 78.6 L50 88 L${50 + nw - 0.4} 78.6 Z`} fill={f.skin} />
          <path d={d`M${50 - nw + 0.4} 78.6 Q50 84 ${50 + nw - 0.4} 78.6 L50 83 Z`} fill={f.shade} opacity={0.5} />
          {([-1, 1] as const).map((s) => (
            <g key={s}>
              <path d={d`M${50 + s * (nw + 1.6)} 76.6 L${50 + s * 0.8} 87.6 L${50 + s * (nw - 0.4)} 91.4 L${50 + s * (nw + 4.6)} 81.4 Z`} fill={pale} stroke="#0006" strokeWidth={0.35} />
              <path d={d`M${50 + s * 2.2} 87.8 L${50 + s * (nw - 0.6)} 90.2 L${50 + s * (nw + 3.4)} 81.6`} stroke="#d9a653" strokeWidth={0.35} fill="none" strokeDasharray="0.8 0.5" opacity={0.85} />
              <path d={d`M${50 + s * 10} 98 h${s * 9} v7 l${-s * 4.5} 2.4 l${-s * 4.5} -2.4 Z`} fill="none" stroke="#d9a653" strokeWidth={0.4} strokeDasharray="0.8 0.5" opacity={0.7} />
            </g>
          ))}
          <path d="M50 88 V112" stroke={deep} strokeWidth={0.6} />
          {[91.6, 98, 104.4].map((y) => (
            <circle key={y} cx={51.6} cy={y} r={0.75} fill="#c9b98f" stroke="#0005" strokeWidth={0.2} />
          ))}
        </>
      );
    case 'cape':
      // La capa de cuadros con esclavina de los detectives de antes.
      return (
        <>
          {shirtV('#e6e0d2')}
          {collar('#f0eadc')}
          {f.female ? necklace(false) : tie('#5f1f31')}
          <g clipPath={`url(#${uid}-torso)`}>
            <path d={Array.from({ length: 13 }, (_, i) => d`M${6 + i * 7.4} 76 V112 `).join('') + Array.from({ length: 6 }, (_, i) => d`M0 ${80 + i * 6.2} H100 `).join('')} stroke={deep} strokeWidth={1.5} opacity={0.42} />
            <path d={Array.from({ length: 13 }, (_, i) => d`M${9.4 + i * 7.4} 76 V112 `).join('') + Array.from({ length: 6 }, (_, i) => d`M0 ${83 + i * 6.2} H100 `).join('')} stroke={pale} strokeWidth={0.45} opacity={0.75} />
          </g>
          <path d={d`M${50 - nw - 4} 78.6 L50 95 L${50 + nw + 4} 78.6 L${50 + nw + 1.4} 78.4 L50 90.6 L${50 - nw - 1.4} 78.4 Z`} fill={deep} />
          {([-1, 1] as const).map((s) => (
            <path key={s} d={d`M${50 + s * (nw + 1)} 74.6 L${50 + s * (nw + 7.6)} 80 L${50 + s * (nw + 6)} 87.4 L${50 + s * 2.6} 91 Z`} fill={pale} stroke="#0007" strokeWidth={0.4} />
          ))}
          <path d={d`M${50 - 4} 92.6 Q50 95 ${50 + 4} 92.6`} stroke="#d6b25a" strokeWidth={0.8} fill="none" />
          <circle cx={46} cy={92.4} r={1.1} fill="#d6b25a" stroke="#0005" strokeWidth={0.2} />
          <circle cx={54} cy={92.4} r={1.1} fill="#d6b25a" stroke="#0005" strokeWidth={0.2} />
          <path d={d`M${50 - sw - 5} 100 Q${50 - sw + 8} 106 ${50 - 3} 104 M${50 + sw + 5} 100 Q${50 + sw - 8} 106 ${50 + 3} 104`} stroke="#000" strokeWidth={0.9} fill="none" opacity={0.35} />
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
          {lapels('#24262b')}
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
          {lapels('#22242a')}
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

/** Pliegues de la manga y luz en los hombros: van encima de toda la ropa. */
export function Folds({ f, sw, nw }: { f: Face; sw: number; nw: number }) {
  const l = f.light;
  return (
    <g fill="none" strokeLinecap="round">
      <path d={d`M${50 - sw - 1} 112 C${50 - sw + 1} 104 ${50 - sw + 1.6} 98 ${50 - sw + 4.6} 93 M${50 + sw + 1} 112 C${50 + sw - 1} 104 ${50 + sw - 1.6} 98 ${50 + sw - 4.6} 93`} stroke="#000" strokeWidth={1} opacity={0.26} />
      <path d={d`M${50 - sw + 5} 112 Q${50 - sw + 5.4} 105 ${50 - sw + 8.4} 100 M${50 + sw - 5} 112 Q${50 + sw - 5.4} 105 ${50 + sw - 8.4} 100`} stroke="#000" strokeWidth={0.7} opacity={0.16} />
      <path d={d`M${50 + l * (nw + 8)} 80.4 C${50 + l * (sw - 6)} 83.4 ${50 + l * (sw + 0.6)} 87 ${50 + l * (sw + 3.6)} 95`} stroke="#fff" strokeWidth={1.1} opacity={0.2} />
      <path d={d`M${50 - l * (sw - 3)} 85.8 C${50 - l * (sw + 1.4)} 88.6 ${50 - l * (sw + 3)} 92 ${50 - l * (sw + 5)} 98`} stroke="#bcd3ee" strokeWidth={0.8} opacity={0.22} />
    </g>
  );
}

/** Sombreros. Los del oficio van con sus colores; los del avatar, con el que se elija. */
export function Hat({ f }: { f: Face }) {
  const hat = hatOf(f);
  if (!hat || hat === 'scarf') return null;
  const T = f.topY;
  const w = f.fw;
  const l = f.light;
  const c = f.hatC ?? (hat === 'police' ? f.tone : '#2b2826');
  const dk = mixHex(c, '#000000', 0.42);
  const md = mixHex(c, '#000000', 0.2);
  const lt = mixHex(c, '#ffffff', 0.22);
  // La sombra del ala en la frente.
  const cast = (y: number, o = 0.3) => <path d={d`M${50 - w + 0.3} ${T + 8} Q50 ${T + 6} ${50 + w - 0.3} ${T + 8} L${50 + w - 0.4} ${y} Q50 ${y + 2.4} ${50 - w + 0.4} ${y} Z`} fill="#1c0d0a" opacity={o * 0.8} />;
  switch (hat) {
    case 'chef':
      return (
        <g>
          {cast(T + 8.6, 0.2)}
          <path d={d`M${50 - w + 0.5} ${T + 5} L${50 - w + 1.5} ${T - 8} C${50 - w - 5} ${T - 14} ${50 - 10} ${T - 22} ${50 - 4} ${T - 18} C${50 - 1} ${T - 22} ${50 + 5} ${T - 21.4} ${50 + 5.6} ${T - 18.4} C${50 + 12} ${T - 21.6} ${50 + w + 4.6} ${T - 14} ${50 + w - 1.5} ${T - 8} L${50 + w - 0.5} ${T + 5} Z`} fill="#f2eee6" />
          <path d={d`M${50 - l * (w - 1.6)} ${T - 8} C${50 - l * (w + 4.4)} ${T - 14} ${50 - l * 12} ${T - 21.4} ${50 - l * 5.6} ${T - 18.4} C${50 - l * 8} ${T - 13} ${50 - l * 9} ${T - 4} ${50 - l * 8.6} ${T + 1} L${50 - l * (w - 0.6)} ${T + 1} Z`} fill="#8f97a5" opacity={0.3} />
          <path d={d`M${50 - 4} ${T - 18} Q${50 - 5.4} ${T - 13} ${50 - 4.6} ${T - 7} M${50 + 5.6} ${T - 18.4} Q${50 + 4.4} ${T - 13} ${50 + 5} ${T - 6} M${50 - 9} ${T - 8} L${50 - 8.6} ${T} M${50} ${T - 9} L50 ${T} M${50 + 9.4} ${T - 9} L${50 + 9} ${T}`} stroke="#8f8a80" strokeWidth={0.5} fill="none" strokeLinecap="round" opacity={0.6} />
          <path d={d`M${50 - w + 0.1} ${T + 0.4} Q50 ${T + 1.8} ${50 + w - 0.1} ${T + 0.4} L${50 + w - 0.3} ${T + 5.4} Q50 ${T + 7.2} ${50 - w + 0.3} ${T + 5.4} Z`} fill="#dfdacd" />
          <path d={d`M${50 - w + 0.1} ${T + 0.4} Q50 ${T + 1.8} ${50 + w - 0.1} ${T + 0.4}`} stroke="#8f8a80" strokeWidth={0.4} fill="none" opacity={0.7} />
        </g>
      );
    case 'police':
      return (
        <g>
          {cast(T + 13.4, 0.26)}
          <path d={d`M${50 - w - 1.6} ${T + 4} C${50 - w - 6.4} ${T - 2} ${50 - w - 3.4} ${T - 5.4} ${50 - 9} ${T - 7.6} Q50 ${T - 10} ${50 + 9} ${T - 7.6} C${50 + w + 3.4} ${T - 5.4} ${50 + w + 6.4} ${T - 2} ${50 + w + 1.6} ${T + 4} Z`} fill={c} />
          <path d={d`M${50 + l * 2} ${T - 8.4} C${50 + l * (w - 3)} ${T - 7.6} ${50 + l * (w + 3.6)} ${T - 4} ${50 + l * (w + 3)} ${T}`} stroke="#fff" strokeWidth={0.9} fill="none" strokeLinecap="round" opacity={0.25} />
          <path d={d`M${50 - w - 1.7} ${T + 2.4} Q50 ${T + 4} ${50 + w + 1.7} ${T + 2.4} L${50 + w + 1} ${T + 7.8} Q50 ${T + 9.2} ${50 - w - 1} ${T + 7.8} Z`} fill={mixHex(c, '#000000', 0.55)} />
          <path d={d`M${50 - w - 1.6} ${T + 3} Q50 ${T + 4.6} ${50 + w + 1.6} ${T + 3} M${50 - w - 1.1} ${T + 7} Q50 ${T + 8.4} ${50 + w + 1.1} ${T + 7}`} stroke="#c9a640" strokeWidth={0.6} fill="none" />
          <path d={d`M50 ${T - 2.6} l2.6 1.2 l-0.7 3.4 l-1.9 1.4 l-1.9 -1.4 l-0.7 -3.4 Z`} fill="#d6b25a" stroke="#7a5c1c" strokeWidth={0.25} />
          <path d={d`M50 ${T - 1.6} l1.4 0.8 l-0.4 1.9 l-1 0.8 Z`} fill="#fff" opacity={0.3} />
          <path d={d`M${50 - w + 0.2} ${T + 7.4} Q50 ${T + 14.6} ${50 + w - 0.2} ${T + 7.4} Q50 ${T + 9.8} ${50 - w + 0.2} ${T + 7.4} Z`} fill="#08090b" />
          <path d={d`M${50 - 8} ${T + 9.7} Q50 ${T + 11.6} ${50 + 8} ${T + 9.7}`} stroke="#fff" strokeOpacity={0.35} strokeWidth={0.6} fill="none" strokeLinecap="round" />
        </g>
      );
    case 'fedora':
    case 'bowler': {
      const b = hat === 'bowler';
      const ax = b ? 6 : 10.5;
      return (
        <g>
          {cast(T + 15, 0.34)}
          {b ? (
            <path d={d`M${50 - w - 0.6} ${T + 8} C${50 - w - 1.8} ${T - 8} ${50 - 9} ${T - 11.4} 50 ${T - 11.4} C${50 + 9} ${T - 11.4} ${50 + w + 1.8} ${T - 8} ${50 + w + 0.6} ${T + 8} Z`} fill={c} />
          ) : (
            <path d={d`M${50 - w - 1.4} ${T + 7.6} L${50 - w + 0.6} ${T - 4.6} Q${50 - w + 1.4} ${T - 9.6} ${50 - 6.4} ${T - 9.4} Q50 ${T - 6} ${50 + 6.4} ${T - 9.4} Q${50 + w - 1.4} ${T - 9.6} ${50 + w - 0.6} ${T - 4.6} L${50 + w + 1.4} ${T + 7.6} Z`} fill={c} />
          )}
          <path d={b ? d`M${50 - l * (w + 0.6)} ${T + 8} C${50 - l * (w + 1.8)} ${T - 8} ${50 - l * 9} ${T - 11.4} 50 ${T - 11.4} C${50 - l * 6} ${T - 7} ${50 - l * 8} ${T} ${50 - l * 7.4} ${T + 8} Z` : d`M${50 - l * (w + 1.4)} ${T + 7.6} L${50 - l * (w - 0.6)} ${T - 4.6} Q${50 - l * (w - 1.4)} ${T - 9.6} ${50 - l * 6.4} ${T - 9.4} Q${50 - l * 9} ${T - 2} ${50 - l * 7.6} ${T + 7.6} Z`} fill="#000" opacity={0.28} />
          {!b && <path d={d`M${50 - 6} ${T - 9} Q50 ${T - 2.6} ${50 + 6} ${T - 9} Q50 ${T - 5.6} ${50 - 6} ${T - 9} Z M${50 - 10} ${T - 5} Q${50 - 8} ${T - 1} ${50 - 9} ${T + 2.4}`} fill={dk} stroke={dk} strokeWidth={0.4} opacity={0.75} />}
          <path d={b ? d`M${50 + l * 5} ${T - 9} Q${50 + l * 12} ${T - 7} ${50 + l * 13} ${T}` : d`M${50 + l * (w - 2.4)} ${T - 6.4} Q${50 + l * (w - 1)} ${T - 2} ${50 + l * (w - 0.6)} ${T + 2.6}`} stroke="#fff" strokeOpacity={0.24} strokeWidth={1.1} fill="none" strokeLinecap="round" />
          <path d={d`M${50 - w - 0.9} ${T + 2.8} Q50 ${T + 4.6} ${50 + w + 0.9} ${T + 2.8} L${50 + w + 1.3} ${T + 7.4} L${50 - w - 1.3} ${T + 7.4} Z`} fill={mixHex(c, '#000000', 0.68)} />
          <path d={d`M${50 + l * (w - 3.6)} ${T + 3} l${l * 1} 4.4 l${l * 1.4} -4.6 Z`} fill="#fff" opacity={0.1} />
          <path d={d`M${50 - w - ax} ${T + (b ? 6.6 : 8.4)} Q50 ${T + (b ? 5.6 : 3.6)} ${50 + w + ax} ${T + (b ? 6.6 : 8.4)} Q${50 + w + ax - 5} ${T + 12.4} 50 ${T + 11.4} Q${50 - w - ax + 5} ${T + 12.4} ${50 - w - ax} ${T + (b ? 6.6 : 8.4)} Z`} fill={md} />
          <path d={d`M${50 - w - ax + 1.4} ${T + (b ? 6.9 : 8.4)} Q50 ${T + (b ? 6.2 : 4.6)} ${50 + w + ax - 1.4} ${T + (b ? 6.9 : 8.4)}`} stroke={lt} strokeWidth={0.6} fill="none" opacity={0.8} />
          <path d={d`M${50 - w - ax + 5.6} ${T + 11} Q50 ${T + 10} ${50 + w + ax - 5.6} ${T + 11} Q50 ${T + 12.4} ${50 - w - ax + 5.6} ${T + 11} Z`} fill="#000" opacity={0.4} />
        </g>
      );
    }
    case 'deerstalker':
      return (
        <g>
          {cast(T + 14.4, 0.3)}
          <path d={d`M${50 - w - 1.4} ${T + 8} C${50 - w - 2} ${T - 5} ${50 - 9} ${T - 9} 50 ${T - 9} C${50 + 9} ${T - 9} ${50 + w + 2} ${T - 5} ${50 + w + 1.4} ${T + 8} Z`} fill={c} />
          <path d={d`M${50 - 12} ${T - 4} L${50 - 12.6} ${T + 8} M${50 - 6} ${T - 8} L${50 - 6.4} ${T + 8} M${50 + 6} ${T - 8} L${50 + 6.4} ${T + 8} M${50 + 12} ${T - 4} L${50 + 12.6} ${T + 8} M${50 - 15} ${T - 1} Q50 ${T - 4} ${50 + 15} ${T - 1} M${50 - 17} ${T + 4} Q50 ${T + 1} ${50 + 17} ${T + 4}`} stroke={dk} strokeWidth={1} fill="none" opacity={0.5} />
          <path d={d`M${50 - 9} ${T - 6} L${50 - 9.5} ${T + 8} M${50 + 9} ${T - 6} L${50 + 9.5} ${T + 8} M50 ${T - 9} V${T + 8} M${50 - 16} ${T + 1.6} Q50 ${T - 1.6} ${50 + 16} ${T + 1.6}`} stroke={lt} strokeWidth={0.4} fill="none" opacity={0.7} />
          {([-1, 1] as const).map((s) => (
            <path key={s} d={d`M${50 + s * (w + 1.4)} ${T + 7} C${50 + s * (w + 3.4)} ${T - 1} ${50 + s * 13} ${T - 8} ${50 + s * 2} ${T - 9.6} C${50 + s * 8} ${T - 5} ${50 + s * 13} ${T} ${50 + s * (w - 1.4)} ${T + 7} Z`} fill={s === l ? lt : md} stroke={dk} strokeWidth={0.3} />
          ))}
          <path d={d`M50 ${T - 9.4} C${50 - 3} ${T - 12.6} ${50 - 6.4} ${T - 11.6} ${50 - 5} ${T - 9.2} C${50 - 4} ${T - 8} ${50 - 2} ${T - 8.6} 50 ${T - 9.4} C${50 + 3} ${T - 12.6} ${50 + 6.4} ${T - 11.6} ${50 + 5} ${T - 9.2} C${50 + 4} ${T - 8} ${50 + 2} ${T - 8.6} 50 ${T - 9.4} Z`} fill={dk} />
          <path d={d`M${50 - w - 1.6} ${T + 6.8} Q50 ${T + 4.4} ${50 + w + 1.6} ${T + 6.8} Q${50 + 10} ${T + 14.6} 50 ${T + 14.4} Q${50 - 10} ${T + 14.6} ${50 - w - 1.6} ${T + 6.8} Z`} fill={md} />
          <path d={d`M${50 - w + 0.4} ${T + 7.4} Q50 ${T + 5.6} ${50 + w - 0.4} ${T + 7.4}`} stroke={lt} strokeWidth={0.6} fill="none" opacity={0.8} />
          <path d={d`M${50 - 12} ${T + 12} Q50 ${T + 16} ${50 + 12} ${T + 12} Q50 ${T + 13.8} ${50 - 12} ${T + 12} Z`} fill="#000" opacity={0.35} />
        </g>
      );
    case 'beret':
      return (
        <g>
          {cast(T + 8.6, 0.22)}
          <path d={d`M${50 - w - 0.6} ${T + 7.4} C${50 - w - 8} ${T + 5} ${50 - w - 7} ${T - 5.6} ${50 - 8} ${T - 8.6} C${50 + 4} ${T - 11.6} ${50 + w + 1} ${T - 6} ${50 + w + 1.6} ${T + 3.6} Q${50 + w + 1.4} ${T + 6} ${50 + w - 0.4} ${T + 6.4} Q50 ${T + 2.6} ${50 - w - 0.6} ${T + 7.4} Z`} fill={c} />
          <path d={d`M${50 - w - 0.6} ${T + 7.4} C${50 - w - 8} ${T + 5} ${50 - w - 6.8} ${T - 3} ${50 - 14} ${T - 5.6} C${50 - w - 1} ${T} ${50 - w} ${T + 3} ${50 - 10} ${T + 4.8} Z`} fill="#000" opacity={0.24} />
          <path d={d`M${50 - 6} ${T - 6.6} C${50 + 3} ${T - 8.8} ${50 + 11} ${T - 6} ${50 + 14} ${T}`} stroke="#fff" strokeWidth={1.4} strokeLinecap="round" fill="none" opacity={0.2} />
          <path d={d`M${50 - w - 0.4} ${T + 7.6} Q50 ${T + 2.4} ${50 + w} ${T + 6.6}`} stroke={dk} strokeWidth={1.5} fill="none" strokeLinecap="round" />
          <path d={d`M${50 - 5} ${T - 9} q-0.6 -2 0.8 -2.8`} stroke={dk} strokeWidth={1} fill="none" strokeLinecap="round" />
        </g>
      );
    case 'flatcap':
      return (
        <g>
          {cast(T + 13.6, 0.3)}
          <path d={d`M${50 - w - 1.4} ${T + 7.6} C${50 - w - 4} ${T - 1} ${50 - 12} ${T - 7.4} 50 ${T - 7.6} C${50 + 12} ${T - 7.4} ${50 + w + 4} ${T - 1} ${50 + w + 1.4} ${T + 7.6} Q50 ${T + 3} ${50 - w - 1.4} ${T + 7.6} Z`} fill={c} />
          <path d={d`M50 ${T - 7.6} L50 ${T + 5} M${50 - 8} ${T - 6.4} L${50 - 9.6} ${T + 5.4} M${50 + 8} ${T - 6.4} L${50 + 9.6} ${T + 5.4}`} stroke={dk} strokeWidth={0.6} opacity={0.6} />
          <path d={Array.from({ length: 9 }, (_, i) => d`M${50 - 15 + i * 3.8} ${T + 4 - Math.abs(4 - i) * 0.3} l1.2 -1.4 l1.2 1.4 M${50 - 13 + i * 3.4} ${T - 0.6} l1 -1.2 l1 1.2`).join(' ')} stroke={lt} strokeWidth={0.32} fill="none" opacity={0.65} />
          <circle cx={50} cy={T - 7.6} r={0.9} fill={dk} />
          <path d={d`M${50 - w - 0.4} ${T + 6.4} Q50 ${T + 2.8} ${50 + w + 0.4} ${T + 6.4} Q${50 + 11} ${T + 13.4} 50 ${T + 13} Q${50 - 11} ${T + 13.4} ${50 - w - 0.4} ${T + 6.4} Z`} fill={md} />
          <path d={d`M${50 - w + 1} ${T + 7.2} Q50 ${T + 4} ${50 + w - 1} ${T + 7.2}`} stroke={lt} strokeWidth={0.6} fill="none" opacity={0.75} />
          <path d={d`M${50 - 12} ${T + 10.8} Q50 ${T + 14.8} ${50 + 12} ${T + 10.8} Q50 ${T + 12.6} ${50 - 12} ${T + 10.8} Z`} fill="#000" opacity={0.35} />
        </g>
      );
    case 'beanie':
      return (
        <g>
          {cast(T + 11.4, 0.22)}
          <path d={d`M${50 - w - 1} ${T + 6} C${50 - w - 1.6} ${T - 6} ${50 - 9} ${T - 9.4} 50 ${T - 9.4} C${50 + 9} ${T - 9.4} ${50 + w + 1.6} ${T - 6} ${50 + w + 1} ${T + 6} Z`} fill={c} />
          <path d={[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((i) => d`M${50 + i * 3.6} ${T + 4} Q${50 + i * 3.9} ${T - 4} ${50 + i * 1.6} ${T - 9} `).join('')} stroke={dk} strokeWidth={0.7} fill="none" opacity={0.5} />
          <path d={d`M${50 - w - 1.5} ${T + 2.4} Q50 ${T + 0.2} ${50 + w + 1.5} ${T + 2.4} L${50 + w + 1.2} ${T + 9.4} Q50 ${T + 7.6} ${50 - w - 1.2} ${T + 9.4} Z`} fill={lt} />
          <path d={Array.from({ length: 17 }, (_, i) => d`M${50 - w + (i * w) / 8} ${T + 2.4 - Math.sin((i / 16) * Math.PI) * 1} v6.6 `).join('')} stroke={dk} strokeWidth={0.55} opacity={0.42} />
          <path d={d`M${50 + l * 4} ${T - 7.4} Q${50 + l * 12} ${T - 5.6} ${50 + l * 14.4} ${T}`} stroke="#fff" strokeWidth={1.2} fill="none" strokeLinecap="round" opacity={0.2} />
        </g>
      );
    case 'cap':
      return (
        <g>
          {cast(T + 14.6, 0.3)}
          <path d={d`M${50 - w - 0.9} ${T + 8} C${50 - w - 1.4} ${T - 5} ${50 - 10} ${T - 8} 50 ${T - 8} C${50 + 10} ${T - 8} ${50 + w + 1.4} ${T - 5} ${50 + w + 0.9} ${T + 8} Z`} fill={c} />
          <path d={d`M50 ${T - 8} V${T + 6} M${50 - 6} ${T - 7.4} Q${50 - 11} ${T - 2} ${50 - 11.6} ${T + 7} M${50 + 6} ${T - 7.4} Q${50 + 11} ${T - 2} ${50 + 11.6} ${T + 7}`} stroke={dk} strokeWidth={0.5} fill="none" opacity={0.6} />
          <circle cx={50} cy={T - 8} r={0.9} fill={dk} />
          {/* una lupa bordada */}
          <circle cx={49.4} cy={T + 0.6} r={2.5} fill="none" stroke="#efe9dd" strokeWidth={0.8} />
          <path d={d`M${51.2} ${T + 2.4} l2 2`} stroke="#efe9dd" strokeWidth={1} strokeLinecap="round" />
          <path d={d`M${50 - w - 0.6} ${T + 7} Q50 ${T + 3.6} ${50 + w + 0.6} ${T + 7} Q${50 + 13} ${T + 15.6} 50 ${T + 14.6} Q${50 - 13} ${T + 15.6} ${50 - w - 0.6} ${T + 7} Z`} fill={md} />
          <path d={d`M${50 - w + 1} ${T + 7.6} Q50 ${T + 4.8} ${50 + w - 1} ${T + 7.6}`} stroke={lt} strokeWidth={0.6} fill="none" opacity={0.8} />
          <path d={d`M${50 - 13} ${T + 12} Q50 ${T + 16.6} ${50 + 13} ${T + 12} Q50 ${T + 14} ${50 - 13} ${T + 12} Z`} fill="#000" opacity={0.35} />
        </g>
      );
  }
}
