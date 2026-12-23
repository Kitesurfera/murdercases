// Marcas de herramienta (fase 34), como las compara el inspector:
//  1. Medir: el molde de silicona de la marca que dejó la herramienta al forzar. Se arrastra la boca móvil de la pinza
//     (calibre) hasta el otro borde de la marca y se anota la medida.
//  2. Marcas de prueba: con cada herramienta requisada se hace una marca en una placa de plomo (manteniendo pulsado,
//     como quien aprieta la punta) y se pone debajo del molde. Las mellas del filo dejan rayas: con la buena, todas caen
//     en su sitio.
// En automático la pinza se engancha al borde, la app tacha las herramientas de otra anchura y cuenta las rayas que
// casan; en manual se compara a ojo (y hay herramientas a un milímetro de la buena).
import { useEffect, useRef, useState, type KeyboardEvent as RKeyboardEvent, type MouseEvent as RMouseEvent, type PointerEvent as RPointerEvent } from 'react';
import { markTool, markWidth, nickMatch, widthOk } from '../game/toolmark';
import { TOOLMARK_TEXT } from '../game/toolmarkText';
import type { ToolKind, ToolRef, ToolmarkTask } from '../game/types';
import { useT } from '../i18n';
import { useDraft } from '../lib/draft';
import { buzz, feedback } from '../ui/Kit';
import { Steps, useSubmit } from './BallisticsTask';

const VW = 320;
/** Píxeles del SVG por milímetro. */
const SC = 12;
const X0 = 26;
const MAX_MM = 24;
const HOLD_MS = 700;
const fmt = (mm: number) => (Number.isInteger(mm) ? String(mm) : mm.toFixed(1));

