// Cabeza dibujada en SVG a partir de los rasgos de `faceOf`. Coordenadas del retrato (100 × 110).
// La usan la ficha policial (ojos abiertos) y el cadáver de la autopsia (ojos cerrados, vista cenital).
import type { Face, Mood } from './face';
import { HAIR_INK, HAIR_SHINE } from './face';

/** Plantilla que redondea los números de los trazados (menos texto en el DOM). */
const d = (s: TemplateStringsArray, ...v: number[]) => s.reduce((a, x, i) => a + x + (i < v.length ? Math.round(v[i] * 100) / 100 : ''), '');

export function facePath(f: Face) {
  const L = 50 - f.fw;
  const R = 50 + f.fw;
  const T = f.topY;
  return d`M${L} 47 C${L} 35 ${50 - f.fw * 0.62} ${T} 50 ${T} C${50 + f.fw * 0.62} ${T} ${R} 35 ${R} 47 C${R} 54 ${50 + f.jaw + 1} 59 ${50 + f.jaw} 61 C${50 + f.jaw - 2} 64.5 ${50 + f.chin + 2} ${f.chinY} 50 ${f.chinY} C${50 - f.chin - 2} ${f.chinY} ${50 - f.jaw + 2} 64.5 ${50 - f.jaw} 61 C${50 - f.jaw - 1} 59 ${L} 54 ${L} 47 Z`;
}

/** Casquete de pelo con la línea de nacimiento en hM (centro) y hL/hR (sienes). */
function cap(f: Face, bulge: number, hM: number, hL: number, hR: number) {
  const L = 50 - f.fw;
  const R = 50 + f.fw;
  const T = f.topY;
  return d`M${L - 0.9} 48 C${L - 2.4} 34 ${50 - f.fw * 0.72} ${T - bulge} 50 ${T - bulge} C${50 + f.fw * 0.72} ${T - bulge} ${R + 2.4} 34 ${R + 0.9} 48 L${R - 0.6} 48 L${R - 1.6} ${hR + 3} C${R - 3} ${hR} ${50 + 5} ${hM} 50 ${hM} C${50 - 5} ${hM} ${L + 3} ${hL} ${L + 1.6} ${hL + 3} L${L + 0.6} 48 Z`;
}

function bumps(cx: number, cy: number, rx: number, ry: number, from: number, to: number, count: number, r: number) {
  const out: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    const a = from + ((to - from) * i) / (count - 1);
    out.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return out.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={r} />);
}

/** Pelo que queda detrás de la cabeza (melenas, moños, rizos). Va antes que el cuello y la ropa. */
export function HeadBack({ f }: { f: Face }) {
  const L = 50 - f.fw;
  const R = 50 + f.fw;
  const T = f.topY;
  const p = f.part;
  let shape: React.ReactNode = null;
  switch (f.hair) {
    case 'long':
      shape = <path d={d`M${L - 3} 94 C${L - 7} 62 ${L - 5} ${T - 3} 50 ${T - 4} C${R + 5} ${T - 3} ${R + 7} 62 ${R + 3} 94 Q50 99 ${L - 3} 94 Z`} />;
      break;
    case 'waves':
      shape = (
        <path
          d={d`M${L - 4} 80 Q${L - 6.5} 72 ${L - 4.5} 64 Q${L - 6.8} 56 ${L - 4.6} 48 C${L - 5} ${T - 1} ${50 - 4} ${T - 4} 50 ${T - 4} C${50 + 4} ${T - 4} ${R + 5} ${T - 1} ${R + 4.6} 48 Q${R + 6.8} 56 ${R + 4.5} 64 Q${R + 6.5} 72 ${R + 4} 80 Q${R} 83 ${R - 2} 78 L${L + 2} 78 Q${L} 83 ${L - 4} 80 Z`}
        />
      );
      break;
    case 'bob':
      shape = <path d={d`M${L - 3.5} 67 C${L - 5.5} 46 ${L - 4} ${T - 3} 50 ${T - 4} C${R + 4} ${T - 3} ${R + 5.5} 46 ${R + 3.5} 67 Q${R + 1} 69.5 ${R - 1.5} 66 L${L + 1.5} 66 Q${L - 1} 69.5 ${L - 3.5} 67 Z`} />;
      break;
    case 'bun':
      shape = (
        <>
          <circle cx={50 - p * 1.5} cy={T - 3.2} r={5.8} />
          <path d={d`M${50 - p * 1.5 - 4} ${T - 3} Q${50 - p * 1.5} ${T - 6} ${50 - p * 1.5 + 4} ${T - 3.5}`} stroke={HAIR_SHINE} strokeWidth={0.5} fill="none" opacity={0.5} />
        </>
      );
      break;
    case 'afro':
      shape = (
        <>
          <ellipse cx={50} cy={T + 13} rx={f.fw + 8} ry={f.female ? 22 : 19} />
          {bumps(50, T + 13, f.fw + 7.5, f.female ? 21 : 18, Math.PI * 0.95, Math.PI * 2.05, 13, 3.6)}
        </>
      );
      break;
    case 'curly':
      if (f.female)
        shape = (
          <>
            <ellipse cx={50} cy={50} rx={f.fw + 5.5} ry={26} />
            {bumps(50, 50, f.fw + 5.2, 25, Math.PI * 0.55, Math.PI * 2.45, 19, 3.2)}
          </>
        );
      break;
  }
  if (!shape) return null;
  return <g fill={HAIR_INK}>{shape}</g>;
}

