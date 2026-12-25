// Las pruebas de un giro (fase 49), en grande y con los datos de verdad del caso: la huella latente y la ficha con sus
// puntos, el perfil de ADN, la bala que rueda hasta casar, la firma calcada que encaja encima, el registro con luz
// ultravioleta, la declaración tachada, la coartada en la línea de la noche… Todo en una caja de 1080×560.
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { dnaFitsAt, dnaPeaks, dnaSample } from '../game/dna';
import { REC, maxOffset } from '../game/enf';
import { centroid, signatureSet } from '../game/documents';
import { clockText } from '../game/forensicText';
import { evidenceMarks, matchGun } from '../game/microscope';
import { markTool } from '../game/toolmark';
import { TWIST_TEXT } from '../game/twistText';
import { alibiSpan, fallenDecoy, taskOfClue, type FoundTwist } from '../game/twists';
import { clueHeadline } from '../game/headline';
import { splitName } from '../lib/tvLayout';
import { TWIST_AT } from '../lib/twistTime';
import type { Case, PrintSpec, RoomState, Task } from '../game/types';
import { useT } from '../i18n';
import { CityMap } from './city/CityMap';
import { PhotoArt, dark, takenTrue } from '../screens/DigitalTask';
import { Locus } from '../screens/DnaTask';
import { Ink, Typed, shift } from '../screens/DocumentTask';
import { GridChart } from '../screens/EnfTask';
import { FieldArt } from '../screens/MicroscopeTask';
import { SolePrint } from '../screens/ShoeTask';
import { Cast, Lead } from '../screens/ToolmarkTask';
import { Fingerprint, printTurn } from './Fingerprint';
import { Mugshot } from './Portrait';

export const ART_W = 1080;
export const ART_H = 560;

type P = { c: Case; state: Pick<RoomState, 'solved'>; tw: FoundTwist; still: boolean };
type Of<K extends Task['kind']> = Extract<Task, { kind: K }>;

/** De 0 a 1 entre `delay` y `delay + dur`; quieto, 1. Para lo que no se puede mover con CSS (la bala, la curva). */
function useRamp(delay: number, dur: number, still: boolean): number {
  const [v, setV] = useState(still ? 1 : 0);
  useEffect(() => {
    if (still || matchMedia('(prefers-reduced-motion: reduce)').matches) return setV(1);
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0 - delay) / dur));
      setV(1 - (1 - k) ** 3);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [still, delay, dur]);
  return v;
}

const at = (ms: number, extra?: CSSProperties) => ({ ['--at' as string]: `${ms}ms`, ...extra }) as CSSProperties;

/** Una ficha de papel que entra en la mesa. */
function Card({ x, y, w, h, rot = 0, title, when = TWIST_AT.first, tone = '', children }: { x: number; y: number; w: number; h?: number; rot?: number; title?: ReactNode; when?: number; tone?: string; children: ReactNode }) {
  return (
    <div className={`gx-card ${tone}`} style={at(when, { left: x, top: y, width: w, height: h, ['--rot' as string]: `${rot}deg` })}>
      {title && <div className="gx-card-title">{title}</div>}
      {children}
    </div>
  );
}

