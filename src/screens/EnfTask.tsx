// Zumbido de la red (fase 27), paso a paso como en el análisis de audio del analista:
//  1. Zumbido: la red zumba en la grabación a 50 Hz (Europa) o 60 Hz (América). En automático la app lo lee; en manual
//     lo dice quien juega.
//  2. Enganche: la curva de frecuencia de la grabación se desliza por el registro de la operadora hasta que encaja
//     (desajuste 0). En automático la app la engancha; en manual se desliza con − y +.
//  3. Momento: la curva engancha en un solo minuto; ese es el inicio de la grabación, y su hora es la de verdad.
import { useMemo } from 'react';
import { DEV_MAX, REC, enfError, maxOffset } from '../game/enf';
import type { EnfSpec, EnfTask } from '../game/types';
import { useT } from '../i18n';
import { useDraft } from '../lib/draft';
import { feedback, toast } from '../ui/Kit';
import { Steps, useSubmit } from './BallisticsTask';
import { Question } from './BloodTask';

const good = () => feedback('success', 15);
const bad = (msg: string) => (feedback('error', [60, 30, 60]), toast(msg, 'bad'));

export function EnfLab({ task, solved, onSubmit }: { task: EnfTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f } = useT();
  const T = s.enf;
  const d = task.enf;
  const manual = d.calc === 'manual' && !solved;
  const gridIdx = d.base === 50 ? 0 : 1;

  const [step, setStep] = useDraft<number>('estep', 0, !solved);
  const [hum, setHum] = useDraft<number | null>('hum', manual ? null : d.base, !solved);
  const [off, setOff] = useDraft<number>('off', manual ? 0 : d.truth, !solved);
  const [pick, setPick] = useDraft<string | null>('pick', solved ? task.answer : null, !solved);
  const { busy, shake, send } = useSubmit(onSubmit);

  const humOk = hum === d.base;
  const mismatch = useMemo(() => enfError(d.log, d.rec, off), [d, off]);
  const fit = mismatch === 0; // off === truth: la curva encaja justo ahí.
  const unlocked = [true, humOk, humOk && fit];

  const pickHum = (b: number) => (b === d.base ? (good(), setHum(b)) : bad(T.badHum));
  const move = (o: number) => {
    const n = Math.max(0, Math.min(maxOffset(), o));
    setOff(n);
    if (n === d.truth) good();
  };

  const showRec = step >= 1 || solved;
  const showMarks = step >= 2 || solved;

  return (
    <div className={`bpa enf ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <Steps labels={T.steps} step={step} unlocked={unlocked} onGo={setStep} />

      <div className="tech-view">
        <GridChart d={d} off={off} fit={fit} showRec={showRec} showMarks={showMarks} marks={task.options} startLabel={T.startLabel} label={T.chart} />
      </div>

      {step === 0 && (
        <div className="bpa-pane">
          <h4>{T.humTitle}</h4>
          <p className="muted small">{T.humHelp}</p>
          {manual ? (
            <Question
              q={T.humQ}
              options={[
                { id: '50', label: '50 Hz' },
                { id: '60', label: '60 Hz' },
              ]}
              value={hum === null ? null : String(hum)}
              disabled={solved || humOk}
              name="hum"
              onPick={(v) => pickHum(Number(v))}
            />
          ) : (
            <p className="bpa-origin" data-hum={d.base}>
              🔊 {f(T.humIs, { n: d.base, g: T.grids[gridIdx] })}
            </p>
          )}
          {humOk && (
            <>
              {manual && (
                <p className="bpa-origin" data-hum={d.base}>
                  🔊 {f(T.humIs, { n: d.base, g: T.grids[gridIdx] })}
                </p>
              )}
              <button className="btn btn-primary btn-block" data-act="enf-next" onClick={() => setStep(1)}>
                {T.next} →
              </button>
            </>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="bpa-pane">
          <h4>{T.lockTitle}</h4>
          <p className="muted small">{T.lockHelp}</p>
          {manual ? (
            <>
              <div className="enf-slider">
                <button className="btn btn-ghost enf-nudge" data-act="off-dec" aria-label="−" disabled={off <= 0} onClick={() => move(off - 1)}>
                  −
                </button>
                <span className="enf-off" data-off={off}>
                  {T.min} {off}
                </span>
                <button className="btn btn-ghost enf-nudge" data-act="off-inc" aria-label="+" disabled={off >= maxOffset()} onClick={() => move(off + 1)}>
                  +
                </button>
              </div>
              <p className={`bpa-origin ${fit ? 'enf-fit' : ''}`} data-fit={fit ? 1 : 0}>
                {fit ? `✓ ${T.fits}` : `〰️ ${f(T.mismatch, { n: mismatch })}`}
              </p>
            </>
          ) : (
            <p className="bpa-origin" data-fit={1} data-off={off}>
              ✓ {f(T.offIs, { n: off })}
            </p>
          )}
          {fit && (
            <button className="btn btn-primary btn-block" data-act="enf-next" onClick={() => setStep(2)}>
              {T.next} →
            </button>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="bpa-pane">
          <h4>{T.momentTitle}</h4>
          <p className="muted small">{T.momentHelp}</p>
          <Question q={task.question} options={task.options} value={pick} disabled={solved} name="moment" onPick={setPick} />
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

// ================================================================ Gráfico

const PADX = 5;
const TOP = 6;
const PLOT = 40;
const MID = (TOP + PLOT) / 2;
const AMP = (PLOT - TOP) / 2 - 2;

/** Registro de la operadora (línea de frecuencia minuto a minuto), la curva de la grabación enganchada y los momentos
 *  marcados en el eje del tiempo. */
export function GridChart({
  d,
  off,
  fit,
  showRec,
  showMarks,
  marks,
  startLabel,
  label,
}: {
  d: EnfSpec;
  off: number;
  fit: boolean;
  showRec: boolean;
  showMarks: boolean;
  marks: { id: string; label: string }[];
  startLabel: string;
  label: string;
}) {
  const n = d.log.length;
  const x = (i: number) => PADX + (i / (n - 1)) * (100 - 2 * PADX);
  const y = (v: number) => MID - (v / DEV_MAX) * AMP;
  const logPts = d.log.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  const recPts = d.rec.map((v, i) => `${x(off + i)},${y(v)}`).join(' ');
  const winX = x(off);
  const winW = x(off + REC - 1) - winX;
  const markOff = (id: string) => d.marks.find((m) => m.id === id)?.off ?? 0;
  // Rótulos de los momentos sin pisarse: el de la hora buena se queda en su minuto y los demás se apartan a lo ancho
  // (la rayita sigue saliendo de su minuto).
  const labelX = new Map<string, number>();
  {
    const GAP_X = 12;
    const pts = marks.map((m) => ({ id: m.id, x: x(markOff(m.id)) })).sort((a, b) => a.x - b.x);
    const k = Math.max(0, pts.findIndex((p) => p.id === d.answer));
    for (let i = k + 1; i < pts.length; i++) pts[i].x = Math.max(pts[i].x, pts[i - 1].x + GAP_X);
    for (let i = k - 1; i >= 0; i--) pts[i].x = Math.min(pts[i].x, pts[i + 1].x - GAP_X);
    pts.forEach((p) => labelX.set(p.id, Math.max(4, Math.min(96, p.x))));
  }

  return (
    <svg className="enf-chart" viewBox="0 0 100 56" role="img" aria-label={label}>
      <defs>
        <filter id="enf-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.05 0" />
        </filter>
      </defs>
      <rect x={0} y={0} width={100} height={56} className="enf-bg" />
      {/* Pauta fina del papel de registro */}
      <g className="enf-rule" aria-hidden="true">
        {Array.from({ length: 19 }, (_, i) => PADX + i * 5).map((gx) => (
          <line key={`rv${gx}`} x1={gx} y1={TOP} x2={gx} y2={PLOT} />
        ))}
        {Array.from({ length: 11 }, (_, i) => TOP + (i * (PLOT - TOP)) / 10).map((gy, i) => (
          <line key={`rh${i}`} x1={PADX} y1={gy} x2={100 - PADX} y2={gy} />
        ))}
      </g>
      {/* Grano del papel */}
      <rect x={0} y={0} width={100} height={56} filter="url(#enf-grain)" pointerEvents="none" />
      {/* Líneas mayores y línea del cero (la frecuencia nominal) */}
      {[-0.6, 0, 0.6].map((frac) => (
        <line key={frac} className={frac === 0 ? 'enf-zero' : 'enf-grid'} x1={PADX} y1={MID - frac * AMP} x2={100 - PADX} y2={MID - frac * AMP} />
      ))}
      <text className="enf-hz" x={PADX} y={TOP - 1.2}>
        {d.base}{','}000 Hz
      </text>
      {/* Ventana de la grabación */}
      {showRec && <rect className={`enf-win ${fit ? 'fit' : ''}`} x={winX} y={TOP} width={winW} height={PLOT - TOP} />}
      {/* Registro de la operadora */}
      <polyline className="enf-log" points={logPts} fill="none" />
      {/* Curva de la grabación enganchada */}
      {showRec && <polyline className={`enf-rec ${fit ? 'fit' : 'off'}`} points={recPts} fill="none" />}
      {/* Momentos marcados en el eje del tiempo */}
      {showMarks &&
        marks.map((m) => {
          const mo = markOff(m.id);
          const real = m.id === d.answer;
          return (
            <g key={m.id} className={`enf-mark ${real ? 'real' : ''}`} data-mark={m.id}>
              <polyline points={`${x(mo)},${PLOT} ${x(mo)},${PLOT + 2} ${labelX.get(m.id) ?? x(mo)},${PLOT + 4}`} fill="none" />
              <text x={labelX.get(m.id) ?? x(mo)} y={PLOT + 7.5} textAnchor="middle">
                {m.label}
              </text>
            </g>
          );
        })}
      {/* Marca del inicio de la grabación (borde izquierdo de la ventana) */}
      {showMarks && (
        <g className="enf-start">
          <line x1={winX} y1={TOP} x2={winX} y2={PLOT + 3} />
          <text x={winX} y={PLOT + 11} textAnchor="middle">
            ▲ {startLabel}
          </text>
        </g>
      )}
    </svg>
  );
}
