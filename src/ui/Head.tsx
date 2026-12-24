// Cabeza dibujada en SVG a partir de los rasgos de `faceOf` (o de `faceOfAvatar`). Coordenadas del retrato (100 × 110).
// La usan la ficha policial (ojos abiertos), el avatar del jugador, el retrato robot y el cadáver de la autopsia (ojos
// cerrados, vista cenital). Fase 50: volumen con planos de luz y sombra, iris con color, labios con brillo, cejas de
// pelo, barbas con textura y gestos.
import { mixHex, type Face, type Mood, type Pose } from './face';
import { HairFront, d, hatOf } from './Hair';

export { HeadBack } from './Hair';

export function facePath(f: Face) {
  const L = 50 - f.fw;
  const R = 50 + f.fw;
  const T = f.topY;
  return d`M${L} 46 C${L} 34.6 ${50 - f.fw * 0.62} ${T} 50 ${T} C${50 + f.fw * 0.62} ${T} ${R} 34.6 ${R} 46 C${R + 0.1} 52 ${50 + f.jaw + 1.5} 57 ${50 + f.jaw} 60.6 C${50 + f.jaw - 1.8} 64.8 ${50 + f.chin + 2} ${f.chinY} 50 ${f.chinY} C${50 - f.chin - 2} ${f.chinY} ${50 - f.jaw + 1.8} 64.8 ${50 - f.jaw} 60.6 C${50 - f.jaw - 1.5} 57 ${L - 0.1} 52 ${L} 46 Z`;
}

/** Medidas del ojo según su forma: altura arriba y abajo, y lo que suben (−) o bajan las puntas de dentro y fuera. */
const EYES: Record<Face['eye'], { w: number; h1: number; h2: number; yi: number; yo: number }> = {
  almond: { w: 3.6, h1: 2.3, h2: 1.6, yi: 0.35, yo: -0.25 },
  round: { w: 3.4, h1: 2.75, h2: 2, yi: 0.2, yo: 0 },
  hooded: { w: 3.6, h1: 2.1, h2: 1.6, yi: 0.3, yo: 0.1 },
  narrow: { w: 3.8, h1: 1.7, h2: 1.25, yi: 0.3, yo: -0.3 },
  cat: { w: 3.8, h1: 2.25, h2: 1.5, yi: 0.6, yo: -0.95 },
  droopy: { w: 3.6, h1: 2.2, h2: 1.6, yi: -0.1, yo: 0.75 },
};

function Eye({ f, s, closed, live, uid, wide = 1, low = 0 }: { f: Face; s: 1 | -1; closed?: boolean; live?: string; uid: string; /** Cuánto se abre. */ wide?: number; /** Cuánto sube el párpado de abajo (sonrisa). */ low?: number }) {
  const cx = 50 + s * f.eyeSp;
  const cy = f.eyeY;
  const e = EYES[f.eye];
  const w = e.w;
  const h1 = e.h1 * wide;
  const h2 = e.h2 * wide * (1 - low * 0.55);
  const ink = f.female ? '#1d1412' : '#2a1d18';
  const xi = cx - s * w;
  const xo = cx + s * w;
  const yi = cy + e.yi;
  const yo = cy + e.yo;
  // Curvas de Bézier: la altura real es ¾ de la de los puntos de control.
  const up = (k: number, dy = 0) => d`C${xi + s * 1.7} ${cy - (h1 * k) / 0.75 + dy} ${xo - s * 2} ${cy - (h1 * k) / 0.75 + dy} ${xo} ${yo}`;
  const down = (dy = 0) => d`C${xo - s * 1.7} ${cy + h2 / 0.75 + dy} ${xi + s * 1.9} ${cy + h2 / 0.75 + dy} ${xi} ${yi}`;
  const socket = (
    <>
      <path d={d`M${xi - s * 1.2} ${cy + 0.6} C${xi - s * 0.6} ${cy - 5.4} ${xo - s * 2} ${cy - 5.6} ${xo + s * 1.6} ${cy - 1} C${xo} ${cy + 3.4} ${xi + s} ${cy + 3.8} ${xi - s * 1.2} ${cy + 0.6} Z`} fill={f.shade} opacity={0.3} />
      <path d={d`M${xi - s * 1.6} ${cy - 0.6} C${xi - s * 1} ${cy - 4} ${xi + s * 0.6} ${cy - 5} ${xi + s * 2.4} ${cy - 4.4} C${xi + s * 0.6} ${cy - 3} ${xi + s * 0.2} ${cy - 1.4} ${xi - s * 1.6} ${cy - 0.6} Z`} fill={f.shade} opacity={0.35} />
    </>
  );
  if (closed)
    return (
      <g>
        {socket}
        <path d={d`M${xi} ${yi} Q${cx} ${cy + 2.1} ${xo} ${yo + 0.2} Q${cx} ${cy + 1.1} ${xi} ${yi} Z`} fill={ink} stroke={ink} strokeWidth={0.45} strokeLinejoin="round" opacity={0.9} />
        {f.female && <path d={d`M${xo - s * 0.4} ${yo + 0.5} l${s * 1.1} 0.7 M${xo - s * 1.4} ${cy + 1} l${s * 0.8} 1`} stroke={ink} strokeWidth={0.5} strokeLinecap="round" />}
        <path d={d`M${xi + s * 0.6} ${cy - 1.2} Q${cx} ${cy - 2.5} ${xo - s * 0.4} ${cy - 1.1}`} stroke={f.shade} strokeWidth={0.55} fill="none" opacity={0.8} />
      </g>
    );
  const lx = cx + f.look;
  const white = d`M${xi} ${yi} ` + up(1) + ' ' + down() + ' Z';
  const [iris, irisLight] = f.iris;
  const r = 2.1;
  const iy = cy - 0.35;
  const pupil = (
    <>
      <circle cx={lx} cy={iy} r={r} fill={iris} />
      <circle cx={lx} cy={iy + 0.45} r={r * 0.68} fill={irisLight} opacity={0.75} />
      <path d={d`M${lx - 1.2} ${iy + 0.9} L${lx} ${iy} L${lx + 1.2} ${iy + 0.9} M${lx - 0.5} ${iy + 1.4} L${lx} ${iy} L${lx + 0.5} ${iy + 1.4}`} stroke={iris} strokeWidth={0.18} fill="none" opacity={0.7} />
      <circle cx={lx} cy={iy} r={r - 0.12} fill="none" stroke={mixHex(iris, '#0a0808', 0.55)} strokeWidth={0.32} />
      <circle cx={lx} cy={iy} r={0.95} fill="#0b0909" />
      <circle cx={lx + 0.62} cy={iy - 0.72} r={0.5} fill="#fff" opacity={0.95} />
      <circle cx={lx - 0.66} cy={iy + 0.74} r={0.24} fill="#fff" opacity={0.55} />
    </>
  );
  const eid = `${uid}-eye${s}`;
  // Fase 41A: con la cara viva, las pupilas se mueven dentro del ojo y el párpado baja al parpadear.
  // `--lt`: lo que baja el párpado para cerrar el ojo del todo (del borde de arriba al de abajo).
  const top = cy - h1;
  const lidTravel = Math.round((h1 + h2 + 0.7) * 100) / 100;
  const x1 = cx - w - 1;
  const x2 = cx + w + 1;
  return (
    <g>
      {socket}
      <clipPath id={eid}>
        <path d={white} />
      </clipPath>
      <path d={white} fill="#ebe5da" />
      <g clipPath={`url(#${eid})`}>
        <path d={d`M${xi} ${yi} q${s * 1.4} -0.9 ${s * 1.3} 0.6 Z`} fill="#c58b80" opacity={0.7} />
        {live ? <g className="lf-pupils">{pupil}</g> : pupil}
        {/* sombra del párpado sobre el ojo */}
        <path d={d`M${x1} ${top - 2} H${x2} V${cy - h1 * 0.35} Q${cx} ${top + 0.5} ${x1} ${cy - h1 * 0.35} Z`} fill="#1a0f0d" opacity={0.26} />
        {live && (
          <g className="lf-lid" style={{ '--lt': lidTravel } as React.CSSProperties}>
            <path d={d`M${x1} ${top - 7} H${x2} V${top - 0.7} Q${cx} ${top + 0.7} ${x1} ${top - 0.7} Z`} fill={f.skin} />
            <path d={d`M${x1} ${top - 0.7} Q${cx} ${top + 0.7} ${x2} ${top - 0.7}`} stroke={ink} strokeWidth={f.female ? 1 : 0.8} fill="none" />
          </g>
        )}
      </g>
      {f.eye === 'hooded' && <path d={d`M${xi - s * 0.3} ${yi - 0.6} C${xi + s * 1.6} ${cy - h1 * 2} ${xo - s * 1.6} ${cy - h1 * 2} ${xo + s * 0.5} ${yo - 0.1} C${xo - s * 2} ${cy - h1 * 1.04} ${xi + s * 2} ${cy - h1 * 1.04} ${xi - s * 0.3} ${yi - 0.6} Z`} fill={mixHex(f.skin, f.shade, 0.35)} />}
      {/* línea de las pestañas: fina dentro y gruesa fuera */}
      <path d={d`M${xi} ${yi} ` + up(1) + ' ' + d`C${xo - s * 2} ${cy - (h1 * 1.02) / 0.75 - (f.female ? 1.15 : 0.75)} ${xi + s * 1.7} ${cy - h1 / 0.75 - 0.5} ${xi} ${yi} Z`} fill={ink} stroke={ink} strokeWidth={0.22} strokeLinejoin="round" />
      {f.female && <path d={d`M${xo - s * 0.5} ${yo - 0.3} Q${xo + s * 0.7} ${yo - 0.6} ${xo + s * 1.4} ${yo - 1.5} Q${xo + s * 0.4} ${yo - 1.2} ${xo - s * 1} ${yo - 1.2} Z`} fill={ink} />}
      <path d={d`M${xo} ${yo} ` + down()} stroke={mixHex(f.shade, '#2a1a16', 0.45)} strokeWidth={0.32} fill="none" opacity={0.75} />
      {/* pliegue del párpado y bolsa */}
      {f.eye !== 'hooded' && <path d={d`M${xi + s * 0.5} ${cy - h1 - 0.6} Q${cx} ${cy - h1 - 1.9} ${xo + s * 0.3} ${yo - h1 * 0.62 - 0.4}`} stroke={mixHex(f.shade, '#3a2018', 0.25)} strokeWidth={0.42} fill="none" strokeLinecap="round" opacity={0.75} />}
      <path d={d`M${xi + s * 0.8} ${cy + h2 + 0.9 - low * 0.4} Q${cx} ${cy + h2 + 1.8 - low * 0.8} ${xo - s * 0.8} ${cy + h2 + 0.6 - low * 0.3}`} stroke={f.shade} strokeWidth={0.4} fill="none" strokeLinecap="round" opacity={0.45 + low * 0.35} />
    </g>
  );
}

