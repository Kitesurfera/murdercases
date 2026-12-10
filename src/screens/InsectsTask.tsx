// Insectos del cadáver (fase 23), paso a paso como en el laboratorio de entomología:
//  1. Especie: la mosca adulta y una clave de dos o tres preguntas (brillo metálico, color, bandas).
//  2. Muestras: cada una con la lupa (ranuras de los espiráculos, buche, cápsula) y la regla; luego, la más vieja.
//  3. Grados-hora: la tabla de desarrollo de la especie dice cuántos necesita la muestra más vieja.
//  4. Temperaturas: bloques de 6 h hacia atrás desde la recogida, corregidos al lugar y sin lo que no pasa del umbral;
//     el bloque en que la suma llega a lo necesario es el de la puesta.
//     En modo automático la app hace las cuentas; en manual el jugador pone la corrección, el umbral y los dos
//     primeros bloques, y la app suma el resto.
import { useMemo } from 'react';
import { SPECIES, STAGES, blockAdh, blockStart, cumulative, insectBlock, keyPath, l3Table, oldest, sceneTemp, slitsOf, specimenAdh } from '../game/insects';
import { blockLabel } from '../game/insectText';
import { clockText } from '../game/forensicText';
import type { FlySpecies, FlyStage, InsectSpecimen, InsectsTask } from '../game/types';
import { useT } from '../i18n';
import { useDraft } from '../lib/draft';
import { feedback, toast } from '../ui/Kit';
import { Steps, useSubmit } from './BallisticsTask';
import { NumInput, Question } from './BloodTask';

/** Bloques que el jugador suma a mano en el modo manual antes de que la app haga el resto. */
const HAND_ROWS = 2;
const p2 = (n: number) => String(n).padStart(2, '0');
const good = () => feedback('success', 15);
const bad = (msg: string) => (feedback('error', [60, 30, 60]), toast(msg, 'bad'));