const seedOf = (s: string) => [...s].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
const rand = (seed: number) => {
  let z = seed || 1;
  return () => ((z = (z * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
};

// ---------------------------------------------------------------- Huella

/** Doce puntos característicos, en el sistema de la huella (viewBox 100×130, centro 50,64). */
const MINUTIAE: [number, number][] = [
  [38, 34], [56, 38], [47, 48], [32, 55], [65, 56], [53, 66], [39, 70], [62, 74], [31, 80], [49, 84], [68, 88], [42, 97],
];

function PrintArt({ c, tw }: P) {
  const { lang, f } = useT();
  const T = TWIST_TEXT[lang];
  const task = taskOfClue(c, tw.clue) as Of<'prints'>;
  const [first] = splitName(c.suspects.find((x) => x.id === tw.suspect)!.name);
  const latent = task.latent;
  const file: PrintSpec = { ...(task.options.find((o) => o.id === task.answer)?.spec ?? latent), latent: false };
  const SIZE = 330;
  const k = SIZE / 100;
  const A = { x: 20, y: 18, w: 380 };
  const B = { x: 610, y: 18, w: 380 };
  const place = (spec: PrintSpec, box: { x: number; y: number }, [px, py]: [number, number]) => {
    const a = (printTurn(spec) * Math.PI) / 180;
    const dx = px - 50;
    const dy = py - 64;
    return { x: box.x + 25 + (50 + dx * Math.cos(a) - dy * Math.sin(a)) * k, y: box.y + 66 + (64 + dx * Math.sin(a) + dy * Math.cos(a)) * k };
  };
  return (
    <>
      <Card x={A.x} y={A.y} w={A.w} title={T.evidence}>
        <Fingerprint spec={latent} size={SIZE} />
      </Card>
      <Card x={B.x} y={B.y} w={B.w} title={f(T.recordOf, { name: first })} when={TWIST_AT.second}>
        <Fingerprint spec={file} size={SIZE} />
      </Card>
      <svg className="gx-links" width={ART_W} height={ART_H} aria-hidden>
        {MINUTIAE.map((m, i) => {
          const a = place(latent, A, m);
          const b = place(file, B, m);
          return (
            <g key={i} style={at(TWIST_AT.link + i * 110)}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} pathLength={1} />
              <circle cx={a.x} cy={a.y} r={13} />
              <circle cx={b.x} cy={b.y} r={13} />
            </g>
          );
        })}
      </svg>
      <div className="gx-tag" style={at(TWIST_AT.link + 1300, { left: 505, top: 486 })}>
        {f(T.points, { n: MINUTIAE.length })}
      </div>
    </>
  );
}

// ---------------------------------------------------------------- ADN

function DnaArt({ c, tw }: P) {
  const { lang, f } = useT();
  const T = TWIST_TEXT[lang];
  const task = taskOfClue(c, tw.clue)!;
  const [first] = splitName(c.suspects.find((x) => x.id === tw.suspect)!.name);
  if (task.kind !== 'dna') return <GelArt seed={seedOf(c.id + tw.clue)} left={T.nails} right={first} />;
  const d = task.dna;
  const ref = d.refs.find((r) => r.id === d.match)!;
  const sample = dnaSample(d);
  const peaks = dnaPeaks(d);
  return (
    <Card x={20} y={10} w={1030} h={540} title={`${T.nails} · ${f(T.recordOf, { name: first })}`} tone="screen">
      <div className="gx-dna">
        {d.loci.slice(0, 4).map((id, i) => (
          <div key={id} className="gx-pop" style={at(TWIST_AT.second + i * 420)}>
            <Locus id={id} peaks={peaks[i]} refAlleles={ref.alleles[i]} sample={sample[i]} auto fit={dnaFitsAt(d, ref, i, sample)} />
          </div>
        ))}
      </div>
    </Card>
  );
}

/** Revelado en gel (casos antiguos, sin perfil STR): los dos carriles con las mismas bandas. */
function GelArt({ seed, left, right }: { seed: number; left: string; right: string }) {
  const bands = useMemo(() => {
    const r = rand(seed);
    return Array.from({ length: 11 }, (_, i) => ({ y: 78 + i * 39 + r() * 16, o: 0.55 + r() * 0.45, h: 7 + r() * 8 }));
  }, [seed]);
  const lane = (x: number, label: string, ladder = false) => (
    <g key={x}>
      <rect x={x} y={52} width={190} height={478} rx={4} fill="#0c1210" opacity={0.5} />
      <text x={x + 95} y={40} textAnchor="middle" className="gx-gel-label">
        {label}
      </text>
      {bands.map((b, i) => (
        <rect key={i} x={x + 16} y={ladder ? 72 + i * 41 : b.y} width={158} height={ladder ? 6 : b.h} rx={3} fill="#d9ffe9" opacity={ladder ? 0.4 : b.o} filter="url(#gx-soft)" />
      ))}
    </g>
  );
  return (
    <Card x={20} y={10} w={1030} h={540} tone="screen">
      <svg width={924} height={504} viewBox="0 0 990 540" aria-hidden>
        <defs>
          <filter id="gx-soft">
            <feGaussianBlur stdDeviation="1.6" />
          </filter>
        </defs>
        {lane(20, 'kb', true)}
        {lane(300, left)}
        {lane(700, right)}
        <g className="gx-links">
          {bands.map((b, i) => (
            <g key={i} style={at(TWIST_AT.link + i * 110)}>
              <line x1={492} x2={698} y1={b.y + b.h / 2} y2={b.y + b.h / 2} pathLength={1} />
            </g>
          ))}
        </g>
      </svg>
    </Card>
  );
}

// ---------------------------------------------------------------- Balística y herramientas

function MicroArt({ c, tw, still }: P) {
  const { lang, f } = useT();
  const T = TWIST_TEXT[lang];
  const d = (taskOfClue(c, tw.clue) as Of<'microscope'>).micro;
  const gun = useMemo(() => matchGun(d), [d]);
  const marks = useMemo(() => evidenceMarks(d), [d]);
  const [first] = splitName(c.suspects.find((x) => x.id === tw.suspect)!.name);
  const k = useRamp(TWIST_AT.second, 2100, still);
  const roll = (((d.offset - Math.round((1 - k) * 46)) % 360) + 360) % 360;
  return (
    <Card x={150} y={0} w={760} h={560} tone="screen">
      <div className="gx-micro-heads">
        <b>{T.evidence}</b>
        <b>{f(T.recordOf, { name: first })}</b>
      </div>
      <svg className="gx-micro" viewBox="20 0 260 260" aria-hidden>
        <FieldArt ev={gun} evMarks={marks} offset={d.offset} damage={d.damage} gun={gun} roll={roll} aligned={k === 1} />
      </svg>
    </Card>
  );
}

function ToolArt({ c, tw }: P) {
  const { lang, f } = useT();
  const T = TWIST_TEXT[lang];
  const tool = markTool((taskOfClue(c, tw.clue) as Of<'toolmark'>).toolmark);
  const [first] = splitName(c.suspects.find((x) => x.id === tw.suspect)!.name);
  const w = tool.width * 12;
  return (
    <>
      <Card x={30} y={6} w={920} h={260} title={T.evidence} tone="screen side">
        <svg width={884} height={170} viewBox="0 0 320 62" aria-hidden>
          <Cast tool={tool} y={3} />
        </svg>
      </Card>
      <Card x={30} y={290} w={920} h={262} title={f(T.recordOf, { name: first })} when={TWIST_AT.second} tone="screen side">
        <svg width={884} height={170} viewBox="0 0 320 62" aria-hidden>
          <Lead tool={tool} y={3} />
        </svg>
      </Card>
      <svg className="gx-links thick" width={ART_W} height={ART_H} aria-hidden>
        {[0, ...tool.nicks, 100].map((n, i) => {
          const x = 51 + (26 + (n / 100) * w) * (884 / 320);
          return (
            <g key={i} style={at(TWIST_AT.link + i * 180)}>
              <line x1={x} x2={x} y1={212} y2={392} pathLength={1} />
            </g>
          );
        })}
      </svg>
    </>
  );
}

function TypeArt({ c, tw }: P) {
  const { lang, f } = useT();
  const T = TWIST_TEXT[lang];
  const task = taskOfClue(c, tw.clue) as Of<'typewriter'>;
  const m = task.machines.find((x) => x.id === task.used)!;
  const found = m.defects.map((d) => d.ch);
  // El trozo del texto donde más se ven los defectos de la máquina.
  const cut = (t: string, n: number) => {
    const words = t.split(' ');
    let best = '';
    let most = -1;
    for (let i = 0; i < words.length; i++) {
      let part = '';
      for (let j = i; j < words.length && part.length + words[j].length < n; j++) part += (part ? ' ' : '') + words[j];
      const hits = [...part.toLowerCase()].filter((ch) => found.includes(ch)).length;
      if (hits > most) {
        most = hits;
        best = `${i ? '…' : ''}${part}${t.endsWith(part) ? '' : '…'}`;
      }
    }
    return best;
  };
  const [first] = splitName(c.suspects.find((x) => x.id === tw.suspect)!.name);
  return (
    <>
      <Card x={20} y={6} w={960} h={264} title={task.doc.title}>
        <div className="gx-typed">
          <Typed text={cut(task.doc.lines.join(' '), 66)} defects={m.defects} found={found} />
        </div>
      </Card>
      <Card x={60} y={290} w={960} h={264} title={f(T.recordOf, { name: first })} when={TWIST_AT.second}>
        <div className="gx-typed">
          <Typed text={cut(task.sample, 66)} defects={m.defects} found={found} />
        </div>
      </Card>
    </>
  );
}

function ShoeArt({ c, tw }: P) {
  const { lang, f } = useT();
  const T = TWIST_TEXT[lang];
  const seed = seedOf(c.id + tw.clue);
  const [first] = splitName(c.suspects.find((x) => x.id === tw.suspect)!.name);
  // Las pisadas en la nieve, de ida y de vuelta, y la bota de la ficha.
  return (
    <>
      <Card x={10} y={10} w={640} h={540} title={T.evidence} tone="snow">
        <svg width={604} height={450} viewBox="0 0 604 450" aria-hidden>
          {[
            [40, -12, 12], [170, 168, 12], [316, -4, 12], [452, 176, 12],
          ].map(([x, y, r], i) => (
            <g key={i} className="gx-pop" style={at(TWIST_AT.first + 250 + i * 260)}>
              <foreignObject x={x} y={y} width={130} height={280} transform={`rotate(${r} ${x + 54} ${y + 135})`}>
                <div className="gx-snowprint">
                  <SolePrint tread="lugs" variant={seed % 2} seed={seed + i} dirty />
                </div>
              </foreignObject>
            </g>
          ))}
        </svg>
      </Card>
      <Card x={690} y={40} w={340} h={490} title={f(T.recordOf, { name: first })} when={TWIST_AT.second + 500}>
        <div className="gx-boot">
          <SolePrint tread="lugs" variant={seed % 2} seed={seed} ruler />
        </div>
      </Card>
    </>
  );
}

// ---------------------------------------------------------------- Dónde y cuándo estaba de verdad

function PlaceArt({ c, tw, still }: P) {
  const { s } = useT();
  const task = taskOfClue(c, tw.clue) as Of<'antenna'>;
  // Solo el sitio que cuenta: el mapa se acerca a él y a las tres antenas.
  const d = useMemo(() => ({ ...task.antenna, places: task.antenna.places.filter((p) => p.id === task.antenna.answer) }), [task]);
  const [on, setOn] = useState(still ? 3 : 1);
  useEffect(() => {
    if (still) return;
    const t = [setTimeout(() => setOn(2), TWIST_AT.second + 300), setTimeout(() => setOn(3), TWIST_AT.link + 500)];
    return () => t.forEach(clearTimeout);
  }, []);
  const place = task.options.find((o) => o.id === d.answer)?.label ?? '';
  return (
    <Card x={60} y={0} w={900} h={560} tone="map">
      <div className="gx-map">
        <CityMap
          d={d}
          arcs={d.towers.map((t, i) => ({ x: t.x, y: t.y, deg: t.sector * 45, dist: t.dist / d.scale, half: d.step / d.scale / 2, state: i < on ? 'lit' : 'off' }))}
          pins={on === 3 ? [{ id: d.answer, n: 1, label: place }] : []}
          big
          pick={on === 3 ? d.answer : null}
          names={Object.fromEntries(d.towers.map((t, i) => [t.id, 'ABC'[i]]))}
          compass={[s.antenna.sectors[0], s.antenna.sectors[2], s.antenna.sectors[4], s.antenna.sectors[6]]}
          label={s.antenna.map}
          instant={still}
        />
      </div>
    </Card>
  );
}

function HumArt({ c, tw, still }: P) {
  const { s } = useT();
  const task = taskOfClue(c, tw.clue) as Of<'enf'>;
  const d = task.enf;
  const k = useRamp(TWIST_AT.second, 2000, still);
  const from = d.truth > maxOffset() / 2 ? 0 : maxOffset();
  const off = Math.round(from + (d.truth - from) * k);
  return (
    <Card x={10} y={0} w={1030} h={560} tone="map">
      <div className="gx-hum" data-len={REC}>
        <GridChart d={d} off={off} fit={off === d.truth && k === 1} showRec showMarks={k === 1} marks={task.options} startLabel={s.enf.startLabel} label={s.enf.chart} />
      </div>
    </Card>
  );
}

function PhotoEvidence({ c, tw }: P) {
  const { lang } = useT();
  const T = TWIST_TEXT[lang];
  const task = taskOfClue(c, tw.clue) as Of<'exif'>;
  const p = task.photos.find((x) => x.owner === tw.suspect) ?? task.photos[0];
  const taken = takenTrue(p, task);
  return (
    <>
      <Card x={10} y={6} w={620} h={540} tone="polaroid" rot={-2}>
        <PhotoArt sign={p.sign} seed={p.place} clock={p.thumbClock ? taken : null} crop={!p.thumbClock} night={dark(taken, task.summer)} />
        <p className="gx-claim">{p.claim}</p>
      </Card>
      <Card x={670} y={40} w={370} h={215} title={T.sent} when={TWIST_AT.second}>
        <div className="gx-clock struck" style={at(TWIST_AT.link + 700)}>
          {clockText(lang, p.sentAt)}
        </div>
      </Card>
      <Card x={670} y={300} w={370} h={215} title={T.taken} when={TWIST_AT.link + 500}>
        <div className="gx-clock red">{clockText(lang, taken)}</div>
      </Card>
    </>
  );
}

/** El rastro del GPS: los demás cruzan el campo; el suyo no se mueve de la boya. */
function GpsArt({ c }: P) {
  const { lang } = useT();
  const T = TWIST_TEXT[lang];
  // Bordos de regata: arriba y abajo del campo, cruzando de lado a lado.
  const track = (seed: number) => {
    const r = rand(seed);
    const pts = Array.from({ length: 10 }, (_, i) => `${((i % 2 ? 70 : 500) + r() * 90).toFixed(0)},${(480 - i * 48 + (r() - 0.5) * 26).toFixed(0)}`);
    return `M${pts.join(' L')}`;
  };
  const r = rand(seedOf(c.id));
  const knot = Array.from({ length: 70 }, () => `${(790 + (r() - 0.5) * 26).toFixed(1)},${(210 + (r() - 0.5) * 26).toFixed(1)}`).join(' ');
  return (
    <Card x={10} y={0} w={1030} h={560} tone="sea">
      <svg width={994} height={524} viewBox="0 0 994 524" aria-hidden>
        <g stroke="#cfe9f522" strokeWidth={1}>
          {Array.from({ length: 13 }, (_, i) => (
            <line key={i} x1={i * 80} x2={i * 80} y1={0} y2={524} />
          ))}
          {Array.from({ length: 7 }, (_, i) => (
            <line key={i} y1={i * 80} y2={i * 80} x1={0} x2={994} />
          ))}
        </g>
        <path d={track(11)} className="gx-track" style={at(TWIST_AT.first + 200)} pathLength={1} />
        <path d={track(29)} className="gx-track b" style={at(TWIST_AT.first + 500)} pathLength={1} />
        <g className="gx-pop" style={at(TWIST_AT.link)}>
          <polyline points={knot} fill="none" stroke="#ff4655" strokeWidth={3} />
          <circle cx={790} cy={210} r={74} className="gx-ring" />
          <circle cx={790} cy={210} r={11} fill="#ffb02e" stroke="#0a2230" strokeWidth={3} />
          <text x={790} y={344} textAnchor="middle" className="gx-sea-label">
            {T.buoy}
          </text>
          <text x={790} y={400} textAnchor="middle" className="gx-sea-label red">
            0,4 kn
          </text>
        </g>
      </svg>
    </Card>
  );
}

// ---------------------------------------------------------------- Documentos

function TamperArt({ c, tw }: P) {
  const { lang } = useT();
  const T = TWIST_TEXT[lang];
  const task = taskOfClue(c, tw.clue) as Of<'uvdoc'>;
  const ix = task.rows.findIndex((r) => r.altered);
  const alt = task.rows[ix].altered!;
  const rows = task.rows.slice(Math.max(0, ix - 1), ix + 2);
  const now = task.rows[ix].cells[alt.cell];
  return (
    <>
      <Card x={10} y={0} w={1030} h={320} title={task.doc} tone="uv">
        <table className="gx-reg">
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                {row.cells.map((cell, j) => (
                  <td key={j} className={row.altered && j === alt.cell ? 'alt' : ''}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card x={120} y={346} w={370} h={208} title={T.wrote} when={TWIST_AT.second + 300}>
        <div className="gx-clock struck" style={at(TWIST_AT.link + 900)}>
          {now}
        </div>
      </Card>
      <Card x={570} y={346} w={370} h={208} title={T.read} when={TWIST_AT.link + 500}>
        <div className="gx-clock red">{alt.from}</div>
      </Card>
    </>
  );
}

function ForgedArt({ c, tw }: P) {
  const { lang } = useT();
  const T = TWIST_TEXT[lang];
  const task = taskOfClue(c, tw.clue) as Of<'signature'>;
  const ids = task.exemplars.map((e) => e.id);
  const set = useMemo(() => signatureSet(task.sig.seed, task.sig.name, ids, task.questioned.traced), [task]);
  const ex = set.exemplars[task.questioned.traced ?? ids[0]];
  const q = centroid(set.questioned);
  const e = centroid(ex);
  const pen = '#1f2a5c';
  // La auténtica baja como una transparencia roja y cae justo encima de la dudosa.
  return (
    <>
      <Card x={30} y={0} w={920} h={230} title={T.genuine}>
        <svg width={560} height={150} viewBox="0 18 300 80" aria-hidden>
          <Ink strokes={ex} blunt={false} color={pen} />
        </svg>
      </Card>
      <Card x={30} y={250} w={920} h={305} title={task.questioned.title} when={TWIST_AT.second}>
        <svg width={860} height={229} viewBox="0 18 300 80" aria-hidden style={{ overflow: 'visible' }}>
          <Ink strokes={set.questioned} blunt lifts={set.lifts} color={pen} />
          <g className="gx-film" style={at(TWIST_AT.link + 200)}>
            <Ink strokes={shift(ex, { x: q.x - e.x, y: q.y - e.y })} blunt={false} color="#e0303f" width={2} film />
          </g>
        </svg>
      </Card>
    </>
  );
}

/** Lo que va entre comillas en la pista (si no hay, la pista entera sin la entradilla). */
export function quoteOf(text: string): string {
  const m = text.match(/[«“"„]([^«»“”"„]{6,})[»”"“]/);
  return m ? m[1] : text.replace(/^[^:]{3,60}:\s*/, '');
}

function MessageArt({ c, tw }: P) {
  const text = c.clues[tw.clue].text;
  const quote = quoteOf(text);
  // Lo que viene después de las comillas («= BIEITO») es el descifrado.
  const after = text.match(/[»”]\s*=\s*([^.]+)/)?.[1];
  const size = quote.length < 24 ? 118 : quote.length < 40 ? 100 : quote.length < 80 ? 74 : quote.length < 130 ? 60 : 50;
  const words = quote.split(' ');
  return (
    <Card x={30} y={6} w={960} h={540} rot={-1.5} tone="diary">
      <p className="gx-hand" style={{ fontSize: size }}>
        {words.map((w, i) => (
          <span key={i} className="gx-word" style={at(TWIST_AT.second + (i * 2100) / words.length)}>
            {w}{' '}
          </span>
        ))}
      </p>
      {after && (
        <p className="gx-solved gx-pop" style={at(TWIST_AT.stamp - 300)}>
          {after}
        </p>
      )}
    </Card>
  );
}

/** Recorte de periódico: el titular de la pista y una foto de trama (un hotel de montaña). */
function PressArt({ c, tw }: P) {
  const { lang } = useT();
  const T = TWIST_TEXT[lang];
  const dots = useMemo(() => {
    const tone = (x: number, y: number) => {
      const peak = Math.min(Math.abs(x - 210) * 0.62 + 34, Math.abs(x - 560) * 0.5 + 58, Math.abs(x - 860) * 0.7 + 84);
      if (x > 300 && x < 640 && y > 108 && y < 206) {
        const wx = (x - 300) % 42;
        const wy = (y - 116) % 30;
        return wx > 14 && wx < 30 && wy > 7 && wy < 23 ? 0.92 : 0.34; // fachada y ventanas
      }
      if (y > 72 && y <= 108 && Math.abs(x - 470) < 100 + (y - 72) * 2.4) return 0.82; // tejado
      if (x > 440 && x < 500 && y > 206 && y < 212) return 0.9;
      if (y > 206) return 0.12 + (y - 206) * 0.006; // nieve
      for (const tx of [70, 118, 250, 700, 756, 900]) if (y > 120 && y < 210 && Math.abs(x - tx) < (y - 116) * 0.3) return 0.86; // abetos
      return y > peak ? (y > peak + 46 ? 0.5 : 0.16) : 0.3 - y * 0.0008;
    };
    const out: ReactNode[] = [];
    for (let y = 0; y < 230; y += 7) for (let x = 0; x < 940; x += 7) out.push(<circle key={`${x}-${y}`} cx={x + 3.5} cy={y + 3.5} r={3.7 * Math.sqrt(Math.max(0, tone(x, y)))} fill="#1c1712" />);
    return out;
  }, []);
  return (
    <Card x={20} y={18} w={1000} rot={-1.5} tone="press">
      <div className="gx-press-name">{T.paper}</div>
      <div className="gx-press-sub">{T.special}</div>
      <div className="gx-press-head">{clueHeadline(c.clues[tw.clue])}</div>
      <svg width="100%" viewBox="0 0 940 230" aria-hidden>
        {dots}
      </svg>
    </Card>
  );
}

// ---------------------------------------------------------------- Personas

/** La rueda de reconocimiento: todos a la luz, se apagan de uno en uno y se queda quien encaja. */
function LineupArt({ c, tw }: P) {
  const n = c.suspects.length;
  const w = Math.min(196, Math.floor((ART_W - 60 - (n - 1) * 14) / n));
  const out = c.suspects.filter((x) => x.id !== tw.suspect);
  const step = Math.min(420, 1500 / Math.max(1, out.length));
  return (
    <div className="gx-lineup">
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} className="gx-height" style={{ top: 16 + i * 66 }}>
          {(2 - i * 0.1).toFixed(1)}
        </span>
      ))}
      <div className="gx-line">
        {c.suspects.map((x) => {
          const k = out.indexOf(x);
          return (
            <figure key={x.id} className={k < 0 ? 'fits' : 'off'} style={at(k < 0 ? TWIST_AT.link + 900 : TWIST_AT.second + k * step)}>
              <Mugshot person={x} size={w} />
              <figcaption>{splitName(x.name)[0]}</figcaption>
            </figure>
          );
        })}
      </div>
    </div>
  );
}

function LieArt({ c, tw }: P) {
  const { lang, f } = useT();
  const T = TWIST_TEXT[lang];
  const task = taskOfClue(c, tw.clue)!;
  const said = task.kind === 'confront' ? task.statement : c.clues[tw.clue].text;
  const [first] = splitName(c.suspects.find((x) => x.id === tw.suspect)!.name);
  const pulse = useMemo(() => {
    const r = rand(seedOf(said));
    return Array.from({ length: 190 }, (_, i) => {
      const near = Math.max(0, 1 - Math.abs(i - 122) / 26);
      return `${i * 5.1},${(62 + Math.sin(i * 0.45) * 8 + (r() - 0.5) * 5 + Math.sin(i * 0.95) * 46 * near).toFixed(1)}`;
    }).join(' ');
  }, [said]);
  return (
    <>
      <Card x={10} y={0} w={1030} h={340} rot={-1} title={f(T.said, { name: first })} tone="lined">
        <p className="gx-said" style={{ fontSize: said.length > 130 ? 36 : said.length > 110 ? 42 : said.length > 78 ? 48 : 56 }}>
          <span style={at(TWIST_AT.link)}>{said}</span>
        </p>
      </Card>
      <Card x={60} y={366} w={980} h={186} title={T.polygraph} when={TWIST_AT.second}>
        <svg width={800} height={103} viewBox="0 0 960 124" aria-hidden>
          <polyline points={pulse} className="gx-pulse" pathLength={1} style={at(TWIST_AT.second + 200)} />
        </svg>
      </Card>
    </>
  );
}

/** La coartada: lo que apuntaba a esa persona, tachado, y su tramo de la noche con la hora de la muerte dentro. */
function AlibiArt({ c, state, tw }: P) {
  const { lang, f } = useT();
  const T = TWIST_TEXT[lang];
  const [first] = splitName(c.suspects.find((x) => x.id === tw.suspect)!.name);
  const task = taskOfClue(c, tw.clue)!;
  const decoy = fallenDecoy(c, state, tw.suspect);
  const lie = task.kind === 'confront' && task.suspectId === tw.suspect ? task.statement : null;
  const old = decoy ? clueHeadline(c.clues[decoy]) : lie;
  const span = alibiSpan(c, state, tw.clue);
  const time = (m: number) => clockText(lang, m);
  // La hora de la muerte solo se marca si cae en el tramo (o a su lado): a veces la coartada es de otro momento.
  const tod = span?.tod !== undefined && span.tod >= span.from - 5 && span.tod <= span.to + 5 ? span.tod : undefined;
  const pad = span ? Math.max(20, (span.to - span.from) * 0.35) : 0;
  const lo = span ? span.from - pad : 0;
  const hi = span ? span.to + pad : 1;
  const x = (m: number) => ((m - lo) / (hi - lo)) * 936;
  const point = span && span.to === span.from;
  return (
    <>
      {old && (
        <Card x={10} y={0} w={1030} h={span ? 206 : 260} rot={-1} title={f(T.suspicion, { name: first })}>
          <p className="gx-said type" style={{ fontSize: old.length > 80 ? 40 : 50 }}>
            <span style={at(TWIST_AT.link)}>{old}</span>
          </p>
        </Card>
      )}
      <Card x={30} y={old ? (span ? 228 : 290) : 90} w={1000} h={span ? 326 : 250} title={`${T.check} · ${first}`} when={TWIST_AT.second} tone="ok">
        {span ? (
          <>
            <div className="gx-span">{point ? time(span.from) : `${time(span.from)} – ${time(span.to)}`}</div>
            <svg width={964} height={126} viewBox="-14 0 964 126" aria-hidden>
              <rect x={0} y={34} width={936} height={34} rx={17} className="gx-night" />
              <rect x={point ? x(span.from) - 12 : x(span.from)} y={34} width={point ? 24 : x(span.to) - x(span.from)} height={34} rx={8} className="gx-bar" style={at(TWIST_AT.link + 300)} />
              {tod !== undefined && (
                <g className="gx-pop" style={at(TWIST_AT.link + 1000)}>
                  <line x1={x(tod)} x2={x(tod)} y1={14} y2={86} className="gx-tod" />
                  <text x={Math.max(110, Math.min(826, x(tod)))} y={118} textAnchor="middle" className="gx-tod-label">
                    ✝ {T.death} {time(tod)}
                  </text>
                </g>
              )}
            </svg>
          </>
        ) : (
          <p className="gx-span tick">
            <b>✓</b> {clueHeadline(c.clues[tw.clue])}
          </p>
        )}
      </Card>
    </>
  );
}

/** El teléfono de baquelita: el auricular salta mientras suena y se queda descolgado. */
function PhoneSet() {
  const holes = Array.from({ length: 10 }, (_, i) => {
    const a = ((i * 27 - 58) * Math.PI) / 180;
    return <circle key={i} cx={180 + Math.cos(a) * 45} cy={196 + Math.sin(a) * 45} r={10.5} fill="#0b0a09" stroke="#5a524a" strokeWidth={1.5} />;
  });
  return (
    <svg className="gx-set" viewBox="0 0 360 300" width={360} height={300} aria-hidden>
      <defs>
        <linearGradient id="gx-bak" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5b534d" />
          <stop offset="0.18" stopColor="#2a2522" />
          <stop offset="1" stopColor="#0c0a09" />
        </linearGradient>
        <radialGradient id="gx-dial" cx="38%" cy="30%" r="80%">
          <stop offset="0" stopColor="#d9d2c2" />
          <stop offset="1" stopColor="#8d8371" />
        </radialGradient>
      </defs>
      <ellipse cx={180} cy={284} rx={150} ry={12} fill="#000" opacity={0.5} />
      <path d="M92 112 Q180 84 268 112 L312 250 Q316 278 288 280 L72 280 Q44 278 48 250 Z" fill="url(#gx-bak)" />
      <path d="M100 116 Q180 92 260 116" fill="none" stroke="#fff" strokeOpacity={0.22} strokeWidth={5} strokeLinecap="round" />
      <path d="M112 112 l-6 -26 h26 l4 20 M248 112 l6 -26 h-26 l-4 20" fill="#1a1614" />
      <circle cx={180} cy={196} r={66} fill="#0f0d0c" />
      <circle cx={180} cy={196} r={62} fill="url(#gx-dial)" />
      {holes}
      <circle cx={180} cy={196} r={24} fill="#efe6cf" stroke="#6a604f" strokeWidth={2} />
      <path d="M232 226 l14 10" stroke="#c9c1b0" strokeWidth={7} strokeLinecap="round" />
      <g className="gx-handset">
        <path d="M52 78 Q180 20 308 78 L306 98 Q180 52 54 98 Z" fill="url(#gx-bak)" />
        <path d="M70 72 Q180 28 290 72" fill="none" stroke="#fff" strokeOpacity={0.28} strokeWidth={5} strokeLinecap="round" />
        <path d="M34 70 q36 -16 58 8 l-6 36 q-34 12 -58 -8 z M326 70 q-36 -16 -58 8 l6 36 q34 12 58 -8 z" fill="#181412" stroke="#463f39" strokeWidth={2} />
      </g>
      <g className="gx-ring" fill="none" stroke="#ffb02e" strokeWidth={7} strokeLinecap="round">
        <path d="M16 40 Q4 62 14 86" />
        <path d="M344 40 Q356 62 346 86" />
      </g>
    </svg>
  );
}

/** La emisora, donde no hay teléfono. */
function RadioSet() {
  return (
    <svg className="gx-set" viewBox="0 0 360 300" width={360} height={300} aria-hidden>
      <defs>
        <linearGradient id="gx-steel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5d6657" />
          <stop offset="1" stopColor="#262b23" />
        </linearGradient>
      </defs>
      <ellipse cx={180} cy={286} rx={160} ry={11} fill="#000" opacity={0.5} />
      <path d="M300 92 L322 6" stroke="#b9bdb4" strokeWidth={6} strokeLinecap="round" />
      <rect x={24} y={88} width={312} height={192} rx={14} fill="url(#gx-steel)" stroke="#12150f" strokeWidth={4} />
      <rect x={34} y={97} width={292} height={6} rx={3} fill="#fff" opacity={0.18} />
      <circle cx={108} cy={188} r={62} fill="#171a15" stroke="#0a0c09" strokeWidth={4} />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <rect key={i} x={108 - Math.sqrt(54 ** 2 - (i * 16 - 48) ** 2)} y={188 + i * 16 - 51} width={2 * Math.sqrt(54 ** 2 - (i * 16 - 48) ** 2)} height={6} rx={3} fill="#4a5145" />
      ))}
      <rect x={196} y={122} width={120} height={56} rx={6} fill="#ffcf7a" />
      <path d="M206 160 h100 M216 160 v-12 M236 160 v-8 M256 160 v-12 M276 160 v-8 M296 160 v-12" stroke="#5c3a08" strokeWidth={3} />
      <path className="gx-needle" d="M256 172 L262 130" stroke="#c31422" strokeWidth={4} strokeLinecap="round" />
      <circle cx={222} cy={226} r={24} fill="#11140f" stroke="#6d7466" strokeWidth={4} />
      <path d="M222 226 l12 -16" stroke="#d8dbd2" strokeWidth={5} strokeLinecap="round" />
      <circle cx={290} cy={226} r={24} fill="#11140f" stroke="#6d7466" strokeWidth={4} />
      <path d="M290 226 l-14 -12" stroke="#d8dbd2" strokeWidth={5} strokeLinecap="round" />
      <circle className="gx-led" cx={256} cy={258} r={8} fill="#ff3b30" />
      <g className="gx-ring" fill="none" stroke="#ffb02e" strokeWidth={6} strokeLinecap="round">
        <path d="M296 14 Q284 28 286 46" />
        <path d="M348 14 Q360 30 356 48" />
      </g>
    </svg>
  );
}

