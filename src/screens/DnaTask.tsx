// ADN (fases 33 y 74): de quién es la piel que quedó bajo las uñas de la víctima.
//  1. Las uñas: se pasa el bastoncillo por debajo de cada una y el laboratorio saca el perfil.
//  2. La placa de luz: cada fila es un trozo de ADN y sus bandas brillan. Se elige a alguien y se arrastra su lámina
//     (un acetato con marcos) encima: si la piel es suya, hay luz dentro de todos los marcos.
// En automático la app pinta los marcos y descarta a quien no encaja. En manual la muestra trae además las bandas de
// la propia víctima (las más brillantes; su lámina va la primera) y se compara a ojo.
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as RKeyboardEvent, type PointerEvent as RPointerEvent } from 'react';
import { LOCI, dnaFitsAt, dnaPeaks, dnaSample } from '../game/dna';
import type { DnaTask } from '../game/types';
import { useT } from '../i18n';
import { DNAX } from '../i18n/dnax';
import { useDraft } from '../lib/draft';
import { svgPoint } from '../lib/svgPoint';
import { buzz, feedback } from '../ui/Kit';
import { useSubmit } from './BallisticsTask';

const DYE: Record<string, string> = { blue: '#5aa0ff', green: '#45e08b', yellow: '#ffd84a', red: '#ff6a62' };
const W = 320;
const RH = 40;
const TOP = 26;
/** Centro del alelo `a` en su fila. */
const ax = (id: string, a: number) => {
  const L = LOCI[id];
  return 62 + ((a - L.lo + 0.5) / (L.hi - L.lo + 1)) * 250;
};
/** Dónde aparece la lámina antes de arrastrarla. */
const AWAY = { x: 118, y: 16 };

interface Card {
  id: string;
  label: string;
  alleles: [number, number][];
  victim: boolean;
}

export function DnaLab({ task, solved, onSubmit }: { task: DnaTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { lang, f } = useT();
  const X = DNAX[lang];
  const d = task.dna;
  const auto = d.calc === 'auto' || solved;
  const sample = useMemo(() => dnaSample(d), [d]);
  const cards: Card[] = useMemo(
    () => [
      ...(d.mixed ? [{ id: 'victim', label: X.victim, alleles: d.victim, victim: true }] : []),
      ...d.refs.map((r) => ({ id: r.id, label: task.options.find((o) => o.id === r.id)?.label ?? r.id, alleles: r.alleles, victim: false })),
    ],
    [d, task.options, X.victim],
  );
  const [swabbed, setSwabbed] = useDraft<number[]>('dnaNails', solved ? [0, 1, 2, 3] : [], !solved);
  const [plate, setPlate] = useDraft<boolean>('dnaPlate', solved, !solved);
  const [curId, setCurId] = useDraft<string>('dnaCur', solved ? d.match : '', !solved);
  const [laid, setLaid] = useDraft<string[]>('dnaLaid', solved ? [d.match] : [], !solved);
  const cur = cards.find((c) => c.id === curId) ?? null;
  const on = !!cur && laid.includes(cur.id);
  const fits = (c: Card) => d.loci.filter((_, i) => dnaFitsAt(d, c, i, sample)).length;
  const whole = !!cur && fits(cur) === d.loci.length;
  const { busy, shake, send } = useSubmit(onSubmit);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (plate || swabbed.length < 4) return;
    const t = setTimeout(() => (setPlate(true), feedback('clue', 16)), 750);
    return () => clearTimeout(t);
  }, [swabbed.length, plate]); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (id: string) => {
    setCurId(id);
    feedback('tap', 8);
    requestAnimationFrame(() => {
      const v = root.current?.querySelector('.dnx-view');
      const b = v?.getBoundingClientRect();
      if (b && (b.top < 60 || b.bottom > window.innerHeight)) v!.scrollIntoView({ block: 'center' });
    });
  };
  const says = !cur || !on ? null : cur.victim ? X.isVictim : !auto ? null : whole ? X.all : X.miss;

  return (
    <div ref={root} className={`bpa dna ${shake ? 'shake' : ''}`} data-phase={plate ? 'plate' : 'nails'} data-cur={curId} data-laid={on ? 1 : 0} data-fit={cur ? fits(cur) : 0}>
      <p className="lock-prompt">{task.prompt}</p>
      {!solved && <p className="fbx-do">{!plate ? X.nails : !cur ? X.choose : X.lay}</p>}

      {!plate ? (
        <Nails done={swabbed} label={X.nails} onSwab={(i) => setSwabbed((a) => (a.includes(i) ? a : [...a, i]))} />
      ) : (
        <Plate
          task={task}
          sample={sample}
          card={cur}
          laid={on}
          auto={auto && !cur?.victim}
          still={solved}
          label={X.sample}
          hint={X.lay}
          onLay={() => cur && (setLaid((a) => (a.includes(cur.id) ? a : [...a, cur.id])), feedback(auto && whole && !cur.victim ? 'clue' : 'stamp', 14))}
        />
      )}
      {plate && (
        <p className={`fbx-saw ${on && auto && whole && !cur?.victim ? 'ok' : ''}`} role="status">
          {says ?? '\u00a0'}
        </p>
      )}

      {plate && (
        <div className="tmk-rack">
          {cards.map((c) => (
            <button
              key={c.id}
              type="button"
              data-card={c.id}
              data-out={auto && !c.victim && laid.includes(c.id) && fits(c) < d.loci.length ? 1 : 0}
              aria-pressed={c.id === curId}
              disabled={solved}
              onClick={() => choose(c.id)}
            >
              <Tube victim={c.victim} />
              <b>{c.label}</b>
            </button>
          ))}
        </div>
      )}

      {!solved && plate && (
        <button className="btn btn-primary btn-block" data-act="dna-pick" data-pick={curId} disabled={busy || !on || !cur || cur.victim} onClick={() => cur && send(cur.id)}>
          🧬 {f(X.submit, { name: cur && !cur.victim ? cur.label : '…' })}
        </button>
      )}
    </div>
  );
}