const BROWS: Record<Face['brow'], [di: number, dO: number, arch: number]> = {
  flat: [0, 0.3, 0.8],
  arched: [0.4, 0.9, 2],
  stern: [1.4, -0.4, 0.5],
  worried: [-1.2, 1, 1],
  straight: [0.1, -0.1, 0.15],
  round: [0.6, 1.1, 1.4],
};

function Brow({ f, s, kind, up = 0 }: { f: Face; s: 1 | -1; kind: Face['brow']; up?: number }) {
  const by = f.eyeY - 5.4 - up;
  const [di, dO, arch] = BROWS[kind];
  const xi = 50 + s * 2.6;
  const xo = 50 + s * (f.eyeSp + 4.4);
  const xm = 50 + s * (f.eyeSp - 0.1);
  const w = f.browW;
  const yi = by + di;
  const yo = by + dO;
  const ym = by - arch;
  // Del centro hacia fuera: gruesa al nacer, en punta al acabar.
  const shape = d`M${xi} ${yi + w * 0.45} Q${xi - s * 0.5} ${yi - w * 0.1} ${xi + s * 0.4} ${yi - w * 0.5} Q${xm} ${ym - w * 0.8} ${xo} ${yo} Q${xm} ${ym + w * 0.62} ${xi} ${yi + w * 0.45} Z`;
  const [base, dark] = f.ink;
  const ink = mixHex(base, dark, 0.55);
  let hairs = '';
  for (let i = 0; i < 5; i++) {
    const k = i / 5;
    const x = xi + (xo - xi) * k * 0.85 + s * 0.3;
    const y = yi + (ym + 0.6 - yi) * Math.sin(k * 2.2) + w * 0.3;
    hairs += d`M${x} ${y} l${s * (0.7 + k * 0.7)} ${-w * (0.75 - k * 0.45)} `;
  }
  return (
    <g>
      <path d={shape} fill={ink} />
      <path d={hairs} stroke={mixHex(dark, '#000000', 0.25)} strokeWidth={0.28} strokeLinecap="round" fill="none" opacity={0.6} />
    </g>
  );
}