function Eye({ f, s, closed, live }: { f: Face; s: 1 | -1; closed?: boolean; live?: string }) {
  const cx = 50 + s * f.eyeSp;
  const cy = f.eyeY;
  const el = f.eye === 'narrow' ? 3.4 : 3.2;
  const h1 = f.eye === 'round' ? 3 : f.eye === 'narrow' ? 1.9 : 2.6;
  const h2 = f.eye === 'round' ? 2.3 : f.eye === 'narrow' ? 1.3 : 1.8;
  const ink = '#2a1f1a';
  // Cuenca: sombra suave alrededor del ojo
  const socket = <ellipse cx={cx} cy={cy - 0.8} rx={el + 1.6} ry={3.4} fill={f.shade} opacity={0.32} />;
  if (closed)
    return (
      <g>
        {socket}
        <path d={d`M${cx - el} ${cy} Q${cx} ${cy + 1.3} ${cx + el} ${cy}`} stroke={ink} strokeWidth={0.75} fill="none" strokeLinecap="round" opacity={0.85} />
        <path d={d`M${cx - el + 0.6} ${cy - 1.3} Q${cx} ${cy - 2.4} ${cx + el - 0.4} ${cy - 1.2}`} stroke={f.shade} strokeWidth={0.6} fill="none" opacity={0.8} />
      </g>
    );
  const lx = cx + f.look;
  const white = d`M${cx - el} ${cy} Q${cx} ${cy - h1} ${cx + el} ${cy} Q${cx} ${cy + h2} ${cx - el} ${cy} Z`;
  const pupil = (
    <>
      <circle cx={lx} cy={cy + 0.15} r={1.5} fill="#30271f" />
      <circle cx={lx} cy={cy + 0.15} r={0.68} fill="#0b0b0c" />
      <circle cx={lx + 0.5} cy={cy - 0.45} r={0.36} fill="#fff" opacity={0.85} />
    </>
  );
  // Fase 41A: con la cara viva, las pupilas se mueven dentro del ojo y el párpado baja al parpadear.
  // `--lt`: lo que baja el párpado para cerrar el ojo del todo (del borde de arriba al de abajo).
  const top = cy - h1 / 2;
  const lidTravel = Math.round(((h1 + h2) / 2 + 0.9) * 100) / 100;
  return (
    <g>
      {socket}
      <path d={white} fill="#e7e1d4" />
      {live ? (
        <>
          <clipPath id={`${live}-eye${s}`}>
            <path d={white} />
          </clipPath>
          <g clipPath={`url(#${live}-eye${s})`}>
            <g className="lf-pupils">{pupil}</g>
            <g className="lf-lid" style={{ '--lt': lidTravel } as React.CSSProperties}>
              <path d={d`M${cx - el - 1} ${top - 6} H${cx + el + 1} V${top - 0.8} Q${cx} ${top + 0.6} ${cx - el - 1} ${top - 0.8} Z`} fill={f.skin} />
              <path d={d`M${cx - el - 1} ${top - 0.8} Q${cx} ${top + 0.6} ${cx + el + 1} ${top - 0.8}`} stroke="#2a1f1a" strokeWidth={f.female ? 1 : 0.8} fill="none" />
            </g>
          </g>
        </>
      ) : (
        pupil
      )}
      {f.eye === 'hooded' && <path d={d`M${cx - el - 0.4} ${cy - 0.2} Q${cx} ${cy - h1 - 0.8} ${cx + el + 0.4} ${cy - 0.2} Q${cx} ${cy - 1} ${cx - el - 0.4} ${cy - 0.2} Z`} fill={f.skin} />}
      <path
        d={d`M${cx - el} ${cy} Q${cx} ${cy - (f.eye === 'hooded' ? 1 : h1)} ${cx + el} ${cy}`}
        stroke={ink}
        strokeWidth={f.female ? 1.05 : 0.8}
        fill="none"
        strokeLinecap="round"
      />
      {f.female && <path d={d`M${cx + s * el} ${cy} l${s * 0.9} ${-0.8}`} stroke={ink} strokeWidth={0.8} strokeLinecap="round" />}
      <path d={d`M${cx - el + 0.6} ${cy + h2 * 0.75} Q${cx} ${cy + h2 + 0.5} ${cx + el - 0.6} ${cy + h2 * 0.75}`} stroke={f.shade} strokeWidth={0.4} fill="none" opacity={0.7} />
      {/* pliegue del párpado */}
      <path d={d`M${cx - el + 0.5} ${cy - h1 - 0.5} Q${cx} ${cy - h1 - 1.6} ${cx + el - 0.2} ${cy - h1 - 0.3}`} stroke={f.shade} strokeWidth={0.45} fill="none" opacity={0.75} />
    </g>
  );
}

