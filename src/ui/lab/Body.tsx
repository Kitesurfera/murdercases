// El cuerpo en la mesa de autopsias (fase 65), en dibujos que se mueven: la ropa que llevaba, la cámara térmica que lo ve
// enfriarse hora a hora y cada signo del cadáver tal como se ve al explorarlo. Siempre un maniquí, sin detalle.
import { useId, type ReactNode } from 'react';
import type { CoverId, SignKind } from '../../game/types';

const TORSO = 'M32 44 Q50 36 68 44 L64 84 Q63 100 66 112 L34 112 Q37 100 36 84 Z';
/** El maniquí de pie (100 × 215), en el color que se le dé. */
function Dummy({ color }: { color: string }) {
  return (
    <g fill={color} stroke={color} strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="50" cy="18" rx="11" ry="14" stroke="none" />
      <path d="M50 28 V44" strokeWidth="11" />
      <path d={TORSO} strokeWidth="3" />
      <path d="M34 50 C27 66 25 84 20 112 M66 50 C73 66 75 84 80 112" fill="none" strokeWidth="11" />
      <path d="M42 108 L40 160 L39 204 M58 108 L60 160 L61 204" fill="none" strokeWidth="16" />
      <path d="M38 208 h-6 M62 208 h6" strokeWidth="9" />
    </g>
  );
}

/** Cómo estaba el cuerpo: las capas de ropa y, si la había, la corriente. */
export function CoverArt({ id }: { id: CoverId }) {
  const draught = id.endsWith('draught');
  const shirt = id !== 'naked' && id !== 'naked-draught';
  const jacket = id === 'street' || id === 'layers' || id === 'coat';
  const knit = id === 'layers' || id === 'coat';
  return (
    <svg viewBox={draught ? '-34 0 134 216' : '-8 0 116 216'} aria-hidden>
      {draught && (
        <g fill="none" stroke="#8fd0ff" strokeWidth="4" strokeLinecap="round" className="cv-wind">
          <path d="M-30 58 H2 q10 0 10 -8 q0 -7 -7 -7 M-30 84 H-4 M-30 112 H4 q10 0 10 8 q0 7 -7 7" />
        </g>
      )}
      <Dummy color="#c9b39b" />
      <path d="M33 104 H67 L68 126 H53 L50 114 L47 126 H32 Z" fill="#59616d" />
      {shirt && (
        <>
          <path d="M42 108 L40 160 L39 200 M58 108 L60 160 L61 200" stroke="#3b4a63" strokeWidth="18" fill="none" />
          <path d={TORSO} fill="#cfd9e6" stroke="#cfd9e6" strokeWidth="5" />
          <path d="M34 50 C29 62 28 70 26 78 M66 50 C71 62 72 70 74 78" stroke="#cfd9e6" strokeWidth="13" fill="none" />
        </>
      )}
      {knit && (
        <>
          <path d={TORSO} fill="#8f3a35" stroke="#8f3a35" strokeWidth="8" />
          <path d="M34 50 C27 66 25 84 22 104 M66 50 C73 66 75 84 78 104" stroke="#8f3a35" strokeWidth="15" fill="none" />
        </>
      )}
      {jacket && (
        <>
          <path d="M34 50 C27 66 25 84 21 106 M66 50 C73 66 75 84 79 106" stroke="#2c3947" strokeWidth="16" fill="none" />
          <path d="M29 43 Q38 38 45 39 L49 74 V116 H29 Q31 92 29 43 Z M71 43 Q62 38 55 39 L51 74 V116 H71 Q69 92 71 43 Z" fill="#33424f" />
        </>
      )}
      {id === 'coat' && (
        <>
          <path d="M33 50 C25 66 23 84 19 107 M67 50 C75 66 77 84 81 107" stroke="#6a5236" strokeWidth="19" fill="none" />
          <path d="M25 42 Q50 32 75 42 L80 172 H52 L50 90 L48 172 H20 Z" fill="#7c6142" />
          <path d="M38 38 L50 88 L62 38 Q50 32 38 38 Z" fill="#8f3a35" />
          <path d="M38 34 Q50 44 62 34 L64 46 Q50 54 36 46 Z" fill="#c24b3f" />
        </>
      )}
    </svg>
  );
}

