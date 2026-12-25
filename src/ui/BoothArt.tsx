// Fase 86: dónde está cada cabina, de noche. Una viñeta por sitio, con lo que hay alrededor (y por tanto, lo que suena).
import type { ReactNode } from 'react';
import type { CallPlace } from '../game/call';

const WARM = '#ffcf7a';
const DARK = '#0d131d';
const MID = '#18212f';
const FAR = '#223047';

const win = (x: number, y: number, w = 5, h = 7) => <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} fill={WARM} opacity=".85" />;
const row = (x: number, y: number, n: number, dx: number, w?: number, h?: number) => Array.from({ length: n }, (_, i) => win(x + i * dx, y, w, h));

/** La cabina: cristal encendido, techo y teléfono. */
const booth = (
  <g transform="translate(252 52)">
    <ellipse cx="17" cy="79" rx="42" ry="7" fill={WARM} opacity=".22" />
    <rect x="-1" y="-4" width="36" height="8" rx="2" fill="#a51f2b" />
    <rect x="1" y="4" width="32" height="74" fill="#ffe3a6" opacity=".9" />
    <rect x="11" y="24" width="13" height="19" rx="2" fill="#20262f" />
    <path d="M12 27h11" stroke="#8d99a8" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M14 43c-3 9 4 12 1 21" stroke="#20262f" strokeWidth="1.2" fill="none" />
    <path d="M1 4h32v74H1zM17 4v74M1 28h32M1 53h32" fill="none" stroke="#7c1720" strokeWidth="2.4" />
    <rect x="4" y="-2.5" width="26" height="5" rx="1" fill="#ffe9bd" />
  </g>
);

const church = (x: number, k = 1, y = 128): ReactNode => (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <path d="M0 0V-46h52V0zM52 0v-88l14-24 14 24V0z" fill={MID} />
    <path d="M-4-46 26-68l30 22z" fill={DARK} />
    <path d="M58-78h16v18H58z" fill="#060a11" />
    <path d="M61-63c0-9 2-12 5-12s5 3 5 12z" fill="#c9a24e" />
    <path d="M66-112v-12M61-119h10" stroke="#8b97a8" strokeWidth="2" />
    <path d="M12-10v-14a6 6 0 0 1 12 0v14zM34-14v-12a5 5 0 0 1 10 0v12z" fill={WARM} opacity=".8" />
  </g>
);
const carousel = (x: number, k = 1): ReactNode => (
  <g transform={`translate(${x} 128) scale(${k})`}>
    <path d="M-44-58 0-84l44 26z" fill="#b8323f" />
    <path d="M-22-58 0-84l22 26zM-44-58" fill="#f1dfb5" />
    <path d="M-8-58 0-84l8 26z" fill="#b8323f" />
    <rect x="-46" y="-60" width="92" height="7" rx="3" fill="#d8a94a" />
    {[-38, -26, -14, -2, 10, 22, 34].map((a) => <circle key={a} cx={a + 2} cy="-56.5" r="2" fill="#fff3cf" />)}
    <rect x="-5" y="-53" width="10" height="45" fill="#8a5a2a" />
    {[-32, 26].map((a, i) => (
      <g key={a} transform={`translate(${a} ${i ? -24 : -30})`}>
        <path d="M3-29V26" stroke="#d9c07a" strokeWidth="1.6" />
        <path d="M-9 2c2-7 9-7 14-6l4-7 4 3-2 7c-1 6-5 7-5 7l3 8M-8 2l-3 11M-3 6l-1 8" fill="#f3ead6" stroke="#f3ead6" strokeWidth="2.4" strokeLinejoin="round" />
      </g>
    ))}
    <rect x="-46" y="-8" width="92" height="8" rx="2" fill="#6b2430" />
  </g>
);
const sea = (y = 104): ReactNode => (
  <g>
    <rect y={y} width="320" height={150 - y} fill="#12304a" />
    {[6, 15, 26].map((d, i) => <path key={d} d={`M${-10 + i * 14} ${y + d}q12-5 24 0t24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0`} fill="none" stroke="#6fa2c4" strokeWidth="1.4" opacity={0.7 - i * 0.15} />)}
  </g>
);
const gull = (x: number, y: number, k = 1): ReactNode => <path key={x} d={`M${x} ${y}q${5 * k}-${6 * k} ${9 * k} 0q${4 * k}-${6 * k} ${9 * k} 0`} fill="none" stroke="#e8edf3" strokeWidth="1.8" strokeLinecap="round" />;
const ship = (x: number, y: number, k = 1, liner = false): ReactNode => (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <path d="M0 0h132l-13 25H12z" fill={liner ? '#e2e6ea' : '#5d2620'} />
    {liner ? <path d="M14 0v-17h100V0zM26-17v-13h72v13z" fill="#cfd6de" /> : <path d="M8-1v-14h26V-1zM38-1v-14h26V-1zM68-1v-22h26V-1z" fill="#8a5b2c" />}
    <path d={liner ? 'M54-30v-15h14v15z' : 'M103 0v-38h20V0z'} fill={liner ? '#b8323f' : '#c4ccd4'} />
    {liner ? [...row(20, -12, 11, 8, 4, 5), ...row(32, -26, 8, 8, 4, 4)] : row(106, -32, 2, 8, 5, 5)}
  </g>
);
const track = <path d="M0 131h320M0 138h320" stroke="#7d8794" strokeWidth="2" />;
const train = (x: number, y = 128): ReactNode => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M0 0v-36h148q22 4 28 36z" fill="#294a63" />
    <rect y="-12" width="172" height="4" fill="#d8a94a" />
    {row(8, -30, 8, 17, 12, 12)}
    <path d="M150-30q12 3 16 13h-16z" fill="#bfe0f2" />
    <circle cx="169" cy="-6" r="3" fill="#fff6d8" />
    <path d="M172-6l80-12v26z" fill="#fff6d8" opacity=".16" />
    {[16, 34, 116, 134].map((a) => <circle key={a} cx={a} cy="1" r="5" fill="#0a0e14" stroke="#59636f" />)}
  </g>
);
const tram = (x: number): ReactNode => (
  <g transform={`translate(${x} 128)`}>
    <path d="M40-56 52-74M64-56 52-74M-60-74h340" stroke="#8b97a8" strokeWidth="1.2" />
    <rect y="-54" width="98" height="52" rx="7" fill="#b3432e" />
    <rect y="-22" width="98" height="5" fill="#f0dcae" />
    {row(8, -47, 4, 22, 17, 20)}
    <circle cx="93" cy="-12" r="3" fill="#fff6d8" />
    <circle cx="22" cy="0" r="6" fill="#0a0e14" stroke="#59636f" />
    <circle cx="76" cy="0" r="6" fill="#0a0e14" stroke="#59636f" />
  </g>
);
const people = (xs: number[], y = 130): ReactNode =>
  xs.map((x, i) => (
    <g key={x} transform={`translate(${x} ${y}) scale(${0.95 + (i % 3) * 0.07})`} fill={i % 2 ? '#2c3950' : '#070b12'}>
      <circle cy="-31" r="4.6" />
      <path d="M-7 0v-19q0-7 7-7t7 7V0z" />
    </g>
  ));
