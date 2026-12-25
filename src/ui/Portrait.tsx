// Retratos procedurales: foto de carné de los sospechosos, foto de la víctima y reseña del detenido.
import { useId, useRef } from 'react';
import { mixHex, faceOf, type Face, type FacePerson, type Mood } from './face';
import { d } from './Hair';
import { Head, HeadBack } from './Head';
import { Folds, Hat, Outfit, torsoTone } from './Wear';
import { AvatarBack } from './AvatarBack';
import { useLiveFace } from './LiveFace';
import { liveLook, type LiveSpec } from './faceMotion';

const TINTS = ['#2a3340', '#33302a', '#2c2a36', '#2b3430', '#36302f'];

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
 * cartel), que solo sale cuando el culpable ya está detenido; «avatar», el fondo que eligió el jugador (fase 51).
 */
/** `selfie`: solo la persona, sin pared detrás (va encima de otra foto). */
export type PhotoKind = 'id' | 'photo' | 'booking' | 'avatar' | 'selfie';

export function Portrait({
  f,
  mood,
  uid,
  placard,
  kind = 'booking',
  live,
  plain,
}: {
  f: Face;
  mood?: Mood;
  uid: string;
  placard?: string;
  kind?: PhotoKind;
  /** Fase 41A: cara viva. El grano va entonces en una capa aparte (no se repinta con cada respiración). */
  live?: boolean;
  /** Miniatura: sin grano ni viñeta (los filtros cuestan y a ese tamaño no se ven). */
  plain?: boolean;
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
          <stop offset="1" stopColor="#000" stopOpacity={light ? 0.16 : kind === 'photo' ? 0.4 : kind === 'avatar' ? 0.34 : 0.55} />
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
      {kind === 'avatar' ? <AvatarBack bg={f.bg ?? 'plain'} uid={uid} /> : kind !== 'selfie' && <rect width="100" height="110" fill={`url(#${uid}-bg)`} />}
      {kind !== 'selfie' && <rect width="100" height="110" fill={`url(#${uid}-spot)`} />}
      {light && <rect width="100" height="110" fill={`url(#${uid}-shadow)`} />}
      {kind === 'booking' &&
        [20, 35, 50, 65, 80, 95].map((y) => (
          <g key={y}>
            <line x1="0" x2="100" y1={y} y2={y} stroke="#ffffff1c" strokeWidth="0.6" />
            <line x1="0" x2="8" y1={y} y2={y} stroke="#ffffff55" strokeWidth="0.8" />
          </g>
        ))}
      <g transform={kind === 'avatar' ? 'translate(50 64) scale(1.24) translate(-50 -64)' : 'translate(50 64) scale(1.15) translate(-50 -64)'}>
        {/* Con la cara viva, la cabeza respira, se balancea y da respingos (lf-breathe, lf-sway, lf-nod) y el pecho
            sube y baja (lf-chest); el pelo de detrás va con la cabeza aunque se pinte antes que el cuello. */}
        <HeadRig live={live}>
          <HeadBack f={f} />
        </HeadRig>
        <g className={live ? 'lf-chest' : undefined}>
          <path d={d`M${50 - nw} 58 C${50 - nw} 66 ${50 - nw - 0.6} 74 ${50 - nw - 1.8} 80 L${50 + nw + 1.8} 80 C${50 + nw + 0.6} 74 ${50 + nw} 66 ${50 + nw} 58 Z`} fill={`url(#${uid}-neck)`} />
          <path d={d`M${50 - nw} 60 L${50 + nw} 60 L${50 + nw + 0.3} ${f.chinY + 3.4} Q${50 - f.light * 2} ${f.chinY + 6.6} ${50 - nw - 0.3} ${f.chinY + 2} Z`} fill={mixHex(f.shade, '#2a120e', 0.32)} opacity={0.62} />
          <path d={d`M${50 - nw + 1.4} ${f.chinY + 4} L${50 - 2.4} 80 M${50 + nw - 1.4} ${f.chinY + 4} L${50 + 2.4} 80`} stroke={f.shade} strokeWidth={0.7} strokeLinecap="round" opacity={0.4} fill="none" />
          {live && (
            // La nuez que sube y baja al tragar saliva (lf-swallow).
            <g className="lf-throat">
              <ellipse cx={50} cy={71.5} rx={f.female ? 1.1 : 1.5} ry={f.female ? 0.7 : 1} fill={f.shade} opacity={0.75} />
              <ellipse cx={50 + f.light * 0.3} cy={70.8} rx={f.female ? 0.7 : 1} ry={0.35} fill="#fff" opacity={0.22} />
            </g>
          )}
          <path d={torso} fill={torsoTone(f)} />
          <Outfit f={f} sw={sw} nw={nw} uid={uid} />
          <path d={torso} fill={`url(#${uid}-cloth)`} />
          <Folds f={f} sw={sw} nw={nw} />
        </g>
        <HeadRig live={live}>
          <Head f={f} uid={uid} mood={mood} pose={f.pose} live={live} />
          <Hat f={f} />
          {f.outfit === 'guard' && (
            <path d={d`M${50 - f.fw - 0.4} 52 c-1.2 3 1.2 4 0 7 c-1.2 3 1.2 4 0 7 L${50 - f.fw - 2} 80`} stroke="#d6dde4" strokeWidth={0.45} fill="none" opacity={0.75} />
          )}
        </HeadRig>
      </g>
      {!plain && kind !== 'selfie' && <rect width="100" height="110" fill={`url(#${uid}-vig)`} />}
      {!live && !plain && kind !== 'selfie' && <rect width="100" height="110" filter={`url(#${uid}-grain)`} opacity={light ? 0.05 : kind === 'avatar' ? 0.045 : 0.09} />}
      {placard && kind === 'booking' && (
        <>
          <rect x="31" y="95" width="38" height="11" rx="1.2" fill="#d8d2c2" />
          <text x="50" y="102.8" textAnchor="middle" fontSize="6.4" fontFamily="Courier Prime, monospace" fill="#111">
            {placard}
          </text>
        </>
      )}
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
  person: FacePerson;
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
  const kind: PhotoKind = photo ?? (person.look ? 'avatar' : booking ? 'booking' : victim ? 'photo' : 'id');
  const svg = useRef<SVGSVGElement>(null);
  useLiveFace(svg, live, mood === 'angry');
  const look = live ? liveLook(live.nerves) : null;
  const vars = look ? ({ '--breath': `${look.breath}s`, '--sway': look.sway, '--sweat': look.sweat, '--flush': look.flush } as React.CSSProperties) : undefined;
  return (
    <div className={`mugshot ${marked ?? ''} ${victim ? 'victim' : ''} ${f.bw ? 'bw' : ''}`} data-photo={kind} data-live={live ? Math.round(live.nerves) : undefined} style={{ width: size }}>
      <svg
        ref={svg}
        className={live ? 'live-face' : undefined}
        style={vars}
        viewBox="0 0 100 110"
        width={size}
        height={size * 1.1}
        {...(name || label ? { role: 'img', 'aria-label': name ?? label } : { 'aria-hidden': true })}
      >
        <Portrait f={f} uid={uid} mood={mood} kind={kind} placard={String((person.avatar % 9000) + 1000)} live={!!live} />
      </svg>
      {live && <Grain seed={Math.round(f.fw * 7)} light={kind === 'id'} />}
      {name && <div className="mugshot-name">{name}</div>}
      {marked === 'cleared' && <div className="mug-x" aria-hidden />}
      {marked === 'suspect' && <div className="mug-ring" aria-hidden />}
    </div>
  );
}
