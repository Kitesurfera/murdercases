// Toxicología (fase 24), paso a paso como en el laboratorio:
//  1. Cromatograma: cada pico con su tiempo de retención y su área; con la tabla de referencia y la ficha médica de la
//     víctima se busca la sustancia que no cuadra (hay otras que salen casi a la vez).
//  2. Recta de calibrado: el área del pico entre la del patrón interno da un cociente; la recta lo pasa a mg/L.
//  3. Umbrales: ¿dosis terapéutica, tóxica o letal?
//  4. Semivida: desde la dosis inicial, mitad a mitad hasta lo medido; cuántas semividas antes de morir se la dieron.
//     En modo automático la app nombra los picos, hace las cuentas y enseña la escalera de mitades; en manual el
//     jugador lee los tiempos, calcula el cociente y la concentración y cuenta las semividas.
import { useMemo } from 'react';
import { IS_RT, LOOKALIKE, SUBSTANCES, areaRatio, concentration, halvings, levelOf } from '../game/tox';
import { TOX_TEXT, durText } from '../game/toxText';
import type { ToxLevel, ToxSpec, ToxSubstance, ToxTask } from '../game/types';
import { useT } from '../i18n';
import { useDraft } from '../lib/draft';
import { feedback, toast } from '../ui/Kit';
import { Steps, useSubmit } from './BallisticsTask';
import { NumInput, Question } from './BloodTask';

const LEVELS: ToxLevel[] = ['therapeutic', 'toxic', 'lethal'];
const good = () => feedback('success', 15);
const bad = (msg: string) => (feedback('error', [60, 30, 60]), toast(msg, 'bad'));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const sig3 = (v: number) => Number(v.toPrecision(3));