export function InsectsExam({ task, solved, onSubmit }: { task: InsectsTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f, lang } = useT();
  const T = s.ins;
  const d = task.insects;
  const sp = SPECIES[d.species];
  const manual = d.calc === 'manual' && !solved;
  const path = useMemo(() => keyPath(d.species), [d.species]);
  const old = useMemo(() => oldest(d.specimens), [d.specimens]);
  const need = specimenAdh(d.species, old);
  const cum = useMemo(() => cumulative(d, sp.base), [d, sp.base]);
  const right = useMemo(() => insectBlock(d), [d]);
  const sizable = (x: InsectSpecimen) => x.stage === 'l3';

  const [step, setStep] = useDraft<number>('step', 0, !solved);
  const [keys, setKeys] = useDraft<number>('keys', solved ? path.length : 0, !solved);
  const [seen, setSeen] = useDraft<string[]>('seen', solved ? d.specimens.map((x) => x.id) : [], !solved);
  const [stages, setStages] = useDraft<Record<string, FlyStage>>('stages', manual ? {} : Object.fromEntries(d.specimens.map((x) => [x.id, x.stage])), !solved);
  const [lens, setLens] = useDraft<Record<string, number>>('mm', manual ? {} : Object.fromEntries(d.specimens.filter(sizable).map((x) => [x.id, x.mm])), !solved);
  const [oldId, setOldId] = useDraft<string | null>('old', solved ? old.id : null, !solved);
  const [needIn, setNeedIn] = useDraft<number | undefined>('need', manual ? undefined : need, !solved);
  const [offIn, setOffIn] = useDraft<number | undefined>('off', manual ? undefined : d.offset, !solved);
  const [baseIn, setBaseIn] = useDraft<number | undefined>('base', manual ? undefined : sp.base, !solved);
  const [hand, setHand] = useDraft<number>('hand', manual ? 0 : HAND_ROWS, !solved);
  const [pick, setPick] = useDraft<string | null>('pick', solved ? task.answer : null, !solved);
  const { busy, shake, send } = useSubmit(onSubmit);

  const speciesOk = keys >= path.length;
  const specimensOk = d.specimens.every((x) => seen.includes(x.id) && stages[x.id] === x.stage && (!sizable(x) || lens[x.id] === x.mm));
  const oldOk = oldId === old.id;
  const needOk = needIn !== undefined;
  const tableOk = offIn !== undefined && baseIn !== undefined && hand >= HAND_ROWS;
  const unlocked = [true, speciesOk, speciesOk && specimensOk && oldOk, speciesOk && specimensOk && oldOk && needOk];
  const nf = (v: number) => v.toLocaleString(lang, { maximumFractionDigits: 1 });
  const signed = (v: number) => (v > 0 ? `+${nf(v)}` : nf(v));
  const at = `${p2(d.date.d)}/${p2(d.date.m)} ${clockText(lang, d.at)}`;

  const answerKey = (k: number, v: boolean | string) => {
    if (path[k].a === v) {
      good();
      setKeys(k + 1);
    } else bad(T.wrongKey);
  };

  return (
    <div className={`bpa ins ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <Steps labels={T.steps} step={step} unlocked={unlocked} onGo={setStep} />

      {step === 0 && (
        <div className="bpa-pane">
          <h4>{T.adult}</h4>
          <div className="tech-view">
            <Fly species={d.species} label={T.adult} />
          </div>
          <p className="muted small">{T.keyHelp}</p>
          <ol className="ins-key">
            {path.slice(0, Math.min(keys + 1, path.length)).map((k, i) => {
              const done = i < keys;
              const opts: { v: boolean | string; label: string }[] =
                k.q === 'color'
                  ? [
                      { v: 'blue', label: T.blue },
                      { v: 'green', label: T.green },
                    ]
                  : [
                      { v: true, label: T.yes },
                      { v: false, label: T.no },
                    ];
              return (
                <li key={i} className={done ? 'done' : ''} data-key={k.q}>
                  <span>{T.keyQ[k.q]}</span>
                  <span className="bpa-chips">
                    {opts.map((o) => (
                      <button
                        key={String(o.v)}
                        type="button"
                        className={`chip ${done && o.v === k.a ? 'active' : ''}`}
                        aria-pressed={done && o.v === k.a}
                        disabled={done}
                        data-ans={String(o.v)}
                        onClick={() => answerKey(i, o.v)}
                      >
                        {o.label}
                      </button>
                    ))}
                  </span>
                </li>
              );
            })}
          </ol>
          {speciesOk && (
            <>
              <p className="bpa-origin" data-species={d.species}>
                🪰 {f(T.speciesIs, { sp: T.species[d.species] })}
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
          <p className="muted small">{T.specimensHelp}</p>
          <ul className="dtod-signs ins-specimens">
            {d.specimens.map((x, i) => {
              const open = seen.includes(x.id);
              const st = stages[x.id];
              return (
                <li key={x.id} className="dtod-sign ins-specimen" data-specimen={x.id} data-done={open && st === x.stage && (!sizable(x) || lens[x.id] === x.mm) ? 1 : 0}>
                  <div className="dtod-sign-head">
                    <b>{f(T.sample, { n: i + 1 })}</b> <span className="muted small">· {T.where[x.where]}</span>
                    {!open && (
                      <button type="button" className="btn btn-ghost btn-sm" data-act="lens" onClick={() => (feedback('tap', 8), setSeen([...seen, x.id]))}>
                        🔎 {T.look}
                      </button>
                    )}
                  </div>
                  <Specimen x={x} ruler={T.length} />
                  {open && (
                    <>
                      <Lens x={x} />
                      <p className="dtod-obs" data-obs={x.stage}>
                        {obsText(T, x)}
                      </p>
                    </>
                  )}
                  {open && manual && st !== x.stage && (
                    <div className="dtod-pick">
                      <span className="muted small">{T.pickStage}</span>
                      <div className="bpa-chips">
                        {STAGES.filter((k) => sp.adh[k] !== undefined).map((k) => (
                          <button
                            key={k}
                            type="button"
                            className="chip"
                            data-stage={k}
                            onClick={() => (k === x.stage ? (good(), setStages({ ...stages, [x.id]: k })) : bad(T.wrongStage))}
                          >
                            {T.stages[k]}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {open && st === x.stage && (
                    <p className="dtod-iv">
                      → <b>{T.stages[x.stage]}</b>
                      {sizable(x) && (
                        <>
                          {' · '}
                          {T.length}:{' '}
                          <NumInput
                            id={`mm-${x.id}`}
                            label={`${T.length} ${f(T.sample, { n: i + 1 })}`}
                            unit="mm"
                            value={lens[x.id]}
                            check={(v) => v === x.mm}
                            bad={T.badLength}
                            okLabel="OK"
                            format={(v) => String(v)}
                            onOk={(v) => setLens({ ...lens, [x.id]: v })}
                          />
                        </>
                      )}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
          {specimensOk && (
            <Question
              q={T.oldestQ}
              name="oldest"
              options={d.specimens.map((x, i) => ({ id: x.id, label: f(T.sample, { n: i + 1 }) }))}
              value={oldId}
              disabled={oldOk}
              onPick={(id) => (id === old.id ? (good(), setOldId(id)) : bad(T.wrongOldest))}
            />
          )}
          {specimensOk && oldOk && (
            <button className="btn btn-primary btn-block" data-act="bpa-next" onClick={() => setStep(2)}>
              {T.next} →
            </button>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="bpa-pane">
          <h4>{f(T.table, { sp: T.species[d.species] })}</h4>
          <p className="muted small" data-base={sp.base}>
            🌡️ {f(T.base, { t: sp.base })}
          </p>
          <table className="bpa-table ins-dev">
            <thead>
              <tr>
                <th>{T.stageCol}</th>
                <th>{T.adhCol}</th>
              </tr>
            </thead>
            <tbody>
              {STAGES.filter((k) => sp.adh[k] !== undefined).map((k) => (
                <tr key={k} className={old.stage === k ? 'mark' : ''}>
                  <th>{T.stages[k]}</th>
                  <td>{k === 'l3' ? `${nf(sp.adh.l3!)}–${nf(sp.adh.post!)}` : nf(sp.adh[k]!)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <h4>{T.l3Table}</h4>
          <table className="bpa-table ins-l3">
            <tbody>
              {l3Table(d.species).map((r) => (
                <tr key={r.mm} data-mm={r.mm}>
                  <th>
                    {r.mm} {T.mmCol}
                  </th>
                  <td>{nf(r.adh)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="bpa-origin">
            🪱 {T.needQ}:{' '}
            <NumInput id="need" label={T.needQ} unit="" value={needIn} check={(v) => v === need} bad={T.badNeed} okLabel="OK" format={nf} onOk={setNeedIn} />
          </p>
          {needOk && (
            <>
              <p className="bpa-origin" data-need={need}>
                {f(T.need, { n: nf(need) })}
              </p>
              <button className="btn btn-primary btn-block" data-act="bpa-next" onClick={() => setStep(3)}>
                {T.next} →
              </button>
            </>
          )}
        </div>
      )}

      {step === 3 && (
        <div className="bpa-pane">
          <p className="dtod-scene">
            <b>{T.scene}:</b> {task.scene}
          </p>
          <p className="muted small">{f(T.tempsHelp, { t: at })}</p>
          {manual && (
            <div className="ins-setup">
              <p className="bpa-origin">
                🏠 {T.offsetQ}:{' '}
                <NumInput id="offset" label={T.offsetQ} unit="°C" value={offIn} check={(v) => v === d.offset} bad={T.badOffset} okLabel="OK" format={signed} onOk={setOffIn} />
              </p>
              <p className="bpa-origin">
                🌡️ {T.baseQ}:{' '}
                <NumInput id="base" label={T.baseQ} unit="°C" value={baseIn} check={(v) => v === sp.base} bad={T.badBase} okLabel="OK" format={nf} onOk={setBaseIn} />
              </p>
            </div>
          )}
          {!manual && <p className="muted small">{T.autoAll}</p>}
          <div className="ins-temps-wrap" tabIndex={0} role="region" aria-label={T.steps[3]}>
            <table className="bpa-table ins-temps" data-need={need}>
              <thead>
                <tr>
                  <th>{T.blockCol}</th>
                  <th>{T.station}</th>
                  <th>{T.sceneCol}</th>
                  <th>{T.adhBlock}</th>
                  <th>{T.cum}</th>
                </tr>
              </thead>
              <tbody>
                {d.temps.map((t, k) => {
                  const ready = offIn !== undefined && baseIn !== undefined;
                  const shown = ready && k < hand;
                  const auto = tableOk;
                  const min = blockStart(d, k);
                  const label = blockLabel(d.date, min);
                  return (
                    <tr key={k} data-block={k} className={solved && k === right ? 'mark' : ''}>
                      <th>{label}</th>
                      <td>{nf(t)}</td>
                      <td>{ready ? nf(sceneTemp(d, k)) : '·'}</td>
                      <td>
                        {shown || auto ? (
                          nf(blockAdh(sceneTemp(d, k), sp.base))
                        ) : ready && k === hand ? (
                          <NumInput
                            id={`row-${k}`}
                            label={f(T.rowQ, { b: label })}
                            unit=""
                            value={undefined}
                            check={(v) => v === blockAdh(sceneTemp(d, k), sp.base)}
                            bad={T.badRow}
                            okLabel="OK"
                            format={nf}
                            onOk={() => setHand(k + 1)}
                          />
                        ) : (
                          '·'
                        )}
                      </td>
                      <td data-cum={auto ? cum[k] : ''}>{auto ? nf(cum[k]) : '·'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {manual && tableOk && <p className="good small">✓ {T.autoRest}</p>}
          {solved && right >= 0 && <p className="bpa-origin">{f(T.reached, { n: nf(need), b: blockLabel(d.date, blockStart(d, right)) })}</p>}
          {tableOk && (
            <>
              <p className="muted small">
                🪱 {f(T.need, { n: nf(need) })} {T.blockHelp}
              </p>
              <Question q={task.question} options={task.options} value={pick} disabled={solved} name="block" onPick={setPick} />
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

type InsStrings = ReturnType<typeof useT>['s']['ins'];

function obsText(T: InsStrings, x: InsectSpecimen): string {
  if (x.stage === 'egg') return T.eggs;
  if (x.stage === 'pupa') return T.shell;
  return `${T.slits[slitsOf(x.stage) - 1]} · ${x.stage === 'post' ? T.empty : T.crop}`;
}

// ================================================================ Dibujos

/** La mosca adulta vista desde arriba: el color y el brillo salen de la especie. */
export function Fly({ species, label }: { species: FlySpecies; label: string }) {
  const look = SPECIES[species].look;
  const base = look.color === 'blue' ? ['#1d3778', '#4f7fe0', '#bcd3ff'] : look.color === 'green' ? ['#155a33', '#2fae63', '#c8f5d8'] : ['#55565a', '#8a8b90', '#8a8b90'];
  const id = `fly-${species}`;
  return (
    <svg className="ins-fly" viewBox="0 0 220 170" role="img" aria-label={label} data-fly={species}>
      <defs>
        <radialGradient id={`${id}-g`} cx="38%" cy="32%" r="70%">
          <stop offset="0" stopColor={base[2]} />
          <stop offset={look.metallic ? '0.25' : '0.9'} stopColor={base[1]} />
          <stop offset="1" stopColor={base[0]} />
        </radialGradient>
      </defs>
      {/* Patas */}
      <g className="ins-legs">
        {[-1, 1].map((sd) =>
          [0, 1, 2].map((i) => (
            <polyline key={`${sd}${i}`} points={`${110 + sd * 12},${72 + i * 12} ${110 + sd * (34 + i * 4)},${62 + i * 18} ${110 + sd * (48 + i * 6)},${78 + i * 22}`} />
          )),
        )}
      </g>
      {/* Alas con venación longitudinal */}
      {[{ cx: 82, cy: 88, rot: 32 }, { cx: 138, cy: 88, rot: -32 }].map((w, wi) => (
        <g key={wi} transform={`rotate(${w.rot} ${w.cx} ${w.cy})`}>
          <ellipse cx={w.cx} cy={w.cy} rx={18} ry={52} className="ins-wing" />
          <g className="ins-vein" aria-hidden="true">
            {[-9, -4, 1, 6, 11].map((dx, i) => (
              <path key={i} d={`M${w.cx + dx * 0.5},${w.cy - 46} Q${w.cx + dx * 1.4},${w.cy - 4} ${w.cx + dx},${w.cy + 46}`} fill="none" />
            ))}
            <path d={`M${w.cx - 10},${w.cy - 6} Q${w.cx},${w.cy - 2} ${w.cx + 12},${w.cy + 4}`} fill="none" />
          </g>
        </g>
      ))}
      {/* Abdomen */}
      <ellipse cx={110} cy={112} rx={24} ry={30} fill={`url(#${id}-g)`} className="ins-body" />
      {look.bands && [100, 113, 126].map((y) => <path key={y} d={`M${88},${y} Q110,${y + 7} ${132},${y}`} className="ins-band" />)}
      {!look.metallic && (
        <g className="ins-checker">
          {[0, 1, 2].map((r) => [0, 1].map((c) => <rect key={`${r}${c}`} x={98 + c * 12 + (r % 2) * 6} y={94 + r * 12} width={6} height={9} />))}
        </g>
      )}
      {/* Tórax y cabeza */}
      <ellipse cx={110} cy={70} rx={19} ry={17} fill={look.metallic ? `url(#${id}-g)` : base[0]} className="ins-body" />
      {!look.metallic && [-7, 0, 7].map((x) => <line key={x} x1={110 + x} y1={57} x2={110 + x} y2={83} className="ins-stripe" />)}
      <ellipse cx={110} cy={44} rx={15} ry={11} className="ins-head" />
      <ellipse cx={100} cy={42} rx={8} ry={9} className="ins-eye" />
      <ellipse cx={120} cy={42} rx={8} ry={9} className="ins-eye" />
      {!look.metallic && <ellipse cx={110} cy={139} rx={7} ry={4} className="ins-tip" />}
      {/* Brillo quitinoso */}
      <g className="ins-sheen" aria-hidden="true">
        <ellipse cx={101} cy={64} rx={5} ry={7} transform="rotate(-20 101 64)" />
        <ellipse cx={101} cy={103} rx={6} ry={12} transform="rotate(-18 101 103)" />
        <circle cx={97} cy={39} r={2.4} className="ins-eye-spec" />
        <circle cx={117} cy={39} r={2.4} className="ins-eye-spec" />
      </g>
    </svg>
  );
}

/** La muestra sobre una regla en milímetros. */
export function Specimen({ x, ruler }: { x: InsectSpecimen; ruler: string }) {
  const PX = 13;
  const L = 12;
  const mm = x.stage === 'egg' ? 1 : x.mm;
  const w = mm * PX;
  const y = 22;
  return (
    <svg className="ins-sample" viewBox="0 0 300 62" role="img" aria-label={ruler} data-mm={x.mm}>
      {x.stage === 'egg' ? (
        <g className="ins-eggs">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <ellipse key={i} cx={L + 6 + (i % 4) * 10 + (i > 3 ? 5 : 0)} cy={y - 3 + (i > 3 ? 8 : 0)} rx={6} ry={3.2} />
          ))}
        </g>
      ) : x.stage === 'pupa' ? (
        <g className="ins-pupa">
          <rect x={L} y={y - 10} width={w} height={20} rx={10} />
          {Array.from({ length: Math.max(3, Math.round(mm / 1.5)) }, (_, i) => (
            <line key={i} x1={L + ((i + 1) * w) / (Math.round(mm / 1.5) + 1)} y1={y - 9} x2={L + ((i + 1) * w) / (Math.round(mm / 1.5) + 1)} y2={y + 9} />
          ))}
        </g>
      ) : (
        <g className={`ins-larva ${x.stage === 'post' ? 'post' : ''}`}>
          {/* Cono segmentado: la cabeza fina a la izquierda, los espiráculos en la parte ancha. */}
          <path d={`M${L},${y} Q${L + w * 0.15},${y - 5} ${L + w * 0.5},${y - 8} L${L + w - 4},${y - 9} Q${L + w},${y} ${L + w - 4},${y + 9} L${L + w * 0.5},${y + 8} Q${L + w * 0.15},${y + 5} ${L},${y} Z`} />
          {Array.from({ length: 10 }, (_, i) => (
            <line key={i} x1={L + (w * (i + 1)) / 11} y1={y - 7} x2={L + (w * (i + 1)) / 11} y2={y + 7} />
          ))}
          {x.stage !== 'post' && <ellipse cx={L + w * 0.32} cy={y} rx={Math.max(2, w * 0.08)} ry={3.5} className="ins-crop" />}
        </g>
      )}
      <g className="ins-ruler">
        <line x1={L} y1={42} x2={L + 21 * PX} y2={42} />
        {Array.from({ length: 22 }, (_, i) => (
          <g key={i}>
            <line x1={L + i * PX} y1={42} x2={L + i * PX} y2={42 + (i % 5 ? 4 : i % 10 ? 7 : 9)} />
            {i % 5 === 0 && (
              <text x={L + i * PX} y={60} textAnchor="middle">
                {i}
              </text>
            )}
          </g>
        ))}
      </g>
    </svg>
  );
}

/** Lo que se ve con la lupa: los espiráculos traseros (ranuras) o la cápsula. */
export function Lens({ x }: { x: InsectSpecimen }) {
  const n = slitsOf(x.stage);
  return (
    <svg className="ins-lens" viewBox="0 0 120 70" aria-hidden data-slits={n}>
      <circle cx={60} cy={35} r={33} className="lens-glass" />
      {n > 0 ? (
        [-1, 1].map((sd) => (
          <g key={sd} transform={`translate(${60 + sd * 15} 35) rotate(${sd * 18})`}>
            <circle r={11} className="lens-plate" />
            {Array.from({ length: n }, (_, i) => (
              <rect key={i} x={-7} y={-6 + (i * 12) / Math.max(1, n) + (n === 1 ? 4 : 0)} width={14} height={2.6} rx={1.3} className="lens-slit" />
            ))}
          </g>
        ))
      ) : x.stage === 'pupa' ? (
        <rect x={34} y={22} width={52} height={26} rx={13} className="lens-pupa" />
      ) : (
        [0, 1, 2].map((i) => <ellipse key={i} cx={46 + i * 14} cy={35} rx={6} ry={10} className="lens-egg" />)
      )}
    </svg>
  );
}

