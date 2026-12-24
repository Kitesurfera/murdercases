// Los fondos del avatar (fase 51): del despacho del detective a la rueda de reconocimiento. Retrato de 100 × 110.
import type { AvatarValue } from '../game/avatar';

const seq = (n: number) => Array.from({ length: n }, (_, i) => i);
/** Un número entre 0 y 1 que depende solo de i. */
const h = (i: number, k = 1) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return Math.round((x - Math.floor(x)) * 1000) / 1000;
};

/** Edificios con ventanas encendidas. */
function Skyline({ y, color, lit, k }: { y: number; color: string; lit: string; k: number }) {
  let walls = `M0 110 `;
  let win = '';
  let x = 0;
  let i = 0;
  while (x < 100) {
    const w = 8 + Math.round(h(i, k) * 9);
    const top = Math.round(y - h(i, k + 1) * 26);
    walls += `L${x} ${top} L${x + w} ${top} `;
    for (let a = x + 1.6; a < x + w - 2; a += 2.8) for (let b = top + 2.6; b < 104; b += 4.2) if (h(Math.round(a * 13 + b * 7), k) > 0.66) win += `M${Math.round(a * 10) / 10} ${Math.round(b * 10) / 10}h1.2v1.9h-1.2Z`;
    x += w;
    i++;
  }
  return (
    <>
      <path d={`${walls}L100 110 Z`} fill={color} />
      <path d={win} fill={lit} opacity={0.75} />
    </>
  );
}