export function ToolLab({ task, solved, onSubmit }: { task: ToolmarkTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f, lang } = useT();
  const T = s.tool;
  const X = TOOLMARK_TEXT[lang];
  const d = task.toolmark;
  const auto = d.calc === 'auto';
  const width = markWidth(d);
  const mark = markTool(d);
  const nameOf = (id: string) => task.options.find((o) => o.id === id)?.label ?? id;
  const [step, setStep] = useDraft<number>('tstep', solved ? 1 : 0, !solved);
  const [jaw, setJaw] = useDraft<number>('tjaw', solved ? width : 4, !solved);
  const [measured, setMeasured] = useDraft<boolean>('tmeasured', solved, !solved);
  const [toolId, setToolId] = useDraft<string>('ttool', solved ? d.match : '', !solved);
  const [made, setMade] = useDraft<string[]>('tmade', solved ? [d.match] : [], !solved);
  const [bad, setBad] = useState(false);
  const { busy, shake, send } = useSubmit(onSubmit);
  const tool = d.tools.find((t) => t.id === toolId);
  const otherWidth = (t: ToolRef) => auto && t.width !== width;

  // ---- Paso 1: la pinza ----
  const svg = useRef<SVGSVGElement>(null);
  const dragging = useRef<{ x: number; jaw: number; scale: number } | null>(null);
  const clampJaw = (mm: number) => Math.max(1, Math.min(MAX_MM, Math.round(mm * 2) / 2));
  const down = (e: RPointerEvent<SVGSVGElement>) => {
    const el = svg.current;
    if (!el) return;
    el.setPointerCapture?.(e.pointerId);
    dragging.current = { x: e.clientX, jaw, scale: VW / el.getBoundingClientRect().width };
    setBad(false);
  };
  const move = (e: RPointerEvent<SVGSVGElement>) => {
    const g = dragging.current;
    if (!g) return;
    const v = clampJaw(g.jaw + ((e.clientX - g.x) * g.scale) / SC);
    if (v !== jaw) {
      setJaw(v);
      buzz(3);
    }
  };
  const snap = (v: number) => {
    // En automático, la pinza se engancha al borde de la marca cuando está cerca.
    if (auto && Math.abs(v - width) <= 1.5 && v !== width) {
      setJaw(width);
      feedback('tap', 8);
    }
  };
  const up = () => {
    if (!dragging.current) return;
    dragging.current = null;
    snap(jaw);
  };
  const nudge = (n: number) => {
    const v = clampJaw(jaw + n);
    setJaw(v);
    setBad(false);
    feedback('tap', 6);
  };
  const onKey = (e: RKeyboardEvent) => {
    if (e.key === 'ArrowRight') nudge(0.5);
    else if (e.key === 'ArrowLeft') nudge(-0.5);
    else return;
    e.preventDefault();
  };
  const measure = () => {
    if (widthOk(d, jaw)) {
      setMeasured(true);
      setStep(1);
      feedback('clue', 14);
    } else {
      setBad(true);
      feedback('error', 20);
    }
  };

  // ---- Paso 2: la placa de plomo (mantener pulsado) ----
  const [holding, setHolding] = useState(false);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(holdTimer.current), []);
  const canMark = !!tool && !otherWidth(tool);
  const stamp = () => {
    if (!tool) return;
    setMade((m) => (m.includes(tool.id) ? m : [...m, tool.id]));
    setHolding(false);
    feedback('stamp', 16);
  };
  const holdStart = () => {
    if (!canMark || made.includes(toolId)) return;
    setHolding(true);
    clearTimeout(holdTimer.current);
    holdTimer.current = setTimeout(stamp, HOLD_MS);
  };
  const holdEnd = () => {
    clearTimeout(holdTimer.current);
    setHolding(false);
  };
  const onPlateClick = (e: RMouseEvent) => {
    // Con el teclado (o un lector de pantalla) no se puede mantener pulsado: marca a la primera.
    if (e.detail === 0 && canMark) stamp();
  };
  const hasMark = !!tool && made.includes(tool.id);
  const match = tool ? nickMatch(d, tool.id) : null;

  return (
    <div className={`bpa toolm ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <Steps labels={T.steps} step={step} unlocked={[true, measured]} onGo={setStep} />
      <div className="tech-view tool-view" data-step={step} data-jaw={jaw} data-tool={toolId} data-made={made.join(',')}>
        <p className="tool-cast-title">{X.cast[d.place]}</p>
        {step === 0 ? (
          <svg
            ref={svg}
            className="tool-svg"
            viewBox={`0 0 ${VW} 120`}
            data-x0={X0}
            data-scale={SC}
            data-vbw={VW}
            role="slider"
            tabIndex={0}
            aria-label={T.caliperHelp}
            aria-valuemin={1}
            aria-valuemax={MAX_MM}
            aria-valuenow={jaw}
            aria-valuetext={f(T.reading, { mm: fmt(jaw) })}
            data-act="tool-caliper"
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onKeyDown={onKey}
          >
            <Cast tool={mark} y={58} />
            <Caliper jaw={jaw} />
          </svg>
        ) : (
          <svg className="tool-svg" viewBox={`0 0 ${VW} 150`}>
            <Cast tool={mark} y={10} />
            {hasMark && tool ? <Lead tool={tool} y={84} /> : <rect x={X0 - 14} y={84} width={VW - 2 * (X0 - 14)} height={54} rx={4} className="tool-lead empty" />}
            {auto && hasMark && tool && tool.width === width && (
              <g className="tool-guides">
                {mark.nicks.map((n) => {
                  const x = X0 + (n / 100) * width * SC;
                  const ok = tool.nicks.some((m) => Math.abs(m - n) <= 3);
                  return <line key={n} x1={x} x2={x} y1={14} y2={134} className={ok ? 'ok' : 'miss'} />;
                })}
              </g>
            )}
          </svg>
        )}
      </div>

      {step === 0 ? (
        <>
          <div className="micro-controls">
            <button type="button" className="btn btn-ghost micro-roll" data-act="jaw-left" aria-label={T.jawLeft} onClick={() => nudge(-0.5)}>
              ◀
            </button>
            <span className="micro-readout tool-reading">{f(T.reading, { mm: fmt(jaw) })}</span>
            <button type="button" className="btn btn-ghost micro-roll" data-act="jaw-right" aria-label={T.jawRight} onClick={() => nudge(0.5)}>
              ▶
            </button>
          </div>
          <p className="muted small">{auto ? `${T.caliperHelp} ${T.caliperAuto}` : T.caliperHelp}</p>
          {bad && (
            <p className="bpa-warn" role="alert" data-bad-measure>
              {T.badMeasure}
            </p>
          )}
          <button className="btn btn-primary btn-block" data-act="tool-measure" onClick={measure}>
            📏 {T.measure}
          </button>
        </>
      ) : (
        <>
          <p className="muted small">
            {f(T.measured, { mm: fmt(width) })} {tool ? (auto ? '' : T.manualHelp) : T.chooseTool}
          </p>
          <p className="dna-refs-title">{T.toolsTitle}</p>
          <div className="tool-list">
            {d.tools.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`tool-card ${t.id === toolId ? 'on' : ''} ${otherWidth(t) ? 'off' : ''} ${made.includes(t.id) ? 'made' : ''}`}
                aria-pressed={t.id === toolId}
                data-tool={t.id}
                onClick={() => {
                  setToolId(t.id);
                  feedback('tap', 6);
                }}
              >
                <ToolIcon kind={t.tool} />
                <span className="tool-card-name">{f(T.toolOf, { tool: X.tools[t.tool], name: nameOf(t.id) })}</span>
                <span className="tool-card-w">{otherWidth(t) ? `✗ ${T.otherWidth}` : f(T.reading, { mm: fmt(t.width) })}</span>
              </button>
            ))}
          </div>
          {tool && !hasMark && (
            <button
              type="button"
              className={`tool-plate ${holding ? 'holding' : ''}`}
              data-act="tool-plate"
              disabled={!canMark}
              aria-label={T.holdKey}
              style={{ ['--hold' as string]: `${HOLD_MS}ms` }}
              onPointerDown={holdStart}
              onPointerUp={holdEnd}
              onPointerLeave={holdEnd}
              onPointerCancel={holdEnd}
              onClick={onPlateClick}
              onContextMenu={(e) => e.preventDefault()}
            >
              <span className="tool-plate-fill" aria-hidden="true" />
              <span className="tool-plate-label">{canMark ? `👇 ${T.hold}` : `✗ ${T.otherWidth}`}</span>
              <span className="tool-plate-sub">{T.plate}</span>
            </button>
          )}
          {hasMark && tool && (
            <p className="tool-result" data-hit={match?.hit} data-total={match?.total}>
              {f(T.made, { name: nameOf(tool.id) })}
              {auto && match && tool.width === width ? ` · ${match.hit === match.total ? `✓ ${T.allMatch}` : f(T.nicks, { hit: match.hit, total: match.total })}` : ''}
            </p>
          )}
          {!tool && <p className="muted small">{T.plateHelp}</p>}

          {solved ? (
            <p className="bpa-origin" data-match={d.match}>
              🪛 {f(T.matched, { name: nameOf(d.match) })}
            </p>
          ) : (
            hasMark &&
            tool && (
              <button className="btn btn-primary btn-block" data-act="tool-pick" data-pick={tool.id} disabled={busy} onClick={() => send(tool.id)}>
                🪛 {f(T.pick, { name: nameOf(tool.id) })}
              </button>
            )
          )}
        </>
      )}
    </div>
  );
}

/** El molde de silicona con la marca: la anchura de la punta y una raya por cada mella del filo. */
export function Cast({ tool, y }: { tool: ToolRef; y: number }) {
  const w = tool.width * SC;
  return (
    <g className="tool-cast" data-cast-w={tool.width}>
      <rect x={X0 - 14} y={y} width={VW - 2 * (X0 - 14)} height={56} rx={6} className="tool-rubber" />
      <rect x={X0} y={y + 10} width={w} height={36} rx={1.5} className="tool-imp" />
      <Ridges tool={tool} y={y + 10} h={36} />
    </g>
  );
}

/** La marca de prueba en la placa de plomo, a la misma escala y alineada por la izquierda con la del molde. */
export function Lead({ tool, y }: { tool: ToolRef; y: number }) {
  const w = tool.width * SC;
  return (
    <g className="tool-test" data-test-w={tool.width}>
      <rect x={X0 - 14} y={y} width={VW - 2 * (X0 - 14)} height={54} rx={4} className="tool-lead" />
      <rect x={X0} y={y + 9} width={w} height={36} rx={1.5} className="tool-imp lead" />
      <Ridges tool={tool} y={y + 9} h={36} />
    </g>
  );
}

function Ridges({ tool, y, h }: { tool: ToolRef; y: number; h: number }) {
  const w = tool.width * SC;
  return (
    <>
      {tool.nicks.map((n) => (
        <line key={n} x1={X0 + (n / 100) * w} x2={X0 + (n / 100) * w} y1={y + 2} y2={y + h - 2} className="tool-ridge" data-nick={n} />
      ))}
    </>
  );
}

/** La pinza: regla con milímetros, boca fija en el borde izquierdo de la marca y boca móvil con su asa. */
function Caliper({ jaw }: { jaw: number }) {
  const xj = X0 + jaw * SC;
  const ticks = Array.from({ length: MAX_MM + 1 }, (_, i) => i);
  return (
    <g className="tool-caliper">
      <rect x={X0 - 8} y={10} width={MAX_MM * SC + 16} height={16} rx={2} className="tool-beam" />
      {ticks.map((i) => (
        <line key={i} x1={X0 + i * SC} x2={X0 + i * SC} y1={10} y2={i % 5 === 0 ? 20 : 15} className="tool-tick" />
      ))}
      {ticks
        .filter((i) => i % 5 === 0)
        .map((i) => (
          <text key={i} x={X0 + i * SC + 2} y={24} className="tool-tick-n">
            {i}
          </text>
        ))}
      <path d={`M${X0 - 6} 26 L${X0} 26 L${X0} 74 L${X0 - 6} 66 Z`} className="tool-jaw" />
      <g className="tool-jaw-move" data-jaw-x={xj}>
        <rect x={xj - 9} y={4} width={18} height={28} rx={3} className="tool-slider" />
        <path d={`M${xj} 26 L${xj + 6} 26 L${xj + 6} 66 L${xj} 74 Z`} className="tool-jaw" />
        <line x1={xj} x2={xj} y1={26} y2={112} className="tool-jaw-line" />
      </g>
    </g>
  );
}

/** Silueta de cada herramienta. */
function ToolIcon({ kind }: { kind: ToolKind }) {
  return (
    <svg className="tool-icon" viewBox="0 0 48 16" aria-hidden="true">
      {kind === 'screwdriver' && (
        <>
          <rect x={1} y={4} width={16} height={8} rx={3} className="ti-handle" />
          <rect x={17} y={7} width={24} height={2} className="ti-steel" />
          <path d="M41 6 L47 7 L47 9 L41 10 Z" className="ti-steel" />
        </>
      )}
      {kind === 'chisel' && (
        <>
          <rect x={1} y={4} width={15} height={8} rx={3} className="ti-handle" />
          <path d="M16 6 L30 5 L46 4 L46 12 L30 11 L16 10 Z" className="ti-steel" />
        </>
      )}
      {kind === 'crowbar' && <path d="M2 11 Q2 4 7 4 L9 4 L9 6 L7 6 Q5 6 5 10 L44 10 L47 12 L44 13 L5 13 Q2 13 2 11 Z" className="ti-bar" />}
    </svg>
  );
}
