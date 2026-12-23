// Documentos (fase 21), las tareas del archivero:
//  · Firma dudosa: las firmas auténticas del archivo, en transparencia encima de la dudosa (la que coincide punto
//    por punto es la plantilla del calco), y la lupa: temblor, comienzos y finales romos y levantamientos de pluma.
//  · Luz UV y rasante: con ultravioleta la casilla retocada brilla distinto; con la luz tumbada se leen los surcos
//    de lo que ponía antes.
//  · Puntos amarillos: con luz azul se ve la rejilla de la impresora y se leen la hora y el número de serie.
//  · Máquina de escribir: las letras que salen raras en la carta y las muestras de cada máquina.
import { useId, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import {
  MIC_COLS,
  MIC_FIELD_COL,
  MIC_ROWS,
  MIC_WEIGHTS,
  SIG_BOX,
  SIG_SIGNS,
  UV_RAKE_MIN,
  centroid,
  changedChars,
  defectOf,
  encodeMic,
  micColumnValue,
  rakeVisibility,
  signatureSet,
  signsOf,
  smoothPath,
  type Pt,
  type SigSign,
  type Stroke,
  type TypeDefect,
} from '../game/documents';
import type { PrintTask, SignatureTask, TypewriterTask, UvTask } from '../game/types';
import { useT } from '../i18n';
import { useDraft } from '../lib/draft';
import { feedback, toast } from '../ui/Kit';
import { Steps, svgPoint, useSubmit } from './BallisticsTask';
import { Question } from './BloodTask';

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

export function SignatureExam({ task, solved, onSubmit }: { task: SignatureTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f } = useT();
  const T = s.docu;
  const ids = task.exemplars.map((e) => e.id);
  const set = useMemo(() => signatureSet(task.sig.seed, task.sig.name, ids, task.questioned.traced), [task]);
  const forged = task.questioned.traced !== null;
  const manual = task.align === 'manual' && !solved;
  const labels = task.loupe ? T.sigSteps : [T.sigSteps[0], T.sigSteps[2]];
  const report = labels.length - 1;
  const [step, setStep] = useDraft<number>('step', solved ? report : 0, !solved);
  const [shown, setShown] = useState<string | null>(null);
  const [compared, setCompared] = useDraft<string[]>('compared', solved ? ids : [], !solved);
  const [signs, setSigns] = useDraft<SigSign[]>('signs', solved ? signsOf(forged) : [], !solved);
  const [signsOk, setSignsOk] = useDraft<boolean>('signsOk', solved || !task.loupe, !solved);
  const [pick, setPick] = useDraft<string | null>('pick', solved ? task.answer : null, !solved);
  const { busy, shake, send } = useSubmit(onSubmit);
  const allCompared = ids.every((id) => compared.includes(id));
  const unlocked = task.loupe ? [true, allCompared, allCompared && signsOk] : [true, allCompared];

  // La transparencia: en «auto» se centra sola; en «manual» hay que arrastrarla hasta que quede centrada.
  const qc = centroid(set.questioned);
  const fit = (id: string) => {
    const c = centroid(set.exemplars[id]);
    return { x: qc.x - c.x, y: qc.y - c.y };
  };
  const [off, setOffState] = useState<Pt>({ x: 0, y: 0 });
  // El último desplazamiento, también en una ref: al soltar puede no haberse pintado aún el último movimiento.
  const offRef = useRef<Pt>(off);
  const setOff = (p: Pt) => {
    offRef.current = p;
    setOffState(p);
  };
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ p: Pt; o: Pt } | null>(null);
  const show = (id: string) => {
    setShown(id);
    const d = fit(id);
    if (!manual) {
      setOff(d);
      if (!compared.includes(id)) setCompared([...compared, id]);
    } else setOff({ x: d.x + 26, y: d.y - 12 });
  };
  const centred = shown !== null && Math.hypot(off.x - fit(shown).x, off.y - fit(shown).y) < 3;
  const down = (e: RPointerEvent<SVGSVGElement>) => {
    if (!manual || !shown || !svg.current) return;
    // Sin esto, con el ratón el navegador puede empezar a arrastrar texto seleccionado y cancelar el gesto.
    e.preventDefault();
    svg.current.setPointerCapture(e.pointerId);
    drag.current = { p: svgPoint(svg.current, e), o: offRef.current };
  };
  const move = (e: RPointerEvent<SVGSVGElement>) => {
    if (!drag.current || !svg.current || !shown) return;
    const p = svgPoint(svg.current, e);
    setOff({ x: drag.current.o.x + p.x - drag.current.p.x, y: drag.current.o.y + p.y - drag.current.p.y });
  };
  const up = () => {
    if (!drag.current || !shown) return;
    drag.current = null;
    const d = fit(shown);
    if (Math.hypot(offRef.current.x - d.x, offRef.current.y - d.y) < 6) {
      // Cerca: encaja sola.
      setOff(d);
      good();
      if (!compared.includes(shown)) setCompared([...compared, shown]);
    }
  };

  // La lupa: una ventana ampliada que se mueve por la firma.
  const [lens, setLens] = useState<Pt>({ x: SIG_BOX.w * 0.3, y: SIG_BOX.base - 18 });
  const overview = useRef<SVGSVGElement>(null);
  const LW = 74;
  const LH = 44;
  const moveLens = (e: RPointerEvent<SVGSVGElement>) => {
    if (!overview.current || (e.type === 'pointermove' && !e.buttons)) return;
    const p = svgPoint(overview.current, e);
    setLens({ x: Math.max(LW / 2, Math.min(SIG_BOX.w - LW / 2, p.x)), y: Math.max(LH / 2, Math.min(SIG_BOX.h - LH / 2, p.y)) });
  };
  const toggleSign = (x: SigSign) => setSigns(signs.includes(x) ? signs.filter((y) => y !== x) : [...signs, x]);
  const checkSigns = () => {
    const want = signsOf(forged);
    if (signs.length !== want.length || !want.every((x) => signs.includes(x))) return bad(T.wrongSigns);
    good();
    setSignsOk(true);
    setStep(report);
  };
  const pen = 'var(--doc-pen)';

  return (
    <div className={`bpa docu ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <Steps labels={labels} step={step} unlocked={unlocked} onGo={setStep} />

      {step === 0 && (
        <div className="bpa-pane">
          <p className="muted small">{T.overlayHelp}</p>
          {manual && <p className="muted small">{T.alignHelp}</p>}
          <article className="docu-paper" data-questioned>
            <h4>{task.questioned.title}</h4>
            {task.questioned.lines.map((l, i) => (
              <p key={i}>{l}</p>
            ))}
            <svg
              ref={svg}
              className={`docu-sig ${manual && shown ? 'draggable' : ''}`}
              viewBox={`0 0 ${SIG_BOX.w} ${SIG_BOX.h}`}
              role="img"
              aria-label={T.questioned}
              data-centred={centred ? 1 : 0}
              onPointerDown={down}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={up}
            >
              <line x1={10} x2={SIG_BOX.w - 10} y1={SIG_BOX.base + 6} y2={SIG_BOX.base + 6} className="docu-sigline" />
              <Ink strokes={set.questioned} blunt={forged} lifts={set.lifts} color={pen} />
              {shown && (
                <g className="docu-overlay" data-overlay={shown}>
                  <Ink strokes={shift(set.exemplars[shown], off)} blunt={false} color="var(--doc-film)" width={2} film />
                </g>
              )}
            </svg>
          </article>
          <p className="muted small" data-compared={compared.length}>
            {f(T.compared, { n: compared.length, m: ids.length })} {shown && manual && centred && <b className="docu-ok">✓ {T.aligned}</b>}
          </p>
          <h4 className="docu-h">{T.exemplars}</h4>
          <ul className="docu-exemplars">
            {task.exemplars.map((e) => (
              <li key={e.id}>
                <button type="button" className={`docu-ex ${shown === e.id ? 'on' : ''}`} data-exemplar={e.id} aria-pressed={shown === e.id} onClick={() => show(e.id)}>
                  <svg viewBox={`0 0 ${SIG_BOX.w} ${SIG_BOX.h}`} aria-hidden>
                    <Ink strokes={set.exemplars[e.id]} blunt={false} color={pen} />
                  </svg>
                  <span>
                    {compared.includes(e.id) && '✓ '}
                    {e.label}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {allCompared && !solved && (
            <button type="button" className="btn btn-primary btn-block" data-act="next" onClick={() => setStep(1)}>
              {T.next} →
            </button>
          )}
        </div>
      )}

      {task.loupe && step === 1 && (
        <div className="bpa-pane">
          <p className="muted small">{T.loupeHelp}</p>
          <svg
            ref={overview}
            className="docu-sig docu-overview"
            viewBox={`0 0 ${SIG_BOX.w} ${SIG_BOX.h}`}
            data-act="loupe"
            onPointerDown={moveLens}
            onPointerMove={moveLens}
          >
            <Ink strokes={set.questioned} blunt={forged} lifts={set.lifts} color={pen} />
            <rect x={lens.x - LW / 2} y={lens.y - LH / 2} width={LW} height={LH} rx={6} className="docu-lens-box" />
          </svg>
          <svg className="docu-lens" viewBox={`${lens.x - LW / 2} ${lens.y - LH / 2} ${LW} ${LH}`} aria-hidden>
            <Ink strokes={set.questioned} blunt={forged} lifts={set.lifts} color={pen} width={1.6} />
          </svg>
          <div className="docu-signs" role="group">
            {SIG_SIGNS.map((x) => (
              <button key={x} type="button" className={`chip ${signs.includes(x) ? 'on' : ''}`} aria-pressed={signs.includes(x)} data-sign={x} disabled={solved} onClick={() => toggleSign(x)}>
                {signs.includes(x) ? '☑' : '☐'} {T.signs[x]}
              </button>
            ))}
          </div>
          {!solved && (
            <button type="button" className="btn btn-primary btn-block" data-act="check-signs" disabled={!signs.length} onClick={checkSigns}>
              {T.check}
            </button>
          )}
        </div>
      )}

      {step === report && unlocked[report] && (
        <div className="bpa-pane">
          <Question q={task.question} name="sig" options={task.options} value={pick} disabled={solved} onPick={setPick} />
          {!solved && (
            <button className="btn btn-primary btn-block" data-act="check" disabled={busy || !pick} onClick={() => pick && send(pick)}>
              ✍️ {s.bpa.submit}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ================================================================ Luz UV y rasante

type Lamp = 'white' | 'uv' | 'rake';

export function UvExam({ task, solved, onSubmit }: { task: UvTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f } = useT();
  const T = s.docu;
  const rowIx = task.rows.findIndex((r) => r.altered);
  const alt = task.rows[rowIx].altered!;
  const now = task.rows[rowIx].cells[alt.cell];
  const changed = changedChars(alt.from, now);
  const [step, setStep] = useDraft<number>('step', solved ? 2 : 0, !solved);
  const [lamp, setLamp] = useState<Lamp>(solved ? 'uv' : 'white');
  const [found, setFound] = useDraft<boolean>('found', solved, !solved);
  const [angle, setAngle] = useDraft<number>('angle', solved ? 75 : 20, !solved);
  const [raked, setRaked] = useDraft<boolean>('raked', solved, !solved);
  const [pick, setPick] = useDraft<string | null>('pick', solved ? task.answer : null, !solved);
  const { busy, shake, send } = useSubmit(onSubmit);
  const unlocked = [true, found, found && raked];

  const tap = (r: number, c: number) => {
    if (found || solved) return;
    if (lamp !== 'uv') return bad(T.uvNeed);
    if (r !== rowIx || c !== alt.cell) return bad(T.wrongCell);
    good();
    toast(T.foundCell, 'good');
    setFound(true);
  };
  const tilt = (a: number) => {
    setAngle(a);
    if (a >= UV_RAKE_MIN && !raked) {
      good();
      setRaked(true);
    }
  };
  const vis = rakeVisibility(angle);

  return (
    <div className={`bpa docu ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <Steps labels={T.uvSteps} step={step} unlocked={unlocked} onGo={setStep} />

      {step === 0 && (
        <div className="bpa-pane">
          <p className="muted small">{T.uvHelp}</p>
          <div className="docu-lamps" role="group">
            {(['white', 'uv'] as const).map((l) => (
              <button key={l} type="button" className={`chip ${lamp === l ? 'on' : ''}`} aria-pressed={lamp === l} data-lamp={l} onClick={() => setLamp(l)}>
                {l === 'uv' ? '🟣' : '💡'} {T.lamp[l]}
              </button>
            ))}
          </div>
          <div className={`docu-register lamp-${lamp} ${task.faint ? 'faint' : ''}`}>
            <h4>{task.doc}</h4>
            <div className="dig-scroll">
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
                        return (
                          <td key={c}>
                            <button
                              type="button"
                              className={`docu-cell ${isAlt ? 'alt' : ''} ${isAlt && found ? 'found' : ''}`}
                              data-cell={`${r}-${c}`}
                              onClick={() => tap(r, c)}
                            >
                              {cell}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          {found && !solved && (
            <button type="button" className="btn btn-primary btn-block" data-act="next" onClick={() => setStep(1)}>
              {T.next} →
            </button>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="bpa-pane">
          <p className="muted small">{T.rakeHelp}</p>
          <div className="docu-rake" style={{ ['--rake' as string]: vis, ['--shadow' as string]: `${(angle / 90) * 3}px` }} data-rake={raked ? 1 : 0}>
            {[...now].map((ch, i) => (
              <span key={i} className={changed.includes(i) ? 'chg' : ''}>
                {changed.includes(i) && (
                  <i className="groove" aria-hidden>
                    {alt.from[i]}
                  </i>
                )}
                {ch}
              </span>
            ))}
          </div>
          <label className="bpa-field">
            <span>
              {T.angle}: <b>{f(T.deg, { a: angle })}</b>
            </span>
            <input type="range" min={0} max={85} step={1} value={angle} data-act="rake-angle" disabled={solved} onChange={(e) => tilt(Number(e.target.value))} />
          </label>
          {raked && !solved && (
            <button type="button" className="btn btn-primary btn-block" data-act="next" onClick={() => setStep(2)}>
              {T.next} →
            </button>
          )}
        </div>
      )}

      {step === 2 && unlocked[2] && (
        <div className="bpa-pane">
          <Question q={task.question} name="orig" options={task.options} value={pick} disabled={solved} onPick={setPick} />
          {!solved && (
            <button className="btn btn-primary btn-block" data-act="check" disabled={busy || !pick} onClick={() => pick && send(pick)}>
              ✍️ {s.bpa.submit}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ================================================================ Puntos amarillos (MIC)

const NEED_COLS = [MIC_FIELD_COL.minute, MIC_FIELD_COL.hour, ...MIC_FIELD_COL.serial];

export function PrintDotsExam({ task, solved, onSubmit }: { task: PrintTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f } = useT();
  const T = s.docu;
  const grid = useMemo(() => encodeMic(task.mic), [task]);
  const manual = task.calc === 'manual' && !solved;
  const [step, setStep] = useDraft<number>('step', solved ? 3 : 0, !solved);
  const [blue, setBlue] = useDraft<boolean>('blue', solved, !solved);
  const [read, setRead] = useDraft<number[]>('read', solved ? NEED_COLS : [], !solved);
  const [col, setCol] = useState<number | null>(null);
  const [typed, setTyped] = useState('');
  const [printer, setPrinter] = useDraft<string | null>('printer', solved ? task.mic.serial : null, !solved);
  const [pick, setPick] = useDraft<string | null>('pick', solved ? task.answer : null, !solved);
  const { busy, shake, send } = useSubmit(onSubmit);
  const allRead = NEED_COLS.every((c) => read.includes(c));
  const unlocked = [true, blue, blue && allRead, blue && allRead && printer !== null];
  const field = (c: number) =>
    c === MIC_FIELD_COL.minute ? 'minute' : c === MIC_FIELD_COL.hour ? 'hour' : c === MIC_FIELD_COL.day ? 'day' : c === MIC_FIELD_COL.month ? 'month' : c === MIC_FIELD_COL.year ? 'year' : (MIC_FIELD_COL.serial as readonly number[]).includes(c) ? 'serial' : null;
  const val = (c: number) => micColumnValue(grid, c);
  const two = (n: number) => String(n).padStart(2, '0');

  const tapCol = (c: number) => {
    if (c === 0 || solved) return;
    setCol(c);
    setTyped('');
    if (!manual && field(c) && !read.includes(c)) {
      good();
      setRead([...read, c]);
    }
  };
  const checkTyped = () => {
    if (col === null) return;
    if (Number(typed) !== val(col)) return bad(f(T.wrongValue, { n: col + 1 }));
    good();
    if (!read.includes(col)) setRead([...read, col]);
  };
  const choose = (serial: string) => {
    if (solved) return;
    if (serial !== task.mic.serial) return bad(T.wrongPrinter);
    good();
    setPrinter(serial);
  };
  const serialRead = MIC_FIELD_COL.serial.map((c) => (read.includes(c) ? two(val(c)) : '··')).join(' ');

  return (
    <div className={`bpa docu ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <Steps labels={T.dotsSteps} step={step} unlocked={unlocked} onGo={setStep} />

      {step === 0 && (
        <div className="bpa-pane">
          <p className="muted small">{T.blueHelp}</p>
          <button type="button" className={`chip ${blue ? 'on' : ''}`} aria-pressed={blue} data-act="blue" onClick={() => setBlue(!blue)}>
            🔵 {T.blue}
          </button>
          <article className={`docu-paper docu-print ${blue ? 'blue' : ''}`} data-print>
            <h4>{task.doc.title}</h4>
            {task.doc.lines.map((l, i) => (
              <p key={i}>{l}</p>
            ))}
            <svg className="docu-dots-bg" viewBox="0 0 300 160" preserveAspectRatio="none" aria-hidden>
              {[0, 1].map((ty) =>
                [0, 1].map((tx) =>
                  grid.flatMap((row, r) => row.map((on, c) => on && <circle key={`${tx}${ty}-${r}-${c}`} cx={12 + tx * 150 + c * 8} cy={10 + ty * 80 + r * 8} r={1.6} />)),
                ),
              )}
            </svg>
          </article>
          {blue && !solved && (
            <button type="button" className="btn btn-primary btn-block" data-act="next" onClick={() => setStep(1)}>
              {T.next} →
            </button>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="bpa-pane">
          <p className="muted small">{T.tapCol}</p>
          {/* En un móvil pequeño la rejilla se desplaza de lado: también con el teclado. */}
          <div className="dig-scroll" tabIndex={0} role="region" aria-label={T.blue}>
            <svg className="docu-mic" viewBox={`0 0 ${40 + MIC_COLS * 22} ${30 + MIC_ROWS * 22}`} role="img" aria-label={T.blue}>
              {Array.from({ length: MIC_COLS }, (_, c) => (
                <g key={c} className={`docu-col ${col === c ? 'on' : ''} ${read.includes(c) ? 'read' : ''} ${c === 0 ? 'parity' : ''}`} data-col={c + 1} onClick={() => tapCol(c)}>
                  <rect x={36 + c * 22} y={0} width={22} height={30 + MIC_ROWS * 22} />
                  <text x={47 + c * 22} y={18}>
                    {c + 1}
                  </text>
                  {grid.map((row, r) => (
                    <circle key={r} cx={47 + c * 22} cy={41 + r * 22} r={row[c] ? 6 : 2} className={row[c] ? 'dot' : 'empty'} />
                  ))}
                </g>
              ))}
              {['P', ...MIC_WEIGHTS.map(String)].map((w, r) => (
                <text key={r} x={30} y={45 + r * 22} className="docu-weight">
                  {w}
                </text>
              ))}
            </svg>
          </div>
          {col !== null && (
            <div className="docu-colread" data-colread={col + 1}>
              <b>{f(T.col, { n: col + 1 })}</b>
              {field(col) && <span> · {T.fields[field(col)!]}</span>}
              {manual && field(col) && !read.includes(col) ? (
                <span className="row gap">
                  <input className="input docu-num" inputMode="numeric" value={typed} data-act="col-value" onChange={(e) => setTyped(e.target.value.replace(/\D/g, '').slice(0, 3))} />
                  <button type="button" className="btn btn-ghost btn-sm" data-act="col-check" disabled={!typed} onClick={checkTyped}>
                    {T.check}
                  </button>
                </span>
              ) : (
                (read.includes(col) || !manual) && <span> = {val(col)}</span>
              )}
            </div>
          )}
          <details className="docu-key" open>
            <summary>{T.keyTitle}</summary>
            <ul>
              {T.key.map((k, i) => (
                <li key={i}>{k}</li>
              ))}
            </ul>
          </details>
          <table className="bpa-table docu-fields">
            <tbody>
              <tr>
                <th>{T.fields.hour}</th>
                <td className="mono" data-field="hour">
                  {read.includes(MIC_FIELD_COL.hour) ? two(val(MIC_FIELD_COL.hour)) : '··'}:{read.includes(MIC_FIELD_COL.minute) ? two(val(MIC_FIELD_COL.minute)) : '··'}
                </td>
              </tr>
              <tr>
                <th>{T.fields.serial}</th>
                <td className="mono" data-field="serial">
                  {serialRead}
                </td>
              </tr>
            </tbody>
          </table>
          {allRead && !solved && (
            <button type="button" className="btn btn-primary btn-block" data-act="next" onClick={() => setStep(2)}>
              {T.next} →
            </button>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="bpa-pane">
          <h4 className="docu-h">{T.printers}</h4>
          <table className="bpa-table docu-printers">
            <thead>
              <tr>
                <th>{T.printerCols.serial}</th>
                <th>{T.printerCols.where}</th>
              </tr>
            </thead>
            <tbody>
              {task.printers.map((p) => (
                <tr key={p.serial} className={printer === p.serial ? 'picked' : ''}>
                  <td className="mono">
                    <button type="button" className="btn btn-ghost btn-sm" data-printer={p.serial} aria-pressed={printer === p.serial} onClick={() => choose(p.serial)}>
                      {p.serial.replace(/(\d\d)(?=\d)/g, '$1 ')}
                    </button>
                  </td>
                  <td>{p.label}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {printer && !solved && (
            <button type="button" className="btn btn-primary btn-block" data-act="next" onClick={() => setStep(3)}>
              {T.next} →
            </button>
          )}
        </div>
      )}

      {step === 3 && unlocked[3] && (
        <div className="bpa-pane">
          <Question q={task.question} name="print" options={task.options} value={pick} disabled={solved} onPick={setPick} />
          {!solved && (
            <button className="btn btn-primary btn-block" data-act="check" disabled={busy || !pick} onClick={() => pick && send(pick)}>
              ✍️ {s.bpa.submit}
            </button>
          )}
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

export function TypewriterExam({ task, solved, onSubmit }: { task: TypewriterTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f } = useT();
  const T = s.docu;
  const used = task.machines.find((m) => m.id === task.used)!;
  const text = task.doc.lines.join('\n');
  const lower = text.toLowerCase();
  const odd = used.defects.filter((d) => lower.includes(d.ch));
  const [step, setStep] = useDraft<number>('step', solved ? 2 : 0, !solved);
  const [found, setFound] = useDraft<string[]>('found', solved ? odd.map((d) => d.ch) : [], !solved);
  const [pick, setPick] = useDraft<string | null>('pick', solved ? task.answer : null, !solved);
  const { busy, shake, send } = useSubmit(onSubmit);
  const all = odd.every((d) => found.includes(d.ch));
  const unlocked = [true, all, all];

  const tap = (ch: string) => {
    if (solved) return;
    const c = ch.toLowerCase();
    if (!defectOf(used.defects, c)) return bad(T.typeWrong);
    if (found.includes(c)) return;
    good();
    setFound([...found, c]);
  };

  return (
    <div className={`bpa docu ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <Steps labels={T.typeSteps} step={step} unlocked={unlocked} onGo={setStep} />

      {step === 0 && (
        <div className="bpa-pane">
          <p className="muted small">{T.typeHelp}</p>
          <article className="docu-paper docu-letter" data-letter>
            <h4>{task.doc.title}</h4>
            <Typed text={text} defects={used.defects} found={found} onTap={tap} />
          </article>
          <p className="muted small" data-found={found.length}>
            {f(T.typeFound, { n: found.length, m: odd.length })}
            {found.length > 0 && ` · ${found.map((c) => `«${c}» ${T.defects[defectOf(used.defects, c)!]}`).join(', ')}`}
          </p>
          {all && !solved && (
            <button type="button" className="btn btn-primary btn-block" data-act="next" onClick={() => setStep(1)}>
              {T.next} →
            </button>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="bpa-pane">
          <p className="muted small">{T.sampleHelp}</p>
          <ul className="docu-samples">
            {task.machines.map((m) => (
              <li key={m.id} data-machine={m.id}>
                <b>{m.label}</b>
                <Typed text={task.sample} defects={m.defects} />
              </li>
            ))}
          </ul>
          {!solved && (
            <button type="button" className="btn btn-primary btn-block" data-act="next" onClick={() => setStep(2)}>
              {T.next} →
            </button>
          )}
        </div>
      )}

      {step === 2 && unlocked[2] && (
        <div className="bpa-pane">
          <Question q={task.question} name="machine" options={task.options} value={pick} disabled={solved} onPick={setPick} />
          {!solved && (
            <button className="btn btn-primary btn-block" data-act="check" disabled={busy || !pick} onClick={() => pick && send(pick)}>
              ✍️ {s.bpa.submit}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