export function AvatarBack({ bg, uid }: { bg: AvatarValue<'bg'>; uid: string }) {
  const g = (a: string, b: string, extra?: React.ReactNode) => (
    <>
      <defs>
        <linearGradient id={`${uid}-ab`} x1="0" x2="0.25" y1="0" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
      </defs>
      <rect width="100" height="110" fill={`url(#${uid}-ab)`} />
      {extra}
    </>
  );
  switch (bg) {
    case 'office':
      // El despacho: estantería con expedientes y la lámpara verde.
      return g(
        '#4a3626',
        '#20150f',
        <>
          {[6, 32, 58, 84].map((y, r) => (
            <g key={y}>
              {seq(16).map((i) => {
                const bh = 15 + h(i, r) * 6;
                return <rect key={i} x={i * 6.4 - 1} y={y + 22 - bh} width={5.2 + h(i, r + 9) * 0.9} height={bh} rx={0.5} fill={['#6d2b2b', '#2f4a3a', '#7a5a2e', '#27405a', '#8a7a5e', '#4a2f4a'][Math.floor(h(i, r + 4) * 6)]} />;
              })}
              <rect x={0} y={y + 22} width={100} height={2.6} fill="#6b4a30" />
              <rect x={0} y={y + 24.6} width={100} height={1.6} fill="#000" opacity={0.4} />
            </g>
          ))}
          <rect width="100" height="110" fill="#140c08" opacity={0.42} />
          <circle cx={12} cy={20} r={34} fill="#ffcf7a" opacity={0.13} />
          <circle cx={12} cy={20} r={20} fill="#ffdf9a" opacity={0.13} />
        </>,
      );
    case 'blinds':
      return g(
        '#31465c',
        '#0f161f',
        <g transform="rotate(-9 50 50)">
          {seq(13).map((i) => (
            <rect key={i} x={-14} y={-10 + i * 10} width={128} height={4.6} fill="#ffe2a6" opacity={0.36 - i * 0.012} />
          ))}
        </g>,
      );
    case 'city':
      return g(
        '#39305a',
        '#c4654a',
        <>
          <circle cx={76} cy={24} r={9} fill="#f7e3b0" />
          <circle cx={79} cy={22} r={7.6} fill="#4a3862" />
          <Skyline y={62} color="#2a2342" lit="#ffc46b" k={3} />
          <Skyline y={86} color="#15121f" lit="#ffd98a" k={8} />
        </>,
      );
    case 'rain':
      return g(
        '#3c566b',
        '#16222d',
        <>
          {seq(9).map((i) => (
            <circle key={i} cx={h(i, 2) * 100} cy={20 + h(i, 5) * 70} r={4 + h(i, 6) * 7} fill={['#ffb45e', '#7fc4ff', '#ff7a6b'][i % 3]} opacity={0.2} />
          ))}
          <path d={seq(46).map((i) => `M${h(i, 3) * 104} ${h(i, 4) * 108}l-1.6 ${5 + h(i, 7) * 7}`).join('')} stroke="#dcefff" strokeWidth={0.5} strokeLinecap="round" opacity={0.5} />
        </>,
      );
    case 'neon':
      return g(
        '#2a1244',
        '#0d0a1c',
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {(
            [
              ['#ff4f9a', 'M8 16 H36 M8 16 V44 H36 V16'],
              ['#4fe0ff', 'M66 20 L92 20 L79 44 Z M79 44 V60 M71 60 H87'],
              ['#ffd34f', 'M10 58 H30 M10 64 H24'],
            ] as const
          ).map(([c, p]) => (
            <g key={c} stroke={c}>
              <path d={p} strokeWidth={6} opacity={0.16} />
              <path d={p} strokeWidth={3} opacity={0.3} />
              <path d={p} strokeWidth={1.1} />
            </g>
          ))}
        </g>,
      );
    case 'cork':
      return g(
        '#b98a56',
        '#8a6138',
        <>
          <path d={seq(110).map((i) => `M${h(i, 1) * 100} ${h(i, 2) * 110}h0.01`).join('')} stroke="#5f4022" strokeWidth={0.9} strokeLinecap="round" opacity={0.5} />
          <g>
            <rect x={5} y={8} width={21} height={16} fill="#efe8d6" transform="rotate(-6 15 16)" />
            <path d="M8 13 l14 -1.6 M8.4 16.4 l15 -1.7 M8.8 19.8 l9 -1" stroke="#8a8272" strokeWidth={0.7} />
            <rect x={74} y={12} width={18} height={22} fill="#f6f2e8" transform="rotate(7 83 23)" />
            <rect x={76} y={14.4} width={14} height={13} fill="#4a5560" transform="rotate(7 83 23)" />
            <rect x={4} y={56} width={15} height={15} fill="#f2c94a" transform="rotate(5 11 63)" />
            <rect x={82} y={58} width={15} height={12} fill="#efe8d6" transform="rotate(-8 90 64)" />
          </g>
          <path d="M15 9 L83 13 L90 59 M15 9 L11 57" stroke="#b3202c" strokeWidth={0.8} fill="none" />
          {[[15, 9], [83, 13], [90, 59], [11, 57]].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r={1.6} fill="#c22b36" stroke="#0004" strokeWidth={0.3} />
          ))}
        </>,
      );
    case 'lineup':
      return g(
        '#d5d9dc',
        '#a4abb2',
        <>
          {seq(10).map((i) => (
            <g key={i}>
              <path d={`M0 ${6 + i * 11}H100`} stroke="#59626b" strokeWidth={i % 2 ? 0.35 : 0.8} opacity={0.6} />
              {i % 2 === 0 && (
                <text x={3} y={5 + i * 11} fontSize={4.6} fontFamily="Courier Prime, monospace" fill="#59626b">
                  {200 - i * 5}
                </text>
              )}
            </g>
          ))}
        </>,
      );
    case 'print':
      // Una huella dactilar gigante.
      return g(
        '#2c5a5c',
        '#12292b',
        <g fill="none" stroke="#a9e0d6" strokeWidth={1.5} opacity={0.32} strokeLinecap="round">
          {seq(11).map((i) => (
            <path key={i} d={`M${50 - 5 - i * 5} ${74 + i * 3.4} C${50 - 7 - i * 5.4} ${40 - i * 2} ${50 - 5 - i * 3} ${32 - i * 4.4} 50 ${32 - i * 4.6} C${50 + 5 + i * 3} ${32 - i * 4.4} ${50 + 7 + i * 5.4} ${40 - i * 2} ${50 + 5 + i * 5} ${78 + i * 3.4}`} strokeDasharray={`${40 + h(i, 4) * 60} ${2 + h(i, 3) * 3}`} />
          ))}
        </g>,
      );
    case 'red':
      return g('#a8323a', '#4a0f18', <path d="M50 0 L-30 110 H20 Z M50 0 L130 110 H80 Z" fill="#fff" opacity={0.05} />);
    case 'mustard':
      return g('#e0b047', '#93631c', <path d={seq(14).map((i) => `M${-40 + i * 13} 112 L${10 + i * 13} -2`).join('')} stroke="#fff" strokeWidth={4} opacity={0.08} />);
    case 'teal':
      return g('#3f8f8a', '#12393c', <path d={seq(48).map((i) => `M${8 + (i % 8) * 12 + (Math.floor(i / 8) % 2) * 6} ${8 + Math.floor(i / 8) * 18}h0.01`).join('')} stroke="#fff" strokeWidth={2.4} strokeLinecap="round" opacity={0.12} />);
    default:
      return g('#e4e7ea', '#b9c0c8');
  }
}