// ================================================================ 1. Las uñas

const NAIL_X = [48, 120, 192, 264];
const NAIL_Y = [74, 56, 60, 82];

function Nails({ done, label, onSwab }: { done: number[]; label: string; onSwab: (i: number) => void }) {
  const id = `nl${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const svg = useRef<SVGSVGElement>(null);
  const [tip, setTip] = useState({ x: 156, y: 146 });
  const from = useRef<{ dx: number; dy: number } | null>(null);
  const got = useRef(new Set(done));
  const take = (i: number) => {
    if (got.current.has(i)) return;
    got.current.add(i);
    onSwab(i);
    feedback('tap', 12);
  };
  const move = (e: RPointerEvent) => {
    if (!from.current) return;
    const p = svgPoint(svg.current!, e);
    const x = Math.max(8, Math.min(W - 8, p.x + from.current.dx));
    const y = Math.max(12, Math.min(210, p.y + from.current.dy));
    setTip({ x, y });
    NAIL_X.forEach((nx, i) => Math.abs(x - nx) < 20 && Math.abs(y - NAIL_Y[i]) < 15 && take(i));
  };
  const key = (e: RKeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    const i = [0, 1, 2, 3].find((k) => !got.current.has(k));
    if (i === undefined) return;
    setTip({ x: NAIL_X[i], y: NAIL_Y[i] });
    take(i);
  };
  const full = done.length / 4;
  return (
    <svg
      ref={svg}
      className="fbx-scope dnx-nails"
      viewBox={`0 0 ${W} 220`}
      role="button"
      tabIndex={0}
      aria-label={label}
      data-act="dna-swab"
      data-done={done.length}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        const p = svgPoint(svg.current!, e);
        // Si se toca lejos de la punta, el bastoncillo salta al dedo (un poco por encima, para verla)
        const near = Math.hypot(p.x - tip.x, p.y - tip.y) < 60;
        from.current = near ? { dx: tip.x - p.x, dy: tip.y - p.y } : { dx: 0, dy: -14 };
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={() => (from.current = null)}
      onPointerCancel={() => (from.current = null)}
      onKeyDown={key}
    >
      <defs>
        <radialGradient id={`${id}b`} cx="50%" cy="20%" r="95%">
          <stop offset="0" stopColor="#3a4d5c" />
          <stop offset="1" stopColor="#0b1016" />
        </radialGradient>
        <linearGradient id={`${id}s`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#8d6c5d" />
          <stop offset=".3" stopColor="#d9b8a4" />
          <stop offset=".62" stopColor="#e6cab8" />
          <stop offset="1" stopColor="#8a6758" />
        </linearGradient>
        <linearGradient id={`${id}n`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#f3dfd6" />
          <stop offset="1" stopColor="#d5a99a" />
        </linearGradient>
      </defs>
      <rect width={W} height="220" fill={`url(#${id}b)`} />
      <rect y="196" width={W} height="24" fill="#0006" />
      {NAIL_X.map((x, i) => {
        const y = NAIL_Y[i];
        const w = i === 3 ? 25 : 29;
        return (
          <g key={x} data-nail={i} data-clean={done.includes(i) ? 1 : 0}>
            <path d={`M${x - w} 230 L${x - w} ${y + 34} C ${x - w} ${y - 2}, ${x - w * 0.6} ${y - 8}, ${x} ${y - 8} S ${x + w} ${y - 2}, ${x + w} ${y + 34} L${x + w} 230 Z`} fill={`url(#${id}s)`} stroke="#4d3329" strokeWidth="1.4" />
            <path d={`M${x - w + 5} ${y + 92} q ${w - 5} 9 ${2 * w - 10} 0 M${x - w + 7} ${y + 100} q ${w - 7} 7 ${2 * w - 14} 0`} stroke="#7a5647" strokeWidth="1.5" fill="none" opacity=".75" />
            {/* La uña, con su borde libre */}
            <path d={`M${x - 18} ${y + 50} C ${x - 20} ${y + 66}, ${x + 20} ${y + 66}, ${x + 18} ${y + 50} L${x + 18} ${y + 8} C ${x + 14} ${y - 12}, ${x - 14} ${y - 12}, ${x - 18} ${y + 8} Z`} fill={`url(#${id}n)`} stroke="#8b6455" strokeWidth="1.2" />
            <path d={`M${x - 18} ${y + 10} C ${x - 13} ${y - 14}, ${x + 13} ${y - 14}, ${x + 18} ${y + 10} Q ${x} ${y - 1} ${x - 18} ${y + 10} Z`} fill="#f7efe6" stroke="#b79a88" strokeWidth=".8" />
            <path d={`M${x - 15} ${y + 56} Q ${x} ${y + 42} ${x + 15} ${y + 56}`} fill="none" stroke="#fff" strokeWidth="2" opacity=".4" />
            <path d={`M${x - 9} ${y + 14} V${y + 44}`} stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".45" />
            {/* Los restos de debajo */}
            <g className="dnx-dirt" style={{ opacity: done.includes(i) ? 0 : 1 }}>
              <path d={`M${x - 15} ${y + 6} C ${x - 9} ${y - 7}, ${x + 9} ${y - 8}, ${x + 15} ${y + 6} C ${x + 8} ${y + 1}, ${x + 5} ${y + 5}, ${x} ${y + 1} C ${x - 5} ${y + 5}, ${x - 9} ${y + 2}, ${x - 15} ${y + 6} Z`} fill="#6b2f24" />
              <path d={`M${x - 8} ${y - 1} l3 2 M${x + 3} ${y - 3} l4 2 M${x + 9} ${y} l3 2`} stroke="#c78573" strokeWidth="1.8" strokeLinecap="round" />
              <circle cx={x} cy={y} r="17" className="dnx-spot" />
            </g>
          </g>
        );
      })}
      <g transform={`translate(${tip.x} ${tip.y})`} className="dnx-swab">
        <path d="M7 11 L92 150" stroke="#0008" strokeWidth="6" transform="translate(4 5)" />
        <path d="M7 11 L92 150" stroke="#e9edf0" strokeWidth="5" strokeLinecap="round" />
        <ellipse cx="2" cy="3" rx="8" ry="14" transform="rotate(-31 2 3)" fill="#fbfbf7" stroke="#b9bdb8" />
        <ellipse cx="0" cy="0" rx="6.4" ry="9.5" transform="rotate(-31 0 0)" fill="#a2554a" opacity={full * 0.85} />
        <path d="M-3 -6 l5 8 M-6 0 l5 8" stroke="#c9ccc6" strokeWidth="1" />
      </g>
    </svg>
  );
}

