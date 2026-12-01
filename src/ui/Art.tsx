import { useEffect, useId, useState } from 'react';
import QRCode from 'qrcode';
import type { Difficulty } from '../game/types';

export function Siren() {
  return (
    <div className="siren" aria-hidden>
      <span className="siren-red" />
      <span className="siren-blue" />
    </div>
  );
}

export function Tape({ text, tilt = 0 }: { text: string; tilt?: number }) {
  const unit = `${text} · `;
  return (
    <div className="tape" style={{ transform: `rotate(${tilt}deg)` }} aria-hidden>
      <span>{unit.repeat(12)}</span>
    </div>
  );
}

export function Stamp({ children, color = 'red' }: { children: React.ReactNode; color?: 'red' | 'green' | 'blue' }) {
  return <div className={`stamp stamp-${color}`}>{children}</div>;
}

export function DiffPips({ level, label }: { level: Difficulty; label?: string }) {
  return (
    <span className={`pips pips-${level}`} title={label}>
      {[1, 2, 3, 4].map((i) => (
        <i key={i} className={i <= level ? 'on' : ''} />
      ))}
      {label && <b>{label}</b>}
    </span>
  );
}

export { Mugshot } from './Portrait';

const METALS: Record<Difficulty, { a: string; b: string; edge: string; text: string }> = {
  1: { a: '#e0a66b', b: '#7a4a1f', edge: '#4a2a0f', text: '#2a1606' },
  2: { a: '#f1f3f6', b: '#8a929c', edge: '#4b525b', text: '#1d2228' },
  3: { a: '#ffe08a', b: '#b8860b', edge: '#6b4b00', text: '#2b1d00' },
  4: { a: '#5a5f6a', b: '#121418', edge: '#d7263d', text: '#f4e9d0' },
};

function starPath(points: number, outer: number, inner: number, cx = 100, cy = 100) {
  let d = '';
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI * i) / points - Math.PI / 2;
    d += `${i === 0 ? 'M' : 'L'}${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)} `;
  }
  return `${d}Z`;
}

/** Chapa de policía coleccionable. Forma y metal según la dificultad. */
export function Chapa({
  level,
  emoji,
  title,
  stars,
  serial,
  size = 140,
  shine = false,
}: {
  level: Difficulty;
  emoji: string;
  title: string;
  stars: number;
  serial: string;
  size?: number;
  shine?: boolean;
}) {
  const m = METALS[level];
  const id = useId().replace(/:/g, '');
  const shape =
    level === 1
      ? 'M100 12 C140 12 176 26 176 26 C176 110 150 160 100 190 C50 160 24 110 24 26 C24 26 60 12 100 12 Z'
      : level === 2
        ? starPath(6, 92, 58)
        : level === 3
          ? 'M100 8 L130 22 L170 18 L178 60 L196 100 L178 140 L170 182 L130 178 L100 192 L70 178 L30 182 L22 140 L4 100 L22 60 L30 18 L70 22 Z'
          : starPath(7, 94, 62);
  const label = title.toUpperCase();
  return (
    <svg className={`chapa ${shine ? 'shine' : ''}`} viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={title}>
      <defs>
        <radialGradient id={`${id}-m`} cx="35%" cy="30%" r="80%">
          <stop offset="0" stopColor={m.a} />
          <stop offset="1" stopColor={m.b} />
        </radialGradient>
        <path id={`${id}-arc`} d="M 46 104 A 54 54 0 0 1 154 104" />
        <linearGradient id={`${id}-glint`} x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${id}-clip`}>
          <path d={shape} />
        </clipPath>
      </defs>
      <path d={shape} fill={m.edge} transform="translate(0 4)" opacity="0.5" />
      <path d={shape} fill={`url(#${id}-m)`} stroke={m.edge} strokeWidth="3" />
      <circle cx="100" cy="100" r="62" fill="none" stroke={m.edge} strokeWidth="2" opacity="0.7" />
      <circle cx="100" cy="100" r="40" fill={level === 4 ? '#0b0d10' : '#00000018'} stroke={m.edge} strokeWidth="1.5" />
      <text fontSize={label.length > 18 ? 11 : 14} fontFamily="Bebas Neue, Impact, sans-serif" letterSpacing="1.5" fill={m.text}>
        <textPath href={`#${id}-arc`} startOffset="50%" textAnchor="middle">
          {label.length > 26 ? `${label.slice(0, 25)}…` : label}
        </textPath>
      </text>
      <text x="100" y="114" textAnchor="middle" fontSize="38">
        {emoji}
      </text>
      <text x="100" y="152" textAnchor="middle" fontSize="16" fill={level === 4 ? '#f2c230' : m.text}>
        {'★'.repeat(stars)}
        <tspan opacity="0.25">{'★'.repeat(Math.max(0, 3 - stars))}</tspan>
      </text>
      <text x="100" y="170" textAnchor="middle" fontSize="9" fontFamily="Courier Prime, monospace" fill={m.text} opacity="0.8">
        Nº {serial}
      </text>
      {shine && (
        <g clipPath={`url(#${id}-clip)`}>
          <rect className="chapa-glint" x="-120" y="0" width="80" height="200" fill={`url(#${id}-glint)`} transform="skewX(-20)" />
        </g>
      )}
    </svg>
  );
}

export function Qr({ value, size = 180 }: { value: string; size?: number }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let alive = true;
    QRCode.toString(value, { type: 'svg', margin: 1, color: { dark: '#0b0d10', light: '#efe6cf' }, errorCorrectionLevel: 'M' })
      .then((s) => alive && setSvg(s))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [value]);
  return <div className="qr" style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: svg }} />;
}

export function RoleIcon({ role }: { role: string }) {
  const icons: Record<string, string> = {
    inspector: '🎖️',
    forensic: '🔬',
    csi: '🔦',
    interrogator: '🎙️',
    analyst: '💻',
    archivist: '🗂️',
  };
  return <span className="role-icon">{icons[role] ?? '❔'}</span>;
}

export const PLAYER_COLORS = ['#f2c230', '#4cc9f0', '#f72585', '#80ed99', '#ff9f1c', '#b388ff'];
