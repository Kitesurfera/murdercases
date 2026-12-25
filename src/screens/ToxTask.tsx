// Toxicología (fase 24), paso a paso como en el laboratorio:
//  1. Cromatograma: se toca cada pico en la pantalla del aparato y se lee a qué minuto sale. Con la ficha médica de la
//     víctima y los frascos de referencia se busca la sustancia que no cuadra (hay otras que salen casi a la vez): al
//     probar un frasco, su pico aparece en la pantalla, y se ve si cae encima o al lado.
//  2. Recta de calibrado: la raya es lo que mide la muestra; el cursor se mueve hasta que la recta la toca y ahí se leen
//     los mg/L.
//  3. Umbrales: en la regleta de esa sustancia, ¿dosis terapéutica, tóxica o letal?
//  4. Semivida: el tubo se vacía a la mitad con cada una; cuando el nivel baja hasta lo medido, se sabe cuánto antes de
//     morir se la dieron. En modo automático la app nombra los picos, lee la recta y deja el tubo en su sitio.
import { useId, useMemo, useState } from 'react';
import { LOOKALIKE, SUBSTANCES, areaRatio, concentration, halvings, levelOf } from '../game/tox';
import { TOX_TEXT, durText } from '../game/toxText';
import type { ToxLevel, ToxSpec, ToxSubstance, ToxTask } from '../game/types';
import { useT } from '../i18n';
import { LAB } from '../i18n/lab';
import { useDraft } from '../lib/draft';
import { feedback, toast } from '../ui/Kit';
import { Steps, useSubmit } from './BallisticsTask';
import { Question } from './BloodTask';

const LEVELS: ToxLevel[] = ['therapeutic', 'toxic', 'lethal'];
const good = () => feedback('success', 15);
const bad = (msg: string) => (feedback('error', [60, 30, 60]), toast(msg, 'bad'));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const sig3 = (v: number) => Number(v.toPrecision(3));

