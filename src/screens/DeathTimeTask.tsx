// Hora de la muerte (fase 19), paso a paso como en la sala de autopsias:
//  1. Medidas y factor corrector: la ropa y el aire dicen la fila de la tabla; peso corregido = peso × factor.
//  2. Nomograma de Henssge: la línea 1 une la temperatura rectal y la ambiente; la regla va del pivote por el cruce
//     hasta el arco del peso corregido, donde se leen las horas; el margen, en el anillo exterior.
//     En modo automático (Inspector) la app traza las líneas; en manual (Leyenda) las pone el jugador.
//  3. Signos del cadáver: cada uno, su fila de la tabla y su intervalo.
//  4. Cruce: todos los intervalos pasados a la hora del reloj; la muerte está donde se solapan.
import { useId, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import {
  ARC_WEIGHTS,
  BODY_T0,
  COVERS,
  LIMITS,
  LIMIT_BANDS,
  NOMO,
  SIGN_STATES,
  angleOfQ,
  arcPoint,
  arcR,
  cfOf,
  crossX,
  henssgeQ,
  nearestArc,
  nomogramReading,
  r1,
  rulerAngle,
  signInterval,
  taY,
  tickAngle,
  trY,
} from '../game/deathtime';
import { clockText, windowLabel } from '../game/forensicText';
import type { CoverId, DeathTimeTask, SignKind } from '../game/types';
import { useT } from '../i18n';
import { useDraft } from '../lib/draft';
import { feedback, toast } from '../ui/Kit';
import { Steps, svgPoint, useSubmit } from './BallisticsTask';
import { NumInput, Question } from './BloodTask';

const SIGN_ICON: Record<SignKind, string> = { rigor: '🦴', restiff: '💪', livor: '🟣', press: '👍', muscle: '🔨', eyelid: '⚡', pupil: '💧', cornea: '👁️' };
/** Tolerancia para dar la regla por buena (rad, unos 1,7°): dentro, se ajusta sola al cruce. */
const SNAP = 0.03;

export function DeathTimeExam({ task, solved, onSubmit }: { task: DeathTimeTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f, lang } = useT();
  const T = s.dtod;
  const nf = (v: number, dec = 1) => v.toLocaleString(lang, { minimumFractionDigits: dec, maximumFractionDigits: dec });
  const d = task.death;
  const manual = d.calc === 'manual' && !solved;
  const rd = useMemo(() => nomogramReading(d), [d]);
  const cf = cfOf(d.cover);
  const wc = d.weight * cf;
  const arcW = nearestArc(wc);
  const target = useMemo(() => rulerAngle(crossX(d.rectal, d.ambient)), [d]);

  const [step, setStep] = useDraft<number>('step', 0, !solved);
  const [cover, setCover] = useDraft<CoverId | null>('cover', manual ? null : d.cover, !solved);
  const [wcIn, setWcIn] = useDraft<number | undefined>('wc', manual ? undefined : r1(wc), !solved);
  const [tr, setTr] = useDraft<number | null>('tr', manual ? null : d.rectal, !solved);
  const [ta, setTa] = useDraft<number | null>('ta', manual ? null : d.ambient, !solved);
  const [ang, setAng] = useDraft<number | null>('ang', manual ? null : target, !solved);
  const [arc, setArc] = useDraft<number | null>('arc', manual ? null : arcW, !solved);
  const [hours, setHours] = useDraft<number | undefined>('hours', manual ? undefined : rd.hours, !solved);
  const [limit, setLimit] = useDraft<number | null>('limit', manual ? null : rd.limit, !solved);
  const [seen, setSeen] = useDraft<number[]>('seen', solved ? d.signs.map((_, i) => i) : [], !solved);
  const [rows, setRows] = useDraft<Record<number, string>>('rows', manual ? {} : Object.fromEntries(d.signs.map((x, i) => [i, x.state])), !solved);
  const [pick, setPick] = useDraft<string | null>('pick', solved ? task.answer : null, !solved);
  const [active, setActive] = useState<'tr' | 'ta' | null>(null);
  const { busy, shake, send } = useSubmit(onSubmit);

  const same = (a: number | null, b: number) => a !== null && Math.abs(a - b) < 0.05;
  const factorOk = cover === d.cover && wcIn !== undefined;
  const tempsOk = same(tr, d.rectal) && same(ta, d.ambient);
  const rulerOk = tempsOk && ang !== null && Math.abs(ang - target) < 1e-6;
  const nomoOk = rulerOk && arc === arcW && hours !== undefined && limit === rd.limit;
  const signsOk = d.signs.every((x, i) => seen.includes(i) && rows[i] === x.state);
  const unlocked = [true, factorOk, factorOk && nomoOk, factorOk && nomoOk && signsOk];

  // Ventana con la lectura del jugador (en automático, la del informe).
  const lo = Math.max(0, (hours ?? rd.hours) - (limit ?? rd.limit), ...d.signs.map((x) => signInterval(x)[0]));
  const his = d.signs.map((x) => signInterval(x)[1]).filter((x): x is number => x !== null);
  const hi = Math.min((hours ?? rd.hours) + (limit ?? rd.limit), ...his);
  const clock = (h: number) => clockText(lang, Math.round((d.at - h * 60) / 5) * 5);
  const hoursText = (iv: [number, number | null]) =>
    iv[1] === null ? f(T.from, { a: nf(iv[0], iv[0] % 1 ? 1 : 0) }) : f(T.range, { a: nf(iv[0], iv[0] % 1 ? 1 : 0), b: nf(iv[1], iv[1] % 1 ? 1 : 0) });

  const pickCover = (c: CoverId) => {
    if (!manual) return;
    if (c === d.cover) {
      feedback('success', 15);
      setCover(c);
    } else {
      feedback('error', [60, 30, 60]);
      toast(T.wrongFactor, 'bad');
    }
  };

  return (
    <div className={`bpa dtod ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <Steps labels={T.steps} step={step} unlocked={unlocked} onGo={setStep} />

      {step === 0 && (
        <div className="bpa-pane">
          <h4>{T.measures}</h4>
          <table className="bpa-table dtod-measures" data-measures>
            <tbody>
              <tr>
                <th>{T.at}</th>
                <td>{clockText(lang, d.at)}</td>
              </tr>
              <tr>
                <th>{T.rectal}</th>
                <td data-rectal={d.rectal}>{nf(d.rectal)} °C</td>
              </tr>
              <tr>
                <th>{T.ambient}</th>
                <td data-ambient={d.ambient}>{nf(d.ambient, d.ambient % 1 ? 1 : 0)} °C</td>
              </tr>
              <tr>
                <th>{T.weight}</th>
                <td data-weight={d.weight}>{d.weight} kg</td>
              </tr>
            </tbody>
          </table>
          <p className="dtod-scene">
            <b>{T.body}:</b> {task.scene}
          </p>
          <h4>{T.factorTable}</h4>
          <p className="muted small">{manual ? T.pickFactor : f(T.factorAuto, { cf: nf(cf, 2) })}</p>
          <table className="bpa-table dtod-factors" role="grid">
            <thead>
              <tr>
                <th>{T.factorCol}</th>
                <th>{T.coverCol}</th>
              </tr>
            </thead>
            <tbody>
              {COVERS.map((c) => (
                <tr key={c.id} className={cover === c.id ? 'picked' : ''} data-cover={c.id}>
                  <td>
                    <button type="button" className="dtod-row" disabled={!manual || !!cover} aria-pressed={cover === c.id} onClick={() => pickCover(c.id)}>
                      {nf(c.cf, 2)}
                    </button>
                  </td>
                  <td>{T.covers[c.id]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {cover && (
            <p className="bpa-origin">
              ⚖️ {T.corrected} ({T.correctedHow}):{' '}
              <NumInput
                id="wc"
                label={T.corrected}
                unit="kg"
                value={wcIn}
                check={(v) => Math.abs(v - wc) <= 1}
                bad={T.badWeight}
                okLabel="OK"
                format={(v) => nf(v)}
                onOk={setWcIn}
              />
            </p>
          )}
          {factorOk && (
            <button className="btn btn-primary btn-block" data-act="bpa-next" onClick={() => setStep(1)}>
              {T.next} →
            </button>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="bpa-pane">
          {manual ? (
            <ol className="dtod-how">
              {T.manualSteps.map((x, i) => (
                <li key={i} className={[tr !== null && same(tr, d.rectal), same(ta, d.ambient), rulerOk, arc === arcW, hours !== undefined && limit === rd.limit][i] ? 'done' : ''}>
                  {x}
                </li>
              ))}
            </ol>
          ) : (
            <p className="muted small">{T.nomoAuto}</p>
          )}
          <Nomogram
            tr={tr}
            ta={ta}
            ang={ang}
            arc={arc}
            manual={manual}
            tempsOk={tempsOk}
            target={target}
            labels={{ rectal: T.scaleRectal, ambient: T.scaleAmbient, pivot: T.pivot }}
            nf={nf}
            onTr={(v) => (setTr(v), setActive('tr'))}
            onTa={(v) => (setTa(v), setActive('ta'))}
            onAng={setAng}
          />
          {manual && (
            <div className="dtod-marks">
              {(['tr', 'ta'] as const).map((k) => {
                const v = k === 'tr' ? tr : ta;
                if (v === null) return null;
                const ok = same(v, k === 'tr' ? d.rectal : d.ambient);
                const step = k === 'tr' ? 0.1 : 0.5;
                const set = (x: number) => (k === 'tr' ? setTr(r1(Math.min(BODY_T0, Math.max(NOMO.trMin, x)))) : setTa(Math.round(Math.min(NOMO.taMax, Math.max(NOMO.taMin, x)) * 2) / 2));
                return (
                  <div key={k} className={`dtod-mark ${active === k ? 'active' : ''}`} data-mark={k}>
                    <span>
                      {k === 'tr' ? T.rectal : T.ambient}: <b>{nf(v, k === 'tr' ? 1 : v % 1 ? 1 : 0)} °C</b> {ok ? '✓' : <span className="bad">≠</span>}
                    </span>
                    <span className="seg">
                      <button type="button" aria-label={`${T.less} ${k === 'tr' ? T.rectal : T.ambient}`} data-act={`${k}-minus`} onClick={() => set(v - step)}>
                        −
                      </button>
                      <button type="button" aria-label={`${T.more} ${k === 'tr' ? T.rectal : T.ambient}`} data-act={`${k}-plus`} onClick={() => set(v + step)}>
                        +
                      </button>
                    </span>
                  </div>
                );
              })}
              {tr !== null && ta !== null && !tempsOk && <p className="bad small">{T.wrongTemp}</p>}
              {tempsOk && ang !== null && <p className={`small ${rulerOk ? 'good' : 'bad'}`}>{rulerOk ? `✓ ${T.rulerOk}` : T.rulerOff}</p>}
            </div>
          )}
          {rulerOk && (
            <>
              <h4>{T.arcPick}</h4>
              <div className="bpa-chips dtod-arcs">
                {ARC_WEIGHTS.map((w) => (
                  <button
                    key={w}
                    type="button"
                    className={`chip ${arc === w ? 'active' : ''}`}
                    aria-pressed={arc === w}
                    disabled={!manual}
                    data-arc={w}
                    onClick={() => {
                      if (w === arcW) {
                        feedback('success', 15);
                        setArc(w);
                      } else {
                        feedback('error', [60, 30, 60]);
                        toast(T.wrongArc, 'bad');
                      }
                    }}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </>
          )}
          {rulerOk && arc !== null && (
            <>
              <Loupe w={arc} ang={target} title={f(T.loupe, { w: arc })} nf={nf} />
              {manual ? (
                <div className="dtod-read">
                  <p className="bpa-origin">
                    ⏱️ {T.hours}:{' '}
                    <NumInput
                      id="hours"
                      label={T.hours}
                      unit="h"
                      value={hours}
                      check={(v) => Math.abs(v - rd.hours) <= 0.3}
                      bad={T.badHours}
                      okLabel="OK"
                      format={(v) => nf(v)}
                      onOk={setHours}
                    />
                  </p>
                  <Question
                    q={T.limit}
                    name="limit"
                    options={LIMITS.map((x) => ({ id: String(x), label: `± ${nf(x)} h` }))}
                    value={limit === null ? null : String(limit)}
                    disabled={limit !== null}
                    onPick={(id) => {
                      if (Number(id) === rd.limit) {
                        feedback('success', 15);
                        setLimit(rd.limit);
                      } else {
                        feedback('error', [60, 30, 60]);
                        toast(T.wrongLimit, 'bad');
                      }
                    }}
                  />
                </div>
              ) : null}
              {hours !== undefined && limit !== null && (
                <p className="bpa-origin" data-reading={hours} data-limit={limit}>
                  🌡️ {f(T.reading, { h: nf(hours), d: nf(limit) })}
                </p>
              )}
            </>
          )}
          {nomoOk && (
            <button className="btn btn-primary btn-block" data-act="bpa-next" onClick={() => setStep(2)}>
              {T.next} →
            </button>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="bpa-pane">
          <p className="muted small">{T.signsHelp}</p>
          <ul className="dtod-signs">
            {d.signs.map((x, i) => {
              const open = seen.includes(i);
              const row = rows[i];
              return (
                <li key={i} className="dtod-sign" data-sign={x.kind} data-done={open && row === x.state ? 1 : 0}>
                  <div className="dtod-sign-head">
                    <span aria-hidden>{SIGN_ICON[x.kind]}</span> <b>{T.signs[x.kind]}</b>
                    {!open && (
                      <button type="button" className="btn btn-ghost btn-sm" data-act="examine" onClick={() => (feedback('tap', 8), setSeen([...seen, i]))}>
                        🔎 {T.examine}
                      </button>
                    )}
                  </div>
                  {open && <p className="dtod-obs">{(T.obs[x.kind] as Record<string, string>)[x.state]}</p>}
                  {open && manual && row !== x.state && (
                    <div className="dtod-pick">
                      <span className="muted small">{T.pickRow}</span>
                      <div className="bpa-chips">
                        {Object.keys(SIGN_STATES[x.kind]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            className="chip"
                            data-row={st}
                            onClick={() => {
                              if (st === x.state) {
                                feedback('success', 15);
                                setRows({ ...rows, [i]: st });
                              } else {
                                feedback('error', [60, 30, 60]);
                                toast(T.wrongRow, 'bad');
                              }
                            }}
                          >
                            {(T.rows[x.kind] as Record<string, string>)[st]}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {open && row === x.state && (
                    <p className="dtod-iv" data-iv={signInterval(x).join('-')}>
                      → {(T.rows[x.kind] as Record<string, string>)[x.state]}: <b>{hoursText(signInterval(x))}</b>
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
          <details className="dtod-manual">
            <summary>📖 {T.manual}</summary>
            {[...new Set(d.signs.map((x) => x.kind))].map((k) => (
              <table key={k} className="bpa-table">
                <caption>
                  {SIGN_ICON[k]} {T.signs[k]}
                </caption>
                <tbody>
                  {Object.entries(SIGN_STATES[k]).map(([st, iv]) => (
                    <tr key={st}>
                      <th>{(T.rows[k] as Record<string, string>)[st]}</th>
                      <td>{hoursText(iv)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ))}
          </details>
          {signsOk && (
            <button className="btn btn-primary btn-block" data-act="bpa-next" onClick={() => setStep(3)}>
              {T.next} →
            </button>
          )}
        </div>
      )}

      {step === 3 && (
        <div className="bpa-pane">
          <p className="muted small">{f(T.crossHelp, { t: clockText(lang, d.at) })}</p>
          <CrossChart
            at={d.at}
            rows={[
              { label: `🌡️ ${T.nomogramRow}`, iv: [Math.max(0, (hours ?? rd.hours) - (limit ?? rd.limit)), (hours ?? rd.hours) + (limit ?? rd.limit)] },
              ...d.signs.map((x) => ({ label: `${SIGN_ICON[x.kind]} ${T.signs[x.kind]}`, iv: signInterval(x) })),
            ]}
            lo={lo}
            hi={hi}
            showEdges={!manual}
            overlap={T.overlap}
            clock={clock}
          />
          {!manual && (
            <p className="bpa-origin" data-window={`${clock(hi)}-${clock(lo)}`}>
              ✝ {T.overlap}: {clock(hi)} – {clock(lo)}
            </p>
          )}
          <Question
            q={T.question}
            options={task.options.map((o) => {
              const [from, to] = o.id.slice(1).split('_').map(Number);
              return { id: o.id, label: windowLabel(lang, { from, to }) };
            })}
            value={pick}
            disabled={solved}
            name="window"
            onPick={setPick}
          />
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

// ================================================================ Nomograma

export function Nomogram({
  tr,
  ta,
  ang,
  arc,
  manual,
  tempsOk,
  target,
  labels,
  nf,
  onTr,
  onTa,
  onAng,
}: {
  tr: number | null;
  ta: number | null;
  ang: number | null;
  arc: number | null;
  manual: boolean;
  tempsOk: boolean;
  target: number;
  labels: { rectal: string; ambient: string; pivot: string };
  nf: (v: number, d?: number) => string;
  onTr: (v: number) => void;
  onTa: (v: number) => void;
  onAng: (a: number) => void;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const drag = useRef(false);
  const N = NOMO;
  const qTop = 0.995;
  const qEnd = 0.2;
  const aTop = angleOfQ(qTop);
  const aEnd = angleOfQ(qEnd);
  const arcPath = (r: number, a0: number, a1: number) => {
    const p0 = arcPoint(0, a0, r);
    const p1 = arcPoint(0, a1, r);
    return `M${p0.x.toFixed(1)},${p0.y.toFixed(1)} A${r},${r} 0 0 0 ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
  };
  const cross = tr !== null && ta !== null ? crossX(tr, ta) : null;
  const fid = `nm${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;

  const handle = (e: RPointerEvent<SVGSVGElement>, start: boolean) => {
    if (!manual || !ref.current) return;
    const p = svgPoint(ref.current, e);
    if (start) {
      if (Math.abs(p.x - N.trX) < 24 && p.y >= trY(N.trMin) - 8 && p.y <= N.refY + 6) {
        onTr(r1(Math.min(BODY_T0, Math.max(N.trMin, BODY_T0 - (N.refY - p.y) / N.kTr))));
        return;
      }
      if (Math.abs(p.x - N.taX) < 26 && p.y >= taY(N.taMax) - 8 && p.y <= taY(N.taMin) + 8) {
        onTa(Math.round(Math.min(N.taMax, Math.max(N.taMin, BODY_T0 - (p.y - N.refY) / N.kTa)) * 2) / 2);
        return;
      }
      if (!tempsOk || p.y > N.refY + 20) return;
      drag.current = true;
      (e.target as Element).setPointerCapture?.(e.pointerId);
    }
    if (!drag.current) return;
    const a = Math.atan2(N.py - p.y, p.x - N.px);
    onAng(Math.abs(a - target) < SNAP ? target : a);
  };

  return (
    <svg
      ref={ref}
      className="dtod-nomo"
      viewBox={`0 ${N.top} ${N.w} ${N.bottom - N.top}`}
      role="img"
      aria-label="Henssge"
      onPointerDown={(e) => handle(e, true)}
      onPointerMove={(e) => handle(e, false)}
      onPointerUp={() => (drag.current = false)}
      onPointerCancel={() => (drag.current = false)}
      data-ruler={ang === null ? '' : ang.toFixed(4)}
    >
      <defs>
        {/* Lámina impresa: grano de papel y bordes algo amarillentos por el uso */}
        <filter id={`${fid}-grain`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed={4} result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.3  0 0 0 0 0.24  0 0 0 0 0.14  0.34 0 0 0 -0.12" />
        </filter>
        <radialGradient id={`${fid}-age`} cx="50%" cy="45%" r="75%">
          <stop offset="60%" stopColor="#b89a5a" stopOpacity="0" />
          <stop offset="100%" stopColor="#9a7a3a" stopOpacity="0.28" />
        </radialGradient>
      </defs>
      <rect x={0} y={N.top} width={N.w} height={N.bottom - N.top} className="nomo-paper" />
      <rect x={0} y={N.top} width={N.w} height={N.bottom - N.top} filter={`url(#${fid}-grain)`} pointerEvents="none" />
      <rect x={0} y={N.top} width={N.w} height={N.bottom - N.top} fill={`url(#${fid}-age)`} pointerEvents="none" />
      {/* Anillo de márgenes */}
      {LIMIT_BANDS.map((b, i) => {
        const a0 = angleOfQ(b.from === 1 ? qTop : b.from);
        const a1 = angleOfQ(b.to);
        const mid = arcPoint(0, (a0 + a1) / 2, N.ring - 13);
        // Las bandas estrechas caen junto al borde izquierdo: su rótulo empieza en el margen para no cortarse.
        const edge = mid.x < 60;
        return (
          <g key={i} className={`nomo-band b${i}`}>
            <path d={arcPath(N.ring, a0, a1)} />
            <text x={edge ? 3 : mid.x} y={mid.y + (edge ? 4 : 0)} textAnchor={edge ? 'start' : 'middle'}>
              ±{nf(b.plain)}
              {b.corrected !== b.plain ? ` (${nf(b.corrected)})` : ''}
            </text>
          </g>
        );
      })}
      {/* Arcos de peso con las horas */}
      {ARC_WEIGHTS.map((w) => {
        const r = arcR(w);
        const top = arcPoint(w, aTop);
        const ticks: number[] = [];
        for (let t = 1; t <= 40 && henssgeQ(t, w) >= qEnd; t++) ticks.push(t);
        return (
          <g key={w} className={`nomo-arc ${arc === w ? 'sel' : ''}`} data-w={w}>
            <path d={arcPath(r, aTop, aEnd)} />
            {ticks.map((t) => {
              const a = tickAngle(w, t);
              const p0 = arcPoint(w, a, r - (t % 5 ? 2 : 3.5));
              const p1 = arcPoint(w, a, r + (t % 5 ? 2 : 3.5));
              return <line key={t} x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} />;
            })}
            <text x={top.x + 3} y={top.y + 3}>
              {w}
            </text>
          </g>
        );
      })}
      {/* Escalas */}
      <g className="nomo-scale">
        <line x1={N.trX} y1={trY(N.trMin)} x2={N.trX} y2={N.refY} />
        {Array.from({ length: 28 }, (_, i) => N.trMin + i).map((v) => (
          <g key={v}>
            <line x1={N.trX} y1={trY(v)} x2={N.trX + (v % 5 ? 3 : 6)} y2={trY(v)} />
            {v % 5 === 0 && (
              <text x={N.trX + 8} y={trY(v) + 3}>
                {v}
              </text>
            )}
          </g>
        ))}
        <text x={N.trX + 4} y={trY(N.trMin) - 8} textAnchor="end" className="nomo-title">
          {labels.rectal}
        </text>
        <line x1={N.taX} y1={taY(N.taMax)} x2={N.taX} y2={taY(N.taMin)} />
        {Array.from({ length: N.taMax - N.taMin + 1 }, (_, i) => N.taMin + i).map((v) => (
          <g key={v}>
            <line x1={N.taX} y1={taY(v)} x2={N.taX - (v % 5 ? 3 : 6)} y2={taY(v)} />
            {v % 5 === 0 && (
              <text x={N.taX - 8} y={taY(v) + 3} textAnchor="end">
                {v}
              </text>
            )}
          </g>
        ))}
        <text x={N.taX - 4} y={taY(N.taMax) - 8} className="nomo-title">
          {labels.ambient}
        </text>
        <line x1={N.taX} y1={N.refY} x2={N.trX} y2={N.refY} className="nomo-ref" />
      </g>
      {/* Pivote */}
      <g className="nomo-pivot">
        <line x1={N.px - 7} y1={N.py} x2={N.px + 7} y2={N.py} />
        <line x1={N.px} y1={N.py - 7} x2={N.px} y2={N.py + 7} />
        <text x={N.px - 10} y={N.py + 16} textAnchor="end">
          {labels.pivot}
        </text>
      </g>
      {/* Línea 1 y cruce */}
      {tr !== null && <circle cx={N.trX} cy={trY(tr)} r={4} className="nomo-mark" data-tr={tr} />}
      {ta !== null && <circle cx={N.taX} cy={taY(ta)} r={4} className="nomo-mark" data-ta={ta} />}
      {tr !== null && ta !== null && cross !== null && (
        <>
          <line x1={N.trX} y1={trY(tr)} x2={N.taX} y2={taY(ta)} className="nomo-line1" />
          <circle cx={cross} cy={N.refY} r={4.5} className="nomo-cross" />
        </>
      )}
      {/* Regla */}
      {ang !== null && (
        <g className={`nomo-ruler ${Math.abs(ang - target) < 1e-6 ? 'ok' : ''}`}>
          {(() => {
            const end = arcPoint(0, ang, N.ring + 6);
            // Regla de metacrilato: una tira transparente a un lado del filo, con marcas, y el filo como línea fina.
            const L = N.ring + 26;
            const d = { x: Math.cos(ang), y: -Math.sin(ang) };
            const n = { x: Math.sin(ang), y: Math.cos(ang) };
            const at = (t: number, k: number) => `${(N.px + d.x * t + n.x * k).toFixed(1)},${(N.py + d.y * t + n.y * k).toFixed(1)}`;
            const marks = Array.from({ length: Math.floor(L / 10) }, (_, i) => (i + 1) * 10);
            return (
              <>
                <polygon points={`${at(-14, 0)} ${at(L, 0)} ${at(L, 16)} ${at(-14, 16)}`} className="acrylic" />
                <line x1={N.px + n.x * 12 - d.x * 12} y1={N.py + n.y * 12 - d.y * 12} x2={N.px + n.x * 12 + d.x * (L - 2)} y2={N.py + n.y * 12 + d.y * (L - 2)} className="gloss" />
                {marks.map((t) => {
                  const [x1, y1] = at(t, 0).split(',').map(Number);
                  const [x2, y2] = at(t, t % 50 ? 3 : 6).split(',').map(Number);
                  return <line key={t} x1={x1} y1={y1} x2={x2} y2={y2} className="mm" />;
                })}
                <line x1={N.px} y1={N.py} x2={end.x} y2={end.y} className="band" />
                <line x1={N.px} y1={N.py} x2={end.x} y2={end.y} />
                <circle cx={end.x} cy={end.y} r={7} className="knob" />
              </>
            );
          })()}
        </g>
      )}
      {ang !== null && arc !== null && (
        <circle cx={arcPoint(arc, ang).x} cy={arcPoint(arc, ang).y} r={4} className="nomo-hit" />
      )}
      {manual && tempsOk && ang === null && (
        <circle cx={arcPoint(0, (aTop + aEnd) / 2, N.ring + 6).x} cy={arcPoint(0, (aTop + aEnd) / 2, N.ring + 6).y} r={9} className="nomo-grab" />
      )}
    </svg>
  );
}

/** Lupa: el arco elegido estirado como una regla, con la regla roja en el centro. */
export function Loupe({ w, ang, title, nf }: { w: number; ang: number; title: string; nf: (v: number, d?: number) => string }) {
  const W = 320;
  const Z = 4.5;
  const r = arcR(w);
  const ticks: { t: number; x: number }[] = [];
  for (let k = 1; k <= 400; k++) {
    const t = k / 10;
    const x = W / 2 + (tickAngle(w, t) - ang) * r * Z;
    if (x >= 4 && x <= W - 4) ticks.push({ t, x });
  }
  const fid = `lp${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  return (
    <figure className="dtod-loupe">
      <figcaption className="muted small">🔍 {title}</figcaption>
      <svg viewBox={`0 0 ${W} 64`} role="img" aria-label={title}>
        <defs>
          {/* Lente: el centro nítido y claro, los bordes con caída de luz y un reflejo arriba */}
          <radialGradient id={`${fid}-lens`} cx="50%" cy="50%" r="62%">
            <stop offset="70%" stopColor="#000" stopOpacity="0" />
            <stop offset="100%" stopColor="#3a2a10" stopOpacity="0.35" />
          </radialGradient>
          <linearGradient id={`${fid}-glare`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect x={0} y={0} width={W} height={64} rx={8} className="loupe-bg" />
        <line x1={4} y1={30} x2={W - 4} y2={30} className="loupe-arc" />
        {ticks.map(({ t, x }) => {
          const k = Math.round(t * 10);
          const major = k % 10 === 0;
          const half = k % 5 === 0;
          return (
            <g key={k}>
              <line x1={x} y1={30 - (major ? 12 : half ? 8 : 4)} x2={x} y2={30} className="loupe-tick" />
              {major && (
                <text x={x} y={48} textAnchor="middle">
                  {nf(t, 0)} h
                </text>
              )}
            </g>
          );
        })}
        <line x1={W / 2} y1={4} x2={W / 2} y2={60} className="loupe-ruler" />
        <rect x={0} y={0} width={W} height={64} rx={8} fill={`url(#${fid}-lens)`} pointerEvents="none" />
        <rect x={10} y={3} width={W - 20} height={12} rx={6} fill={`url(#${fid}-glare)`} opacity={0.45} pointerEvents="none" />
        <rect x={1} y={1} width={W - 2} height={62} rx={8} className="loupe-rim" />
      </svg>
    </figure>
  );
}

// ================================================================ Cruce de intervalos

export function CrossChart({
  at,
  rows,
  lo,
  hi,
  showEdges,
  overlap,
  clock,
}: {
  at: number;
  rows: { label: string; iv: [number, number | null] }[];
  lo: number;
  hi: number;
  showEdges: boolean;
  overlap: string;
  clock: (h: number) => string;
}) {
  const W = 340;
  const L = 8;
  const R = W - 8;
  const H = Math.min(16, Math.max(8, Math.ceil(hi + 2), Math.ceil(Math.max(...rows.map((r) => r.iv[0]))) + 2));
  const x = (h: number) => R - (Math.min(h, H) / H) * (R - L);
  const rowH = 30;
  const top = 6;
  const axisY = top + rows.length * rowH + 4;
  // Horas del reloj enteras dentro del rango.
  const firstHour = Math.ceil((at - H * 60) / 60);
  const hoursTicks: number[] = [];
  for (let m = firstHour * 60; m <= at; m += 60) hoursTicks.push(m);
  return (
    <svg className="dtod-cross" viewBox={`0 0 ${W} ${axisY + 24}`} role="img" aria-label={overlap} data-lo={lo} data-hi={hi}>
      {/* Papel milimetrado: una línea por hora */}
      {hoursTicks.map((m) => (
        <line key={`g${m}`} x1={x((at - m) / 60)} y1={top - 2} x2={x((at - m) / 60)} y2={axisY} className="cross-grid" />
      ))}
      {hi > lo && <rect x={x(hi)} y={top - 2} width={x(lo) - x(hi)} height={axisY - top + 2} className="cross-band" />}
      {rows.map((r, i) => {
        const y = top + i * rowH;
        const open = r.iv[1] === null || r.iv[1] > H;
        const x0 = x(r.iv[1] ?? H);
        const x1 = x(r.iv[0]);
        return (
          <g key={i} className="cross-row">
            <text x={L} y={y + 9} className="cross-label">
              {r.label}
            </text>
            <rect x={x0} y={y + 13} width={Math.max(2, x1 - x0)} height={9} rx={3} className={i === 0 ? 'cross-bar nomo' : 'cross-bar'} />
            {open && <path d={`M${x0 + 6},${y + 12} L${x0},${y + 17.5} L${x0 + 6},${y + 23}`} className="cross-open" />}
          </g>
        );
      })}
      <line x1={L} y1={axisY} x2={R} y2={axisY} className="cross-axis" />
      {hoursTicks.map((m) => {
        const xx = x((at - m) / 60);
        const lab = ((m / 60) % 2 + 2) % 2 === 0;
        return (
          <g key={m}>
            <line x1={xx} y1={axisY} x2={xx} y2={axisY + 4} className="cross-axis" />
            {lab && (
              <text x={xx} y={axisY + 15} textAnchor="middle" className="cross-tick">
                {clock((at - m) / 60)}
              </text>
            )}
          </g>
        );
      })}
      {showEdges && hi > lo && (
        <>
          <line x1={x(hi)} y1={top - 2} x2={x(hi)} y2={axisY} className="cross-edge" />
          <line x1={x(lo)} y1={top - 2} x2={x(lo)} y2={axisY} className="cross-edge" />
        </>
      )}
    </svg>
  );
}
