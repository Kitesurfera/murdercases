// Hora de la muerte (fase 19), paso a paso como en la sala de autopsias:
//  1. Medidas: temperatura, aire, peso y qué ropa llevaba (se elige el dibujo que la describe; la app corrige el peso).
//  2. Enfriamiento: la cámara térmica enseña el cuerpo hora a hora (curva de Henssge). Se mueven las horas hasta que el
//     termómetro marca lo que se midió: ese es el tiempo que lleva muerto, con su margen del 95 %.
//  3. Signos del cadáver: cada uno se explora y se ve en un dibujo; en manual hay que decir qué se ha visto.
//  4. Cruce: todos los intervalos pasados a la hora del reloj; la muerte está donde se solapan.
import { useId, useMemo, useState } from 'react';
import {
  ARC_WEIGHTS,
  COVERS,
  LIMIT_BANDS,
  NOMO,
  SIGN_STATES,
  angleOfQ,
  arcPoint,
  arcR,
  cfOf,
  crossX,
  henssgeQ,
  nomogramReading,
  rectalAt,
  signInterval,
  taY,
  tickAngle,
  trY,
} from '../game/deathtime';
import { clockText, windowLabel } from '../game/forensicText';
import type { CoverId, DeathTimeTask, SignKind } from '../game/types';
import { useT } from '../i18n';
import { LAB } from '../i18n/lab';
import { useDraft } from '../lib/draft';
import { feedback, toast } from '../ui/Kit';
import { CoverArt, SignArt, ThermalBody } from '../ui/lab/Body';
import { Steps, useSubmit } from './BallisticsTask';
import { Question } from './BloodTask';

const SIGN_ICON: Record<SignKind, string> = { rigor: '🦴', restiff: '💪', livor: '🟣', press: '👍', muscle: '🔨', eyelid: '⚡', pupil: '💧', cornea: '👁️' };