/** La llamada que lo tira todo: suena el teléfono, se oye la voz y lo que dijo la primera queda tachado. */
function CallArt({ c, tw }: P) {
  const { lang, f } = useT();
  const T = TWIST_TEXT[lang];
  const st = c.story!;
  const old = clueHeadline(c.clues[st.cover]);
  const bars = useMemo(() => {
    const r = rand(seedOf(c.clues[tw.clue].text));
    return Array.from({ length: 46 }, (_, i) => 14 + (0.35 + 0.65 * Math.abs(Math.sin(i * 0.55))) * (30 + r() * 88));
  }, [c, tw.clue]);
  return (
    <>
      <Card x={10} y={0} w={1030} h={236} rot={-1} title={`${T.firstCall} · ${st.callers[0]}`}>
        <p className="gx-said type" style={{ fontSize: old.length > 52 ? 46 : 54 }}>
          <span style={at(TWIST_AT.link + 700)}>{old}</span>
        </p>
      </Card>
      <div className="gx-pop" style={at(TWIST_AT.first + 200, { position: 'absolute', left: 6, top: 256 })}>
        {st.by === 'radio' ? <RadioSet /> : <PhoneSet />}
      </div>
      <Card x={386} y={264} w={664} h={286} title={f(st.by === 'radio' ? T.radio : T.phone, { who: st.callers[1] })} when={TWIST_AT.second} tone="screen">
        <svg width={622} height={190} viewBox="0 0 622 190" aria-hidden>
          <line x1={0} x2={622} y1={95} y2={95} stroke="#5ff0a8" strokeOpacity={0.3} strokeWidth={2} />
          {bars.map((h, i) => (
            <rect key={i} className="gx-voice" x={i * 13.5 + 2} y={95 - h / 2} width={8} height={h} rx={4} fill="#5ff0a8" style={at(TWIST_AT.second + 350 + i * 38, { ['--k' as string]: `${-(i % 7) * 0.13}s` })} />
          ))}
        </svg>
      </Card>
    </>
  );
}

export function TwistArt(p: P) {
  switch (p.tw.kind) {
    case 'print':
      return <PrintArt {...p} />;
    case 'dna':
      return <DnaArt {...p} />;
    case 'micro':
      return <MicroArt {...p} />;
    case 'tool':
      return <ToolArt {...p} />;
    case 'type':
      return <TypeArt {...p} />;
    case 'shoe':
      return <ShoeArt {...p} />;
    case 'place':
      return <PlaceArt {...p} />;
    case 'hum':
      return <HumArt {...p} />;
    case 'photo':
      return <PhotoEvidence {...p} />;
    case 'gps':
      return <GpsArt {...p} />;
    case 'tamper':
      return <TamperArt {...p} />;
    case 'forged':
      return <ForgedArt {...p} />;
    case 'message':
      return <MessageArt {...p} />;
    case 'press':
      return <PressArt {...p} />;
    case 'match':
      return <LineupArt {...p} />;
    case 'lie':
    case 'confess':
      return <LieArt {...p} />;
    case 'alibi':
      return <AlibiArt {...p} />;
    case 'call':
      return <CallArt {...p} />;
  }
}