function Nose({ f, uid }: { f: Face; uid: string }) {
  const ls = -f.light; // lado en sombra
  const y = f.noseY + (f.nose === 'long' ? 1 : f.nose === 'snub' ? -0.7 : 0);
  const w = { wide: 3.4, button: 2.3, straight: 2.6, hooked: 2.6, long: 2.5, snub: 2.6 }[f.nose];
  const deep = mixHex(f.shade, '#3a1c14', 0.4);
  const hump = f.nose === 'hooked' ? 1.5 : 0;
  const up = f.nose === 'snub' || f.nose === 'button' ? 0.5 : 0;
  return (
    <g strokeLinecap="round">
      {/* plano en sombra: del entrecejo a la aleta */}
      <path
        d={d`M${50 + ls * 1.5} ${f.eyeY - 2.6} C${50 + ls * 1.2} ${f.eyeY + 1} ${50 + ls * (1.1 + hump)} ${y - 6} ${50 + ls * 1} ${y - 1.6} Q${50 + ls * 0.8} ${y + 1.2} 50 ${y + 1.8} Q${50 + ls * (w * 0.8)} ${y + 2.2} ${50 + ls * (w + 0.3)} ${y + 0.4} C${50 + ls * (w + 0.2)} ${y - 1.4} ${50 + ls * (2.5 + hump * 0.8)} ${y - 4} ${50 + ls * 2.3} ${f.eyeY + 1} Q${50 + ls * 2.7} ${f.eyeY - 1.6} ${50 + ls * 1.5} ${f.eyeY - 2.6} Z`}
        fill={f.shade}
        opacity={0.42}
      />
      <path d={d`M${50 + ls * (1.9 + hump * 0.4)} ${f.eyeY + 0.8} Q${50 + ls * (2.2 + hump)} ${y - 4} ${50 + ls * (w - 0.3)} ${y - 1.4}`} stroke={f.shade} strokeWidth={0.6} fill="none" opacity={0.6} />
      {/* luz en el puente y en la punta */}
      <path d={d`M${50 - ls * 0.5} ${f.eyeY + 1} L${50 - ls * (0.6 + hump * 0.2)} ${y - 2.6}`} stroke="#fff" strokeWidth={0.85} opacity={0.13} />
      <ellipse cx={50 - ls * 0.6} cy={y - 0.5 - up} rx={1.9} ry={1.5} fill={`url(#${uid}-glow)`} opacity={0.85} />
      {/* sombra que echa debajo */}
      <path d={d`M${50 - w} ${y + 1.2} Q50 ${y + 3} ${50 + w} ${y + 1.2} Q${50 + ls * (w * 0.5)} ${y + 4.2} ${50 + ls * 0.4} ${y + 3.6} Q${50 - ls * (w * 0.6)} ${y + 2.8} ${50 - w} ${y + 1.2} Z`} fill={f.shade} opacity={0.42} />
      {/* aletas, agujeros y punta */}
      <path d={d`M${50 - w + 0.2} ${y - 0.9} Q${50 - w - 0.7} ${y + 0.6} ${50 - w + 0.6} ${y + 1.5} M${50 + w - 0.2} ${y - 0.9} Q${50 + w + 0.7} ${y + 0.6} ${50 + w - 0.6} ${y + 1.5}`} stroke={deep} strokeWidth={0.55} fill="none" opacity={0.75} />
      <path d={d`M${50 - w + 0.8} ${y + 1.4 - up * 0.4} Q${50 - w * 0.55} ${y + 0.4 - up} ${50 - 0.75} ${y + 1.6} Q${50 - w * 0.5} ${y + 1.9} ${50 - w + 0.8} ${y + 1.4 - up * 0.4} Z M${50 + w - 0.8} ${y + 1.4 - up * 0.4} Q${50 + w * 0.55} ${y + 0.4 - up} ${50 + 0.75} ${y + 1.6} Q${50 + w * 0.5} ${y + 1.9} ${50 + w - 0.8} ${y + 1.4 - up * 0.4} Z`} fill={mixHex(deep, '#1c0c08', 0.45)} opacity={0.85} />
      <path d={d`M${50 - 1} ${y + 1.6} Q50 ${y + 2.3} ${50 + 1} ${y + 1.6}`} stroke={deep} strokeWidth={0.45} fill="none" opacity={0.6} />
    </g>
  );
}

type MouthKind = Face['mouth'] | 'smile' | 'grin' | 'oh';

function Mouth({ f, kind, lipColor, live }: { f: Face; kind: MouthKind; lipColor: string; live?: boolean }) {
  const my = f.noseY + 5.8;
  const w = f.mouthW * (kind === 'smile' ? 1.12 : kind === 'grin' ? 1.12 : kind === 'oh' ? 0.62 : 1);
  const lit = -f.light;
  const seamC = '#3c1f1a';
  // Comisuras (izquierda y derecha) y centro de la línea.
  const [yl, yr, yc] =
    kind === 'smirk' ? [0.3, -1.1, 0.6] : kind === 'frown' ? [1, 1, -0.5] : kind === 'smile' ? [-1.2, -1.2, 1.1] : kind === 'grin' ? [-1.3, -1.3, 0.4] : [0, 0, 0.55];
  const line = d`M${50 - w} ${my + yl} Q50 ${my + yc * 1.4} ${50 + w} ${my + yr}`;
  const lipsOn = f.lipstick;
  const thin = kind === 'thin' && !lipsOn;
  const fat = f.mouth === 'full' ? 1.25 : f.mouth === 'thin' ? 0.62 : f.mouth === 'heart' ? 1.2 : f.mouth === 'small' ? 1.05 : 0.95;
  const hU = (lipsOn ? 1.75 : 1.45) * fat;
  const hL = (lipsOn ? 2.7 : 2.3) * fat;
  const bow = f.mouth === 'heart' ? 0.75 : 0.42;
  const dark = mixHex(lipColor, '#2a0f0c', 0.32);
  const light = mixHex(lipColor, '#ffffff', 0.35);
  const corners = <path d={d`M${50 - w - 0.5} ${my + yl - 0.35} q0.5 0.2 0.7 0.7 M${50 + w + 0.5} ${my + yr - 0.35} q-0.5 0.2 -0.7 0.7`} stroke={f.shade} strokeWidth={0.6} fill="none" strokeLinecap="round" opacity={0.8} />;
  const chin = (
    <>
      <path d={d`M${50 - w * 0.62} ${my + hL + 0.5} Q50 ${my + hL + 1.9} ${50 + w * 0.62} ${my + hL + 0.5} Q50 ${my + hL + 0.9} ${50 - w * 0.62} ${my + hL + 0.5} Z`} fill={f.shade} opacity={0.55} />
      <ellipse cx={50 - lit * 0.8} cy={my + hL + 3} rx={2.2} ry={0.9} fill="#fff" opacity={0.1} />
    </>
  );
  if (kind === 'grin' || kind === 'oh') {
    const hole =
      kind === 'oh'
        ? d`M${50 - w} ${my} C${50 - w} ${my - 2} ${50 + w} ${my - 2} ${50 + w} ${my} C${50 + w} ${my + 3.6} ${50 - w} ${my + 3.6} ${50 - w} ${my} Z`
        : d`M${50 - w} ${my - 1.2} Q50 ${my + 0.7} ${50 + w} ${my - 1.2} C${50 + w * 0.76} ${my + 2.9} ${50 - w * 0.76} ${my + 2.9} ${50 - w} ${my - 1.2} Z`;
    return (
      <g>
        <path d={hole} fill="#3a1212" stroke={lipColor} strokeWidth={kind === 'oh' ? 1.1 : 0.85 * fat} strokeLinejoin="round" />
        {kind === 'grin' && (
          <>
            <path d={d`M${50 - w * 0.9} ${my - 0.9} Q50 ${my + 0.75} ${50 + w * 0.9} ${my - 0.9} C${50 + w * 0.72} ${my + 1.5} ${50 - w * 0.72} ${my + 1.5} ${50 - w * 0.9} ${my - 0.9} Z`} fill="#f4efe6" />
            <path d={d`M50 ${my} v1.3 M${50 - 1.5} ${my - 0.1} v1.2 M${50 + 1.5} ${my - 0.1} v1.2 M${50 - 2.9} ${my - 0.4} v1 M${50 + 2.9} ${my - 0.4} v1`} stroke="#c9bfae" strokeWidth={0.18} />
          </>
        )}
        {corners}
        {chin}
      </g>
    );
  }
  const upper = !thin && (
    <path
      d={d`M${50 - w} ${my + yl} C${50 - w * 0.62} ${my - hU * 0.7 + yl * 0.4} ${50 - w * 0.36} ${my - hU} ${50 - 0.9} ${my - hU} Q50 ${my - hU + bow * 1.6} ${50 + 0.9} ${my - hU} C${50 + w * 0.36} ${my - hU} ${50 + w * 0.62} ${my - hU * 0.7 + yr * 0.4} ${50 + w} ${my + yr} Q50 ${my + yc * 1.4} ${50 - w} ${my + yl} Z`}
      fill={dark}
      opacity={lipsOn ? 1 : 0.78}
    />
  );
  const lower = !thin && (
    <g opacity={lipsOn ? 1 : 0.78}>
      <path d={d`M${50 - w * 0.92} ${my + yl * 0.8 + 0.1} C${50 - w * 0.55} ${my + hL + yc * 0.4} ${50 + w * 0.55} ${my + hL + yc * 0.4} ${50 + w * 0.92} ${my + yr * 0.8 + 0.1} Q50 ${my + yc * 1.4} ${50 - w * 0.92} ${my + yl * 0.8 + 0.1} Z`} fill={lipColor} />
      <path d={d`M${50 - lit * 0.5 - w * 0.32} ${my + hL * 0.52 + yc * 0.4} Q${50 - lit * 0.5} ${my + hL * 0.74 + yc * 0.4} ${50 - lit * 0.5 + w * 0.32} ${my + hL * 0.52 + yc * 0.4}`} stroke={light} strokeWidth={0.55 * fat} strokeLinecap="round" fill="none" opacity={lipsOn ? 0.75 : 0.5} />
    </g>
  );
  const seam = <path d={line} stroke={seamC} strokeWidth={0.62} fill="none" strokeLinecap="round" />;
  const smileLines = (kind === 'smile' || kind === 'smirk') && (
    <path
      d={(kind === 'smile' ? d`M${50 - w - 1.6} ${my - 2.8} Q${50 - w - 2.4} ${my - 0.6} ${50 - w - 1.4} ${my + 1.2} ` : '') + d`M${50 + w + 1.6} ${my - 2.8} Q${50 + w + 2.4} ${my - 0.6} ${50 + w + 1.4} ${my + 1.2}`}
      stroke={f.shade}
      strokeWidth={0.55}
      fill="none"
      strokeLinecap="round"
      opacity={0.6}
    />
  );
  if (!live)
    return (
      <g>
        {upper}
        {lower}
        {seam}
        {corners}
        {smileLines}
        {chin}
      </g>
    );
  // Fase 41B: la boca que habla. `--open` (0–1) abre la boca: el labio de abajo y la barbilla bajan, se ve el hueco
  // oscuro y los dientes de arriba; `--mw` la estira (e, i, s) o la redondea (o, u). Cerrada, igual que la quieta.
  return (
    <g className="lf-lips" style={{ transformOrigin: `50px ${Math.round(my * 100) / 100}px` }}>
      <path className="lf-cavity" style={{ transformOrigin: `50px ${Math.round((my - 0.2) * 100) / 100}px` }} d={d`M${50 - w * 0.86} ${my - 0.1} Q50 ${my - 0.9} ${50 + w * 0.86} ${my - 0.1} Q${50 + w * 0.7} ${my + 3.3} 50 ${my + 3.5} Q${50 - w * 0.7} ${my + 3.3} ${50 - w * 0.86} ${my - 0.1} Z`} fill="#2a0e0e" />
      <path className="lf-teeth" d={d`M${50 - w * 0.6} ${my - 0.3} Q50 ${my - 0.7} ${50 + w * 0.6} ${my - 0.3} L${50 + w * 0.55} ${my + 0.55} Q50 ${my + 0.8} ${50 - w * 0.55} ${my + 0.55} Z`} fill="#e6dfd2" />
      <g className="lf-upper">
        {upper}
        {thin && <path d={line} stroke={seamC} strokeWidth={0.7} fill="none" strokeLinecap="round" />}
      </g>
      <g className="lf-seam">{!thin && seam}</g>
      <g className="lf-jaw">
        {lower}
        {thin && <path className="lf-seam-low" d={line} stroke={seamC} strokeWidth={0.7} fill="none" strokeLinecap="round" />}
        {chin}
      </g>
    </g>
  );
}