export function DeathTimeExam({ task, solved, onSubmit }: { task: DeathTimeTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f, lang } = useT();
  const T = s.dtod;
  const nf = (v: number, dec = 1) => v.toLocaleString(lang, { minimumFractionDigits: dec, maximumFractionDigits: dec });
  const d = task.death;
  const manual = d.calc === 'manual' && !solved;
  const rd = useMemo(() => nomogramReading(d), [d]);
  const cf = cfOf(d.cover);
  const wc = d.weight * cf;
  const L = LAB[lang].body;
  const maxH = Math.max(12, Math.ceil((rd.hours * 1.7) / 4) * 4);

  const [step, setStep] = useDraft<number>('step', 0, !solved);
  const [cover, setCover] = useDraft<CoverId | null>('cover', manual ? null : d.cover, !solved);
  const [cur, setCur] = useDraft<number>('cur', manual ? 0 : rd.hours, !solved);
  const [hours, setHours] = useDraft<number | undefined>('hours', manual ? undefined : rd.hours, !solved);
  const [seen, setSeen] = useDraft<number[]>('seen', solved ? d.signs.map((_, i) => i) : [], !solved);
  const [rows, setRows] = useDraft<Record<number, string>>('rows', manual ? {} : Object.fromEntries(d.signs.map((x, i) => [i, x.state])), !solved);
  const [pick, setPick] = useDraft<string | null>('pick', solved ? task.answer : null, !solved);
  const [again, setAgain] = useState<Record<number, number>>({});
  const { busy, shake, send } = useSubmit(onSubmit);

  const factorOk = cover === d.cover;
  const nomoOk = hours !== undefined;
  const temp = hours !== undefined ? d.rectal : rectalAt(cur, d.ambient, wc);
  const signsOk = d.signs.every((x, i) => seen.includes(i) && rows[i] === x.state);
  const unlocked = [true, factorOk, factorOk && nomoOk, factorOk && nomoOk && signsOk];

  // Ventana con la lectura del jugador (en automático, la del informe).
  const lo = Math.max(0, (hours ?? rd.hours) - rd.limit, ...d.signs.map((x) => signInterval(x)[0]));
  const his = d.signs.map((x) => signInterval(x)[1]).filter((x): x is number => x !== null);
  const hi = Math.min((hours ?? rd.hours) + rd.limit, ...his);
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
          <h4>{manual ? L.pickCover : T.coverCol}</h4>
          <div className="cv-grid" role="group" aria-label={T.coverCol}>
            {COVERS.map((c) => (
              <button key={c.id} type="button" data-cover={c.id} className={cover === c.id ? 'on' : ''} disabled={!manual || !!cover} aria-pressed={cover === c.id} onClick={() => pickCover(c.id)}>
                <CoverArt id={c.id} />
                <span>{T.covers[c.id]}</span>
              </button>
            ))}
          </div>
          {factorOk && (
            <p className="bpa-origin" data-cf={cf}>
              {f(L.coolsAs, { kg: nf(d.weight, 0), wc: nf(wc, 0) })}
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
          <p className="muted small">{manual ? L.coolHelp : L.coolAuto}</p>
          <div className="tox-lab th-box">
            <ThermalBody heat={(temp - d.ambient) / (37.2 - d.ambient)} ok={nomoOk} />
            <div className="th-read">
              <p>
                <small>{f(L.hoursAgo, { h: nf(hours ?? cur) })}</small>
                <b className={nomoOk ? 'ok' : ''}>{nf(temp)} °C</b>
              </p>
              <p>
                <small>{L.measured}</small>
                <b className="want">{nf(d.rectal)} °C</b>
              </p>
            </div>
          </div>
          {!nomoOk && (
            <input
              type="range"
              className="tox-range"
              data-act="cool"
              aria-label={T.hours}
              min={0}
              max={maxH}
              step={0.1}
              value={cur}
              onChange={(e) => {
                const v = Number(e.target.value);
                setCur(v);
                // Cuando el termómetro marca lo medido, se para ahí
                if (Math.abs(v - rd.hours) <= 0.11) (feedback('success', 15), setHours(rd.hours));
              }}
            />
          )}
          {nomoOk && (
            <p className="bpa-origin" data-reading={hours} data-limit={rd.limit}>
              🌡️ {f(T.reading, { h: nf(hours), d: nf(rd.limit) })}
            </p>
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
                  {open && (
                    <button type="button" className="sign-play" aria-label={(T.obs[x.kind] as Record<string, string>)[x.state]} onClick={() => (feedback('tap', 6), setAgain((r) => ({ ...r, [i]: (r[i] ?? 0) + 1 })))}>
                      <SignArt key={again[i] ?? 0} kind={x.kind} state={x.state} words={L} />
                      <i aria-hidden>↻</i>
                    </button>
                  )}
                  {open && row === x.state && <p className="dtod-obs">{(T.obs[x.kind] as Record<string, string>)[x.state]}</p>}
                  {open && manual && row !== x.state && (
                    <div className="dtod-pick">
                      <span className="muted small">{L.whatSeen}</span>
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
              { label: `🌡️ ${T.nomogramRow}`, iv: [Math.max(0, (hours ?? rd.hours) - rd.limit), (hours ?? rd.hours) + rd.limit] },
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

/** El nomograma de Henssge, como lámina para la Academia: así se leían las horas antes del ordenador. */
export function Nomogram({ tr, ta, ang, arc, labels, nf }: { tr: number; ta: number; ang: number; arc: number; labels: { rectal: string; ambient: string; pivot: string }; nf: (v: number, d?: number) => string }) {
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
  const cross = crossX(tr, ta);
  const fid = `nm${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;

  return (
    <svg className="dtod-nomo" viewBox={`0 ${N.top} ${N.w} ${N.bottom - N.top}`} role="img" aria-label="Henssge">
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
      <circle cx={N.trX} cy={trY(tr)} r={4} className="nomo-mark" />
      <circle cx={N.taX} cy={taY(ta)} r={4} className="nomo-mark" />
      <line x1={N.trX} y1={trY(tr)} x2={N.taX} y2={taY(ta)} className="nomo-line1" />
      <circle cx={cross} cy={N.refY} r={4.5} className="nomo-cross" />
      {/* Regla */}
      <g className="nomo-ruler ok">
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
      <circle cx={arcPoint(arc, ang).x} cy={arcPoint(arc, ang).y} r={4} className="nomo-hit" />
    </svg>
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
