// ADN (fase 33): el electroferograma de la piel de debajo de las uñas y las referencias de los sospechosos. El gesto
// es deslizar las fichas de referencia: la del centro se superpone al perfil como un acetato, y sus alelos caen sobre
// un pico o en el vacío. Una sola ficha cabe entera.
//  · Automático (Novato/Detective): la app ya ha restado a la víctima y marca cada marcador (✓/✗).
//  · Manual (Inspector/Leyenda): la muestra es una mezcla con la víctima (sus picos, los más altos) y lo compara el
//    jugador. La ficha de la víctima va la primera, para ver qué picos son suyos.
import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { LOCI, dnaFitsAt, dnaPeaks, dnaSample } from '../game/dna';
import type { DnaTask } from '../game/types';
import { useT } from '../i18n';
import { useDraft } from '../lib/draft';
import { feedback } from '../ui/Kit';
import { useSubmit } from './BallisticsTask';

const DYE: Record<string, string> = { blue: '#4f8dff', green: '#3fd07f', yellow: '#e8c23a', red: '#ff5a5a' };

interface Card {
  id: string;
  label: string;
  alleles: [number, number][];
  victim: boolean;
}

export function DnaLab({ task, solved, onSubmit }: { task: DnaTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f } = useT();
  const T = s.dna;
  const d = task.dna;
  const auto = d.calc === 'auto';
  const sample = useMemo(() => dnaSample(d), [d]);
  const peaks = useMemo(() => dnaPeaks(d), [d]);
  const cards: Card[] = useMemo(
    () => [
      ...(d.mixed ? [{ id: 'victim', label: T.victim, alleles: d.victim, victim: true }] : []),
      ...d.refs.map((r) => ({ id: r.id, label: task.options.find((o) => o.id === r.id)?.label ?? r.id, alleles: r.alleles, victim: false })),
    ],
    [d, task.options, T.victim],
  );
  const matchIdx = cards.findIndex((c) => c.id === d.match);
  const [idx, setIdx] = useDraft<number>('dnaIdx', solved ? matchIdx : 0, !solved);
  const cur = cards[Math.max(0, Math.min(cards.length - 1, idx))];
  const fit = d.loci.map((_, i) => dnaFitsAt(d, cur, i, sample));
  const nFit = fit.filter(Boolean).length;
  const { busy, shake, send } = useSubmit(onSubmit);

  // El carrusel: al deslizar, la ficha más cercana al centro pasa a ser la superpuesta.
  const rail = useRef<HTMLDivElement>(null);
  const raf = useRef(0);
  // Mientras la app desliza hacia una ficha (al tocarla o con las flechas), el desplazamiento no cambia la superpuesta;
  // en cuanto el dedo toca el carrusel, o pasa el deslizamiento, vuelve a mandar lo que quede en el centro.
  const aim = useRef<number | null>(null);
  const aimTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const idxRef = useRef(idx);
  idxRef.current = idx;
  const settle = () => {
    const el = rail.current;
    if (!el) return;
    const mid = el.scrollLeft + el.clientWidth / 2;
    let best = 0;
    let bestD = Infinity;
    Array.from(el.children).forEach((ch, i) => {
      const c = ch as HTMLElement;
      const dd = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
      if (dd < bestD) (bestD = dd), (best = i);
    });
    if (aim.current !== null) {
      if (best === aim.current) aim.current = null;
      return;
    }
    if (best !== idxRef.current) {
      setIdx(best);
      feedback('tap', 6);
    }
  };
  const onScroll = () => {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(settle);
  };
  const release = () => {
    aim.current = null;
    clearTimeout(aimTimer.current);
  };
  const goTo = (i: number, smooth = true) => {
    const el = rail.current;
    const c = el?.children[i] as HTMLElement | undefined;
    if (!el || !c) return;
    aim.current = i;
    clearTimeout(aimTimer.current);
    aimTimer.current = setTimeout(() => (release(), settle()), 900);
    el.scrollTo({ left: c.offsetLeft + c.offsetWidth / 2 - el.clientWidth / 2, behavior: smooth ? 'smooth' : 'auto' });
    setIdx(i);
  };
  // Al abrir (o al recargar), la ficha guardada queda centrada.
  useEffect(() => {
    goTo(idx, false);
    return () => (cancelAnimationFrame(raf.current), clearTimeout(aimTimer.current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={`bpa dna ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <div className="tech-view dna-view" data-cur={cur.id} data-fit={nFit}>
        <div className="dna-head">
          <span>{T.chart}</span>
          <span className="dna-legend">
            <i className="dna-lg-peak" aria-hidden="true" /> {T.legendSample}
            <i className="dna-lg-ref" aria-hidden="true" /> {T.legendRef}
          </span>
        </div>
        <div className="dna-grid">
          {d.loci.map((l, i) => (
            <Locus key={l} id={l} peaks={peaks[i]} refAlleles={cur.alleles[i]} sample={sample[i]} auto={auto} fit={fit[i]} />
          ))}
        </div>
      </div>
      <p className="dna-refs-title">{T.refsTitle}</p>
      <div className="dna-rail-wrap">
        <button type="button" className="btn btn-ghost dna-arrow" data-act="dna-prev" aria-label={T.prev} disabled={idx <= 0} onClick={() => goTo(idx - 1)}>
          ‹
        </button>
        <div className="dna-rail" ref={rail} onScroll={onScroll} onTouchStart={release} onWheel={release} aria-label={T.swipe}>
          {cards.map((c, i) => {
            const n = d.loci.filter((_, k) => dnaFitsAt(d, c, k, sample)).length;
            return (
              <button
                key={c.id}
                type="button"
                className={`dna-card ${i === idx ? 'on' : ''} ${c.victim ? 'victim' : ''}`}
                aria-pressed={i === idx}
                data-ref={c.id}
                onClick={() => goTo(i)}
              >
                <span className="dna-card-name">{c.victim ? `🩸 ${c.label}` : c.label}</span>
                <span className="dna-card-rows">
                  {d.loci.map((l, k) => (
                    <span key={l} className="dna-card-row">
                      <span className="dna-card-locus" style={{ '--dye': DYE[LOCI[l].dye] } as CSSProperties}>
                        {l}
                      </span>
                      <span className="dna-card-al">{c.alleles[k][0] === c.alleles[k][1] ? c.alleles[k][0] : `${c.alleles[k][0]} · ${c.alleles[k][1]}`}</span>
                    </span>
                  ))}
                </span>
                {auto && i === idx && !c.victim && (
                  <span className={`dna-card-fit ${n === d.loci.length ? 'all' : ''}`}>{n === d.loci.length ? `✓ ${T.fitsAll}` : f(T.fits, { n, m: d.loci.length })}</span>
                )}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="btn btn-ghost dna-arrow"
          data-act="dna-next"
          aria-label={T.next}
          disabled={idx >= cards.length - 1}
          onClick={() => goTo(idx + 1)}
        >
          ›
        </button>
      </div>
      <p className="dna-dots" aria-hidden="true">
        {cards.map((c, i) => (
          <i key={c.id} className={i === idx ? 'on' : ''} />
        ))}
      </p>
      <p className="muted small">{auto ? T.autoHelp : d.mixed ? T.mixHelp : T.swipe}</p>

      {solved ? (
        <p className="bpa-origin" data-match={d.match}>
          🧬 {f(T.matched, { name: cards[matchIdx]?.label ?? '' })}
        </p>
      ) : cur.victim ? (
        <p className="bpa-origin dna-victim-note">🩸 {T.isVictim}</p>
      ) : (
        <button className="btn btn-primary btn-block" data-act="dna-pick" data-pick={cur.id} disabled={busy} onClick={() => send(cur.id)}>
          🧬 {f(T.pick, { name: cur.label })}
        </button>
      )}
    </div>
  );
}

// ================================================================ Electroferograma

const W = 160;
const H = 80;
const BASE = 58;

/** Un marcador: el trazo de la muestra (picos gaussianos sobre una línea base con algo de ruido), las etiquetas de
 *  alelo y, encima, los alelos de la referencia superpuesta. */
export function Locus({
  id,
  peaks,
  refAlleles,
  sample,
  auto,
  fit,
}: {
  id: string;
  peaks: { allele: number; h: number }[];
  refAlleles: [number, number];
  sample: number[];
  auto: boolean;
  fit: boolean;
}) {
  const L = LOCI[id];
  const color = DYE[L.dye];
  const x = (a: number) => 12 + ((a - L.lo + 0.5) / (L.hi - L.lo + 1)) * (W - 24);
  const trace = useMemo(() => {
    const pts: string[] = [];
    let z = (L.lo * 131 + L.hi * 17 + peaks.length * 7) | 0;
    const noise = () => ((z = (z * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff - 0.5) * 1.3;
    const sigma = (W - 24) / (L.hi - L.lo + 1) / 6.5;
    for (let px = 6; px <= W - 6; px += 1.5) {
      let y = 0;
      for (const p of peaks) y += p.h * 38 * Math.exp(-((px - x(p.allele)) ** 2) / (2 * sigma * sigma));
      pts.push(`${px.toFixed(1)},${(BASE - y + noise()).toFixed(1)}`);
    }
    return pts.join(' ');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, peaks]);
  const refs = [...new Set(refAlleles)];
  return (
    <figure className={`dna-locus ${auto ? (fit ? 'fit' : 'nofit') : ''}`} data-locus={id} data-fits={fit ? 1 : 0}>
      <figcaption>
        <span className="dna-dye" style={{ background: color }} aria-hidden="true" />
        {L.name}
        {auto && <span className="dna-mark">{fit ? '✓' : '✗'}</span>}
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${L.name}: ${sample.join(', ')}`}>
        {/* rejilla y línea base */}
        {[0.33, 0.66].map((g) => (
          <line key={g} className="dna-grid-line" x1={6} x2={W - 6} y1={BASE - g * 40} y2={BASE - g * 40} />
        ))}
        <line className="dna-base" x1={6} x2={W - 6} y1={BASE} y2={BASE} />
        <polyline points={`6,${BASE} ${trace} ${W - 6},${BASE}`} fill={`${color}33`} stroke="none" />
        <polyline points={trace} fill="none" stroke={color} strokeWidth={1.4} strokeLinejoin="round" />
        {/* etiquetas de alelo, como las del programa del laboratorio */}
        {peaks.map((p) => (
          <g key={p.allele} className="dna-call">
            <rect x={x(p.allele) - 8} y={BASE + 5} width={16} height={12} rx={2} />
            <text x={x(p.allele)} y={BASE + 14} textAnchor="middle">
              {p.allele}
            </text>
          </g>
        ))}
        {/* acetato: los alelos de la referencia superpuesta */}
        {refs.map((a) => {
          const hit = sample.includes(a);
          const cls = auto ? (hit ? 'hit' : 'miss') : 'ref';
          const xa = x(a);
          return (
            <g key={a} className={`dna-ref ${cls}`} data-allele={a}>
              <line x1={xa} x2={xa} y1={17} y2={BASE} />
              <path d={`M${xa - 4.5} 10 L${xa + 4.5} 10 L${xa} 16 Z`} />
              <text x={xa} y={8} textAnchor="middle">
                {a}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