function Wrinkles({ f }: { f: Face }) {
  if (f.age < 40) return null;
  const T = f.topY;
  const y = f.noseY;
  const my = y + 5.6;
  const st = { stroke: mixHex(f.shade, '#4a2a20', 0.18), fill: 'none', strokeLinecap: 'round' as const };
  return (
    <g {...st}>
      <path d={d`M${50 + 3.8} ${y + 0.8} Q${50 + 6.6} ${my - 1.4} ${50 + 6} ${my + 1.8} M${50 - 3.8} ${y + 0.8} Q${50 - 6.6} ${my - 1.4} ${50 - 6} ${my + 1.8}`} strokeWidth={0.55} opacity={f.age >= 55 ? 0.6 : 0.42} />
      {f.age >= 46 && <path d={d`M${50 - 7} ${T + 11} Q50 ${T + 10} ${50 + 7} ${T + 11} M${50 - 5.4} ${T + 13.2} Q50 ${T + 12.4} ${50 + 5.4} ${T + 13.2}`} strokeWidth={0.42} opacity={0.36} />}
      {f.age >= 55 &&
        ([1, -1] as const).map((s) => {
          const cx = 50 + s * f.eyeSp;
          const ex = cx + s * 4.4;
          return (
            <g key={s} strokeWidth={0.38} opacity={0.5}>
              <path d={d`M${ex} ${f.eyeY - 0.6} l${s * 1.7} ${-0.8} M${ex + s * 0.2} ${f.eyeY + 0.5} l${s * 1.8} ${0.3} M${ex} ${f.eyeY + 1.4} l${s * 1.4} ${1.1}`} />
              <path d={d`M${cx - 3} ${f.eyeY + 3} Q${cx} ${f.eyeY + 4.8} ${cx + 3} ${f.eyeY + 2.8}`} opacity={0.9} />
            </g>
          );
        })}
      {f.age >= 60 && <path d={d`M${50 - 1.1} ${f.eyeY - 5} q0.4 1.4 0 2.6 M${50 + 1.1} ${f.eyeY - 5} q-0.4 1.4 0 2.6`} strokeWidth={0.4} opacity={0.42} />}
      {f.age >= 64 && (
        <>
          <path d={d`M${50 - f.jaw + 1} 60 Q${50 - f.jaw + 2.5} 64 ${50 - f.chin - 1.5} ${f.chinY - 1.5} M${50 + f.jaw - 1} 60 Q${50 + f.jaw - 2.5} 64 ${50 + f.chin + 1.5} ${f.chinY - 1.5}`} strokeWidth={0.5} opacity={0.4} />
          <path d={d`M${50 - f.fw + 3} 53 Q${50 - f.fw + 4.6} 56 ${50 - f.fw + 4.8} 58.6 M${50 + f.fw - 3} 53 Q${50 + f.fw - 4.6} 56 ${50 + f.fw - 4.8} 58.6`} strokeWidth={0.42} opacity={0.35} />
        </>
      )}
    </g>
  );
}