// ================================================================ 2. La placa de luz

function Plate({
  task,
  sample,
  card,
  laid,
  auto,
  still,
  label,
  hint,
  onLay,
}: {
  task: DnaTask;
  sample: number[][];
  card: Card | null;
  laid: boolean;
  auto: boolean;
  still: boolean;
  label: string;
  hint: string;
  onLay: () => void;
}) {
  const d = task.dna;
  const peaks = useMemo(() => dnaPeaks(d), [d]);
  const VH = TOP + d.loci.length * RH + 6;
  const id = `pl${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const svg = useRef<SVGSVGElement>(null);
  const [at, setAt] = useState(laid ? { x: 0, y: 0 } : AWAY);
  const [held, setHeld] = useState(false);
  const from = useRef<{ dx: number; dy: number } | null>(null);
  // Al cambiar de persona, su lámina entra por la derecha (o ya puesta, si se comparó antes)
  const [shown, setShown] = useState(card?.id);
  if (card?.id !== shown) {
    setShown(card?.id);
    setAt(laid ? { x: 0, y: 0 } : AWAY);
    setHeld(false);
  }
  const live = !!card && !laid && !still;
  const put = (x: number, y: number) => {
    if (Math.abs(x) < 9 && Math.abs(y) < 9) {
      from.current = null;
      setHeld(false);
      setAt({ x: 0, y: 0 });
      onLay();
      return;
    }
    setAt({ x: Math.max(-200, Math.min(200, x)), y: Math.max(-90, Math.min(120, y)) });
    if (Math.round(x) % 12 === 0) buzz(2);
  };
  const key = (e: RKeyboardEvent) => {
    const m: Record<string, [number, number]> = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] };
    if (e.key === 'Enter') return e.preventDefault(), put(0, 0);
    if (!m[e.key]) return;
    e.preventDefault();
    put(at.x + m[e.key][0], at.y + m[e.key][1]);
  };
  const tilt = Math.max(-5, Math.min(5, at.x / 26));
  return (
    <svg
      ref={svg}
      className={`fbx-scope dnx-view ${live ? '' : 'still'}`}
      viewBox={`0 0 ${W} ${VH}`}
      role={live ? 'button' : 'img'}
      tabIndex={live ? 0 : undefined}
      aria-label={live ? hint : label}
      data-act="dna-film"
      data-x={Math.round(at.x)}
      data-y={Math.round(at.y)}
      onPointerDown={(e) => {
        if (!live) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        const p = svgPoint(svg.current!, e);
        from.current = { dx: at.x - p.x, dy: at.y - p.y };
        setHeld(true);
      }}
      onPointerMove={(e) => {
        if (!from.current) return;
        const p = svgPoint(svg.current!, e);
        put(p.x + from.current.dx, p.y + from.current.dy);
      }}
      onPointerUp={() => ((from.current = null), setHeld(false))}
      onPointerCancel={() => ((from.current = null), setHeld(false))}
      onKeyDown={live ? key : undefined}
    >
      <defs>
        <radialGradient id={`${id}g`} cx="50%" cy="50%" r="80%">
          <stop offset="0" stopColor="#13243f" />
          <stop offset="1" stopColor="#050a14" />
        </radialGradient>
      </defs>
      <rect width={W} height={VH} fill={`url(#${id}g)`} />
      {d.loci.map((l, i) => (
        <g key={l} transform={`translate(0 ${TOP + i * RH})`}>
          <Bands id={l} peaks={peaks[i]} delay={i * 90} />
        </g>
      ))}
      <text x="8" y="17" className="dnx-cap">
        {label}
      </text>
      {card && (
        <g className={`dnx-film ${held || laid ? '' : 'float'}`} transform={`translate(${at.x} ${at.y}) rotate(${tilt} 160 ${VH / 2})`}>
          <rect x="54" y={TOP - 3} width="262" height={d.loci.length * RH + 5} rx="5" fill={card.victim ? '#ffb3c733' : '#dff1ff'} fillOpacity={card.victim ? 1 : laid ? 0.05 : 0.13} stroke="#e8f5ff" strokeOpacity=".55" />
          <rect x="196" y={TOP - 21} width="120" height="19" rx="4" fill="#f4ecd6" />
          <text x="256" y={TOP - 7} className="dnx-name" textLength={card.label.length > 15 ? 112 : undefined} lengthAdjust="spacingAndGlyphs">
            {card.label}
          </text>
          {d.loci.map((l, i) => (
            <g key={l} transform={`translate(0 ${TOP + i * RH})`}>
              <Frames id={l} alleles={card.alleles[i]} sample={sample[i]} auto={auto && laid} />
            </g>
          ))}
        </g>
      )}
      {live && !held && (
        <g className="fbx-way dnx-go" transform={`translate(150 ${VH / 2})`}>
          <path d="M26 0 H-26 M-15 -10 L-27 0 L-15 10" />
        </g>
      )}
    </svg>
  );
}