export function ToxExam({ task, solved, onSubmit }: { task: ToxTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f, lang } = useT();
  const T = s.tox;
  const X = TOX_TEXT[lang];
  const d = task.tox;
  const manual = d.calc === 'manual' && !solved;
  const ratio = useMemo(() => areaRatio(d), [d]);
  const conc = useMemo(() => concentration(d), [d]);
  const k = useMemo(() => halvings(d), [d]);
  const level = levelOf(d.target, conc);
  const half = SUBSTANCES[d.target].half!;
  const name = (x: ToxSubstance) => X.names[x];
  const targetPeak = d.peaks.find((p) => p.sub === d.target)!;
  const isPeak = d.peaks.find((p) => p.sub === 'is')!;

  const [step, setStep] = useDraft<number>('step', 0, !solved);
  const [peak, setPeak] = useDraft<number | null>('peak', null, !solved);
  const [odd, setOdd] = useDraft<ToxSubstance | null>('odd', solved ? d.target : null, !solved);
  const [ratioIn, setRatioIn] = useDraft<number | undefined>('ratio', manual ? undefined : ratio, !solved);
  const [concIn, setConcIn] = useDraft<number | undefined>('conc', manual ? undefined : conc, !solved);
  const [lvl, setLvl] = useDraft<ToxLevel | null>('level', solved ? level : null, !solved);
  const [kIn, setKIn] = useDraft<number | undefined>('k', manual ? undefined : k, !solved);
  const [pick, setPick] = useDraft<string | null>('pick', solved ? task.answer : null, !solved);
  const { busy, shake, send } = useSubmit(onSubmit);

  const oddOk = odd === d.target;
  const calibOk = ratioIn !== undefined && concIn !== undefined;
  const levelOk = lvl === level;
  const unlocked = [true, oddOk, oddOk && calibOk, oddOk && calibOk && levelOk];
  const nf = (v: number, max = 3) => v.toLocaleString(lang, { maximumFractionDigits: max });
  const rt = (v: number) => v.toLocaleString(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const area = (v: number) => v.toLocaleString(lang);

  const pickOdd = (x: string) => {
    const sub = x as ToxSubstance;
    if (sub === d.target) return good(), setOdd(sub);
    if (LOOKALIKE[d.target] === sub || Math.abs(SUBSTANCES[sub].rt - targetPeak.rt) < 0.2) return bad(T.wrongClose);
    if (d.usual.includes(sub)) return bad(T.wrongUsual);
    bad(T.wrongNone);
  };
  const pickLevel = (x: string) => (x === level ? (good(), setLvl(level)) : bad(T.badLevel));
  // En manual se elige entre toda la tabla; en automático, entre los picos que la app ya ha nombrado.
  const oddOptions = (manual ? [...d.library].sort((a, b) => name(a).localeCompare(name(b), lang)) : d.peaks.filter((p) => p.sub !== 'is').map((p) => p.sub as ToxSubstance)).map(
    (x) => ({ id: x, label: cap(name(x)) }),
  );
  const ladder = Array.from({ length: k + 3 }, (_, i) => ({ i, before: i * half * 60, c: sig3(d.c0 / 2 ** i) }));
  const thresholds = d.library.filter((x) => SUBSTANCES[x].half).sort((a, b) => name(a).localeCompare(name(b), lang));
  const sel = peak !== null ? d.peaks[peak] : null;
  const peakName = (i: number) => {
    const p = d.peaks[i];
    if (p.sub === 'is') return `${i + 1} · ${T.isShort}`;
    return manual ? f(T.peak, { n: i + 1 }) : `${i + 1} · ${cap(name(p.sub))}`;
  };

  return (
    <div className={`bpa tox ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <Steps labels={T.steps} step={step} unlocked={unlocked} onGo={setStep} />

      {step === 0 && (
        <div className="bpa-pane">
          <h4>{T.chart}</h4>
          <div className="tech-view">
            <Chromatogram d={d} selected={peak} label={T.chart} isShort={T.isShort} />
          </div>
          <p className="muted small">{manual ? T.peakHelp : T.autoPeaks}</p>
          <div className="bpa-chips tox-peaks" role="group" aria-label={T.chart}>
            {d.peaks.map((_p, i) => (
              <button
                key={i}
                type="button"
                className={`chip ${peak === i ? 'active' : ''}`}
                aria-pressed={peak === i}
                data-peak={i}
                onClick={() => (feedback('tap', 8), setPeak(i))}
              >
                {peakName(i)}
              </button>
            ))}
          </div>
          {sel && (
            <p className="bpa-origin" data-readout data-rt={sel.rt} data-area={sel.area}>
              📈 {peakName(peak!)}: {f(T.readout, { t: rt(sel.rt), a: area(sel.area) })}
            </p>
          )}
          <div className="tox-two">
            <div className="ins-temps-wrap" tabIndex={0} role="region" aria-label={T.library}>
              <table className="bpa-table tox-lib">
                <caption>{T.library}</caption>
                <thead>
                  <tr>
                    <th>{T.subCol}</th>
                    <th>{T.rtCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {[...d.library, 'is' as const]
                    .sort((a, b) => (a === 'is' ? IS_RT : SUBSTANCES[a].rt) - (b === 'is' ? IS_RT : SUBSTANCES[b].rt))
                    .map((x) => (
                      <tr key={x} data-lib={x}>
                        <th>{x === 'is' ? `${T.isLabel} (${T.isShort})` : cap(name(x))}</th>
                        <td>{rt(x === 'is' ? IS_RT : SUBSTANCES[x].rt)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            <div className="tox-record">
              <h4>{T.record}</h4>
              <ul>
                {d.usual.map((u) => (
                  <li key={u} data-usual={u}>
                    {X.record[u as keyof typeof X.record]}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <Question q={T.oddQ} options={oddOptions} value={odd} disabled={solved || oddOk} name="odd" onPick={pickOdd} />
          {oddOk && (
            <>
              <p className="bpa-origin" data-odd={d.target}>
                🧪 {f(T.oddIs, { sub: cap(name(d.target)) })}
              </p>
              <button className="btn btn-primary btn-block" data-act="bpa-next" onClick={() => setStep(1)}>
                {T.next} →
              </button>
            </>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="bpa-pane">
          <p className="bpa-origin" data-areas>
            📈 {f(T.areas, { sub: cap(name(d.target)), a: area(targetPeak.area), b: area(isPeak.area) })}
          </p>
          <div className="tox-two">
            <table className="bpa-table tox-calib">
              <thead>
                <tr>
                  <th>{T.stdCol}</th>
                  <th>{T.ratioCol}</th>
                </tr>
              </thead>
              <tbody>
                {d.calib.x.map((x) => (
                  <tr key={x}>
                    <th>{nf(x)}</th>
                    <td>{nf(Math.round((d.calib.m * x + d.calib.b) * 1000) / 1000)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <CalibPlot d={d} ratio={ratioIn} conc={concIn} label={T.steps[1]} />
          </div>
          <p className="muted small" data-line>
            {f(T.line, { m: nf(d.calib.m, 4), b: nf(d.calib.b) })}
          </p>
          <p className="bpa-origin">
            ➗ {T.ratioQ}:{' '}
            <NumInput
              id="ratio"
              label={T.ratioQ}
              unit=""
              value={ratioIn}
              check={(v) => Math.abs(v - ratio) <= 0.006}
              bad={T.badRatio}
              okLabel="OK"
              format={(v) => nf(v)}
              onOk={() => setRatioIn(ratio)}
            />
          </p>
          {ratioIn !== undefined && (
            <p className="bpa-origin">
              💉 {T.concQ}:{' '}
              <NumInput
                id="conc"
                label={T.concQ}
                unit="mg/L"
                value={concIn}
                check={(v) => Math.abs(v - conc) <= Math.max(conc * 0.04, 0.002)}
                bad={T.badConc}
                okLabel="OK"
                format={(v) => nf(v)}
                onOk={() => setConcIn(conc)}
              />
            </p>
          )}
          {calibOk && (
            <>
              <p className="bpa-origin" data-conc={conc}>
                {f(T.measured, { c: nf(conc), sub: name(d.target) })}
              </p>
              <button className="btn btn-primary btn-block" data-act="bpa-next" onClick={() => setStep(2)}>
                {T.next} →
              </button>
            </>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="bpa-pane">
          <p className="bpa-origin">💉 {f(T.measured, { c: nf(conc), sub: name(d.target) })}</p>
          <p className="muted small">{T.thrHelp}</p>
          <div className="ins-temps-wrap" tabIndex={0} role="region" aria-label={T.steps[2]}>
            <table className="bpa-table tox-thr">
              <thead>
                <tr>
                  <th>{T.subCol}</th>
                  <th>{T.halfCol}</th>
                  <th>{T.toxicCol}</th>
                  <th>{T.lethalCol}</th>
                </tr>
              </thead>
              <tbody>
                {thresholds.map((x) => (
                  <tr key={x} data-thr={x} className={solved && x === d.target ? 'mark' : ''}>
                    <th>{cap(name(x))}</th>
                    <td>{nf(SUBSTANCES[x].half!)} h</td>
                    <td>{nf(SUBSTANCES[x].toxic!)}</td>
                    <td>{nf(SUBSTANCES[x].lethal!)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Question q={T.levelQ} options={LEVELS.map((l) => ({ id: l, label: T.levels[l] }))} value={lvl} disabled={solved || levelOk} name="level" onPick={pickLevel} />
          {levelOk && (
            <button className="btn btn-primary btn-block" data-act="bpa-next" data-level={level} onClick={() => setStep(3)}>
              {T.next} →
            </button>
          )}
        </div>
      )}

      {step === 3 && (
        <div className="bpa-pane">
          <p className="dtod-scene">{task.dose}</p>
          <p className="bpa-origin" data-c0={d.c0}>
            🥃 {f(T.c0, { c: nf(d.c0) })}
          </p>
          <p className="bpa-origin">💉 {f(T.measured, { c: nf(conc), sub: name(d.target) })}</p>
          <p className="bpa-origin" data-half={half}>
            ⏳ {f(T.halfIs, { sub: name(d.target), h: nf(half) })}
          </p>
          <p className="muted small">{T.ladderHelp}</p>
          {manual && (
            <p className="bpa-origin">
              ½ {T.halvingsQ}:{' '}
              <NumInput id="halvings" label={T.halvingsQ} unit="" value={kIn} check={(v) => v === k} bad={T.badHalvings} okLabel="OK" format={(v) => nf(v)} onOk={setKIn} />
            </p>
          )}
          {!manual && (
            <table className="bpa-table tox-ladder">
              <thead>
                <tr>
                  <th>{T.beforeCol}</th>
                  <th>{T.concCol}</th>
                </tr>
              </thead>
              <tbody>
                {ladder.map((r) => (
                  <tr key={r.i} data-ladder={r.i} className={solved && r.i === k ? 'mark' : ''}>
                    <th>{r.i === 0 ? '—' : durText(r.before)}</th>
                    <td>{nf(r.c)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {kIn !== undefined && (
            <>
              <Question q={task.question} options={task.options} value={pick} disabled={solved} name="when" onPick={setPick} />
              {!solved && (
                <button className="btn btn-primary btn-block" data-act="check" disabled={busy || !pick} onClick={() => pick && send(pick)}>
                  ✍️ {s.bpa.submit}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ================================================================ Dibujos

const X0 = 2.5;
const X1 = 9.2;

/** El cromatograma: picos gaussianos sobre una línea base con algo de ruido (determinista). */
export function Chromatogram({ d, selected, label, isShort }: { d: ToxSpec; selected: number | null; label: string; isShort: string }) {
  const W = 360;
  const H = 170;
  const L = 14;
  const R = 10;
  const top = 26;
  const base = H - 26;
  const X = (t: number) => L + ((t - X0) / (X1 - X0)) * (W - L - R);
  const max = Math.max(...d.peaks.map((p) => p.area));
  const hOf = (a: number) => (a / max) * (base - top);
  const sigma = 0.045;
  const path = useMemo(() => {
    const pts: string[] = [];
    for (let t = X0; t <= X1 + 1e-9; t += 0.01) {
      let y = Math.sin(t * 23 + d.seed) * 0.6 + Math.sin(t * 57 + d.seed * 3) * 0.4;
      for (const p of d.peaks) y += hOf(p.area) * Math.exp(-((t - p.rt) ** 2) / (2 * sigma * sigma));
      pts.push(`${X(t).toFixed(1)},${(base - 2 - y).toFixed(1)}`);
    }
    return `M${pts.join(' L')}`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d]);
  return (
    <svg className="tox-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <g className="tox-grid" aria-hidden="true">
        {[3, 4, 5, 6, 7, 8, 9].map((t) => (
          <line key={`v${t}`} x1={X(t)} y1={top - 10} x2={X(t)} y2={base} />
        ))}
        {[0.25, 0.5, 0.75, 1].map((fr, i) => (
          <line key={`h${i}`} x1={L} y1={base - (base - top) * fr} x2={W - R} y2={base - (base - top) * fr} />
        ))}
      </g>
      <line x1={L} y1={base} x2={W - R} y2={base} className="tox-axis" />
      {[3, 4, 5, 6, 7, 8, 9].map((t) => (
        <g key={t}>
          <line x1={X(t)} y1={base} x2={X(t)} y2={base + 4} className="tox-axis" />
          <text x={X(t)} y={base + 15} className="tox-tick">
            {t}
          </text>
        </g>
      ))}
      <text x={W - R} y={H - 2} className="tox-tick tox-unit">
        min
      </text>
      {selected !== null && <line x1={X(d.peaks[selected].rt)} y1={top - 12} x2={X(d.peaks[selected].rt)} y2={base} className="tox-sel" />}
      <path d={path} className="tox-trace" />
      {d.peaks.map((p, i) => (
        <text key={i} x={X(p.rt)} y={base - 2 - hOf(p.area) - 5} className={`tox-num ${selected === i ? 'on' : ''}`}>
          {p.sub === 'is' ? isShort : i + 1}
        </text>
      ))}
    </svg>
  );
}

/** La recta de calibrado con sus patrones y, cuando se sabe, el cociente de la muestra llevado a la recta. */
export function CalibPlot({ d, ratio, conc, label }: { d: ToxSpec; ratio?: number; conc?: number; label: string }) {
  const W = 200;
  const H = 150;
  const L = 12;
  const B = H - 14;
  const top = 10;
  const xmax = d.calib.x[d.calib.x.length - 1] * 1.08;
  const y = (c: number) => d.calib.m * c + d.calib.b;
  const ymax = y(xmax);
  const PX = (c: number) => L + (c / xmax) * (W - L - 6);
  const PY = (v: number) => B - (v / ymax) * (B - top);
  return (
    <svg className="tox-calibplot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <line x1={L} y1={B} x2={W - 4} y2={B} className="tox-axis" />
      <line x1={L} y1={B} x2={L} y2={top - 4} className="tox-axis" />
      <line x1={PX(0)} y1={PY(y(0))} x2={PX(xmax)} y2={PY(y(xmax))} className="tox-line" />
      {d.calib.x.map((x) => (
        <circle key={x} cx={PX(x)} cy={PY(y(x))} r={3.2} className="tox-std" />
      ))}
      {ratio !== undefined && conc !== undefined && (
        <g className="tox-read">
          <polyline points={`${L},${PY(ratio)} ${PX(conc)},${PY(ratio)} ${PX(conc)},${B}`} />
          <circle cx={PX(conc)} cy={PY(ratio)} r={4} />
        </g>
      )}
    </svg>
  );
}