const IRON: [number, number[]][] = [
  [0, [24, 12, 66]],
  [0.25, [98, 18, 148]],
  [0.5, [214, 50, 70]],
  [0.75, [250, 160, 40]],
  [1, [255, 246, 196]],
];
/** Color de la cámara térmica (0 = el aire, 1 = un cuerpo vivo). */
function iron(v: number): string {
  const x = Math.max(0, Math.min(1, v));
  const i = Math.max(1, IRON.findIndex(([k]) => k >= x));
  const [a, b] = [IRON[i - 1], IRON[i]];
  const t = (x - a[0]) / (b[0] - a[0]);
  return `rgb(${a[1].map((c, k) => Math.round(c + (b[1][k] - c) * t)).join(' ')})`;
}

/** El cuerpo visto por la cámara térmica, tumbado: `heat` es lo que le queda de calor (1 al morir, 0 como el aire). */
export function ThermalBody({ heat, ok, children }: { heat: number; ok: boolean; children?: ReactNode }) {
  const id = useId().replace(/[^a-zA-Z0-9-]/g, '');
  return (
    <svg viewBox="0 0 240 124" className={`th-cam ${ok ? 'ok' : ''}`} aria-hidden>
      <defs>
        <filter id={`${id}-b`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <filter id={`${id}-s`}>
          <feGaussianBlur stdDeviation="1.4" />
        </filter>
        <filter id={`${id}-n`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" />
          <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0.22 0 0 0 -0.07" />
        </filter>
        <mask id={`${id}-m`}>
          <Dummy color="#fff" />
        </mask>
      </defs>
      <rect width="240" height="124" rx="6" fill="#150a3a" />
      <rect y="86" width="240" height="38" fill="#1d1050" />
      <g transform="translate(12 112) rotate(-90)">
        <g filter={`url(#${id}-b)`} opacity={0.75}>
          <Dummy color={iron(heat * 0.45)} />
        </g>
        <g filter={`url(#${id}-s)`}>
          <Dummy color={iron(heat ** 1.7)} />
          <g mask={`url(#${id}-m)`}>
            <g filter={`url(#${id}-b)`}>
              <ellipse cx="50" cy="76" rx="22" ry="44" fill={iron(heat)} />
              <ellipse cx="50" cy="18" rx="12" ry="15" fill={iron(heat ** 1.25)} />
              <path d="M42 112 L40 150 M58 112 L60 150" stroke={iron(heat ** 1.35)} strokeWidth="14" />
            </g>
          </g>
        </g>
      </g>
      <rect width="240" height="124" filter={`url(#${id}-n)`} />
      <g stroke={ok ? '#35e07c' : '#fff'} strokeWidth="1.6" fill="none">
        <path d="M88 50 v24 M76 62 h24" />
        <circle cx="88" cy="62" r="8" />
      </g>
      {/* Escala de colores */}
      {Array.from({ length: 20 }, (_, i) => (
        <rect key={i} x="231" y={10 + i * 5.2} width="5" height="5.4" fill={iron(1 - i / 19)} />
      ))}
      {children}
    </svg>
  );
}

// ================================================================ Los signos

const SKIN = '#c9a98f';
const SKIN2 = '#a98468';
const LOCK = '#ff4152';
const FREE = '#35e07c';

function Eye({ x, pupil, grow, closed, tache, opening }: { x: number; pupil: number; grow?: boolean; closed?: boolean; tache?: boolean; opening?: boolean }) {
  return (
    <g transform={`translate(${x} 62)`}>
      <ellipse rx="42" ry="30" fill={SKIN2} opacity="0.55" />
      <path d="M-36 2 Q0 -30 36 2 Q0 26 -36 2 Z" fill="#f2ece4" stroke="#6b4a38" strokeWidth="1.5" />
      <circle r="15" cy="-1" fill="#6d7f63" />
      <circle r="15" cy="-1" fill="none" stroke="#37422f" strokeWidth="2" />
      <circle r={pupil} cy="-1" fill="#0b0b0b" className={grow ? 'sg-grow' : ''} />
      {tache && <path d="M-34 1 Q-24 -3 -15 -1 L-15 4 Q-24 6 -34 3 Z M34 1 Q24 -3 15 -1 L15 4 Q24 6 34 3 Z" fill="#5b2a12" />}
      {!tache && <circle cx="-5" cy="-7" r="3.6" fill="#fff" opacity="0.95" />}
      {tache && <path d="M-38 2 Q0 -50 38 2 Q0 -15 -38 2 Z" fill={SKIN} stroke="#6b4a38" strokeWidth="1.2" />}
      {closed && (
        <g className={opening ? 'sg-lid' : ''}>
          <path d="M-38 2 Q0 26 38 2 Q0 -36 -38 2 Z" fill={SKIN} />
          <path d="M-37 3 Q0 27 37 3" fill="none" stroke="#5b3a28" strokeWidth="2.4" />
        </g>
      )}
      <path d="M-38 -14 Q0 -40 38 -14" fill="none" stroke="#7b5842" strokeWidth="2" opacity="0.7" />
    </g>
  );
}

/** Maniquí tumbado para la rigidez y las livideces. */
const Lying = ({ children }: { children: ReactNode }) => <g transform="translate(7 113) rotate(-90) scale(0.9)">{children}</g>;

/** Lo que se ve al explorar un signo. Se anima al aparecer. */
export function SignArt({ kind, state, words }: { kind: SignKind; state: string; words: { rigid: string; loose: string; drugs: Record<string, string> } }) {
  const id = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const art = () => {
    switch (kind) {
      case 'pupil': {
        const [drug, sign] = [state.slice(0, -1), state.slice(-1)];
        return (
          <>
            <Eye x={56} pupil={6} />
            <Eye x={152} pupil={sign === '+' ? 12.5 : 6} grow={sign === '+'} />
            <path d="M152 6 q7 11 0 16 q-7 -5 0 -16 Z" fill="#8fd0ff" className="sg-drop" />
            <text x="152" y="113">{words.drugs[drug]}</text>
          </>
        );
      }
      case 'cornea':
        return <g transform="translate(-38 -36) scale(1.55)">{state === 'closed' ? <Eye x={89} pupil={6} closed opening /> : <Eye x={89} pupil={6} tache={state === 'tache'} />}</g>;
      case 'eyelid': {
        const g = Number(state[1]);
        return (
          <g transform="translate(42 -2)">
            <path d="M22 40 Q22 6 58 6 Q94 6 94 40 V66 Q92 98 58 114 Q24 98 22 66 Z" fill={SKIN} />
            {/* Lo que se contrae, encendido */}
            <g className="sg-zap" fill="#ffd23a">
              {g >= 6 && <path d="M22 40 Q22 6 58 6 Q94 6 94 40 V66 Q92 98 58 114 Q24 98 22 66 Z" opacity="0.75" />}
              {g >= 4 && <path d="M58 9 Q90 9 91 34 Q74 24 58 30 Z" />}
              {g >= 3 && <ellipse cx="76" cy="50" rx="16" ry="11" />}
              {g === 2 && <path d="M61 50 Q64 41 70 41 V58 Q64 58 61 50 Z" />}
              {g === 1 && <circle cx="63" cy="48" r="3.6" />}
              {g >= 5 && <ellipse cx="78" cy="75" rx="13" ry="12" />}
            </g>
            <path d="M30 40 Q40 33 49 39 M67 39 Q76 33 86 40" fill="none" stroke="#4a3022" strokeWidth="3.4" strokeLinecap="round" />
            <path d="M31 51 Q40 58 49 51 M67 51 Q76 58 85 51" fill="none" stroke="#4a3022" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M58 50 L53 74 Q58 78 63 74 M46 92 Q58 96 70 92" fill="none" stroke="#7b5842" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M63 46 L108 20 M66 57 L112 40" stroke="#cdd5de" strokeWidth="2.6" />
            <path d="M108 20 L134 6 M112 40 L138 26" stroke="#d61f33" strokeWidth="6" strokeLinecap="round" />
          </g>
        );
      }
      case 'muscle':
      case 'restiff': {
        const bump = state === 'strong' ? 15 : state === 'weak' ? 6 : 0;
        const cls = kind === 'restiff' ? (state === 'yes' ? 'sg-back' : 'sg-fall') : state === 'zsako' ? 'sg-kick' : '';
        return (
          <>
            <rect x="0" y="92" width="208" height="28" fill="#39434d" />
            <g className={`sg-fore ${cls}`}>
              <path d="M118 78 H176" stroke={SKIN} strokeWidth="20" strokeLinecap="round" />
              <path d="M178 78 h12 M178 72 l13 -2 M178 84 l12 3" stroke={SKIN} strokeWidth="6" strokeLinecap="round" />
            </g>
            <path d="M18 74 Q66 58 118 78" fill="none" stroke={SKIN} strokeWidth="29" strokeLinecap="round" />
            {bump > 0 && <path d={`M56 53 Q72 ${50 - bump * 2} 88 54 Z`} fill="#e0bfa3" stroke={SKIN2} strokeWidth="1.5" className={state === 'strong' ? 'sg-bump go' : 'sg-bump'} />}
            {kind === 'muscle' && (
              <g className="sg-hammer">
                <path d="M72 38 L122 6" stroke="#a87b45" strokeWidth="6" strokeLinecap="round" />
                <rect x="61" y="27" width="21" height="17" rx="5" fill="#4a5663" transform="rotate(-32 72 36)" />
              </g>
            )}
            {kind === 'restiff' && <circle cx="118" cy="78" r="9" fill={state === 'yes' ? LOCK : FREE} stroke="#0008" className="sg-joint" />}
            {kind === 'restiff' && (
              <text x="104" y="112" fill="#fff" className="sg-late">
                {state === 'yes' ? words.rigid : words.loose}
              </text>
            )}
          </>
        );
      }
      case 'rigor': {
        const at = { jaw: [[50, 29]], elbow: [[26, 80], [74, 80]], knee: [[40, 158], [60, 158]], hand: [[20, 114], [80, 114]] };
        const stiff = state === 'full' ? ['jaw', 'elbow', 'knee', 'hand'] : state === 'jaw' ? ['jaw'] : state === 'resolving' ? ['elbow', 'knee'] : [];
        return (
          <>
            <Lying>
              <Dummy color={SKIN} />
              {Object.entries(at).flatMap(([k, ps]) =>
                ps.map(([x, y]) => <circle key={`${k}${x}`} cx={x} cy={y} r="7.5" fill={stiff.includes(k) ? LOCK : FREE} stroke="#0009" strokeWidth="1.5" className={stiff.includes(k) ? '' : 'sg-loose'} />),
              )}
            </Lying>
            <g>
              <circle cx="16" cy="8" r="5" fill={LOCK} />
              <text x="25" y="12" textAnchor="start" className="l">{words.rigid}</text>
              <circle cx="108" cy="8" r="5" fill={FREE} />
              <text x="117" y="12" textAnchor="start" className="l">{words.loose}</text>
            </g>
          </>
        );
      }
      case 'livor':
        return (
          <Lying>
            <defs>
              <mask id={`${id}-m`}>
                <Dummy color="#fff" />
              </mask>
              <filter id={`${id}-b`}>
                <feGaussianBlur stdDeviation={state === 'confluent' ? 4 : 1.8} />
              </filter>
            </defs>
            <Dummy color={SKIN} />
            <g mask={`url(#${id}-m)`} fill="#6d2a63" className="sg-fade">
              <g filter={`url(#${id}-b)`} opacity="0.85">
                {state === 'spots' && [[42, 58, 6], [56, 66, 5], [46, 80, 7], [60, 90, 5], [42, 128, 5], [59, 138, 6], [40, 150, 4]].map(([x, y, r]) => <ellipse key={`${x}${y}`} cx={x} cy={y} rx={r} ry={r * 1.2} />)}
                {state === 'confluent' && <path d="M30 48 Q50 42 70 48 L66 112 L70 172 H52 L50 120 L48 172 H30 L34 112 Z" />}
              </g>
            </g>
            <path d="M50 46 V100" stroke="#0002" strokeWidth="2" />
          </Lying>
        );
      case 'press':
        return (
          <>
            <defs>
              <radialGradient id={`${id}-r`}>
                <stop offset="0.45" stopColor="#8a4a82" />
                <stop offset="1" stopColor={SKIN} />
              </radialGradient>
            </defs>
            <rect width="208" height="120" fill={SKIN} />
            <ellipse cx="104" cy="66" rx="98" ry="52" fill={`url(#${id}-r)`} />
            <circle cx="104" cy="68" r="17" fill={state === 'complete' ? '#ecd3bd' : '#a1708f'} className={state === 'complete' ? 'sg-pale' : 'sg-pale late'} />
            <g className={state === 'complete' ? 'sg-thumb' : 'sg-thumb first'}>
              <path d="M88 70 Q88 88 104 88 Q120 88 120 70 L126 -10 H84 Z" fill="#d7b294" stroke="#8d6a50" strokeWidth="1.6" />
              <path d="M94 74 Q94 83 104 83 Q114 83 114 74 Q114 64 104 64 Q94 64 94 74 Z" fill="#f0d6c4" stroke="#a5806a" />
            </g>
            {state === 'strong' && (
              <g className="sg-tweezers">
                <path d="M98 68 L88 -8 M110 68 L120 -8" stroke="#dfe5eb" strokeWidth="6" strokeLinecap="round" />
              </g>
            )}
          </>
        );
    }
  };
  return (
    <svg viewBox="0 0 208 120" className={`sign-art ${kind}`} aria-hidden>
      <rect width="208" height="120" fill="#1c2730" />
      {art()}
    </svg>
  );
}