/** Pecas, lunares, cicatriz o parche. */
function Marks({ f }: { f: Face }) {
  const y = f.eyeY + 4.6;
  switch (f.mark) {
    case 'freckles': {
      const pts = [[-9, 0.2], [-7.6, 1.4], [-6.6, -0.2], [-5.4, 1], [-4.3, 0.1], [-3.4, 1.6], [-8.4, 2.6], [-6, 2.6], [-1.4, 0.6], [0.2, -0.4], [1.6, 0.7], [3.4, 1.4], [4.4, 0], [5.5, 1.1], [6.6, -0.1], [7.7, 1.5], [9, 0.3], [8.3, 2.7], [6.1, 2.5]];
      return <path d={pts.map(([x, dy]) => d`M${50 + x} ${y + dy} h0.01`).join(' ')} stroke={mixHex(f.shade, '#7a3a1e', 0.45)} strokeWidth={0.62} strokeLinecap="round" opacity={0.6} />;
    }
    case 'mole':
      return <circle cx={50 + f.light * (f.fw - 6.6)} cy={56.4} r={0.55} fill={mixHex(f.shade, '#2a120c', 0.7)} opacity={0.9} />;
    case 'beauty':
      return <circle cx={50 - f.light * (f.mouthW + 1.4)} cy={f.noseY + 3.8} r={0.5} fill={mixHex(f.shade, '#2a120c', 0.8)} opacity={0.95} />;
    case 'scar': {
      const x = 50 + f.light * (f.eyeSp + 3);
      return (
        <g strokeLinecap="round" fill="none">
          <path d={d`M${x} ${y - 0.6} Q${x + 1} ${y + 3} ${x - 0.4} ${y + 6.6}`} stroke={mixHex(f.skin, '#ffffff', 0.45)} strokeWidth={0.8} opacity={0.85} />
          <path d={d`M${x + 0.5} ${y - 0.4} Q${x + 1.5} ${y + 3} ${x + 0.1} ${y + 6.4} M${x - 0.4} ${y + 1.6} l1.9 -0.4 M${x - 0.3} ${y + 3.8} l1.9 0.1`} stroke={f.shade} strokeWidth={0.35} opacity={0.8} />
        </g>
      );
    }
    case 'patch': {
      const s = -f.light;
      const cx = 50 + s * f.eyeSp;
      return (
        <g>
          <path d={d`M${50 - f.fw} ${s < 0 ? f.eyeY - 3 : f.topY + 9.5} Q50 ${f.eyeY - 8.4} ${50 + f.fw} ${s < 0 ? f.topY + 9.5 : f.eyeY - 3}`} stroke="#131214" strokeWidth={0.9} fill="none" />
          <path d={d`M${cx - 5} ${f.eyeY - 3.4} Q${cx} ${f.eyeY - 5} ${cx + 5} ${f.eyeY - 3.4} C${cx + 5.4} ${f.eyeY + 2} ${cx + 2} ${f.eyeY + 4.6} ${cx} ${f.eyeY + 4.8} C${cx - 2} ${f.eyeY + 4.6} ${cx - 5.4} ${f.eyeY + 2} ${cx - 5} ${f.eyeY - 3.4} Z`} fill="#17161a" />
          <path d={d`M${cx - 3.8} ${f.eyeY - 2.7} Q${cx} ${f.eyeY - 3.9} ${cx + 3.8} ${f.eyeY - 2.7}`} stroke="#fff" strokeWidth={0.4} fill="none" opacity={0.25} />
        </g>
      );
    }
  }
  return null;
}

function Beard({ f, uid, live }: { f: Face; uid: string; live?: boolean }) {
  const kind = f.beard;
  if (kind === 'none') return null;
  const my = f.noseY + 5.8;
  const w = f.mouthW;
  const y = f.noseY;
  const Y = f.chinY;
  const [base, dark, shine] = f.ink;
  const ink = mixHex(base, dark, 0.3);
  const full = kind === 'beard' || kind === 'longbeard';
  const low = kind === 'longbeard' ? 9 : 1.7;
  const k = f.fw;
  const j = f.jaw;
  // Contorno de la barba cerrada: patillas, mejilla en curva, y el hueco de los labios lo tapa la boca, que va encima.
  const area = d`M${50 - k - 0.5} 47 C${50 - k - 0.4} 54 ${50 - j - 1.6} 58 ${50 - j - 0.6} 61.4 C${50 - j + 1.6} ${66 + low * 0.4} ${50 - f.chin - 3} ${Y + low} 50 ${Y + low} C${50 + f.chin + 3} ${Y + low} ${50 + j - 1.6} ${66 + low * 0.4} ${50 + j + 0.6} 61.4 C${50 + j + 1.6} 58 ${50 + k + 0.4} 54 ${50 + k + 0.5} 47 L${50 + k - 1.7} 47.4 C${50 + k - 1.5} 53 ${50 + k - 3} 57.4 ${50 + 8} ${y + 3} Q${50 + 4} ${y + 2} 50 ${y + 2.6} Q${50 - 4} ${y + 2} ${50 - 8} ${y + 3} C${50 - k + 3} 57.4 ${50 - k + 1.5} 53 ${50 - k + 1.7} 47.4 Z`;
  const stache = d`M${50 - w - 1.4} ${my + 0.3} C${50 - w - 0.4} ${my - 2} ${50 - 2.4} ${my - 3.2} 50 ${my - 2.1} C${50 + 2.4} ${my - 3.2} ${50 + w + 0.4} ${my - 2} ${50 + w + 1.4} ${my + 0.3} Q${50 + w * 0.5} ${my - 0.9} 50 ${my - 0.7} Q${50 - w * 0.5} ${my - 0.9} ${50 - w - 1.4} ${my + 0.3} Z`;
  const bars = d`M50 ${my - 2.2} C${50 - 2.6} ${my - 3.3} ${50 - w - 0.6} ${my - 1.6} ${50 - w - 2.4} ${my - 0.9} C${50 - w - 4} ${my - 0.6} ${50 - w - 4.2} ${my - 2.4} ${50 - w - 3} ${my - 2.6} C${50 - w - 5.4} ${my - 3.4} ${50 - w - 5.8} ${my + 0.4} ${50 - w - 2.6} ${my + 0.5} C${50 - w * 0.6} ${my + 0.4} ${50 - 2} ${my - 0.8} 50 ${my - 0.7} C${50 + 2} ${my - 0.8} ${50 + w * 0.6} ${my + 0.4} ${50 + w + 2.6} ${my + 0.5} C${50 + w + 5.8} ${my + 0.4} ${50 + w + 5.4} ${my - 3.4} ${50 + w + 3} ${my - 2.6} C${50 + w + 4.2} ${my - 2.4} ${50 + w + 4} ${my - 0.6} ${50 + w + 2.4} ${my - 0.9} C${50 + w + 0.6} ${my - 1.6} ${50 + 2.6} ${my - 3.3} 50 ${my - 2.2} Z`;
  const tuft = d`M${50 - 3.6} ${my + 2.9} Q50 ${my + 2.3} ${50 + 3.6} ${my + 2.9} C${50 + 3.8} ${Y - 1} ${50 + 2.2} ${Y + 1.5} 50 ${Y + 1.6} C${50 - 2.2} ${Y + 1.5} ${50 - 3.8} ${Y - 1} ${50 - 3.6} ${my + 2.9} Z`;
  const point = d`M${50 - 1.7} ${my + 3} L${50 + 1.7} ${my + 3} C${50 + 3} ${Y - 2} ${50 + 1.6} ${Y + 2.6} 50 ${Y + 4} C${50 - 1.6} ${Y + 2.6} ${50 - 3} ${Y - 2} ${50 - 1.7} ${my + 3} Z`;
  const ring = d`M${50 - w - 1.3} ${my - 0.4} C${50 - w - 2} ${my + 3} ${50 - w - 0.6} ${Y - 1} ${50 - 3} ${Y + 0.6} L${50 - 3} ${my + 3} C${50 - w} ${my + 2.4} ${50 - w - 0.2} ${my + 1} ${50 - w} ${my} Z M${50 + w + 1.3} ${my - 0.4} C${50 + w + 2} ${my + 3} ${50 + w + 0.6} ${Y - 1} ${50 + 3} ${Y + 0.6} L${50 + 3} ${my + 3} C${50 + w} ${my + 2.4} ${50 + w + 0.2} ${my + 1} ${50 + w} ${my} Z`;
  const chop = (s: 1 | -1) => d`M${50 + s * (k + 0.5)} 46 C${50 + s * (k + 0.4)} 54 ${50 + s * (j + 1.6)} 58 ${50 + s * (j + 0.4)} 61.6 C${50 + s * (j - 1)} 63.4 ${50 + s * (j - 3)} 64 ${50 + s * (j - 4.6)} 63.4 C${50 + s * (j - 3.6)} 59 ${50 + s * (k - 3)} 55 ${50 + s * (k - 1.7)} 46.6 Z`;
  // Pelos: trazos cortos que siguen la mandíbula.
  let hairs = '';
  let shines = '';
  if (full) {
    for (let i = -7; i <= 7; i++) {
      const a = i / 7;
      const x = 50 + a * (j - 0.6);
      const yy = Y - 1.4 - a * a * 7.4;
      hairs += d`M${x} ${yy - 3} q${a * 0.6} ${2 + low * 0.3} ${-a * 1.2} ${3.6 + low * 0.7} `;
      if (i % 2) shines += d`M${50 + a * (j - 2.4)} ${yy - 5.4} q${a * 0.5} 1.8 ${-a * 0.8} ${3 + low * 0.4} `;
    }
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) hairs += d`M${50 + s * (k - 0.4 - i * 0.2)} ${49 + i * 2.6} l${-s * 1.2} 2 `;
  }
  const sHair = d`M${50 - 1} ${my - 2} L${50 - 2.2} ${my - 1} M${50 - 2.4} ${my - 2.3} L${50 - 3.8} ${my - 0.9} M${50 - 3.9} ${my - 1.8} L${50 - 5} ${my - 0.4} M${50 + 1} ${my - 2} L${50 + 2.2} ${my - 1} M${50 + 2.4} ${my - 2.3} L${50 + 3.8} ${my - 0.9} M${50 + 3.9} ${my - 1.8} L${50 + 5} ${my - 0.4}`;
  return (
    <g fill={ink}>
      {kind === 'stubble' && (
        <g clipPath={`url(#${uid}-face)`}>
          <path d={area} fill={base} opacity={0.24} />
          <path d={stache} fill={base} opacity={0.16} />
        </g>
      )}
      {full && (
        <g>
          <path d={area} />
          <path d={hairs} stroke={dark} strokeWidth={0.42} fill="none" strokeLinecap="round" opacity={0.8} />
          <path d={shines} stroke={shine} strokeWidth={0.36} fill="none" strokeLinecap="round" opacity={0.45} />
        </g>
      )}
      {kind === 'chops' && (
        <>
          <path d={chop(-1)} />
          <path d={chop(1)} />
        </>
      )}
      {(kind === 'mustache' || kind === 'goatee' || full || kind === 'vandyke') && <path d={kind === 'vandyke' ? bars : stache} />}
      {kind === 'handlebar' && <path d={bars} />}
      {kind !== 'stubble' && kind !== 'chops' && <path d={sHair} stroke={dark} strokeWidth={0.34} fill="none" strokeLinecap="round" opacity={0.7} />}
      {(kind === 'goatee' || kind === 'vandyke') && (
        // La perilla baja con la mandíbula al hablar (fase 41B).
        <g className={live ? 'lf-jaw' : undefined}>
          {kind === 'goatee' && <path d={ring} />}
          <path d={kind === 'goatee' ? tuft : point} />
          <path d={d`M${50 - 1.4} ${my + 4} l0.3 ${Y - my - 3.4} M${50} ${my + 4} v${Y - my - 2.8} M${50 + 1.4} ${my + 4} l-0.3 ${Y - my - 3.4}`} stroke={dark} strokeWidth={0.36} fill="none" opacity={0.7} />
        </g>
      )}
    </g>
  );
}