const grass = (y = 128, n = 40): ReactNode => (
  <g>
    <path d={`M0 ${y + 6}Q90 ${y - 14} 180 ${y}T320 ${y - 2}V150H0z`} fill="#16261c" />
    {Array.from({ length: n }, (_, i) => <path key={i} d={`M${i * (320 / n)} ${y + 12 + ((i * 7) % 9)}q1-9 ${(i % 3) * 2 - 2}-13`} stroke="#355a3d" strokeWidth="1.5" fill="none" />)}
  </g>
);
const dog = (x: number, y = 130, k = 1): ReactNode => (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <path d="M0 0v-9l-2-6q6-3 17-1l4-7 6 1 5 4-1 3-6 1-2 5v9h-3v-8H6V0z" fill="#8a6238" />
    <path d="M-2-15q-5-2-6-7" stroke="#8a6238" strokeWidth="2.4" fill="none" strokeLinecap="round" />
  </g>
);
const kennel = (x: number): ReactNode => (
  <g transform={`translate(${x} 131)`}>
    <path d="M0 0v-19h28V0z" fill="#6a4526" />
    <path d="M-4-18 14-32l18 14z" fill="#8f2d2a" />
    <path d="M8 0v-9a6 6 0 0 1 12 0v9z" fill="#0a0704" />
  </g>
);
const speaker = (x: number, y: number): ReactNode => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M0 0v-9l15-7V7z" fill="#aeb8c4" />
    <path d="M20-11q5 6 0 13M25-15q9 10 0 21" fill="none" stroke="#e8edf3" strokeWidth="1.6" />
  </g>
);
const works = (x: number): ReactNode => (
  <g transform={`translate(${x} 130)`}>
    <path d="M-6 0h76l-7 14H2z" fill="#070402" />
    <g fill="#e9e2d0" stroke="#c4502b" strokeWidth="1">
      <rect x="-14" y="-24" width="92" height="9" />
    </g>
    {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${-10 + i * 19}-15l7-9h8l-7 9z`} fill="#c4502b" />)}
    <path d="M-10-15V0M74-15V0" stroke="#c9c2ae" strokeWidth="3" />
    <circle cx="-10" cy="-28" r="4" fill="#ffb02e" />
    <circle cx="-10" cy="-28" r="9" fill="#ffb02e" opacity=".25" />
    <g transform="translate(34 -24)">
      <circle cy="-30" r="5.5" fill="#f2b632" />
      <path d="M-8 0q-1-24 8-24T9 0z" fill="#e07b1f" />
      <path d="M10-18h16M18-18V8l-2 9h5l-2-9" stroke="#c6cdd6" strokeWidth="3.4" fill="none" />
    </g>
  </g>
);
const cars = (y: number): ReactNode => (
  <g transform={`translate(0 ${y})`}>
    {[20, 128].map((x, i) => (
      <g key={x} transform={`translate(${x} 0)`}>
        <path d="M0 0v-9q1-3 9-4l9-9h22l10 9q11 0 12 5v8z" fill={i ? '#3d556e' : '#6d2b2b'} />
        <path d="m13-13 7-7h8v7zM31-20h8l7 7H31z" fill="#a9c8da" />
        <circle cx="13" cy="0" r="5" fill="#070a0f" stroke="#68727e" />
        <circle cx="48" cy="0" r="5" fill="#070a0f" stroke="#68727e" />
        <path d="M61-6l40-7v17z" fill="#fff6d8" opacity=".25" />
      </g>
    ))}
  </g>
);
const tables = (xs: number[]): ReactNode =>
  xs.map((x) => (
    <g key={x} transform={`translate(${x} 131)`}>
      <path d="M0-32-17-22h34zM0-22V0" stroke="#d8c69c" fill="#d8c69c" strokeWidth="1.4" />
      <path d="M-12-10h24" stroke="#c89b5c" strokeWidth="3" />
      <path d="M-7-17h5l-2 4zM3-17h5l-2 4z" fill="#ffe3a6" stroke="#fff" strokeWidth=".6" />
    </g>
  ));
const town = (y = 128): ReactNode => (
  <g>
    <path d={`M0 ${y}V62h34v-14h30v26h26V54h38v22h30V44h36v34h28V60h34v20h34V66h30v${y - 66}z`} fill={FAR} />
    {[...row(8, 72, 3, 9), ...row(40, 58, 2, 11), ...row(98, 64, 3, 9), ...row(164, 56, 3, 10), ...row(232, 70, 2, 11), ...row(8, 92, 2, 14), ...row(100, 88, 2, 13), ...row(168, 84, 2, 12)]}
  </g>
);

const SCENE: Record<CallPlace, ReactNode> = {
  station: (
    <>
      <path d="M0 128V60Q80-8 160 8t160 52v68z" fill={FAR} />
      <path d="M0 62Q80-6 160 10t160 52M40 128V38M120 128V12M200 128V13M280 128V42" fill="none" stroke="#4c607e" strokeWidth="2.4" />
      {train(-30, 124)}
      <circle cx="170" cy="46" r="14" fill="#f2ead6" stroke="#20262f" strokeWidth="3" />
      <path d="M170 46v-9M170 46l7 4" stroke="#20262f" strokeWidth="2" />
      {speaker(212, 62)}
      <rect y="126" width="320" height="24" fill="#2b3340" />
      <path d="M0 128h320" stroke="#e3c14f" strokeWidth="2.4" />
      {people([62, 92, 108, 168, 186, 222], 144)}
    </>
  ),
  halt: (
    <>
      {grass(112)}
      {train(-60, 122)}
      <path d="M0 124h320v26H0z" fill="#1d2730" />
      <path d="M0 125h320" stroke="#7d8794" strokeWidth="2" />
      <path d="M158 125V70M158 74h46v14h-46z" fill="#2b4f7a" stroke="#c9d3de" strokeWidth="2" />
      {dog(196, 146, 1.1)}
      {people([176], 146)}
    </>
  ),
  dock: (
    <>
      {sea(96)}
      {ship(6, 92, 1.15)}
      <path d="M196 118V30M190 34h-66M196 30l-60 4M132 34v26" stroke="#c98a2b" strokeWidth="3" fill="none" />
      <rect x="124" y="58" width="17" height="11" fill="#8a5b2c" />
      <path d="M0 118h320v32H0z" fill="#262d36" />
      {works(110)}
      {[gull(70, 26, 1.2), gull(100, 40), gull(222, 22, 1.1)]}
    </>
  ),
  promenade: (
    <>
      {sea(84)}
      <path d="M0 122q160-18 320 0v28H0z" fill="#a98d5c" />
      {carousel(96, 1.05)}
      {[gull(166, 32, 1.3), gull(196, 48), gull(214, 26)]}
      <path d="M190 120V84" stroke="#66717f" strokeWidth="3" />
      <circle cx="190" cy="82" r="5" fill={WARM} />
    </>
  ),
  ferry: (
    <>
      {sea(96)}
      {ship(-8, 90, 1.35, true)}
      <path d="M0 116h320v34H0z" fill="#2b3340" />
      <path d="M176 116V40h70v76M168 40h152" stroke="#59687c" strokeWidth="4" fill="none" />
      {speaker(188, 58)}
      {people([30, 48, 74, 92, 118, 136, 160, 184, 208, 226], 144)}
    </>
  ),
  square: (
    <>
      {town()}
      {church(22, 1.02)}
      <path d="M0 126h320v24H0z" fill="#2a2f38" />
      {tables([128, 170, 212])}
      {people([112, 144, 154, 186, 196, 228], 143)}
    </>
  ),
  chapel: (
    <>
      <path d="M0 110q80-40 170-12t150-6v58H0z" fill="#17273a" />
      {grass(120)}
      {church(66, 0.72, 124)}
      {kennel(168)}
      {dog(206, 134, 1.05)}
    </>
  ),
  bar: (
    <>
      {town()}
      <path d="M0 128V40h150v88z" fill="#33201a" />
      <rect x="10" y="66" width="86" height="46" fill={WARM} />
      <path d="M10 98h86" stroke="#6a3c1c" strokeWidth="5" />
      {people([24, 40, 58, 76, 88], 113)}
      <path d="M30 92h5l-2 5zM66 92h5l-2 5z" fill="#fff" />
      <rect x="8" y="46" width="134" height="14" rx="3" fill="#8f2d2a" />
      <path d="M48 53h52" stroke="#ffe3a6" strokeWidth="3" strokeDasharray="6 3" />
      <rect x="108" y="70" width="28" height="58" fill="#120b08" />
      <path d="M0 126h320v24H0z" fill="#262b33" />
      {tram(148)}
    </>
  ),
  fair: (
    <>
      {church(132, 0.92)}
      {carousel(62, 1.05)}
      <path d="M0 40q80 30 160 4t160 2" stroke="#59687c" fill="none" />
      {Array.from({ length: 14 }, (_, i) => <circle key={i} cx={10 + i * 23} cy={[47, 53, 57, 58, 56, 52, 47, 44, 41, 40, 41, 43, 45, 47][i]} r="3" fill={['#ff6b5e', '#ffd24a', '#6fd38a', '#6ab7ff'][i % 4]} />)}
      <path d="M0 126h320v24H0z" fill="#2a2f38" />
      {people([118, 132, 146, 214, 230], 143)}
    </>
  ),
  works: (
    <>
      {town()}
      <path d="M0 122h320v28H0z" fill="#262b33" />
      {tram(10)}
      {cars(122)}
      {works(150)}
    </>
  ),
  crossing: (
    <>
      <path d="M0 110q100-18 320-4v44H0z" fill="#17231d" />
      <path d="M150 128V76h54v52z" fill={MID} />
      <path d="M144 78l33-22 33 22z" fill={DARK} />
      {row(160, 90, 2, 22, 11, 13)}
      {train(-58, 122)}
      {track}
      <path d="M196 150V92" stroke="#e9e2d0" strokeWidth="3" />
      <path d="m182 78 28 22M210 78l-28 22" stroke="#e9e2d0" strokeWidth="5" />
      <circle cx="196" cy="108" r="5" fill="#ff3b30" />
      <circle cx="196" cy="108" r="11" fill="#ff3b30" opacity=".25" />
      {cars(148)}
      {dog(222, 134, 0.95)}
    </>
  ),
  lighthouse: (
    <>
      {sea(92)}
      {ship(10, 92, 0.8)}
      <path d="M126 32 0 6v40zM150 32l170-26v48z" fill="#fff0b8" opacity=".3" />
      <path d="M126 128l6-86h16l6 86z" fill="#e9e2d0" />
      <path d="m129 88 1.4-20h19l1.4 20zM126.600 124l1.200-18h24.400l1.200 18z" fill="#b8323f" />
      <rect x="130" y="26" width="20" height="15" fill={WARM} />
      <path d="M126 26l14-11 14 11z" fill={DARK} />
      <path d="M84 150q6-28 42-30t70 4 124 26z" fill="#20262c" />
      {[gull(182, 40, 1.2), gull(208, 56), gull(92, 60)]}
    </>
  ),
};

export function BoothArt({ place }: { place: CallPlace }) {
  return (
    <svg viewBox="0 0 320 150" className="booth-art" aria-hidden preserveAspectRatio="xMidYMax slice">
      <defs>
        <linearGradient id="booth-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a1020" />
          <stop offset="1" stopColor="#2a3a56" />
        </linearGradient>
      </defs>
      <rect width="320" height="150" fill="url(#booth-sky)" />
      {[14, 47, 88, 131, 178, 226, 262, 301].map((x, i) => <circle key={x} cx={x} cy={8 + ((i * 13) % 24)} r="1" fill="#dfe7f2" opacity=".8" />)}
      <rect y="126" width="320" height="24" fill="#1c222b" />
      {SCENE[place]}
      {booth}
    </svg>
  );
}