function Brow({ f, s, kind }: { f: Face; s: 1 | -1; kind: Face['brow'] }) {
  const by = f.eyeY - 5.2;
  const [di, dO, arch] = kind === 'arched' ? [0.3, 0.9, 1.8] : kind === 'stern' ? [1.4, -0.5, 0.4] : kind === 'worried' ? [-1.2, 0.9, 0.9] : [0, 0.3, 0.7];
  const xi = 50 + s * 2.4;
  const xo = 50 + s * (f.eyeSp + 4);
  return (
    <path
      d={d`M${xi} ${by + di} Q${50 + s * (f.eyeSp - 0.5)} ${by - arch} ${xo} ${by + dO}`}
      stroke={HAIR_INK}
      strokeWidth={f.browW}
      strokeLinecap="round"
      fill="none"
    />
  );
}

function Nose({ f }: { f: Face }) {
  const ls = -f.light; // lado en sombra
  const y = f.noseY;
  const w = f.nose === 'wide' ? 3.3 : f.nose === 'button' ? 2.1 : 2.5;
  const bridge =
    f.nose === 'hooked'
      ? d`M${50 + ls * 1.3} ${f.eyeY + 0.5} Q${50 + ls * 3.3} ${y - 4.5} ${50 + ls * 2.2} ${y - 0.6}`
      : d`M${50 + ls * 1.5} ${f.eyeY + 0.8} Q${50 + ls * 2} ${y - 4} ${50 + ls * (w - 0.2)} ${y - 0.6}`;
  return (
    <g fill="none" strokeLinecap="round">
      <path d={bridge} stroke={f.shade} strokeWidth={0.8} opacity={0.8} />
      <path d={d`M${50 - ls * 0.9} ${f.eyeY + 2} L${50 - ls * 1.1} ${y - 2}`} stroke="#fff" strokeWidth={0.7} opacity={0.18} />
      <ellipse cx={50} cy={y + 2.2} rx={w + 0.6} ry={1} fill={f.shade} opacity={0.35} stroke="none" />
      <path d={d`M${50 - w} ${y + 0.2} Q${50 - w + 0.4} ${y + 1.5} ${50 - 1} ${y + 1.1}`} stroke={f.shade} strokeWidth={0.75} />
      <path d={d`M${50 + w} ${y + 0.2} Q${50 + w - 0.4} ${y + 1.5} ${50 + 1} ${y + 1.1}`} stroke={f.shade} strokeWidth={0.75} />
      <path d={d`M${50 - 1.4} ${y + 1.2} Q50 ${y + 1.9} ${50 + 1.4} ${y + 1.2}`} stroke={f.shade} strokeWidth={0.6} opacity={0.8} />
    </g>
  );
}