function Glasses({ f }: { f: Face }) {
  if (!f.glasses) return null;
  const y = f.eyeY + 0.2;
  const g = f.glasses;
  const dark = g === 'shades' || g === 'aviator';
  const wire = g === 'round' || g === 'aviator';
  const frame = wire ? '#8a7a55' : g === 'cat' ? '#5a1f2c' : '#161518';
  const lens = (s: 1 | -1) => {
    const cx = 50 + s * f.eyeSp;
    if (g === 'round') return d`M${cx - 4.5} ${y} a4.5 4.5 0 1 0 9 0 a4.5 4.5 0 1 0 -9 0 Z`;
    if (g === 'aviator') return d`M${cx - s * 4.3} ${y - 3} Q${cx} ${y - 3.9} ${cx + s * 5} ${y - 2.9} C${cx + s * 5.6} ${y + 1.6} ${cx + s * 2.6} ${y + 5} ${cx} ${y + 4.7} C${cx - s * 3} ${y + 4.3} ${cx - s * 4.4} ${y} ${cx - s * 4.3} ${y - 3} Z`;
    if (g === 'cat') return d`M${cx - s * 4.4} ${y - 2.2} Q${cx} ${y - 3.5} ${cx + s * 5.9} ${y - 4.4} C${cx + s * 5.4} ${y + 1} ${cx + s * 3.4} ${y + 3.4} ${cx} ${y + 3.3} C${cx - s * 3.4} ${y + 3.1} ${cx - s * 4.6} ${y + 0.4} ${cx - s * 4.4} ${y - 2.2} Z`;
    const w = 4.8;
    const h1 = g === 'shades' ? 3 : 3.2;
    const h2 = g === 'shades' ? 3.4 : 3.2;
    const r = g === 'shades' ? 2 : 1.4;
    return d`M${cx - w + r} ${y - h1} H${cx + w - r} Q${cx + w} ${y - h1} ${cx + w} ${y - h1 + r} V${y + h2 - r} Q${cx + w} ${y + h2} ${cx + w - r} ${y + h2} H${cx - w + r} Q${cx - w} ${y + h2} ${cx - w} ${y + h2 - r} V${y - h1 + r} Q${cx - w} ${y - h1} ${cx - w + r} ${y - h1} Z`;
  };
  const half = g === 'half';
  return (
    <g fill="none" strokeLinecap="round">
      {([-1, 1] as const).map((s) => {
        const cx = 50 + s * f.eyeSp;
        return (
          <g key={s}>
            <path d={lens(s)} transform="translate(0.4 1)" stroke="#000" strokeWidth={0.8} opacity={0.16} />
            <path d={lens(s)} fill={dark ? '#14171c' : '#dcebff'} fillOpacity={dark ? 0.9 : 0.07} stroke={half ? '#ffffff66' : frame} strokeWidth={half ? 0.25 : wire ? 0.65 : 0.95} />
            {half && <path d={d`M${cx - 4.8} ${y} V${y - 1.8} Q${cx - 4.8} ${y - 3.2} ${cx - 3.4} ${y - 3.2} H${cx + 3.4} Q${cx + 4.8} ${y - 3.2} ${cx + 4.8} ${y - 1.8} V${y}`} stroke={frame} strokeWidth={1.15} />}
            <path d={dark ? d`M${cx - 2.6} ${y + 0.8} L${cx + 0.6} ${y - 2.2} M${cx - 0.9} ${y + 1.2} L${cx + 1.5} ${y - 1.1}` : d`M${cx - 3.6} ${y - 0.6} L${cx - 2.2} ${y - 2.2} M${cx + 2.4} ${y + 2.2} L${cx + 3.5} ${y + 0.8}`} stroke="#fff" strokeWidth={dark ? 0.6 : 0.5} opacity={dark ? 0.35 : 0.5} />
            <path d={d`M${cx + s * 4.7} ${y - 1.6} L${50 + s * (f.fw + 0.4)} ${y - 1.8}`} stroke={frame} strokeWidth={wire ? 0.6 : 0.9} />
          </g>
        );
      })}
      <path d={d`M${50 - f.eyeSp + 4.4} ${y - 0.9} Q50 ${y - 2.4} ${50 + f.eyeSp - 4.4} ${y - 0.9}`} stroke={frame} strokeWidth={wire ? 0.65 : 0.95} />
      {g === 'aviator' && <path d={d`M${50 - f.eyeSp + 4} ${y - 2.9} H${50 + f.eyeSp - 4}`} stroke={frame} strokeWidth={0.55} />}
    </g>
  );
}

