// Mesa de autopsias vista desde arriba. El cadáver es la víctima del caso (misma cara, piel y pelo que su ficha),
// con la palidez de la muerte, y lleva dibujado exactamente lo que dicen los hallazgos de cada zona.
import { useId } from 'react';
import type { BodyMark, BodyZone } from '../game/types';
import { faceOf, type Face, type FacePerson } from './face';
import { Head, HeadBack } from './Head';

export const CORPSE_W = 90;
export const CORPSE_H = 110;
const CX = 40;
/** La cabeza del retrato (100 × 110) se dibuja a escala sobre la mesa. */
const K = 0.33;
const HEAD_T = `translate(${CX - 50 * K} ${12 - 47 * K}) scale(${K})`;

const d = (s: TemplateStringsArray, ...v: number[]) => s.reduce((a, x, i) => a + x + (i < v.length ? Math.round(v[i] * 100) / 100 : ''), '');

function mix(a: string, b: string, t: number) {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

interface Dims {
  sh: number;
  ch: number;
  wa: number;
  hi: number;
  nk: number;
}
function dims(f: Face): Dims {
  const b = f.build;
  return f.female ? { sh: 11.2 * b, ch: 9.6 * b, wa: 8.1 * b, hi: 11.4 * b, nk: 2.3 } : { sh: 13 * b, ch: 11 * b, wa: 9.8 * b, hi: 10.6 * b, nk: 2.9 };
}

/** Posición de cada zona tocable, en % del ancho y alto de la ilustración. */
export function corpseZones(victim: FacePerson): Record<BodyZone, { x: number; y: number }[]> {
  const { sh } = dims(faceOf(victim));
  const P = (x: number, y: number) => ({ x: (x / CORPSE_W) * 100, y: (y / CORPSE_H) * 100 });
  return {
    head: [P(CX, 10.5)],
    neck: [P(CX, 20.4)],
    chest: [P(CX, 30)],
    abdomen: [P(CX, 44.5)],
    arms: [P(CX - sh - 2.6, 40), P(CX + sh + 2.6, 40)],
    hands: [P(CX - sh - 2.5, 64.5), P(CX + sh + 2.5, 64.5)],
    legs: [P(CX - 5.3, 87), P(CX + 5.3, 87)],
    pocket: [P(76.5, 86)],
  };
}

/** Lado del dibujo: la derecha de la víctima queda a la izquierda de quien mira desde arriba. */
const sx = (side: 'L' | 'R' | undefined) => (side === 'L' ? 1 : -1);

function Tray({ mark, uid }: { mark?: BodyMark; uid: string }) {
  return (
    <g>
      <rect x={66} y={74} width={21} height={24} rx={1.6} fill={`url(#${uid}-steel)`} stroke="#c9d0d6" strokeWidth={0.4} />
      <rect x={66} y={74} width={21} height={24} filter={`url(#${uid}-brush)`} clipPath={`url(#${uid}-tray)`} />
      <rect x={67.3} y={75.3} width={18.4} height={21.4} rx={1.1} fill="none" stroke="#0005" strokeWidth={0.5} />
      {mark?.kind === 'keys' && (
        <g>
          <rect x={69} y={77.5} width={8} height={5.6} rx={0.8} fill="#3b2a1e" transform="rotate(-12 73 80)" />
          <path d="M69.6 79 L76.4 77.6" stroke="#0006" strokeWidth={0.3} transform="rotate(-12 73 80)" />
          <circle cx={76} cy={88.5} r={1.7} fill="none" stroke="#b9a46a" strokeWidth={0.45} />
          <path d="M77.2 89.8 l3.6 3.4 l0.8 -0.6 l0.6 0.8 l-0.8 0.6 l0.6 0.7" stroke="#c9ccd1" strokeWidth={0.7} fill="none" />
          <path d="M74.6 89.6 l-2.6 4.4 l0.9 0.4 l-0.4 0.9" stroke="#b9a46a" strokeWidth={0.7} fill="none" />
          <path d="M76.6 86.9 Q79 84 81.4 83.4" stroke="#8a7a50" strokeWidth={0.25} fill="none" />
          <g transform="rotate(14 82.5 83)">
            <rect x={80.2} y={80.6} width={5} height={3.4} rx={0.4} fill="#e8c547" stroke="#8a7a2a" strokeWidth={0.2} />
            <circle cx={81} cy={82.3} r={0.35} fill="#8a7a2a" />
            <path d="M82 81.7 h2.6 M82 82.9 h2" stroke="#5a4a10" strokeWidth={0.25} />
          </g>
        </g>
      )}
      {mark?.kind === 'effects' && (
        <g>
          <path d="M68.6 77.4 L77.4 76.8 L78 83.6 L69.2 84.2 Z" fill="#e8e6e0" stroke="#0003" strokeWidth={0.2} />
          <path d="M70.8 77.3 L71.3 84 M73.6 77.1 L74.1 83.9 M76 77 L76.5 83.7 M68.8 79.6 L77.6 79 M69 81.9 L77.8 81.3" stroke="#7a9cc2" strokeWidth={0.2} />
          {[
            [80.5, 79.5, '#b8a46a'],
            [83, 80.8, '#9aa0a6'],
            [81.4, 82.6, '#b8a46a'],
          ].map(([x, y, c]) => (
            <circle key={`${x}`} cx={x as number} cy={y as number} r={1.05} fill={c as string} stroke="#0005" strokeWidth={0.2} />
          ))}
          <circle cx={75} cy={90} r={1.7} fill="none" stroke="#b9a46a" strokeWidth={0.45} />
          <path d="M76.2 91.3 l3.6 3.4 l0.8 -0.6 l0.6 0.8 l-0.8 0.6 l0.6 0.7" stroke="#c9ccd1" strokeWidth={0.7} fill="none" />
          <path d="M73.6 91.1 l-2.6 4.4 l0.9 0.4 l-0.4 0.9" stroke="#b9a46a" strokeWidth={0.7} fill="none" />
        </g>
      )}
    </g>
  );
}

function Instruments() {
  return (
    <g opacity={0.9}>
      <rect x={1.5} y={28} width={11} height={32} rx={1.2} fill="#5d666f" stroke="#9aa3ad" strokeWidth={0.3} />
      <rect x={2.4} y={28.9} width={9.2} height={30.2} rx={0.8} fill="#4a525b" />
      {/* bisturí */}
      <path d="M4.2 31 L4.9 31 L5 41 L4.1 41 Z" fill="#c9d0d6" />
      <path d="M4.1 41 L5 41 L4.9 44.5 Q4.55 46 4.2 44.5 Z" fill="#e6eaee" />
      {/* pinzas */}
      <path d="M8 31 L9.6 44 M9.4 31 L9.6 44" stroke="#c9d0d6" strokeWidth={0.5} />
      {/* tijeras */}
      <circle cx={5} cy={50} r={1.2} fill="none" stroke="#c9d0d6" strokeWidth={0.4} />
      <circle cx={8.4} cy={50} r={1.2} fill="none" stroke="#c9d0d6" strokeWidth={0.4} />
      <path d="M5.8 50.9 L8.6 57.6 M7.6 50.9 L4.8 57.6" stroke="#c9d0d6" strokeWidth={0.5} />
    </g>
  );
}

export function Corpse({ victim, marks = [], tag }: { victim: FacePerson; marks?: BodyMark[]; tag?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const f0 = faceOf(victim);
  const has = (k: BodyMark['kind']) => marks.find((m) => m.kind === k);
  const chemical = has('chemical');
  const hypoxia = has('hypoxia');
  const skin = mix(f0.skin, '#b9c1ca', 0.38);
  const shade = mix(f0.shade, '#69708a', 0.38);
  // Tumbado boca arriba, la melena larga se queda sobre la mesa alrededor de la cabeza (no cae sobre el pecho).
  const hair = f0.hair === 'long' || f0.hair === 'waves' ? 'bob' : f0.hair;
  const loose = f0.cut === 'long' || f0.cut === 'waves' || f0.cut === 'lob' || f0.cut === 'longbangs' || f0.cut === 'ponytail' || f0.cut === 'braids';
  const f: Face = { ...f0, hair, cut: loose ? 'bob' : f0.cut, skin, shade, lip: chemical || hypoxia ? '#5d6f92' : mix(f0.lip, '#9aa3b4', 0.5), lipstick: false, glasses: null };
  const { sh, ch, wa, hi, nk } = dims(f);
  const nail = chemical ? '#5d6f92' : has('nails') ? '#4a0c10' : mix(skin, '#d8b8b8', 0.4);
  const livor = '#6e4f73';
  const torso = d`M${CX - nk} 18 L${CX - nk - 0.3} 21 C${CX - nk - 3} 22 ${CX - sh + 2} 22 ${CX - sh} 24.5 C${CX - sh - 0.6} 27 ${CX - ch} 30 ${CX - ch} 33 C${CX - ch} 38 ${CX - wa} 42 ${CX - wa} 46 C${CX - wa} 50 ${CX - hi} 52 ${CX - hi} 57 L${CX - hi + 0.5} 61 L${CX + hi - 0.5} 61 L${CX + hi} 57 C${CX + hi} 52 ${CX + wa} 50 ${CX + wa} 46 C${CX + wa} 42 ${CX + ch} 38 ${CX + ch} 33 C${CX + ch} 30 ${CX + sh + 0.6} 27 ${CX + sh} 24.5 C${CX + sh - 2} 22 ${CX + nk + 3} 22 ${CX + nk + 0.3} 21 L${CX + nk} 18 Z`;
  const arm = (s: 1 | -1) =>
    d`M${CX + s * (sh - 0.5)} 23.5 C${CX + s * (sh + 1.8)} 24 ${CX + s * (sh + 2.4)} 30 ${CX + s * (sh + 2.6)} 36 L${CX + s * (sh + 3)} 44 C${CX + s * (sh + 3.4)} 50 ${CX + s * (sh + 3.8)} 55 ${CX + s * (sh + 3.7)} 59.5 L${CX + s * (sh + 1.2)} 59.8 C${CX + s * (sh + 1)} 54 ${CX + s * (sh - 0.2)} 49 ${CX + s * (sh - 0.9)} 44 L${CX + s * (ch - 1.2)} 33 Z`;
  const hand = (s: 1 | -1) => {
    const x = CX + s * (sh + 2.45);
    return d`M${x - 1.5} 59.2 C${x - 2} 62 ${x - 1.9} 65.5 ${x - 1.2} 68 Q${x} 69.4 ${x + 1.2} 68 C${x + 1.9} 65.5 ${x + 2} 62 ${x + 1.5} 59.2 Z`;
  };
  const fracture = has('fracture');
  const leg = (s: 1 | -1) => {
    // La pierna fracturada se tuerce hacia fuera por debajo de la rodilla
    const o = fracture && sx(fracture.side) === s ? 1.6 : 0;
    return d`M${CX + s * 0.3} 60 L${CX + s * (hi - 0.2)} 57.5 C${CX + s * (hi + 0.2)} 64 ${CX + s * (hi - 1.2)} 72 ${CX + s * 7.6} 80 C${CX + s * (7.6 + o)} 84 ${CX + s * (8.2 + o * 1.6)} 89 ${CX + s * (7.2 + o)} 96 L${CX + s * (6.8 + o)} 100 L${CX + s * (3.9 + o)} 100 C${CX + s * (3.5 + o)} 96 ${CX + s * (3.3 + o * 0.6)} 90 ${CX + s * 3.4} 85 C${CX + s * 3.2} 82 ${CX + s * 2.8} 80 ${CX + s * 2.6} 76 C${CX + s * 1.4} 70 ${CX + s * 0.6} 64 ${CX + s * 0.3} 60 Z`;
  };
  const foot = (s: 1 | -1) => {
    const o = fracture && sx(fracture.side) === s ? 1.6 : 0;
    return d`M${CX + s * (3.9 + o)} 99.4 C${CX + s * (3.2 + o)} 103 ${CX + s * (4.4 + o)} 106.6 ${CX + s * (6.3 + o)} 107 C${CX + s * (8.3 + o)} 107.2 ${CX + s * (9 + o)} 104 ${CX + s * (6.9 + o)} 99.4 Z`;
  };
  const parts = [torso, arm(-1), arm(1), hand(-1), hand(1), leg(-1), leg(1), foot(-1), foot(1)];
  const line = { stroke: shade, fill: 'none', strokeLinecap: 'round' as const };
  const contusion = has('contusion');
  const tattoo = has('tattoo');
  const watch = has('watch');
  const scar = has('scar');
  const stab = has('stab');

  return (
    <svg viewBox={`0 0 ${CORPSE_W} ${CORPSE_H}`} className="corpse-svg" aria-hidden>
      <defs>
        <pattern id={`${uid}-tiles`} width="9" height="9" patternUnits="userSpaceOnUse">
          <rect width="9" height="9" fill="#1a1f24" />
          <path d="M0 0 H9 M0 0 V9" stroke="#ffffff10" strokeWidth="0.4" />
        </pattern>
        <linearGradient id={`${uid}-steel`} x1="0" x2="1">
          <stop offset="0" stopColor="#6c757e" />
          <stop offset="0.45" stopColor="#a7b0b9" />
          <stop offset="0.55" stopColor="#9aa3ac" />
          <stop offset="1" stopColor="#68717a" />
        </linearGradient>
        <linearGradient id={`${uid}-vol`} x1="0" x2="1">
          <stop offset="0" stopColor={livor} stopOpacity="0.55" />
          <stop offset="0.22" stopColor={livor} stopOpacity="0" />
          <stop offset="0.78" stopColor={livor} stopOpacity="0" />
          <stop offset="1" stopColor={livor} stopOpacity="0.55" />
        </linearGradient>
        <radialGradient id={`${uid}-lamp`} cx="44%" cy="45%" r="70%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.08" />
          <stop offset="0.6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.6" />
        </radialGradient>
        {/* Acero cepillado (vetas a lo largo de la mesa), piel con moteado y baldosas con suciedad. */}
        <filter id={`${uid}-brush`} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="1.6 0.025" numOctaves="2" seed="7" />
          <feColorMatrix type="matrix" values="1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 0 0.16" />
        </filter>
        {/* Textura fina y neutra (sin manchas: no debe parecer un hallazgo). */}
        <filter id={`${uid}-mottle`} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="1.8" numOctaves="1" seed="12" />
          <feColorMatrix type="matrix" values="1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 0 0.05" />
        </filter>
        <filter id={`${uid}-grime`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.12" numOctaves="3" seed="3" />
          <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 -0.42" />
        </filter>
        <clipPath id={`${uid}-body`}>
          {parts.map((p, i) => (
            <path key={i} d={p} />
          ))}
        </clipPath>
        <clipPath id={`${uid}-table`}>
          <rect x={15} y={1.5} width={50} height={107} rx={4} />
        </clipPath>
        <clipPath id={`${uid}-tray`}>
          <rect x={66} y={74} width={21} height={24} rx={1.6} />
        </clipPath>
        <radialGradient id={`${uid}-bruise`}>
          <stop offset="0" stopColor="#4a1f3c" stopOpacity="0.85" />
          <stop offset="0.55" stopColor="#5e3256" stopOpacity="0.45" />
          <stop offset="1" stopColor="#6e4f73" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width={CORPSE_W} height={CORPSE_H} fill={`url(#${uid}-tiles)`} />
      <rect width={CORPSE_W} height={CORPSE_H} filter={`url(#${uid}-grime)`} />
      <Instruments />
      {/* mesa de acero con canal de desagüe */}
      <rect x={15} y={1.5} width={50} height={107} rx={4} fill={`url(#${uid}-steel)`} stroke="#c9d0d6" strokeWidth={0.5} />
      <rect x={17} y={3.5} width={46} height={103} rx={3} fill="none" stroke="#0006" strokeWidth={0.8} />
      <path d="M22 10 L30 2 M50 108 L60 98 M54 108 L62 100" stroke="#ffffff14" strokeWidth={0.8} />
      <circle cx={CX} cy={104.6} r={1.4} fill="#22272c" stroke="#0006" strokeWidth={0.3} />
      <path d={d`M${CX - 1} 104.6 H${CX + 1} M${CX} 103.6 V105.6`} stroke="#555" strokeWidth={0.25} />
      <rect x={15} y={1.5} width={50} height={107} filter={`url(#${uid}-brush)`} clipPath={`url(#${uid}-table)`} />
      {/* reposacabezas */}
      <rect x={CX - 7.5} y={7} width={15} height={10} rx={2.6} fill="#2b2f35" />
      {contusion?.back && <ellipse cx={CX + sx(contusion.side) * 6} cy={14} rx={3} ry={4.2} fill="#4a0d10" opacity={0.8} />}

      <g transform={HEAD_T}>
        <HeadBack f={f} />
      </g>
      {/* cuerpo */}
      {parts.map((p, i) => (
        <path key={i} d={p} fill={skin} stroke={mix(shade, '#000000', 0.2)} strokeWidth={0.25} />
      ))}
      {parts.map((p, i) => (
        <path key={`v${i}`} d={p} fill={`url(#${uid}-vol)`} />
      ))}
      <rect x={15} y={15} width={50} height={95} filter={`url(#${uid}-mottle)`} clipPath={`url(#${uid}-body)`} />
      {/* anatomía */}
      <g {...line} strokeWidth={0.35} opacity={0.45}>
        <path d={d`M${CX - 1.2} 21.8 Q${CX - 6} 21.2 ${CX - sh + 2} 23.4`} />
        <path d={d`M${CX + 1.2} 21.8 Q${CX + 6} 21.2 ${CX + sh - 2} 23.4`} />
        <path d={d`M${CX - 1} 22.4 Q${CX} 23.4 ${CX + 1} 22.4`} />
        <path d={d`M${CX - nk + 0.4} 18.2 L${CX - 0.9} 21.4 M${CX + nk - 0.4} 18.2 L${CX + 0.9} 21.4`} opacity={0.6} />
        <path d={d`M${CX} 24.5 L${CX} 33`} opacity={0.5} />
        {!f.female && <path d={d`M${CX - ch + 2} 31.4 Q${CX - 5} 33.6 ${CX - 1} 31.8 M${CX + ch - 2} 31.4 Q${CX + 5} 33.6 ${CX + 1} 31.8`} opacity={0.6} />}
        {f.build < 0.99 && <path d={d`M${CX - ch + 1.4} 35 Q${CX - 5} 37 ${CX - 2} 36.4 M${CX + ch - 1.4} 35 Q${CX + 5} 37 ${CX + 2} 36.4`} opacity={0.5} />}
        <path d={d`M${CX - wa + 1.2} 49.5 Q${CX - wa + 3} 52.5 ${CX - 5} 54.5 M${CX + wa - 1.2} 49.5 Q${CX + wa - 3} 52.5 ${CX + 5} 54.5`} opacity={0.5} />
        {([-1, 1] as const).map((s) => (
          <g key={s}>
            <path d={d`M${CX + s * (sh + 0.2)} 44 Q${CX + s * (sh + 1.4)} 44.8 ${CX + s * (sh + 2.4)} 44`} />
            <path d={d`M${CX + s * 3.4} 79.2 Q${CX + s * 5.2} 81.6 ${CX + s * 7.2} 79.2`} />
            {[-0.75, 0, 0.75].map((dx) => (
              <path key={dx} d={d`M${CX + s * (sh + 2.45) + dx} 64.8 L${CX + s * (sh + 2.45) + dx * 1.15} 67.7`} opacity={0.8} />
            ))}
          </g>
        ))}
      </g>
      <ellipse cx={CX} cy={45} rx={0.55} ry={0.8} fill={shade} opacity={0.75} />
      {/* uñas */}
      {([-1, 1] as const).map((s) =>
        [-0.85, 0, 0.85].map((dx) => <ellipse key={`${s}${dx}`} cx={CX + s * (sh + 2.45) + dx * 1.1} cy={68 - Math.abs(dx) * 0.5} rx={0.34} ry={0.42} fill={nail} opacity={0.9} />),
      )}
      {/* sábana */}
      <path d={d`M${CX - hi - 2.6} 52.4 Q${CX} 50.8 ${CX + hi + 2.6} 52.4 L${CX + hi + 3.2} 73 Q${CX} 75.2 ${CX - hi - 3.2} 73 Z`} fill="#e6eaee" />
      <path d={d`M${CX - hi - 2.6} 52.4 Q${CX} 50.8 ${CX + hi + 2.6} 52.4 L${CX + hi + 2.7} 54.8 Q${CX} 53.2 ${CX - hi - 2.7} 54.8 Z`} fill="#f4f6f8" stroke="#0001" strokeWidth={0.3} />
      <g stroke="#0000001c" strokeWidth={0.5} fill="none">
        <path d={d`M${CX - 6} 56 Q${CX - 5} 64 ${CX - 7} 72`} />
        <path d={d`M${CX + 3} 56 Q${CX + 4.5} 63 ${CX + 2.5} 73.5`} />
        <path d={d`M${CX - hi} 60 Q${CX - hi + 3} 66 ${CX - hi - 1} 72`} />
      </g>

      {/* cabeza */}
      <g transform={HEAD_T}>
        <Head f={f} uid={`${uid}h`} closed petechiae={!!(has('ligature') || has('throttle') || hypoxia)} />
        {contusion && !contusion.back && (
          <g>
            <ellipse cx={50 + sx(contusion.side) * (f.fw - 3.5)} cy={41} rx={5.4} ry={4.6} fill={`url(#${uid}-bruise)`} />
            <path d={d`M${50 + sx(contusion.side) * (f.fw - 5.6)} 39.6 l${sx(contusion.side) * 1.4} 1.2 l${sx(contusion.side) * 0.8} -0.8 l${sx(contusion.side) * 1.3} 1.5`} stroke="#5a0f12" strokeWidth={1} fill="none" strokeLinecap="round" />
            <path d={d`M${50 + sx(contusion.side) * (f.fw - 2.4)} 42 q${sx(contusion.side) * 2} 3 ${sx(contusion.side) * 4.4} 4.6`} stroke="#6b1418" strokeWidth={0.9} fill="none" opacity={0.8} strokeLinecap="round" />
          </g>
        )}
        {contusion?.back && <ellipse cx={50 + sx(contusion.side) * (f.fw + 0.4)} cy={48} rx={2.4} ry={4} fill={`url(#${uid}-bruise)`} />}
        {has('gunshot')?.zone === 'head' &&
          (() => {
            // Disparo en la sien: orificio con su anillo y un hilo de sangre hacia la oreja.
            const g = has('gunshot')!;
            const x = 50 + sx(g.side) * (f.fw - 3.2);
            return (
              <g data-mark="gunshot-head">
                <circle cx={x} cy={38.5} r={3.2} fill={`url(#${uid}-bruise)`} opacity={0.55} />
                <circle cx={x} cy={38.5} r={1.5} fill="none" stroke="#6b2a2a" strokeWidth={0.6} opacity={0.85} />
                <circle cx={x} cy={38.5} r={0.9} fill="#1c0506" />
                <path d={d`M${x + sx(g.side) * 0.6} 39.4 q${sx(g.side) * 1.6} 2.4 ${sx(g.side) * 2.2} 6.4`} stroke="#6b1418" strokeWidth={0.7} fill="none" opacity={0.8} strokeLinecap="round" />
              </g>
            );
          })()}
      </g>

      {/* marcas en el cuerpo */}
      {has('ligature') && (
        <g fill="none" strokeLinecap="round">
          <path d={d`M${CX - nk - 0.3} 19.7 Q${CX} 20.9 ${CX + nk + 0.3} 19.5`} stroke="#6b3a3a" strokeWidth={0.8} opacity={0.9} />
          <path d={d`M${CX - nk - 0.2} 19.4 Q${CX} 20.5 ${CX + nk + 0.2} 19.2`} stroke="#3f1c1c" strokeWidth={0.25} opacity={0.9} />
        </g>
      )}
      {has('throttle') && (
        <g>
          {/* pulgar a un lado, yemas de los dedos al otro */}
          <ellipse cx={CX + nk - 0.9} cy={19.6} rx={0.85} ry={0.7} fill={`url(#${uid}-bruise)`} opacity={0.95} />
          {[18.6, 19.9, 21.1].map((y, i) => (
            <ellipse key={i} cx={CX - nk + 0.7 + i * 0.12} cy={y} rx={0.6} ry={0.48} fill={`url(#${uid}-bruise)`} opacity={0.9} />
          ))}
          <path d={d`M${CX - nk + 1.4} 19.2 l0.5 0.3 M${CX + nk - 1.8} 20.3 l0.6 -0.2`} stroke="#6b2a2a" strokeWidth={0.18} strokeLinecap="round" opacity={0.7} />
        </g>
      )}
      {stab && (
        <g>
          <circle cx={CX + sx(stab.side) * 4.6} cy={29.4} r={2} fill={`url(#${uid}-bruise)`} opacity={0.7} />
          <ellipse cx={CX + sx(stab.side) * 4.6} cy={29.4} rx={1} ry={0.3} fill="#2e0709" transform={`rotate(${sx(stab.side) * -35} ${CX + sx(stab.side) * 4.6} 29.4)`} />
          <path d={d`M${CX + sx(stab.side) * 5.2} 29.8 q${sx(stab.side) * 1.5} 1.6 ${sx(stab.side) * 2.6} 4.8`} stroke="#6b1418" strokeWidth={0.45} fill="none" opacity={0.85} strokeLinecap="round" />
        </g>
      )}
      {has('gunshot') &&
        has('gunshot')!.zone !== 'head' &&
        (() => {
          const g = has('gunshot')!;
          const x = CX + sx(g.side) * 4.2;
          return (
            <g>
              <circle cx={x} cy={28.6} r={1.8} fill={`url(#${uid}-bruise)`} opacity={0.55} />
              <circle cx={x} cy={28.6} r={0.85} fill="none" stroke="#6b2a2a" strokeWidth={0.35} opacity={0.85} />
              <circle cx={x} cy={28.6} r={0.5} fill="#1c0506" />
              <path d={d`M${x + sx(g.side) * 0.4} 29 q${sx(g.side) * 1.2} 1.4 ${sx(g.side) * 2.2} 3.6`} stroke="#6b1418" strokeWidth={0.35} fill="none" opacity={0.75} strokeLinecap="round" />
            </g>
          );
        })()}
      {chemical && (
        <g opacity={0.22}>
          <ellipse cx={CX - 2.4} cy={42} rx={3.4} ry={2.2} fill="#55643f" />
          <ellipse cx={CX + 2.6} cy={45.5} rx={3} ry={2.4} fill="#6b4a6a" />
          <ellipse cx={CX - 0.5} cy={48.4} rx={2.6} ry={1.6} fill="#55643f" />
        </g>
      )}
      {scar && (
        <g strokeLinecap="round">
          <path d={d`M${CX + sx(scar.side) * 3.2} 47.6 L${CX + sx(scar.side) * 6} 50.2`} stroke="#ead6cc" strokeWidth={0.5} />
          {[0.25, 0.5, 0.75].map((t) => {
            const x = CX + sx(scar.side) * (3.2 + 2.8 * t);
            const y = 47.6 + 2.6 * t;
            return <path key={t} d={d`M${x - 0.5} ${y + 0.4} L${x + 0.5} ${y - 0.4}`} stroke="#c9a8a0" strokeWidth={0.2} />;
          })}
        </g>
      )}
      {tattoo &&
        (() => {
          const x = CX + sx(tattoo.side) * (sh + 2.6);
          const y = 51;
          return (
            <g stroke="#33445e" fill="none" opacity={0.85}>
              <circle cx={x} cy={y} r={1.15} strokeWidth={0.22} />
              <path d={d`M${x} ${y - 1.6} L${x + 0.3} ${y - 0.3} L${x + 1.6} ${y} L${x + 0.3} ${y + 0.3} L${x} ${y + 1.6} L${x - 0.3} ${y + 0.3} L${x - 1.6} ${y} L${x - 0.3} ${y - 0.3} Z`} strokeWidth={0.18} fill="#33445e44" />
            </g>
          );
        })()}
      {watch &&
        (() => {
          const x = CX + sx(watch.side) * (sh + 2.45);
          return (
            <g>
              <rect x={x - 2} y={57.2} width={4} height={1.8} rx={0.4} fill="#3a2a1e" />
              <circle cx={x} cy={58.1} r={1.25} fill="#d9d4c8" stroke="#8a8f96" strokeWidth={0.3} />
              <path d={d`M${x} 58.1 L${x - 0.5} 57.8 M${x} 58.1 L${x - 0.55} 57.5`} stroke="#111" strokeWidth={0.18} />
              <path d={d`M${x - 0.9} 57.3 L${x + 0.3} 58.4 L${x + 0.9} 58.9 M${x + 0.3} 58.4 L${x + 0.1} 59.2`} stroke="#fff" strokeWidth={0.12} opacity={0.9} />
            </g>
          );
        })()}
      {has('nails') && <path d={d`M${CX - sh - 3.2} 62 q0.6 1 0.3 2.2`} stroke="#6b1418" strokeWidth={0.35} fill="none" opacity={0.7} />}
      {fracture &&
        (() => {
          const s = sx(fracture.side);
          return (
            <g>
              <ellipse cx={CX + s * 6.8} cy={89.5} rx={3} ry={4.2} fill={`url(#${uid}-bruise)`} />
              <g stroke="#8a3a3a" strokeWidth={0.22} opacity={0.7}>
                <path d={d`M${CX + s * 4.6} 81.6 l${s * 1.6} -0.8 M${CX + s * 4.4} 82.6 l${s * 1.8} -0.9 M${CX + s * 4.8} 83.6 l${s * 1.4} -0.7`} />
              </g>
            </g>
          );
        })()}

      {has('button') &&
        (() => {
          const x = CX + sx(has('button')!.side) * (sh + 2.45);
          return (
            <g>
              <circle cx={x} cy={63.6} r={0.85} fill="#c9a640" stroke="#7a5f20" strokeWidth={0.25} />
              <path d={d`M${x} 63.1 v1 M${x - 0.4} 63.9 q0.4 0.4 0.8 0`} stroke="#7a5f20" strokeWidth={0.15} fill="none" />
            </g>
          );
        })()}
      {has('defense') && (
        <g stroke="#7a1a1f" strokeWidth={0.32} opacity={0.85} strokeLinecap="round">
          {([-1, 1] as const).map((s) => (
            <path key={s} d={d`M${CX + s * (sh + 2.2)} 46.5 l${s * 1.3} 1 M${CX + s * (sh + 2.5)} 49 l${s * 1.2} 0.7 M${CX + s * (sh + 2.4)} 51.4 l${s * 1.1} 1.1`} />
          ))}
        </g>
      )}
      {has('grip') && (
        // Agarre: yemas de los dedos en un lado de cada muñeca y el pulgar en el otro, recientes (rojo violáceo).
        <g data-mark="grip">
          {([-1, 1] as const).map((s) => {
            const x = CX + s * (sh + 2.45);
            return (
              <g key={s}>
                {[-0.75, 0, 0.75].map((dy, i) => (
                  <ellipse key={i} cx={x - s * 0.95} cy={57.4 + dy + i * 0.15} rx={0.42} ry={0.55} fill={`url(#${uid}-bruise)`} opacity={0.9} />
                ))}
                <ellipse cx={x + s * 1} cy={58} rx={0.5} ry={0.72} fill={`url(#${uid}-bruise)`} opacity={0.85} />
              </g>
            );
          })}
        </g>
      )}
      {has('drag') && (
        <g stroke="#8a3f33" strokeWidth={0.28} opacity={0.75} strokeLinecap="round">
          {([-1, 1] as const).map((s) => (
            <path key={s} d={d`M${CX + s * 4.6} 103.4 l${s * 0.6} 2.4 M${CX + s * 5.4} 103 l${s * 0.5} 2.6 M${CX + s * 6.2} 103.2 l${s * 0.4} 2.2 M${CX + s * 4.2} 98 l${s * 0.3} 1.8`} />
          ))}
        </g>
      )}

      {/* etiqueta del dedo del pie */}
      <path d={d`M${CX - 4.8} 106.4 Q${CX - 7} 108 ${CX - 9.4} 107.4`} stroke="#d9c9a0" strokeWidth={0.25} fill="none" />
      <g transform={`rotate(-14 ${CX - 12} 107.5)`}>
        <rect x={CX - 15.4} y={105.6} width={6.6} height={3.6} rx={0.5} fill="#d9c9a0" stroke="#8a7a50" strokeWidth={0.2} />
        <circle cx={CX - 9.6} cy={107.4} r={0.35} fill="#8a7a50" />
        {tag && (
          <text x={CX - 12.4} y={108.2} textAnchor="middle" fontSize={1.6} fontFamily="Courier Prime, monospace" fill="#3a2a10">
            {tag}
          </text>
        )}
      </g>

      <Tray mark={marks.find((m) => m.zone === 'pocket')} uid={uid} />
      <rect width={CORPSE_W} height={CORPSE_H} fill={`url(#${uid}-lamp)`} pointerEvents="none" />
    </svg>
  );
}
