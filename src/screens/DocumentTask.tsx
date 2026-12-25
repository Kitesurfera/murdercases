// Documentos (fases 21 y 67), las tareas del archivero:
//  · Firma dudosa: una mesa de luz. Se arrastra cada firma auténtica encima de la dudosa y se encienden los trozos que
//    coinciden (si coincide entera, es un calco); con la lupa se busca cómo se hizo.
//  · Libro de registro: una lámpara ultravioleta que sigue al dedo enseña la hora retocada; frotando con tóner la hoja
//    de debajo sale el surco de lo que ponía antes.
//  · Puntos amarillos: con luz azul se ven los puntos de la impresora; una plantilla con ventanas los lee, y se busca
//    la impresora que lleva ese número.
//  · Máquina de escribir: las letras que salen raras en la carta se prueban en cada máquina hasta dar con la que las hace igual.
import { useEffect, useId, useMemo, useRef, useState, type FocusEvent, type PointerEvent as RPointerEvent, type ReactNode } from 'react';
import {
  MIC_COLS,
  MIC_FIELD_COL,
  MIC_ROWS,
  MIC_WEIGHTS,
  SIG_BOX,
  TYPE_LETTERS,
  centroid,
  defectOf,
  encodeMic,
  micAnswer,
  micColumnValue,
  signatureSet,
  signsOf,
  smoothPath,
  tracedFrom,
  type Pt,
  type SigSign,
  type Stroke,
  type TypeDefect,
} from '../game/documents';
import type { Case, Person, PrintTask, SignatureTask, TypewriterTask, UvTask } from '../game/types';
import { useT } from '../i18n';
import { DOCU } from '../i18n/docu';
import { useDraft } from '../lib/draft';
import { Mugshot } from '../ui/Art';
import { feedback, toast } from '../ui/Kit';
import { svgPoint } from '../lib/svgPoint';
import { useSubmit } from './BallisticsTask';

const bad = (msg: string) => {
  feedback('error', [60, 30, 60]);
  toast(msg, 'bad');
};
const good = () => feedback('success', 15);

// ================================================================ Firma dudosa

/** Una firma en tinta. La mano suelta afila los comienzos y los finales; el calco los deja romos, con una gota de
 *  tinta, y se corta donde el falsificador levantó la pluma para mirar la plantilla. */
export function Ink({ strokes, blunt, lifts = [], color, width = 2.4, film = false }: { strokes: Stroke[]; blunt: boolean; lifts?: number[]; color: string; width?: number; film?: boolean }) {
  // Bolígrafo: el trazo tiembla un pelo y la bola deja huecos finos de tinta (el acetato no).
  const fid = `${useId().replace(/[^a-zA-Z0-9-]/g, '')}-bic`;
  const parts: Stroke[] = [];
  strokes.forEach((st, i) => {
    if (i !== 0 || !lifts.length) return parts.push(st);
    let from = 0;
    for (const l of lifts) {
      parts.push(st.slice(from, l + 1));
      from = l + 1;
    }
    parts.push(st.slice(from));
  });
  return (
    <g fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" filter={film ? undefined : `url(#${fid})`}>
      {!film && (
        <defs>
          <filter id={fid} x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency="0.35" numOctaves="2" seed="5" result="w" />
            <feDisplacementMap in="SourceGraphic" in2="w" scale="0.8" xChannelSelector="R" yChannelSelector="G" result="d" />
            <feTurbulence type="fractalNoise" baseFrequency="0.22" numOctaves="2" seed="8" result="n" />
            <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.75" result="skip" />
            <feComposite in="d" in2="skip" operator="in" />
          </filter>
        </defs>
      )}
      {parts.map((p, i) =>
        blunt ? (
          <g key={i}>
            <path d={smoothPath(p)} strokeWidth={width} />
            {[p[0], p[p.length - 1]].map((q, j) => (
              <circle key={j} cx={q.x} cy={q.y} r={width * 0.72} fill={color} stroke="none" />
            ))}
          </g>
        ) : (
          <g key={i}>
            <path d={smoothPath(p.slice(2, -2))} strokeWidth={width} />
            <path d={smoothPath(p.slice(0, 4))} strokeWidth={width * 0.45} />
            <path d={smoothPath(p.slice(-4))} strokeWidth={width * 0.45} />
          </g>
        ),
      )}
    </g>
  );
}

export const shift = (st: Stroke[], d: Pt): Stroke[] => st.map((s) => s.map((p) => ({ x: p.x + d.x, y: p.y + d.y })));

/** De quién es una impresora o una máquina, si la etiqueta lo dice. */
const ownerOf = (c: Case, label: string): Person | undefined => c.suspects.find((p) => label.includes(p.name));

/** Botón de firmar el informe. */
function Sign({ label, busy, onClick, disabled }: { label: string; busy: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="btn btn-primary btn-block" data-act="check" disabled={busy || disabled} onClick={onClick}>
      ✍️ {label}
    </button>
  );
}

/** Lo que ha aparecido se acerca a la vista. */
function useReveal(on: boolean, solved: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const was = useRef(on);
  useEffect(() => {
    if (on && !was.current && !solved) {
      const t = setTimeout(() => ref.current?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 350);
      was.current = on;
      return () => clearTimeout(t);
    }
    was.current = on;
  }, [on, solved]);
  return ref;
}

/** Hasta qué distancia (unidades de la firma) dos puntos se dan por encajados con la transparencia puesta. */
const TOUCH = 2;