/** Rubor de los nervios: mejillas, frente y nariz. Su fuerza la pone la variable CSS `--flush` (0–1). */
function Flush({ f, uid }: { f: Face; uid: string }) {
  const y = (f.eyeY + f.noseY) / 2 + 2.2;
  const g = `url(#${uid}-blush)`;
  return (
    <g className="lf-flush">
      <ellipse cx={50 - f.eyeSp - 1} cy={y} rx={5.6} ry={4} fill={g} />
      <ellipse cx={50 + f.eyeSp + 1} cy={y} rx={5.6} ry={4} fill={g} />
      <ellipse cx={50} cy={f.topY + 9} rx={f.fw * 0.7} ry={3.2} fill={g} opacity={0.4} />
      <ellipse cx={50} cy={f.noseY + 0.4} rx={2.8} ry={2} fill={g} opacity={0.45} />
    </g>
  );
}

/** Sudor: brillo en la frente y gotas que resbalan. Su fuerza la pone la variable CSS `--sweat` (0–1). */
function Sweat({ f }: { f: Face }) {
  const x = 50 + f.light * (f.fw - 2.2);
  const x2 = 50 + f.light * (f.fw - 3.6);
  const x3 = 50 - f.light * (f.fw - 3);
  return (
    <g className="lf-sweat">
      <ellipse cx={50 + f.light * 2} cy={f.topY + 11} rx={f.fw * 0.42} ry={1.4} fill="#fff" opacity={0.14} />
      <ellipse cx={50 + f.light * 2.4} cy={f.topY + 10.8} rx={f.fw * 0.24} ry={0.7} fill="#fff" opacity={0.18} />
      <g fill="#cfe6ff" stroke="#6f93b8" strokeWidth={0.14} opacity={0.9}>
        <path d={d`M${x} ${f.topY + 12} q-1 2.2 0 2.9 q1 -0.7 0 -2.9 Z`} />
        <g className="lf-drip">
          <path d={d`M${x2} ${f.topY + 16} q-0.8 1.8 0 2.4 q0.8 -0.6 0 -2.4 Z`} />
        </g>
        <path d={d`M${x3} ${f.topY + 14} q-0.6 1.4 0 1.9 q0.6 -0.5 0 -1.9 Z`} opacity={0.7} />
      </g>
    </g>
  );
}

function Jewels({ f }: { f: Face }) {
  const e = f.earrings;
  if (!e) return null;
  return (
    <>
      {([-1, 1] as const).map((s) => {
        const x = 50 + s * (f.fw + 0.9);
        if (e === 'stud') return s === f.light ? <circle key={s} cx={x} cy={53.6} r={0.6} fill="#e6ecf2" stroke="#0006" strokeWidth={0.15} /> : null;
        if (e === 'hoops') return <circle key={s} cx={x} cy={56.4} r={2.5} fill="none" stroke="#d6b25a" strokeWidth={0.65} />;
        return (
          <g key={s}>
            <circle cx={x} cy={54.5} r={1.05} fill={e === 'gold' ? '#d6b25a' : '#efe9dd'} stroke="#0006" strokeWidth={0.18} />
            <circle cx={x - 0.3} cy={54.15} r={0.32} fill="#fff" opacity={0.85} />
          </g>
        );
      })}
    </>
  );
}

export interface HeadOpts {
  closed?: boolean;
  mood?: Mood;
  /** Gesto del avatar (manda sobre `mood`). */
  pose?: Pose;
  /** Color de labios forzado (cianosis en la autopsia). */
  lips?: string;
  /** Piel forzada (palidez del cadáver). */
  skin?: string;
  petechiae?: boolean;
  /** Fase 41A: cara viva (párpados, pupilas, cejas, boca, rubor y sudor movidos por `useLiveFace`). */
  live?: boolean;
}

/** Cada gesto: cejas (izquierda y derecha), cuánto suben, boca, ojos y mirada. */
const POSES: Record<Pose, { brow?: Face['brow']; up?: [number, number]; mouth?: MouthKind; wide?: number; low?: number; wink?: boolean; look?: number }> = {
  calm: {},
  smile: { mouth: 'smile', up: [0.4, 0.4], low: 0.7, wide: 0.96 },
  grin: { mouth: 'grin', up: [0.8, 0.8], low: 1, wide: 0.88 },
  smirk: { mouth: 'smirk', up: [-0.2, 1.3], low: 0.3, wide: 0.92 },
  wink: { mouth: 'smile', up: [0.7, -0.5], low: 0.5, wink: true },
  serious: { brow: 'stern', mouth: 'neutral', wide: 0.84 },
  think: { mouth: 'smirk', up: [1.5, -0.4], look: 1.15, wide: 0.95 },
  surprise: { brow: 'round', mouth: 'oh', up: [1.7, 1.7], wide: 1.3 },
};