function Mouth({ f, kind, lipColor, live }: { f: Face; kind: Face['mouth']; lipColor: string; live?: boolean }) {
  const my = f.noseY + 5.6;
  const w = f.mouthW;
  const line =
    kind === 'smirk'
      ? d`M${50 - w} ${my + 0.3} Q50 ${my + 0.7} ${50 + w} ${my - 0.9}`
      : kind === 'frown'
        ? d`M${50 - w} ${my + 0.9} Q50 ${my - 0.5} ${50 + w} ${my + 0.9}`
        : d`M${50 - w} ${my} Q50 ${my + 0.7} ${50 + w} ${my}`;
  const full = kind === 'full' || f.lipstick;
  const thin = kind === 'thin';
  const upper = !thin && (
    <path
      d={d`M${50 - w} ${my} Q${50 - w * 0.5} ${my - (full ? 1.8 : 1.2)} ${50 - 0.6} ${my - (full ? 1.4 : 1)} Q50 ${my - 0.8} ${50 + 0.6} ${my - (full ? 1.4 : 1)} Q${50 + w * 0.5} ${my - (full ? 1.8 : 1.2)} ${50 + w} ${my} Q50 ${my + 0.3} ${50 - w} ${my} Z`}
      fill={lipColor}
      opacity={f.lipstick ? 0.95 : 0.75}
    />
  );
  const lower = !thin && (
    <path d={d`M${50 - w * 0.82} ${my + 0.3} Q50 ${my + (full ? 3 : 2.3)} ${50 + w * 0.82} ${my + 0.3} Q50 ${my + 0.9} ${50 - w * 0.82} ${my + 0.3} Z`} fill={lipColor} opacity={f.lipstick ? 0.85 : 0.55} />
  );
  const seam = <path d={line} stroke="#41251f" strokeWidth={0.85} fill="none" strokeLinecap="round" />;
  const chin = <ellipse cx={50} cy={my + 3.4} rx={w * 0.6} ry={0.9} fill={f.shade} opacity={0.28} />;
  if (!live)
    return (
      <g>
        {upper}
        {lower}
        {seam}
        {chin}
      </g>
    );
  // Fase 41B: la boca que habla. `--open` (0–1) abre la boca: el labio de abajo y la barbilla bajan, se ve el hueco
  // oscuro y los dientes de arriba; `--mw` la estira (e, i, s) o la redondea (o, u). Cerrada, igual que la quieta.
  return (
    <g className="lf-lips" style={{ transformOrigin: `50px ${my}px` }}>
      <path className="lf-cavity" style={{ transformOrigin: `50px ${my - 0.2}px` }} d={d`M${50 - w * 0.86} ${my - 0.1} Q50 ${my - 0.9} ${50 + w * 0.86} ${my - 0.1} Q${50 + w * 0.7} ${my + 3.3} 50 ${my + 3.5} Q${50 - w * 0.7} ${my + 3.3} ${50 - w * 0.86} ${my - 0.1} Z`} fill="#2a0e0e" />
      <path className="lf-teeth" d={d`M${50 - w * 0.6} ${my - 0.3} Q50 ${my - 0.7} ${50 + w * 0.6} ${my - 0.3} L${50 + w * 0.55} ${my + 0.55} Q50 ${my + 0.8} ${50 - w * 0.55} ${my + 0.55} Z`} fill="#e6dfd2" />
      <g className="lf-upper">
        {upper}
        {thin && <path d={line} stroke="#41251f" strokeWidth={0.85} fill="none" strokeLinecap="round" />}
      </g>
      <g className="lf-seam">{!thin && seam}</g>
      <g className="lf-jaw">
        {lower}
        {thin && <path className="lf-seam-low" d={line} stroke="#41251f" strokeWidth={0.75} fill="none" strokeLinecap="round" />}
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
  const st = { stroke: f.shade, fill: 'none', strokeLinecap: 'round' as const };
  return (
    <g {...st}>
      <path d={d`M${50 + 3.4} ${y + 0.6} Q${50 + 6} ${my - 1} ${50 + 5.4} ${my + 2.6}`} strokeWidth={0.6} opacity={0.5} />
      <path d={d`M${50 - 3.4} ${y + 0.6} Q${50 - 6} ${my - 1} ${50 - 5.4} ${my + 2.6}`} strokeWidth={0.6} opacity={0.5} />
      {f.age >= 46 && (
        <>
          <path d={d`M${50 - 6.5} ${T + 7.5} Q50 ${T + 6.6} ${50 + 6.5} ${T + 7.5}`} strokeWidth={0.45} opacity={0.4} />
          <path d={d`M${50 - 5} ${T + 9.8} Q50 ${T + 9} ${50 + 5} ${T + 9.8}`} strokeWidth={0.4} opacity={0.32} />
        </>
      )}
      {f.age >= 55 &&
        ([1, -1] as const).map((s) => {
          const cx = 50 + s * f.eyeSp;
          const ex = cx + s * 3.6;
          return (
            <g key={s} strokeWidth={0.4} opacity={0.5}>
              <path d={d`M${ex} ${f.eyeY - 0.4} l${s * 1.6} ${-0.8}`} />
              <path d={d`M${ex + s * 0.2} ${f.eyeY + 0.5} l${s * 1.7} ${0.3}`} />
              <path d={d`M${ex} ${f.eyeY + 1.3} l${s * 1.4} ${1.1}`} />
              <path d={d`M${cx - 2.6} ${f.eyeY + 2.6} Q${cx} ${f.eyeY + 4} ${cx + 2.6} ${f.eyeY + 2.6}`} opacity={0.8} />
            </g>
          );
        })}
      {f.age >= 64 && (
        <>
          <path d={d`M${50 - f.jaw + 1} 60 Q${50 - f.jaw + 2.5} 64 ${50 - f.chin - 1.5} ${f.chinY - 1.5}`} strokeWidth={0.5} opacity={0.4} />
          <path d={d`M${50 + f.jaw - 1} 60 Q${50 + f.jaw - 2.5} 64 ${50 + f.chin + 1.5} ${f.chinY - 1.5}`} strokeWidth={0.5} opacity={0.4} />
        </>
      )}
    </g>
  );
}

function Beard({ f, clip, live }: { f: Face; clip: string; live?: boolean }) {
  if (f.beard === 'none') return null;
  const my = f.noseY + 5.6;
  const w = f.mouthW;
  const area = d`M${50 - f.fw - 1} 50 C${50 - f.jaw - 1} 60 ${50 - f.chin - 3} ${f.chinY + 1} 50 ${f.chinY + 1} C${50 + f.chin + 3} ${f.chinY + 1} ${50 + f.jaw + 1} 60 ${50 + f.fw + 1} 50 L${50 + f.fw - 1.2} 51 Q${50 + 5} ${f.noseY + 2.6} 50 ${f.noseY + 2.4} Q${50 - 5} ${f.noseY + 2.6} ${50 - f.fw + 1.2} 51 Z`;
  const mustache = d`M${50 - w - 0.8} ${my - 0.2} Q${50 - w * 0.5} ${my - 2.7} 50 ${my - 2} Q${50 + w * 0.5} ${my - 2.7} ${50 + w + 0.8} ${my - 0.2} Q50 ${my - 1.1} ${50 - w - 0.8} ${my - 0.2} Z`;
  return (
    <g fill={HAIR_INK} clipPath={`url(#${clip})`}>
      {f.beard === 'stubble' && <path d={area} opacity={0.22} />}
      {f.beard === 'beard' && <path d={area} opacity={0.94} />}
      {(f.beard === 'mustache' || f.beard === 'goatee' || f.beard === 'beard') && <path d={mustache} />}
      {f.beard === 'goatee' && (
        // La perilla baja con la mandíbula al hablar (fase 41B).
        <path className={live ? 'lf-jaw' : undefined} d={d`M${50 - 3.4} ${my + 2} Q50 ${my + 1.2} ${50 + 3.4} ${my + 2} L${50 + 2.8} ${f.chinY + 0.5} Q50 ${f.chinY + 1.5} ${50 - 2.8} ${f.chinY + 0.5} Z`} />
      )}
    </g>
  );
}

/** Pelo por delante de la cara. */
function HairFront({ f }: { f: Face }) {
  const L = 50 - f.fw;
  const R = 50 + f.fw;
  const T = f.topY;
  const p = f.part;
  const shine = (path: string, o = 0.35) => <path d={path} stroke={HAIR_SHINE} strokeWidth={0.6} fill="none" opacity={o} strokeLinecap="round" />;
  switch (f.hair) {
    case 'crop':
      return (
        <g fill={HAIR_INK}>
          <path d={cap(f, 2.4, T + 7.4, T + 8.6, T + 8.6)} />
          {shine(d`M${50 - 6} ${T + 1} Q50 ${T - 1.4} ${50 + 6} ${T + 1}`, 0.25)}
        </g>
      );
    case 'side':
      return (
        <g fill={HAIR_INK}>
          <path d={cap(f, 4.2, T + 6.8, p > 0 ? T + 9 : T + 7.4, p > 0 ? T + 7.4 : T + 9)} />
          <path d={d`M${50 + p * 5} ${T - 3} C${50 - p * 2} ${T - 2} ${50 - p * 9} ${T + 2} ${50 - p * (f.fw - 0.5)} ${T + 9} L${50 - p * (f.fw - 3)} ${T + 6} C${50 - p * 6} ${T + 2} ${50} ${T + 1} ${50 + p * 5} ${T - 3} Z`} />
          {shine(d`M${50 + p * 5.2} ${T - 3.2} L${50 + p * 5.8} ${T + 4}`, 0.5)}
          {shine(d`M${50 + p * 3} ${T - 1.6} C${50 - p * 3} ${T - 0.6} ${50 - p * 7} ${T + 2} ${50 - p * 10} ${T + 6}`, 0.3)}
        </g>
      );
    case 'slick':
      return (
        <g fill={HAIR_INK}>
          <path d={cap(f, 3.4, T + 6.4, T + 7.8, T + 7.8)} />
          {shine(d`M${50 - 4} ${T + 5} Q${50 - 3} ${T - 1} ${50 - 1} ${T - 2.6}`)}
          {shine(d`M${50 + 1} ${T + 5} Q${50 + 2} ${T - 1} ${50 + 4} ${T - 2.4}`)}
          {shine(d`M${50 - 9} ${T + 8} Q${50 - 8} ${T + 1} ${50 - 5} ${T - 1.5}`, 0.25)}
        </g>
      );
    case 'receding':
      return (
        <g fill={HAIR_INK}>
          <path d={cap(f, 1.4, T + 5.4, T + 2.6, T + 2.6)} opacity={0.92} />
        </g>
      );
    case 'bald':
      return (
        <g fill={HAIR_INK} opacity={0.9}>
          <path d={d`M${L - 0.9} 49 C${L - 1.8} 42 ${L - 1.2} 37 ${L + 1.4} 33.5 L${L + 1.8} 37 C${L + 0.7} 41 ${L + 0.6} 45 ${L + 0.5} 49 Z`} />
          <path d={d`M${R + 0.9} 49 C${R + 1.8} 42 ${R + 1.2} 37 ${R - 1.4} 33.5 L${R - 1.8} 37 C${R - 0.7} 41 ${R - 0.6} 45 ${R - 0.5} 49 Z`} />
        </g>
      );
    case 'curly':
      return (
        <g fill={HAIR_INK}>
          <path d={cap(f, 3, T + 7, T + 8, T + 8)} />
          {bumps(50, T + 10, f.fw + 0.4, 13.2, Math.PI * 1.02, Math.PI * 1.98, 10, 2.7)}
        </g>
      );
    case 'afro':
      return (
        <g fill={HAIR_INK}>
          <path d={cap(f, 3, T + 7.2, T + 8, T + 8)} />
          {bumps(50, T + 7.6, f.fw - 2, 2.4, Math.PI * 1.05, Math.PI * 1.95, 7, 1.7)}
        </g>
      );
    case 'pixie':
      return (
        <g fill={HAIR_INK}>
          <path d={cap(f, 3.2, T + 7, T + 8.6, T + 8.6)} />
          <path d={d`M${50 + p * 7} ${T - 1} C${50} ${T + 3} ${50 - p * 7} ${T + 8} ${50 - p * (f.fw - 1)} ${T + 12} L${50 - p * (f.fw - 2.6)} ${T + 8} C${50 - p * 6} ${T + 3} ${50 + p * 1} ${T + 1} ${50 + p * 7} ${T - 1} Z`} />
          {shine(d`M${50 + p * 5} ${T} C${50 - p * 1} ${T + 3} ${50 - p * 5} ${T + 6} ${50 - p * 8} ${T + 9}`, 0.3)}
        </g>
      );
    case 'bun':
      return (
        <g fill={HAIR_INK}>
          <path d={cap(f, 2.4, T + 6.6, T + 8, T + 8)} />
          {shine(d`M${50 - 7} ${T + 5} Q${50 - 4} ${T - 0.5} ${50 - 0.5} ${T - 2}`, 0.3)}
          {shine(d`M${50 + 7} ${T + 5} Q${50 + 4} ${T - 0.5} ${50 + 0.5} ${T - 2}`, 0.3)}
        </g>
      );
    case 'bob':
    case 'long':
    case 'waves': {
      const bottom = f.hair === 'bob' ? 66 : f.hair === 'waves' ? 79 : 92;
      const side = (s: 1 | -1) => {
        const X = s > 0 ? R : L;
        const top = 50 + p * 3;
        return d`M${X + s * 3} ${bottom} C${X + s * 4.5} ${bottom - 18} ${X + s * 3} ${T + 2} ${top} ${T - 1.6} C${top - s * 6} ${T + 3} ${X - s * 3.2} ${T + 9} ${X - s * 1.2} 50 C${X - s * 0.6} ${bottom - 10} ${X + s * 0.4} ${bottom - 5} ${X - s * 1} ${bottom - 1} Z`;
      };
      return (
        <g fill={HAIR_INK}>
          <path d={side(-1)} />
          <path d={side(1)} />
          {shine(d`M${50 + p * 3} ${T - 1} C${50 - p * 4} ${T + 1} ${50 - p * 9} ${T + 5} ${50 - p * (f.fw - 1)} ${T + 12}`, 0.35)}
          {shine(d`M${L - 1.6} 52 C${L - 2} 58 ${L - 1.5} ${bottom - 8} ${L} ${bottom - 3}`, 0.22)}
        </g>
      );
    }
  }
}

function Glasses({ f }: { f: Face }) {
  if (!f.glasses) return null;
  const y = f.eyeY + 0.2;
  const shades = f.glasses === 'shades';
  const lens = (s: 1 | -1) => {
    const cx = 50 + s * f.eyeSp;
    return f.glasses === 'round' ? (
      <circle cx={cx} cy={y} r={3.9} />
    ) : (
      <rect x={cx - 4.4} y={y - 3} width={8.8} height={shades ? 5.8 : 6} rx={shades ? 2.4 : 1.4} />
    );
  };
  return (
    <g>
      <g fill={shades ? '#0d0f12' : '#dfe9ff'} fillOpacity={shades ? 0.92 : 0.1} stroke="#151515" strokeWidth={0.85}>
        {lens(-1)}
        {lens(1)}
      </g>
      <path d={d`M${50 - f.eyeSp + 3.9} ${y - 0.6} Q50 ${y - 2} ${50 + f.eyeSp - 3.9} ${y - 0.6}`} stroke="#151515" strokeWidth={0.8} fill="none" />
      <path d={d`M${50 - f.eyeSp - 4.3} ${y - 0.8} L${50 - f.fw} ${y - 1.4}`} stroke="#151515" strokeWidth={0.7} />
      <path d={d`M${50 + f.eyeSp + 4.3} ${y - 0.8} L${50 + f.fw} ${y - 1.4}`} stroke="#151515" strokeWidth={0.7} />
      <path d={d`M${50 - f.eyeSp - 2} ${y - 1.8} l2.2 -0.9 M${50 + f.eyeSp - 2} ${y - 1.8} l2.2 -0.9`} stroke="#fff" strokeWidth={0.5} opacity={shades ? 0.5 : 0.35} />
    </g>
  );
}

/** Rubor de los nervios: mejillas, frente y nariz. Su fuerza la pone la variable CSS `--flush` (0–1). */
function Flush({ f, uid }: { f: Face; uid: string }) {
  const y = (f.eyeY + f.noseY) / 2 + 2.2;
  const g = `url(#${uid}-blush)`;
  return (
    <g className="lf-flush">
      <defs>
        <radialGradient id={`${uid}-blush`}>
          <stop offset="0" stopColor="#c2413c" stopOpacity="0.4" />
          <stop offset="0.55" stopColor="#c2413c" stopOpacity="0.2" />
          <stop offset="1" stopColor="#c2413c" stopOpacity="0" />
        </radialGradient>
      </defs>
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
      <ellipse cx={50 + f.light * 2} cy={f.topY + 9.5} rx={f.fw * 0.42} ry={1.4} fill="#fff" opacity={0.12} />
      <ellipse cx={50 + f.light * 2.4} cy={f.topY + 9.3} rx={f.fw * 0.24} ry={0.7} fill="#fff" opacity={0.14} />
      <g fill="#cfe6ff" opacity={0.85}>
        <path d={d`M${x} ${f.topY + 10} q-1 2.2 0 2.9 q1 -0.7 0 -2.9 Z`} />
        <g className="lf-drip">
          <path d={d`M${x2} ${f.topY + 14.5} q-0.8 1.8 0 2.4 q0.8 -0.6 0 -2.4 Z`} />
        </g>
        <path d={d`M${x3} ${f.topY + 12.5} q-0.6 1.4 0 1.9 q0.6 -0.5 0 -1.9 Z`} opacity={0.7} />
      </g>
    </g>
  );
}

export interface HeadOpts {
  closed?: boolean;
  mood?: Mood;
  /** Color de labios forzado (cianosis en la autopsia). */
  lips?: string;
  /** Piel forzada (palidez del cadáver). */
  skin?: string;
  petechiae?: boolean;
  /** Fase 41A: cara viva (párpados, pupilas, cejas, boca, rubor y sudor movidos por `useLiveFace`). */
  live?: boolean;
}

/** Orejas, cara, rasgos, barba, pelo y gafas. `uid` debe ser único en la página. */
export function Head({ f, uid, closed, mood = 'calm', lips, skin, petechiae, live }: HeadOpts & { f: Face; uid: string }) {
  const face = facePath(f);
  const skinC = skin ?? f.skin;
  const fc = { ...f, skin: skinC };
  const brow = mood === 'nervous' ? 'worried' : mood === 'angry' ? 'stern' : f.brow;
  const mouth = mood === 'angry' ? 'frown' : mood === 'nervous' ? (f.mouth === 'smirk' ? 'thin' : f.mouth === 'full' ? 'full' : 'thin') : f.mouth;
  const lipColor = lips ?? (f.lipstick ? '#8a3a3c' : f.lip);
  const ls = -f.light;
  const alive = live && !closed;
  return (
    <g>
      <defs>
        <clipPath id={`${uid}-face`}>
          <path d={face} />
        </clipPath>
        <linearGradient id={`${uid}-side`} x1={ls > 0 ? 0 : 1} x2={ls > 0 ? 1 : 0}>
          <stop offset="0.45" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#0a0605" stopOpacity="0.5" />
        </linearGradient>
        <linearGradient id={`${uid}-chin`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0.6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#0a0605" stopOpacity="0.28" />
        </linearGradient>
      </defs>
      {/* orejas */}
      {([-1, 1] as const).map((s) => (
        <g key={s}>
          <ellipse cx={50 + s * (f.fw + 0.5)} cy={49.5} rx={2.5} ry={4.6} fill={skinC} />
          <path d={d`M${50 + s * (f.fw + 0.4)} 47 q${s * 1.3} 2 0 4.4`} stroke={f.shade} strokeWidth={0.6} fill="none" />
        </g>
      ))}
      <path d={face} fill={skinC} />
      <g clipPath={`url(#${uid}-face)`}>
        <rect x={20} y={20} width={60} height={60} fill={`url(#${uid}-side)`} />
        <rect x={20} y={20} width={60} height={60} fill={`url(#${uid}-chin)`} />
        {/* pómulo en sombra */}
        <path d={d`M${50 + ls * (f.fw - 1)} 50 Q${50 + ls * (f.fw - 4.5)} 54 ${50 + ls * (f.jaw - 1)} 60`} stroke={f.shade} strokeWidth={1.4} fill="none" opacity={0.3} />
      </g>
      <Wrinkles f={fc} />
      {alive && <Flush f={fc} uid={uid} />}
      <Eye f={fc} s={-1} closed={closed} live={alive ? uid : undefined} />
      <Eye f={fc} s={1} closed={closed} live={alive ? uid : undefined} />
      {petechiae &&
        [
          [-1, -2.2, 2.6],
          [-1, 1.8, 2.3],
          [-1, 0, 3.1],
          [1, -1.6, 2.5],
          [1, 2, 2.7],
          [1, 0.4, 3.2],
        ].map(([s, dx, dy], i) => <circle key={i} cx={50 + s * f.eyeSp + dx} cy={f.eyeY + dy} r={0.32} fill="#b0262c" />)}
      {alive ? (
        <g className="lf-brows">
          <Brow f={f} s={-1} kind={brow} />
          <Brow f={f} s={1} kind={brow} />
        </g>
      ) : (
        <>
          <Brow f={f} s={-1} kind={brow} />
          <Brow f={f} s={1} kind={brow} />
        </>
      )}
      <Nose f={fc} />
      <Beard f={f} clip={`${uid}-face`} live={!!alive} />
      {alive ? (
        <g className="lf-mouth" style={{ transformOrigin: `50px ${Math.round((f.noseY + 5.8) * 100) / 100}px` }}>
          <Mouth f={fc} kind={mouth} lipColor={lipColor} live />
        </g>
      ) : (
        <Mouth f={fc} kind={mouth} lipColor={lipColor} />
      )}
      <HairFront f={f} />
      {f.earrings &&
        ([-1, 1] as const).map((s) => (
          <circle key={s} cx={50 + s * (f.fw + 0.7)} cy={54.6} r={0.95} fill={f.earrings === 'gold' ? '#d6b25a' : '#ece6da'} stroke="#0006" strokeWidth={0.2} />
        ))}
      {!closed && <Glasses f={f} />}
      {alive && <Sweat f={f} />}
      {mood === 'nervous' && !closed && !alive && (
        <g fill="#cfe6ff" opacity={0.85}>
          <path d={d`M${50 + f.light * (f.fw - 2.2)} ${f.topY + 10} q-1 2.2 0 2.9 q1 -0.7 0 -2.9 Z`} />
          <path d={d`M${50 + f.light * (f.fw - 3.6)} ${f.topY + 14.5} q-0.8 1.8 0 2.4 q0.8 -0.6 0 -2.4 Z`} />
        </g>
      )}
    </g>
  );
}