/** Una fila de la muestra: el nombre del trozo de ADN y sus bandas, más brillantes cuanta más piel hay de esa persona. */
function Bands({ id, peaks, delay = 0 }: { id: string; peaks: { allele: number; h: number }[]; delay?: number }) {
  const L = LOCI[id];
  const c = DYE[L.dye];
  const slots = Array.from({ length: L.hi - L.lo + 1 }, (_, k) => L.lo + k);
  return (
    <>
      <rect x="56" y="2" width="258" height={RH - 5} rx="4" fill="#000" opacity=".38" />
      <text x="6" y={RH / 2 + 2} className="dnx-row" fill={c}>
        {L.name}
      </text>
      {slots.map((a) => (
        <path key={a} d={`M${ax(id, a)} ${RH - 6} v-3`} stroke="#9fc0e0" strokeWidth="1.2" opacity=".5" />
      ))}
      <g className="dnx-run" style={{ animationDelay: `${delay}ms` }}>
        {peaks.map((p) => {
          const x = ax(id, p.allele);
          const k = 0.45 + p.h * 0.55;
          return (
            <g key={p.allele} data-band={p.allele}>
              <rect x={x - 11} y="3" width="22" height={RH - 7} rx="8" fill={c} opacity={0.13 * k} />
              <rect x={x - 7.5} y="6" width="15" height={RH - 13} rx="5" fill={c} opacity={0.35 * k} />
              <rect x={x - 5} y="8" width="10" height={RH - 17} rx="3" fill={c} opacity={k} />
              <rect x={x - 2.4} y="10" width="4.8" height={RH - 21} rx="2" fill="#fff" opacity={0.85 * p.h} />
            </g>
          );
        })}
      </g>
    </>
  );
}