/** Orejas, cara, rasgos, barba, pelo y gafas. `uid` debe ser único en la página. */
export function Head({ f, uid, closed, mood = 'calm', pose, lips, skin, petechiae, live }: HeadOpts & { f: Face; uid: string }) {
  const face = facePath(f);
  const skinC = skin ?? f.skin;
  const act = pose && !live ? POSES[pose] : undefined;
  const fc = { ...f, skin: skinC, look: act?.look ?? f.look };
  const brow = act?.brow ?? (mood === 'nervous' ? 'worried' : mood === 'angry' ? 'stern' : f.brow);
  const mouth: MouthKind = act?.mouth ?? (mood === 'angry' ? 'frown' : mood === 'nervous' ? (f.mouth === 'smirk' ? 'thin' : f.mouth === 'full' ? 'full' : 'thin') : f.mouth);
  const lipColor = lips ?? f.lipC ?? (f.lipstick ? '#a13a40' : f.lip);
  const ls = -f.light;
  const alive = live && !closed;
  const wide = act?.wide ?? (mood === 'angry' ? 0.9 : mood === 'nervous' ? 1.06 : 1);
  const covered = hatOf(f) === 'scarf';
  const lit = mixHex(skinC, '#fff3e2', 0.34);
  const deep = mixHex(f.shade, '#2a120e', 0.22);
  const brows = (
    <>
      <Brow f={f} s={-1} kind={brow} up={act?.up?.[0]} />
      <Brow f={f} s={1} kind={brow} up={act?.up?.[1]} />
    </>
  );
  return (
    <g>
      <defs>
        <clipPath id={`${uid}-face`}>
          <path d={face} />
        </clipPath>
        <radialGradient id={`${uid}-skin`} gradientUnits="userSpaceOnUse" cx={50 - ls * 5} cy={43} r={27}>
          <stop offset="0" stopColor={lit} />
          <stop offset="0.5" stopColor={skinC} />
          <stop offset="1" stopColor={mixHex(skinC, f.shade, 0.55)} />
        </radialGradient>
        <linearGradient id={`${uid}-side`} x1={ls > 0 ? 0 : 1} x2={ls > 0 ? 1 : 0}>
          <stop offset="0.42" stopColor={deep} stopOpacity="0" />
          <stop offset="0.86" stopColor={deep} stopOpacity="0.5" />
        </linearGradient>
        <radialGradient id={`${uid}-blush`}>
          <stop offset="0" stopColor="#c2413c" stopOpacity="0.4" />
          <stop offset="0.55" stopColor="#c2413c" stopOpacity="0.2" />
          <stop offset="1" stopColor="#c2413c" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-glow`}>
          <stop offset="0" stopColor="#fff4e4" stopOpacity="0.42" />
          <stop offset="1" stopColor="#fff4e4" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* orejas */}
      {!covered &&
        ([-1, 1] as const).map((s) => (
          <g key={s}>
            <path d={d`M${50 + s * (f.fw - 0.6)} 45.6 C${50 + s * (f.fw + 1.6)} 43.4 ${50 + s * (f.fw + 3.6)} 45 ${50 + s * (f.fw + 3)} 48.6 C${50 + s * (f.fw + 2.6)} 51 ${50 + s * (f.fw + 2)} 53.8 ${50 + s * (f.fw - 0.4)} 53.6 Z`} fill={s === ls ? mixHex(skinC, f.shade, 0.5) : skinC} />
            <path d={d`M${50 + s * (f.fw + 0.6)} 46.4 C${50 + s * (f.fw + 2.4)} 45.4 ${50 + s * (f.fw + 2.5)} 48 ${50 + s * (f.fw + 1.7)} 49.6 M${50 + s * (f.fw + 0.5)} 48.4 q${s * 1.2} 0.8 ${s * 0.3} 2.8`} stroke={deep} strokeWidth={0.5} fill="none" strokeLinecap="round" opacity={0.6} />
          </g>
        ))}
      <path d={face} fill={`url(#${uid}-skin)`} />
      <g clipPath={`url(#${uid}-face)`}>
        <rect x={20} y={20} width={60} height={60} fill={`url(#${uid}-side)`} />
        {/* plano de sombra dibujado: sien, bajo el pómulo y mandíbula */}
        <path
          d={d`M${50 + ls * (f.fw + 2)} 38 C${50 + ls * (f.fw - 1.6)} 42 ${50 + ls * (f.fw - 1.8)} 48 ${50 + ls * (f.fw - 3.6)} 51.4 C${50 + ls * (f.fw - 6.6)} 55 ${50 + ls * (f.jaw - 4)} 57.4 ${50 + ls * (f.jaw - 5)} 61 C${50 + ls * (f.jaw - 6)} 64.6 ${50 + ls * 3} ${f.chinY - 1.6} ${50 - ls * 3.4} ${f.chinY - 0.5} L${50 - ls * 3} ${f.chinY + 6} L${50 + ls * (f.fw + 4)} ${f.chinY + 4} Z`}
          fill={deep}
          opacity={0.2}
        />
        {/* papada en sombra y luz en el pómulo, la frente y la barbilla */}
        <path d={d`M${50 - f.jaw} 60 Q${50 - f.chin - 2} ${f.chinY - 0.8} 50 ${f.chinY - 1} Q${50 + f.chin + 2} ${f.chinY - 0.8} ${50 + f.jaw} 60 L${50 + f.jaw + 4} 74 L${50 - f.jaw - 4} 74 Z`} fill={deep} opacity={0.2} />
        <ellipse cx={50 - ls * (f.eyeSp + 1.6)} cy={f.eyeY + 5} rx={5} ry={3} transform={d`rotate(${ls * 22} ${50 - ls * (f.eyeSp + 1.6)} ${f.eyeY + 5})`} fill={`url(#${uid}-glow)`} opacity={0.8} />
        <ellipse cx={50 - ls * 3} cy={f.topY + 10.4} rx={9} ry={5} fill={`url(#${uid}-glow)`} opacity={0.6} />
        <ellipse cx={50 - f.eyeSp - 1.4} cy={f.eyeY + 6.6} rx={4.8} ry={3.2} fill={`url(#${uid}-blush)`} opacity={f.female ? 0.42 : 0.28} />
        <ellipse cx={50 + f.eyeSp + 1.4} cy={f.eyeY + 6.6} rx={4.8} ry={3.2} fill={`url(#${uid}-blush)`} opacity={f.female ? 0.42 : 0.28} />
        {/* filo de luz fría en el lado de la sombra */}
        <path d={d`M${50 + ls * f.fw} 45 C${50 + ls * (f.fw + 0.1)} 52 ${50 + ls * (f.jaw + 1.5)} 57 ${50 + ls * f.jaw} 60.6 C${50 + ls * (f.jaw - 1.4)} 63.8 ${50 + ls * (f.chin + 4)} ${f.chinY - 2} ${50 + ls * (f.chin + 1)} ${f.chinY - 0.6}`} stroke="#bcd3ee" strokeWidth={0.9} fill="none" opacity={0.3} />
      </g>
      <Wrinkles f={fc} />
      <Marks f={f.mark === 'patch' ? { ...fc, mark: undefined } : fc} />
      {alive && <Flush f={fc} uid={uid} />}
      <Eye f={fc} s={-1} uid={uid} closed={closed} live={alive ? uid : undefined} wide={wide} low={act?.low} />
      <Eye f={fc} s={1} uid={uid} closed={closed || act?.wink} live={alive ? uid : undefined} wide={wide} low={act?.low} />
      {petechiae &&
        [
          [-1, -2.2, 2.6],
          [-1, 1.8, 2.3],
          [-1, 0, 3.1],
          [1, -1.6, 2.5],
          [1, 2, 2.7],
          [1, 0.4, 3.2],
        ].map(([s, dx, dy], i) => <circle key={i} cx={50 + s * f.eyeSp + dx} cy={f.eyeY + dy} r={0.32} fill="#b0262c" />)}
      {alive ? <g className="lf-brows">{brows}</g> : brows}
      <Nose f={fc} uid={uid} />
      <Beard f={f} uid={uid} live={!!alive} />
      {alive ? (
        <g className="lf-mouth" style={{ transformOrigin: `50px ${Math.round((f.noseY + 5.8) * 100) / 100}px` }}>
          <Mouth f={fc} kind={mouth} lipColor={lipColor} live />
        </g>
      ) : (
        <Mouth f={fc} kind={mouth} lipColor={lipColor} />
      )}
      {f.mark === 'patch' && <Marks f={fc} />}
      <HairFront f={fc} uid={uid} />
      {!covered && <Jewels f={f} />}
      {!closed && <Glasses f={f} />}
      {alive && <Sweat f={f} />}
      {mood === 'nervous' && !closed && !alive && !act && (
        <g fill="#cfe6ff" stroke="#6f93b8" strokeWidth={0.14} opacity={0.9}>
          <path d={d`M${50 + f.light * (f.fw - 2.2)} ${f.topY + 12} q-1 2.2 0 2.9 q1 -0.7 0 -2.9 Z`} />
          <path d={d`M${50 + f.light * (f.fw - 3.6)} ${f.topY + 16.5} q-0.8 1.8 0 2.4 q0.8 -0.6 0 -2.4 Z`} />
        </g>
      )}
    </g>
  );
}