export function SignatureExam({ task, solved, onSubmit }: { task: SignatureTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { lang, f } = useT();
  const D = DOCU[lang];
  const ids = task.exemplars.map((e) => e.id);
  const set = useMemo(() => signatureSet(task.sig.seed, task.sig.name, ids, task.questioned.traced), [task]);
  const forged = task.questioned.traced !== null;
  const want = signsOf(forged);
  const [shown, setShown] = useState<string | null>(solved ? task.questioned.traced : null);
  const [compared, setCompared] = useDraft<string[]>('compared', solved ? ids : [], !solved);
  const [signs, setSigns] = useDraft<SigSign[]>('signs', solved ? [...want] : [], !solved);
  const [pick, setPick] = useDraft<string | null>('pick', solved ? task.answer : null, !solved);
  const { busy, shake, send } = useSubmit(onSubmit);
  const traced = tracedFrom(set);
  // Con la que coincide del todo ya no hace falta probar más.
  const done = ids.every((id) => compared.includes(id)) || (traced !== null && compared.includes(traced));
  const loupe = !!task.loupe && done && !solved;
  const signsOk = !task.loupe || want.every((x) => signs.includes(x));
  const ready = done && signsOk;

  // ---- La transparencia: se arrastra; al soltarla cerca, encaja sola (con más margen en los niveles fáciles).
  const qc = centroid(set.questioned);
  const fit = (id: string) => {
    const e = centroid(set.exemplars[id]);
    return { x: qc.x - e.x, y: qc.y - e.y };
  };
  const [off, setOffState] = useState<Pt>(() => (shown ? fit(shown) : { x: 0, y: 0 }));
  const offRef = useRef<Pt>(off);
  const setOff = (p: Pt) => {
    offRef.current = p;
    setOffState(p);
  };
  const hits = (id: string, d: Pt) => set.exemplars[id].map((st, i) => st.map((p, j) => Math.hypot(p.x + d.x - set.questioned[i][j].x, p.y + d.y - set.questioned[i][j].y) < TOUCH));
  const share = (id: string, d: Pt) => {
    const all = hits(id, d).flat();
    return Math.round((100 * all.filter(Boolean).length) / all.length);
  };
  /** Los trozos de la dudosa que quedan justo debajo de la transparencia: son los que se encienden. */
  const glow = useMemo(() => {
    if (!shown) return [];
    const out: Stroke[] = [];
    hits(shown, off).forEach((h, i) => {
      let run: Stroke = [];
      h.forEach((ok, j) => {
        if (ok) run.push(set.questioned[i][j]);
        if (!ok || j === h.length - 1) {
          if (run.length > 1) out.push(run);
          run = [];
        }
      });
    });
    return out;
  }, [shown, off, set]);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ p: Pt; o: Pt } | null>(null);
  const show = (id: string) => {
    setShown(id);
    const d = fit(id);
    setOff(compared.includes(id) ? d : { x: d.x + 34, y: d.y - 20 });
    feedback('tap');
  };
  const centred = shown !== null && Math.hypot(off.x - fit(shown).x, off.y - fit(shown).y) < 1;
  const snap = task.align === 'manual' ? 7 : 14;

  // ---- La lupa: donde se ve una señal, al parar un momento queda anotada.
  const spots = useMemo(() => {
    const [m, l] = set.questioned;
    const at = (t: number) => m[Math.round((m.length - 1) * t)];
    const mid = (i: number) => ({ x: (m[i].x + m[i + 1].x) / 2, y: (m[i].y + m[i + 1].y) / 2 });
    const mids = [0.17, 0.47, 0.85].map(at);
    return forged
      ? [...[m[0], l[l.length - 1]].map((p) => ({ id: 'blunt' as SigSign, p })), ...set.lifts.map((i) => ({ id: 'lifts' as SigSign, p: mid(i) })), ...mids.map((p) => ({ id: 'tremor' as SigSign, p }))]
      : [...[m[0], l[l.length - 1]].map((p) => ({ id: 'tapered' as SigSign, p })), ...mids.map((p) => ({ id: 'fast' as SigSign, p }))];
  }, [set, forged]);
  const [lens, setLens] = useState<Pt>({ x: SIG_BOX.w / 2, y: SIG_BOX.h + 8 });
  const dwell = useRef<{ i: number; t: number } | null>(null);
  const got = useRef(signs);
  got.current = signs;
  const note = (i: number) => {
    const id = spots[i].id;
    if (got.current.includes(id)) return;
    got.current = [...got.current, id];
    setSigns(got.current);
    feedback('clue', 20);
  };
  const look = (e: RPointerEvent<SVGSVGElement>) => {
    const p = svgPoint(svg.current!, e);
    // Con el dedo, el cristal va un poco por encima para que la mano no lo tape.
    const q = { x: Math.max(0, Math.min(SIG_BOX.w, p.x)), y: Math.max(-34, Math.min(SIG_BOX.h + 8, p.y - (e.pointerType === 'mouse' ? 0 : 30))) };
    setLens(q);
    const i = spots.findIndex((s) => !got.current.includes(s.id) && Math.hypot(s.p.x - q.x, s.p.y - q.y) < 13);
    if (i === (dwell.current?.i ?? -1)) return;
    if (dwell.current) clearTimeout(dwell.current.t);
    dwell.current = i < 0 ? null : { i, t: window.setTimeout(() => note(i), 420) };
  };
  useEffect(() => () => clearTimeout(dwell.current?.t), []);

  const down = (e: RPointerEvent<SVGSVGElement>) => {
    if (solved || !svg.current) return;
    e.preventDefault();
    svg.current.setPointerCapture(e.pointerId);
    if (loupe && !signsOk) return look(e);
    if (shown && !done) drag.current = { p: svgPoint(svg.current, e), o: offRef.current };
  };
  const move = (e: RPointerEvent<SVGSVGElement>) => {
    if (loupe && !signsOk) return look(e);
    if (!drag.current || !svg.current) return;
    const p = svgPoint(svg.current, e);
    setOff({ x: drag.current.o.x + p.x - drag.current.p.x, y: drag.current.o.y + p.y - drag.current.p.y });
  };
  const up = () => {
    if (!drag.current || !shown) return;
    drag.current = null;
    const d = fit(shown);
    if (Math.hypot(offRef.current.x - d.x, offRef.current.y - d.y) > snap) return;
    setOff(d);
    if (!compared.includes(shown)) {
      feedback(shown === traced ? 'success' : 'tap', 15);
      setCompared([...compared, shown]);
    }
  };
  const pen = 'var(--doc-pen)';
  const R = 38;
  const Z = 3.2;
  const clip = `${useId().replace(/[^a-zA-Z0-9-]/g, '')}-lens`;
  const report = useReveal(ready, solved);

  return (
    <div className={`bpa docu ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <article className="docu-paper dl-doc">
        <h4>{task.questioned.title}</h4>
        {task.questioned.lines.map((l, i) => (
          <p key={i}>{l}</p>
        ))}
      </article>
      <p className="docu-say" aria-live="polite">
        {solved ? D.table : ready ? D.twice : loupe ? D.loupe : shown && !centred ? D.drag : `${D.drop} ${compared.length ? '' : D.twice}`}
      </p>
      <div className="dl-table" data-questioned>
        <svg
          ref={svg}
          className={`docu-sig ${loupe ? 'loupe' : shown ? 'draggable' : ''}`}
          viewBox={`0 -40 ${SIG_BOX.w} 172`}
          role="img"
          aria-label={D.table}
          data-centred={centred ? 1 : 0}
          data-loupe={loupe && !signsOk ? 1 : 0}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        >
          <defs>
            <clipPath id={clip}>
              <circle cx={lens.x} cy={lens.y} r={R} />
            </clipPath>
          </defs>
          <line x1={10} x2={SIG_BOX.w - 10} y1={SIG_BOX.base + 6} y2={SIG_BOX.base + 6} className="docu-sigline" />
          <Ink strokes={set.questioned} blunt={forged} lifts={set.lifts} color={pen} />
          {shown && !(loupe && !signsOk) && (
            <g data-overlay={shown}>
              <g className="docu-overlay">
                <Ink strokes={shift(set.exemplars[shown], off)} blunt={false} color="var(--doc-film)" width={2} film />
              </g>
              {glow.map((g, i) => (
                <path key={i} d={smoothPath(g)} className="dl-glow" />
              ))}
            </g>
          )}
          {task.loupe &&
            spots.map((p, i) =>
              signs.includes(p.id) ? (
                <g key={i} className="dl-mark">
                  <circle cx={p.p.x} cy={p.p.y} r={8} />
                  {spots.findIndex((q) => q.id === p.id) === i && (
                    <text x={p.p.x} y={p.p.y - 11}>
                      {signs.indexOf(p.id) + 1}
                    </text>
                  )}
                </g>
              ) : null,
            )}
          {loupe && !signsOk && (
            <g className="dl-loupe">
              <path d={`M${lens.x + R * 0.72},${lens.y + R * 0.72} l26,26`} className="dl-handle" />
              <circle cx={lens.x} cy={lens.y} r={R} className="dl-glass" />
              <g clipPath={`url(#${clip})`}>
                <g transform={`translate(${lens.x} ${lens.y}) scale(${Z}) translate(${-lens.x} ${-lens.y})`}>
                  <line x1={10} x2={SIG_BOX.w - 10} y1={SIG_BOX.base + 6} y2={SIG_BOX.base + 6} className="docu-sigline" />
                  <Ink strokes={set.questioned} blunt={forged} lifts={set.lifts} color={pen} width={2} />
                </g>
              </g>
              <circle cx={lens.x} cy={lens.y} r={R} className="dl-ring" />
            </g>
          )}
        </svg>
        {shown && !(loupe && !signsOk) && (
          <output className={`dl-match ${share(shown, off) > 90 ? 'full' : ''}`} data-match={share(shown, off)}>
            {f(D.match, { n: share(shown, off) })}
          </output>
        )}
      </div>
      {task.loupe && (loupe || solved) && (
        <ol className="dl-signs" data-signs={signs.length}>
          {signs.map((x) => (
            <li key={x} data-sign={x}>
              {D.signs[x]}
            </li>
          ))}
          {/* El sitio de las que faltan ya está hecho: si la hoja creciera, la firma se movería bajo el dedo. */}
          {Array.from({ length: want.length - signs.length }, (_, i) => (
            <li key={i} className="todo">
              {i === 0 ? f(D.signsLeft, { n: signs.length, m: want.length }) : ' '}
            </li>
          ))}
        </ol>
      )}
      {!ready && (!loupe || solved) && (
        <ul className="dl-files" data-compared={compared.length}>
          {task.exemplars.map((e) => (
            <li key={e.id}>
              <button type="button" className={`dl-file ${shown === e.id ? 'on' : ''}`} data-exemplar={e.id} aria-pressed={shown === e.id} onClick={() => show(e.id)}>
                <span>{e.label}</span>
                <svg viewBox={`20 14 ${SIG_BOX.w - 40} 96`} aria-hidden>
                  <Ink strokes={set.exemplars[e.id]} blunt={false} color={pen} />
                </svg>
                {compared.includes(e.id) && <b className="dl-pct">{share(e.id, fit(e.id))} %</b>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {(ready || solved) && (
        <div ref={report} className="dl-report">
          <h4 className="docu-h">{task.question}</h4>
          <ul className="dl-files" data-q="sig" data-compared={compared.length}>
            {task.options.map((o) => {
              const ex = ids.find((id) => o.id === `tr-${id}`);
              return (
                <li key={o.id}>
                  <button type="button" className={`dl-file ${pick === o.id ? 'on' : ''}`} data-opt={o.id} aria-pressed={pick === o.id} disabled={solved} onClick={() => setPick(o.id)}>
                    <span>{o.label}</span>
                    {ex ? (
                      <svg viewBox={`20 14 ${SIG_BOX.w - 40} 96`} aria-hidden>
                        <Ink strokes={set.exemplars[ex]} blunt={false} color={pen} />
                      </svg>
                    ) : (
                      <em aria-hidden>✒️</em>
                    )}
                    {ex && compared.includes(ex) && <b className="dl-pct">{share(ex, fit(ex))} %</b>}
                  </button>
                </li>
              );
            })}
          </ul>
          {!solved && <Sign label={D.sign} busy={busy} disabled={!pick} onClick={() => pick && send(pick)} />}
        </div>
      )}
    </div>
  );
}

// ================================================================ La lámpara: solo se ve lo que tiene debajo

/** Un papel a media luz y, encima, lo mismo visto con la lámpara: solo asoma en el círculo que sigue al dedo. */
function LampSheet({ className, white, lit, onMoved, children }: { className: string; white: ReactNode; lit: ReactNode; onMoved?: () => void; children?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [p, setP] = useState({ x: 82, y: 14 });
  const start = useRef<Pt | null>(null);
  const to = (x: number, y: number) => {
    const b = box.current!.getBoundingClientRect();
    setP({ x: Math.max(0, Math.min(100, ((x - b.left) / b.width) * 100)), y: Math.max(0, Math.min(100, ((y - b.top) / b.height) * 100)) });
  };
  const move = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.type === 'pointermove' && !onMoved && !e.buttons) return to(e.clientX, e.clientY);
    if (e.type === 'pointerdown') start.current = { x: e.clientX, y: e.clientY };
    else if (!start.current) return;
    to(e.clientX, e.clientY);
    if (Math.hypot(e.clientX - start.current!.x, e.clientY - start.current!.y) > 24) onMoved?.();
  };
  const focus = (e: FocusEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget || !(e.target as HTMLElement).matches(':focus-visible')) return;
    const b = (e.target as HTMLElement).getBoundingClientRect();
    to(b.left + b.width / 2, b.top + b.height / 2);
  };
  return (
    <div
      ref={box}
      className={`dl-sheet ${className}`}
      style={{ ['--lx' as string]: `${p.x}%`, ['--ly' as string]: `${p.y}%` }}
      onPointerDown={move}
      onPointerMove={move}
      onPointerUp={() => (start.current = null)}
      onPointerCancel={() => (start.current = null)}
      onFocus={focus}
    >
      <div className="dl-base">{white}</div>
      <div className="dl-lit" aria-hidden>
        {lit}
      </div>
      <i className="dl-lamp" aria-hidden />
      {children}
    </div>
  );
}

// ================================================================ Libro de registro retocado

/** Trozos en que se divide la hoja de debajo para saber cuánto se ha frotado. */
const RUB = 14;

export function UvExam({ task, solved, onSubmit }: { task: UvTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { lang } = useT();
  const D = DOCU[lang];
  const rowIx = task.rows.findIndex((r) => r.altered);
  const alt = task.rows[rowIx].altered!;
  const now = task.rows[rowIx].cells[alt.cell];
  const [found, setFound] = useDraft<boolean>('found', solved, !solved);
  const [rubbed, setRubbed] = useDraft<number[]>('rubbed', solved ? Array.from({ length: RUB }, (_, i) => i) : [], !solved);
  const [pick, setPick] = useDraft<string | null>('pick', solved ? task.answer : null, !solved);
  const [path, setPath] = useState<Pt[][]>([]);
  const { busy, shake, send } = useSubmit(onSubmit);
  const clear = rubbed.length >= RUB - 2;
  const under = useReveal(found, solved);
  const report = useReveal(clear, solved);
  const svg = useRef<SVGSVGElement>(null);
  const uid = useId().replace(/[^a-zA-Z0-9-]/g, '');

  const tap = (r: number, c: number) => {
    if (found || solved) return;
    if (r !== rowIx || c !== alt.cell) return bad(D.sameGlow);
    good();
    toast(D.otherInk, 'good');
    setFound(true);
  };
  const cover = (xs: number[]) => {
    const next = [...new Set([...rubbed, ...xs.filter((x) => x >= 0 && x < RUB)])];
    if (next.length === rubbed.length) return;
    if (rubbed.length < RUB - 2 && next.length >= RUB - 2) feedback('clue', 20);
    setRubbed(next);
  };
  const rub = (e: RPointerEvent<SVGSVGElement>) => {
    if (solved || clear || (e.type === 'pointermove' && !e.buttons && e.pointerType === 'mouse')) return;
    if (e.type === 'pointerdown') {
      e.preventDefault();
      svg.current!.setPointerCapture(e.pointerId);
    }
    const p = svgPoint(svg.current!, e);
    setPath((ps) => (e.type === 'pointerdown' || !ps.length ? [...ps, [p, { x: p.x + 0.1, y: p.y }]] : [...ps.slice(0, -1), [...ps[ps.length - 1], p]]));
    const w = 260 / RUB;
    if (p.y > 22 && p.y < 118) cover([p.x - 12, p.x, p.x + 12].map((x) => Math.floor((x - 20) / w)));
  };
  const table = (lit: boolean) => (
    <table className="docu-reg">
      <thead>
        <tr>
          {task.head.map((h, i) => (
            <th key={i}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {task.rows.map((row, r) => (
          <tr key={r}>
            {row.cells.map((cell, c) => {
              const isAlt = r === rowIx && c === alt.cell;
              const cls = `docu-cell ${isAlt && lit ? 'alt' : ''} ${isAlt && found && !lit ? 'found' : ''}`;
              return (
                <td key={c}>
                  {lit ? (
                    <span className={cls}>{cell}</span>
                  ) : (
                    <button type="button" className={cls} data-cell={`${r}-${c}`} onClick={() => tap(r, c)}>
                      {cell}
                    </button>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
  const word = (text: string, props: Record<string, unknown>) => (
    <text x={150} y={94} textAnchor="middle" className="dl-hand" {...props}>
      {text}
    </text>
  );

  return (
    <div className={`bpa docu ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <h4 className="docu-h">{task.doc}</h4>
      {!found && <p className="docu-say">{D.uvHelp}</p>}
      <LampSheet className={`uv docu-register ${task.faint ? 'faint' : ''}`} white={table(false)} lit={table(true)} />
      {found && (
        <div ref={under} className="dl-under">
          <h4 className="docu-h">{D.under}</h4>
          {!clear && <p className="docu-say">{D.toner}</p>}
          <svg
            ref={svg}
            className="dl-toner"
            viewBox="0 0 300 140"
            role="button"
            tabIndex={clear ? -1 : 0}
            aria-label={D.rub}
            data-toner={clear ? 1 : 0}
            onPointerDown={rub}
            onPointerMove={rub}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' && e.key !== ' ') return;
              e.preventDefault();
              cover(Array.from({ length: 4 }, (_, i) => rubbed.length + i));
            }}
          >
            <defs>
              <filter id={`${uid}-dust`} filterUnits="userSpaceOnUse" x="0" y="0" width="300" height="140">
                <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" />
                <feColorMatrix type="matrix" values="0 0 0 0 0.08  0 0 0 0 0.08  0 0 0 0 0.09  0 0 0 -2.2 1.35" />
              </filter>
              <filter id={`${uid}-edge`} filterUnits="userSpaceOnUse" x="0" y="0" width="300" height="140">
                <feTurbulence type="fractalNoise" baseFrequency="0.5" numOctaves="2" seed="9" result="n" />
                <feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G" />
              </filter>
              <mask id={`${uid}-rub`} maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="140">
                {clear ? (
                  <rect width="300" height="140" fill="#fff" />
                ) : (
                  <g fill="none" stroke="#fff" strokeWidth="38" strokeLinecap="round" strokeLinejoin="round" filter={`url(#${uid}-edge)`}>
                    {rubbed.length > 0 && !path.length && rubbed.map((i) => <path key={i} d={`M${20 + ((i + 0.5) * 260) / RUB},30 v80`} strokeWidth={24} />)}
                    {path.map((s, i) => (
                      <path key={i} d={`M${s.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('L')}`} />
                    ))}
                  </g>
                )}
              </mask>
            </defs>
            <rect width="300" height="140" className="dl-sheet2" />
            {word(alt.from, { className: 'dl-hand press' })}
            <g mask={`url(#${uid}-rub)`}>
              <rect width="300" height="140" fill="#5d6067" opacity="0.72" />
              <rect width="300" height="140" filter={`url(#${uid}-dust)`} opacity={task.faint ? 0.9 : 0.55} />
              {/* En los niveles altos, también marcó (menos) lo que se escribió encima. */}
              {task.faint && word(now, { opacity: 0.2, transform: 'translate(5 -4)' })}
              {word(alt.from, { filter: `url(#${uid}-edge)`, opacity: task.faint ? 0.82 : 1 })}
            </g>
          </svg>
        </div>
      )}
      {(clear || solved) && (
        <div ref={report} className="dl-report" data-q="orig">
          <h4 className="docu-h">{task.question}</h4>
          <div className="dl-times" role="group">
            {task.options.map((o) => (
              <button key={o.id} type="button" className={`dl-time ${pick === o.id ? 'on' : ''}`} data-opt={o.id} aria-pressed={pick === o.id} disabled={solved} onClick={() => setPick(o.id)}>
                {o.label}
              </button>
            ))}
          </div>
          {!solved && <Sign label={D.sign} busy={busy} disabled={!pick} onClick={() => pick && send(pick)} />}
        </div>
      )}
    </div>
  );
}

// ================================================================ Puntos amarillos (MIC)

const CELL = 22;
const GRID = { x: 18, y: 40, w: 18 * 2 + MIC_COLS * CELL, h: 40 * 2 + MIC_ROWS * CELL };
const isSerial = (c: number) => (MIC_FIELD_COL.serial as readonly number[]).includes(c);
const holeOf = (c: number) => (c === MIC_FIELD_COL.minute ? 'minute' : c === MIC_FIELD_COL.hour ? 'hour' : c === MIC_FIELD_COL.sep ? 'guide' : isSerial(c) ? 'serial' : null);
const two = (n: number) => String(n).padStart(2, '0');

function PrinterArt({ serial, on }: { serial: string; on: boolean }) {
  return (
    <svg viewBox="0 0 160 104" className={`dl-printer ${on ? 'on' : ''}`} aria-hidden>
      <rect x={44} y={4} width={72} height={30} rx={2} fill="#efe9da" />
      <rect x={12} y={26} width={136} height={56} rx={9} className="pr-body" />
      <rect x={12} y={26} width={136} height={12} rx={6} className="pr-top" />
      <rect x={34} y={68} width={92} height={8} rx={3} fill="#0b0d10" />
      <g className="pr-page">
        <rect x={42} y={72} width={76} height={30} fill="#efe9da" />
        <path d="M50 80h60M50 86h52M50 92h40" stroke="#9a917c" strokeWidth={2} />
      </g>
      <circle cx={134} cy={46} r={3.4} className="pr-led" />
      <rect x={30} y={42} width={92} height={20} rx={3} fill="#d9d2bd" stroke="#8f8871" />
      <text x={76} y={57} textAnchor="middle" className="pr-serial">
        {serial.replace(/(\d\d)(?=\d)/g, '$1 ')}
      </text>
    </svg>
  );
}

export function PrintDotsExam({ c, task, solved, onSubmit }: { c: Case; task: PrintTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { lang, f } = useT();
  const D = DOCU[lang];
  const grid = useMemo(() => encodeMic(task.mic), [task]);
  const manual = task.calc === 'manual' && !solved;
  const [blue, setBlue] = useDraft<boolean>('blue', solved, !solved);
  const [zoom, setZoom] = useDraft<boolean>('zoom', solved, !solved);
  const [set, setSet] = useDraft<boolean>('set', solved, !solved);
  const [bulbs, setBulbs] = useDraft<string[]>('bulbs', [], !solved);
  const [printer, setPrinter] = useDraft<string | null>('printer', solved ? task.mic.serial : null, !solved);
  const { busy, shake, send } = useSubmit(onSubmit);
  const val = (c0: number) => micColumnValue(grid, c0);
  const lit = (k: 'hour' | 'minute') => MIC_WEIGHTS.filter((w) => val(MIC_FIELD_COL[k]) & w);
  const sum = (k: 'hour' | 'minute') => (manual ? lit(k).filter((w) => bulbs.includes(`${k}-${w}`)).reduce((a, w) => a + w, 0) : val(MIC_FIELD_COL[k]));
  const read = set && (!manual || (['hour', 'minute'] as const).every((k) => sum(k) === val(MIC_FIELD_COL[k])));

  // La plantilla: una cartulina con ventanas. Al caer en su sitio, cada ventana enseña su dato.
  const [off, setOffState] = useState<Pt>(solved || set ? { x: 0, y: 0 } : { x: CELL * 2.3, y: 27 });
  const offRef = useRef(off);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ p: Pt; o: Pt } | null>(null);
  const setOff = (p: Pt) => {
    offRef.current = p;
    setOffState(p);
  };
  const down = (e: RPointerEvent<SVGSVGElement>) => {
    if (set || solved) return;
    e.preventDefault();
    svg.current!.setPointerCapture(e.pointerId);
    drag.current = { p: svgPoint(svg.current!, e), o: offRef.current };
  };
  const move = (e: RPointerEvent<SVGSVGElement>) => {
    if (!drag.current) return;
    const p = svgPoint(svg.current!, e);
    setOff({ x: Math.max(-CELL * 4, Math.min(CELL * 4, drag.current.o.x + p.x - drag.current.p.x)), y: Math.max(-36, Math.min(36, drag.current.o.y + p.y - drag.current.p.y)) });
  };
  const up = () => {
    if (!drag.current) return;
    drag.current = null;
    if (Math.hypot(offRef.current.x, offRef.current.y) > 9) return;
    setOff({ x: 0, y: 0 });
    good();
    setSet(true);
  };
  const choose = (serial: string) => {
    if (solved || printer) return;
    if (serial !== task.mic.serial) return bad(D.notPrinter);
    good();
    setPrinter(serial);
  };
  const zoomed = useReveal(zoom, solved);
  const plates = useReveal(set, solved);
  const rack = useReveal(read, solved);
  const signRef = useReveal(printer !== null, solved);
  const print = (
    <>
      <h4>{task.doc.title}</h4>
      {task.doc.lines.map((l, i) => (
        <p key={i}>{l}</p>
      ))}
    </>
  );
  const dots = (
    <svg className="docu-dots-bg" viewBox="0 0 300 200" preserveAspectRatio="xMidYMid slice" aria-hidden>
      {[0, 1, 2].map((ty) => [-1, 0, 1, 2].map((tx) => grid.flatMap((row, r) => row.map((on, k) => on && <circle key={`${tx}${ty}-${r}-${k}`} cx={14 + tx * 138 + k * 8} cy={12 + ty * 74 + r * 8} r={1.7} />))))}
    </svg>
  );
  const holes = Array.from({ length: MIC_COLS }, (_, k) => k).filter((k) => holeOf(k));
  const card = `M4,6 H${GRID.w - 4} V${GRID.h - 6} H4 Z ` + holes.map((k) => `M${GRID.x + k * CELL + 1.5},${GRID.y - 4} v${MIC_ROWS * CELL + 8} h${CELL - 3} v${-(MIC_ROWS * CELL + 8)} Z`).join(' ');
  const day = new Date(Date.UTC(2000 + task.mic.year, task.mic.month - 1, task.mic.day)).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

  return (
    <div className={`bpa docu ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      {!zoom && <p className="docu-say">{D.blueHelp}</p>}
      <LampSheet
        className="blue docu-paper docu-print"
        onMoved={() => !blue && setBlue(true)}
        white={
          <>
            {print}
            {dots}
          </>
        }
        lit={
          <>
            {print}
            {dots}
          </>
        }
      />
      {blue && !zoom && (
        <button type="button" className="btn btn-primary btn-block" data-act="zoom" onClick={() => (setZoom(true), feedback('tap'))}>
          🔍 {D.zoom}
        </button>
      )}
      {zoom && (
        <div ref={zoomed} className="dl-under">
          {!set && <p className="docu-say">{D.template}</p>}
          <svg ref={svg} className={`dl-mic ${set ? 'set' : ''}`} viewBox={`0 0 ${GRID.w} ${GRID.h}`} role="img" aria-label={D.zoom} data-template={set ? 1 : 0} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            {grid.map((row, r) => row.map((on, k) => <circle key={`${r}-${k}`} cx={GRID.x + (k + 0.5) * CELL} cy={GRID.y + (r + 0.5) * CELL} r={on ? 6 : 1.6} className={on ? 'dot' : 'empty'} />))}
            <g transform={`translate(${off.x} ${off.y})`} className="dl-card">
              <path d={card} fillRule="evenodd" className="dl-cardboard" />
              {holes.map((k) => (
                <rect key={k} x={GRID.x + k * CELL + 1.5} y={GRID.y - 4} width={CELL - 3} height={MIC_ROWS * CELL + 8} className={`dl-hole ${holeOf(k)}`} />
              ))}
              {!set && <path d={`M${GRID.x + (MIC_FIELD_COL.sep + 0.5) * CELL - 6},${GRID.y - 20} h12 l-6,9 z`} className="dl-arrow" />}
            </g>
          </svg>
        </div>
      )}
      {set && (
        <div ref={plates} className="dl-plates">
          {manual && !read && <p className="docu-say">{D.tapDots}</p>}
          {(['hour', 'minute'] as const).map((k) => (
            <div key={k} className={`dl-plate ${k}`}>
              <span>{D[k]}</span>
              {manual && (
                <span className="dl-bulbs">
                  {lit(k).map((w) => {
                    const id = `${k}-${w}`;
                    const on = bulbs.includes(id);
                    return (
                      <button key={w} type="button" className={`dl-bulb ${on ? 'on' : ''}`} data-bulb={id} aria-pressed={on} disabled={on} onClick={() => (feedback('tap', 10), setBulbs([...bulbs, id]))}>
                        {w}
                      </button>
                    );
                  })}
                </span>
              )}
              <b data-field={k}>{two(sum(k))}</b>
            </div>
          ))}
          <div className="dl-plate serial">
            <span>{D.serial}</span>
            <b data-field="serial">{MIC_FIELD_COL.serial.map((k) => two(val(k))).join(' ')}</b>
          </div>
          {read && <p className="dl-when">{f(D.printed, { d: day })}</p>}
        </div>
      )}
      {read && (
        <div ref={rack}>
          <h4 className="docu-h">{D.printers}</h4>
          <ul className="dl-rack">
            {task.printers.map((p) => {
              const who = ownerOf(c, p.label);
              return (
                <li key={p.serial}>
                  <button type="button" className={`dl-dev ${printer === p.serial ? 'on' : ''}`} data-printer={p.serial} aria-pressed={printer === p.serial} onClick={() => choose(p.serial)}>
                    <PrinterArt serial={p.serial} on={printer === p.serial} />
                    <span>
                      {who && <Mugshot person={who} size={30} photo="photo" />}
                      {p.label}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {printer && !solved && (
        <div ref={signRef}>
          <Sign label={`${D.sign}: ${task.options.find((o) => o.id === task.answer)?.label ?? ''}`} busy={busy} onClick={() => send(micAnswer(printer, { hour: val(MIC_FIELD_COL.hour), minute: val(MIC_FIELD_COL.minute) }))} />
        </div>
      )}
    </div>
  );
}

// ================================================================ Máquina de escribir

/** Texto mecanografiado con los defectos de una máquina (cada carácter, su tipo; las palabras no se parten al cortar la línea). */
export function Typed({ text, defects, found, onTap }: { text: string; defects: readonly TypeDefect[]; found?: string[]; onTap?: (ch: string) => void }) {
  const glyph = (ch: string, i: number) => {
    const k = defectOf(defects, ch);
    const hit = found?.includes(ch.toLowerCase()) && k;
    return onTap ? (
      <span key={i} role="button" tabIndex={-1} className={`tw ${k ? `tw-${k}` : ''} ${hit ? 'hit' : ''}`} data-ch={ch.toLowerCase()} onClick={() => onTap(ch)}>
        {ch}
      </span>
    ) : (
      <span key={i} className={`tw ${k ? `tw-${k}` : ''}`}>
        {ch}
      </span>
    );
  };
  let at = 0;
  return (
    <div className="docu-typed">
      {text.split(/(\s+)/).map((part, n) => {
        const start = at;
        at += part.length;
        if (!part) return null;
        if (/^\s+$/.test(part)) return part;
        return (
          <span key={`w${n}`} className="tw-word">
            {[...part].map((ch, j) => glyph(ch, start + j))}
          </span>
        );
      })}
    </div>
  );
}

/** Orden de las teclas, como en una máquina de verdad. */
const QWERTY = 'qwertyuiopasdfghjklzxcvbnm';

export function TypewriterExam({ c, task, solved, onSubmit }: { c: Case; task: TypewriterTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { lang, f } = useT();
  const D = DOCU[lang];
  const used = task.machines.find((m) => m.id === task.used)!;
  const text = task.doc.lines.join('\n');
  const lower = text.toLowerCase();
  const odd = used.defects.filter((d) => lower.includes(d.ch)).map((d) => d.ch);
  const [found, setFound] = useDraft<string[]>('found', solved ? odd : [], !solved);
  const [at, setAt] = useDraft<string>('at', solved ? task.used : task.machines[0].id, !solved);
  const [tried, setTried] = useDraft<Record<string, string[]>>('tried', solved ? { [task.used]: odd } : {}, !solved);
  const [paper, setPaper] = useState<Record<string, string>>(solved ? { [task.used]: odd.join(' ') } : {});
  const [hit, setHit] = useState(0);
  const { busy, shake, send } = useSubmit(onSubmit);
  const all = odd.every((ch) => found.includes(ch));
  const bench = useReveal(all, solved);

  const tap = (ch: string) => {
    if (solved || all) return;
    const k = ch.toLowerCase();
    if (!defectOf(used.defects, k)) return bad(D.fine);
    if (found.includes(k)) return;
    good();
    setFound([...found, k]);
  };
  // Teclas: las raras de la carta y, para disimular, otras que fallan en las demás máquinas.
  const keys = useMemo(() => {
    const pool = [...odd, ...task.machines.flatMap((m) => m.defects.map((d) => d.ch)), ...TYPE_LETTERS];
    return [...new Set(pool)].slice(0, 12).sort((a, b) => QWERTY.indexOf(a) - QWERTY.indexOf(b));
  }, [task]);
  const m = task.machines.find((x) => x.id === at)!;
  const press = (ch: string) => {
    feedback('type', 8);
    setHit((n) => n + 1);
    setPaper((p) => ({ ...p, [at]: `${(p[at] ?? '').replace(/ /g, '')}${ch}`.slice(-10).split('').join(' ') }));
    if (odd.includes(ch) && !tried[at]?.includes(ch)) setTried({ ...tried, [at]: [...(tried[at] ?? []), ch] });
  };
  const same = (id: string, ch: string) => defectOf(task.machines.find((x) => x.id === id)!.defects, ch) === defectOf(used.defects, ch);
  const verdict = (id: string) => {
    const t = tried[id] ?? [];
    if (t.some((ch) => !same(id, ch))) return 'no';
    return odd.every((ch) => t.includes(ch)) ? 'yes' : '';
  };
  const mine = tried[at] ?? [];

  return (
    <div className={`bpa docu ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      {!all && <p className="docu-say">{D.letters}</p>}
      <article className="docu-paper docu-letter" data-letter>
        <h4>{task.doc.title}</h4>
        <Typed text={text} defects={used.defects} found={found} onTap={tap} />
      </article>
      <div className="dl-cuts" data-found={found.length}>
        {found.map((ch) => (
          <figure key={ch} className="dl-cut">
            <Typed text={ch} defects={used.defects} />
            <figcaption>{D.defects[defectOf(used.defects, ch)!]}</figcaption>
          </figure>
        ))}
        {!all && <p className="muted small">{f(D.lettersLeft, { n: found.length, m: odd.length })}</p>}
      </div>
      {all && (
        <div ref={bench} className="dl-bench">
          {!solved && <p className="docu-say">{D.keys}</p>}
          <div className="dl-tabs" role="tablist">
            {task.machines.map((x) => {
              const who = ownerOf(c, x.label);
              return (
                <button key={x.id} type="button" role="tab" aria-selected={at === x.id} data-machine={x.id} data-verdict={verdict(x.id)} onClick={() => setAt(x.id)}>
                  {who ? <Mugshot person={who} size={40} photo="photo" /> : <em aria-hidden>⌨️</em>}
                  <span>{who ? who.name.split(' ')[0] : x.label}</span>
                  <i>{verdict(x.id) === 'no' ? '✘' : verdict(x.id) === 'yes' ? '✔' : ''}</i>
                </button>
              );
            })}
          </div>
          <div className="dl-machine" data-at={at}>
            <div className="dl-carriage" key={hit}>
              <Typed text={paper[at] || ' '} defects={m.defects} />
            </div>
            <p className="dl-brand">{m.label}</p>
            <div className="dl-keys">
              {keys.map((ch) => (
                <button key={ch} type="button" className={`dl-key ${odd.includes(ch) ? 'mark' : ''}`} data-key={ch} disabled={solved} onClick={() => press(ch)}>
                  {ch.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <ul className="dl-compare">
            {odd.map((ch) => (
              <li key={ch} className={mine.includes(ch) ? (same(at, ch) ? 'yes' : 'no') : ''} data-compare={ch}>
                <span className="dl-cut small" title={D.letter}>
                  <Typed text={ch} defects={used.defects} />
                </span>
                <span aria-hidden>{mine.includes(ch) ? (same(at, ch) ? '=' : '≠') : '·'}</span>
                <span className="dl-cut small">{mine.includes(ch) ? <Typed text={ch} defects={m.defects} /> : <b>?</b>}</span>
                <em>{mine.includes(ch) ? (same(at, ch) ? D.same : D.different) : ' '}</em>
              </li>
            ))}
          </ul>
          {!solved && (
            <button
              type="button"
              className="btn btn-primary btn-block"
              data-act="check"
              data-opt={at}
              disabled={busy}
              onClick={() => (odd.every((ch) => mine.includes(ch)) ? send(at) : bad(D.tryFirst))}
            >
              ✍️ {D.thisOne}: {m.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