/** Los marcos de la lámina de una persona en una fila: con luz dentro o vacíos. */
function Frames({ id, alleles, sample, auto }: { id: string; alleles: [number, number]; sample: number[]; auto: boolean }) {
  return (
    <>
      {[...new Set(alleles)].map((a) => {
        const hit = sample.includes(a);
        const x = ax(id, a);
        return (
          <g key={a} className={`dnx-frame ${auto ? (hit ? 'hit' : 'miss') : ''}`} data-allele={a}>
            <rect x={x - 11} y="3.5" width="22" height={RH - 8} rx="4" />
            {auto && !hit && <path d={`M${x - 5} ${RH / 2 - 6} l10 10 M${x + 5} ${RH / 2 - 6} l-10 10`} />}
          </g>
        );
      })}
    </>
  );
}

/** Una fila suelta con los marcos de una persona encima (la usan la Academia y el giro de la tele). */
export function Locus({ id, peaks, refAlleles, sample, auto, fit }: { id: string; peaks: { allele: number; h: number }[]; refAlleles: [number, number]; sample: number[]; auto: boolean; fit: boolean }) {
  return (
    <figure className="dna-locus" data-locus={id} data-fits={fit ? 1 : 0}>
      <svg viewBox={`0 0 ${W} ${RH}`} role="img" aria-label={`${LOCI[id].name}: ${sample.join(', ')}`}>
        <rect width={W} height={RH} fill="#0b1626" />
        <Bands id={id} peaks={peaks} />
        <Frames id={id} alleles={refAlleles} sample={sample} auto={auto} />
      </svg>
    </figure>
  );
}

/** El tubo con el frotis de cada persona. */
function Tube({ victim }: { victim: boolean }) {
  return (
    <svg viewBox="0 0 140 44" aria-hidden="true">
      <rect x="14" y="11" width="98" height="22" rx="11" fill="#cfe3ea" stroke="#5d7682" strokeWidth="1.6" />
      <rect x="92" y="8" width="30" height="28" rx="4" fill={victim ? '#c0455f' : '#2f6fb0'} stroke="#0005" />
      <path d="M97 12 V32 M103 12 V32 M109 12 V32 M115 12 V32" stroke="#fff" strokeWidth="1.4" opacity=".35" />
      <path d="M36 22 H92" stroke="#f7f7f2" strokeWidth="4" />
      <ellipse cx="33" cy="22" rx="12" ry="6.4" fill="#fff" stroke="#a9b4b4" />
      <ellipse cx="29" cy="22" rx="6" ry="4.6" fill="#e6b9a8" opacity=".8" />
      <path d="M24 15 H86" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity=".8" />
      <rect x="54" y="25" width="26" height="6" rx="1" fill="#fff" opacity=".85" />
    </svg>
  );
}