export function ToxExam({ task, solved, onSubmit }: { task: ToxTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f, lang } = useT();
  const T = s.tox;
  const L = LAB[lang].tox;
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

  const [step, setStep] = useDraft<number>('step', 0, !solved);
  const [peak, setPeak] = useDraft<number | null>('peak', null, !solved);
  const [odd, setOdd] = useDraft<ToxSubstance | null>('odd', solved ? d.target : null, !solved);
  const [ghost, setGhost] = useState<ToxSubstance | null>(null);
  const [cur, setCur] = useDraft<number>('cur', 0, !solved);
  const [concIn, setConcIn] = useDraft<number | undefined>('conc', manual ? undefined : conc, !solved);
  const [lvl, setLvl] = useDraft<ToxLevel | null>('level', solved ? level : null, !solved);
  const [kIn, setKIn] = useDraft<number | undefined>('k', manual ? undefined : k, !solved);
  const [down, setDown] = useDraft<number>('down', manual ? 0 : k, !solved);
  const [pick, setPick] = useDraft<string | null>('pick', solved ? task.answer : null, !solved);
  const { busy, shake, send } = useSubmit(onSubmit);

  const oddOk = odd === d.target;
  const xmax = calibMax(d);
  const calibOk = concIn !== undefined;
  const levelOk = lvl === level;
  const unlocked = [true, oddOk, oddOk && calibOk, oddOk && calibOk && levelOk];
  const nf = (v: number, max = 3) => v.toLocaleString(lang, { maximumFractionDigits: max });
  const rt = (v: number) => v.toLocaleString(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const halve = (n: 1 | -1) => {
    const x = down + n;
    setDown(x);
    if (x === k) (good(), setKIn(k));
    else feedback('tap', 10);
  };

  const pickOdd = (x: string) => {
    const sub = x as ToxSubstance;
    setGhost(sub);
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
          <div className="tox-lab stay">
            <Chromatogram d={d} selected={peak} label={T.chart} isShort={T.isShort} ghost={ghost ?? undefined} onPick={(i) => (feedback('tap', 8), setPeak(i))} />
            <p className="tox-readout" {...(sel ? { 'data-readout': '', 'data-rt': sel.rt, 'data-area': sel.area } : {})}>
              {sel ? `${peakName(peak!)} · ${rt(sel.rt)} ${T.minutes}` : '— · —'}
            </p>
          </div>
          <p className="muted small">{manual ? T.peakHelp : T.autoPeaks}</p>
          <div className="tox-file">
            <h4>{T.record}</h4>
            <ul>
              {d.usual.map((u) => (
                <li key={u} data-usual={u}>
                  <PillBox kind={u} />
                  {X.record[u as keyof typeof X.record]}
                </li>
              ))}
            </ul>
          </div>
          <fieldset className="bpa-q" data-q="odd">
            <legend>{T.oddQ}</legend>
            <p className="muted small">{L.vials}</p>
            <div className="tox-vials">
              {oddOptions.map((o) => (
                <button key={o.id} type="button" data-opt={o.id} aria-pressed={odd === o.id} className={`${odd === o.id ? 'on' : ''} ${ghost === o.id ? 'ghost' : ''}`} disabled={solved || oddOk} onClick={() => pickOdd(o.id)}>
                  <Vial n={o.id.length + o.id.charCodeAt(1)} />
                  <b>{o.label}</b>
                  <small>{rt(SUBSTANCES[o.id].rt)}</small>
                </button>
              ))}
            </div>
          </fieldset>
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
          <p className="muted small">{manual ? L.dragLine : f(T.measured, { c: nf(conc), sub: name(d.target) })}</p>
          <div className="tox-lab">
            <CalibPlot d={d} ratio={ratio} conc={concIn} cursor={concIn === undefined ? cur : undefined} label={T.steps[1]} />
            <p className="tox-readout">{nf(sig3(concIn ?? cur))} mg/L</p>
          </div>
          {concIn === undefined && (
            <input
              type="range"
              className="tox-range"
              data-act="conc"
              aria-label={T.concQ}
              min={0}
              max={xmax}
              step={xmax / 400}
              value={cur}
              onChange={(e) => {
                const v = Number(e.target.value);
                setCur(v);
                // Donde la recta toca la raya de la muestra, el cursor se queda
                if (Math.abs(v - conc) <= xmax / 160) (good(), setConcIn(conc));
              }}
            />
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
          <ul className="tox-scales">
            {thresholds.map((x) => (
              <li key={x} data-thr={x} className={levelOk && x === d.target ? 'here' : ''}>
                <b>{cap(name(x))}</b>
                <Scale toxic={SUBSTANCES[x].toxic!} lethal={SUBSTANCES[x].lethal!} at={levelOk && x === d.target ? conc : undefined} nf={nf} labels={LEVELS.map((l) => T.levels[l])} />
              </li>
            ))}
          </ul>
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
          <p className="muted small">{T.ladderHelp}</p>
          <div className="tox-decay" data-c0={d.c0} data-half={half} data-halved={down}>
            <Tube level={1 / 2 ** down} mark={conc / d.c0} fit={down === k} />
            <div>
              <p>
                <small>{down === 0 ? L.atFirst : `${durText(down * half * 60)} ${L.later}`}</small>
                <b>{nf(sig3(d.c0 / 2 ** down))} mg/L</b>
              </p>
              <p className="tox-found">
                <small>{L.inBody}</small>
                <b>{nf(conc)} mg/L</b>
              </p>
              <p className="muted small">{f(T.halfIs, { sub: name(d.target), h: nf(half) })}</p>
              {!solved && (
                <div className="tox-steps">
                  <button type="button" className="btn btn-ghost" data-act="unhalve" aria-label={L.back} disabled={down === 0} onClick={() => halve(-1)}>
                    ↩
                  </button>
                  <button type="button" className="btn btn-primary" data-act="halve" disabled={down >= k + 2} onClick={() => halve(1)}>
                    ⏳ {L.halve}
                  </button>
                </div>
              )}
              {down === k && <p className="good">✓ {L.sameLevel}</p>}
            </div>
          </div>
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

/** Los botes de lo que tomaba la víctima. */
function PillBox({ kind }: { kind: ToxSubstance }) {
  const art: Partial<Record<ToxSubstance, string>> = { nicotine: '🚬', caffeine: '☕' };
  if (art[kind]) return <span className="tox-thing">{art[kind]}</span>;
  return (
    <svg viewBox="0 0 34 30" className="tox-thing" aria-hidden>
      <path d="M3 9 L17 3 L31 9 V23 L17 28 L3 23 Z" fill="#f4f1ea" stroke="#5b6470" />
      <path d="M3 9 L17 14 L31 9 M17 14 V28" fill="none" stroke="#5b6470" />
      <path d="M3 13 L17 18 V24 L3 19 Z" fill={kind === 'ibuprofen' ? '#d8433f' : kind === 'omeprazole' ? '#7c4fb0' : '#2e79c7'} />
    </svg>
  );
}

const VIAL = ['#d7a23c', '#5ea2d9', '#c65b7c', '#69b07a', '#9a7bd0', '#d8794a'];
function Vial({ n }: { n: number }) {
  const c = VIAL[n % VIAL.length];
  return (
    <svg viewBox="0 0 26 46" aria-hidden>
      <rect x="8" y="1" width="10" height="7" rx="1.5" fill="#c7ccd3" />
      <path d="M8 8 H18 V12 Q23 14 23 20 V40 Q23 45 18 45 H8 Q3 45 3 40 V20 Q3 14 8 12 Z" fill="#dff1ff33" stroke="#dbe7f2" strokeWidth="1.1" />
      <path d="M4 25 H22 V40 Q22 44 18 44 H8 Q4 44 4 40 Z" fill={c} opacity="0.92" />
      <path d="M7 16 V38" stroke="#fff" strokeWidth="1.6" opacity="0.65" strokeLinecap="round" />
    </svg>
  );
}

/** La regleta de una sustancia: de tratamiento, tóxica y letal, con sus cifras en los cortes. */
function Scale({ toxic, lethal, at, nf, labels }: { toxic: number; lethal: number; at?: number; nf: (v: number) => string; labels: string[] }) {
  // Cada tramo ocupa un tercio; dentro, en proporción
  const x = (c: number) => (c < toxic ? (c / toxic) * 33.3 : c < lethal ? 33.3 + ((c - toxic) / (lethal - toxic)) * 33.3 : Math.min(97, 66.6 + ((c - lethal) / lethal) * 33.3));
  return (
    <div className="tox-scale">
      {labels.map((l) => (
        <i key={l}>{l}</i>
      ))}
      <span style={{ left: '33.3%' }}>{nf(toxic)}</span>
      <span style={{ left: '66.6%' }}>{nf(lethal)}</span>
      {at !== undefined && <u style={{ left: `${x(at)}%` }} />}
    </div>
  );
}

/** El tubo de sangre: el nivel es lo que queda de la sustancia; la marca, lo que se midió en el cadáver. */
function Tube({ level, mark, fit }: { level: number; mark: number; fit: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const y = (v: number) => 212 - v * 180;
  return (
    <svg viewBox="0 0 96 232" className="tox-tube" aria-hidden>
      <defs>
        <linearGradient id={`${id}-b`} x1="0" x2="1">
          <stop offset="0" stopColor="#5d0712" />
          <stop offset="0.35" stopColor="#c3142c" />
          <stop offset="1" stopColor="#4a040d" />
        </linearGradient>
        <clipPath id={`${id}-c`}>
          <path d="M20 22 H66 V192 Q66 215 43 215 Q20 215 20 192 Z" />
        </clipPath>
      </defs>
      <path d="M20 22 H66 V192 Q66 215 43 215 Q20 215 20 192 Z" fill="#0c1319" />
      <g clipPath={`url(#${id}-c)`}>
        <g className="tox-liquid" style={{ transform: `translateY(${y(level)}px)` }}>
          <rect x="18" y="0" width="50" height="230" fill={`url(#${id}-b)`} />
          <ellipse cx="43" cy="0" rx="24" ry="4.5" fill="#e8475c" />
        </g>
      </g>
      <path d="M20 22 H66 V192 Q66 215 43 215 Q20 215 20 192 Z" fill="none" stroke="#e6f1fb" strokeOpacity="0.75" strokeWidth="2" />
      <path d="M27 30 V188" stroke="#fff" strokeOpacity="0.45" strokeWidth="4" strokeLinecap="round" />
      <rect x="14" y="4" width="58" height="20" rx="4" fill="#7a3fb0" />
      <rect x="14" y="4" width="58" height="6" rx="3" fill="#a76bdc" />
      <path d={`M12 ${y(mark)} H74 l9 -6 v12 z`} fill={fit ? '#35e07c' : '#ffd23a'} stroke={fit ? '#35e07c' : '#ffd23a'} strokeWidth="2.4" strokeDasharray={fit ? undefined : '5 4'} />
    </svg>
  );
}

/** El cromatograma: picos gaussianos sobre una línea base con algo de ruido (determinista). */
export function Chromatogram({ d, selected, label, isShort, ghost, onPick }: { d: ToxSpec; selected: number | null; label: string; isShort: string; ghost?: ToxSubstance; onPick?: (i: number) => void }) {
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
      <path d={path} className="tox-trace glow" />
      <path d={path} className="tox-trace" />
      {/* El pico del frasco que se prueba, para ver si cae encima */}
      {ghost && SUBSTANCES[ghost] && (
        <path
          key={ghost}
          className="tox-ghost"
          d={`M${Array.from({ length: 41 }, (_, i) => {
            const t = SUBSTANCES[ghost].rt + (i - 20) * 0.01;
            return `${X(t).toFixed(1)},${(base - 2 - (base - top) * 0.92 * Math.exp(-((i - 20) ** 2) / 40.5)).toFixed(1)}`;
          }).join(' L')}`}
        />
      )}
      {d.peaks.map((p, i) => (
        <g key={i}>
          <text x={X(p.rt)} y={base - 2 - hOf(p.area) - 5} className={`tox-num ${selected === i ? 'on' : ''}`}>
            {p.sub === 'is' ? isShort : i + 1}
          </text>
          {onPick && <rect x={X(p.rt) - 14} y={0} width={28} height={H} fill="transparent" data-peak={i} role="button" aria-label={`${i + 1}`} onClick={() => onPick(i)} />}
        </g>
      ))}
    </svg>
  );
}

const calibMax = (d: ToxSpec) => d.calib.x[d.calib.x.length - 1] * 1.08;

/** La recta de calibrado con sus patrones y la raya de la muestra. `cursor`: por dónde va quien la lee. */
export function CalibPlot({ d, ratio, conc, cursor, label }: { d: ToxSpec; ratio?: number; conc?: number; cursor?: number; label: string }) {
  const W = 300;
  const H = 190;
  const L = 14;
  const B = H - 24;
  const top = 12;
  const xmax = calibMax(d);
  const y = (c: number) => d.calib.m * c + d.calib.b;
  const ymax = y(xmax);
  const PX = (c: number) => L + (c / xmax) * (W - L - 14);
  const PY = (v: number) => B - (v / ymax) * (B - top);
  const at = conc ?? cursor;
  return (
    <svg className="tox-calibplot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {Array.from({ length: 9 }, (_, i) => (
        <g key={i} className="tox-grid">
          <line x1={PX((xmax * i) / 8)} x2={PX((xmax * i) / 8)} y1={top} y2={B} />
          <line x1={L} x2={W - 14} y1={top + ((B - top) * i) / 8} y2={top + ((B - top) * i) / 8} />
        </g>
      ))}
      <line x1={L} y1={B} x2={W - 8} y2={B} className="tox-axis" />
      <line x1={L} y1={B} x2={L} y2={top - 4} className="tox-axis" />
      <line x1={PX(0)} y1={PY(y(0))} x2={PX(xmax)} y2={PY(y(xmax))} className="tox-line" />
      {d.calib.x.map((x, i) => (
        <g key={x}>
          <circle cx={PX(x)} cy={PY(y(x))} r={3.6} className="tox-std" />
          {(i > d.calib.x.length - 4 || i === 0) && (
            <text x={PX(x)} y={B + 14} className="tox-tick">
              {x.toLocaleString()}
            </text>
          )}
        </g>
      ))}
      {ratio !== undefined && <line x1={L} x2={W - 14} y1={PY(ratio)} y2={PY(ratio)} className="tox-sample" />}
      {at !== undefined && (
        <g className={`tox-read ${conc !== undefined ? 'fit' : ''}`}>
          <line x1={PX(at)} x2={PX(at)} y1={B} y2={PY(y(at))} />
          <circle cx={PX(at)} cy={PY(y(at))} r={6} />
          <path d={`M${PX(at)} ${B + 1} l-5 8 h10 z`} />
        </g>
      )}
    </svg>
  );
}
