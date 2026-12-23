// Huellas de calzado (fase 25), paso a paso como en el laboratorio del criminalista:
//  1. Catálogo: compara el dibujo de la suela de la escena con el catálogo y busca el modelo (hay modelos de la misma
//     familia casi iguales). En automático la app ya ha reducido la búsqueda a esa familia.
//  2. Desgaste: la suela se gasta por donde más se pisa; esa misma marca está en las huellas que se alejan.
//  3. Zancada: en el rastro, la longitud del paso da la estatura (paso ÷ 0,43). La app la calcula en automático; en
//     manual la calcula el jugador.
//  4. Talla: la longitud de la huella da la talla EU (1,5 × longitud − 2).
import { useMemo, type ReactNode } from 'react';
import { MODELS, WEARS, heightFromStep, lookalikeOf, modelName, sizeFromLen } from '../game/shoe';
import { SHOE_TEXT } from '../game/shoeText';
import type { ShoeTask, ShoeWear, SoleTread } from '../game/types';
import { useT } from '../i18n';
import { useDraft } from '../lib/draft';
import { feedback, toast } from '../ui/Kit';
import { Steps, useSubmit } from './BallisticsTask';
import { NumInput, Question } from './BloodTask';

const good = () => feedback('success', 15);
const bad = (msg: string) => (feedback('error', [60, 30, 60]), toast(msg, 'bad'));

export function ShoeExam({ task, solved, onSubmit }: { task: ShoeTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f, lang } = useT();
  const T = s.shoe;
  const X = SHOE_TEXT[lang];
  const d = task.shoe;
  const manual = d.calc === 'manual' && !solved;
  const height = useMemo(() => heightFromStep(d.step), [d]);
  const nf = (v: number) => v.toLocaleString(lang);

  const [step, setStep] = useDraft<number>('step', 0, !solved);
  const [model, setModel] = useDraft<string | null>('model', solved ? d.model : null, !solved);
  const [wear, setWear] = useDraft<ShoeWear | null>('wear', solved ? d.wear : null, !solved);
  const [h, setH] = useDraft<number | undefined>('h', manual ? undefined : height, !solved);
  const [pick, setPick] = useDraft<string | null>('pick', solved ? task.answer : null, !solved);
  const { busy, shake, send } = useSubmit(onSubmit);

  const modelOk = model === d.model;
  const wearOk = wear === d.wear;
  const heightOk = h !== undefined;
  const unlocked = [true, modelOk, modelOk && wearOk, modelOk && wearOk && heightOk];

  // En manual se enseña todo el catálogo (con el parecido); en automático, solo la familia del dibujo.
  const shown = manual ? d.catalog : d.catalog.filter((m) => MODELS[m].tread === MODELS[d.model].tread);

  const pickModel = (m: string) => {
    if (m === d.model) return good(), setModel(m);
    if (lookalikeOf(d.model) === m) return bad(T.wrongFamily);
    bad(T.wrongModel);
  };
  const pickWear = (w: string) => (w === d.wear ? (good(), setWear(w as ShoeWear)) : bad(T.wearBad));

  return (
    <div className={`bpa shoe ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <Steps labels={T.steps} step={step} unlocked={unlocked} onGo={setStep} />

      {step === 0 && (
        <div className="bpa-pane">
          <h4>{T.print}</h4>
          <div className="shoe-scene tech-view">
            <SolePrint tread={MODELS[d.model].tread} variant={MODELS[d.model].variant} seed={d.seed} dirty ruler />
          </div>
          <p className="muted small">{manual ? T.catalogHelp : T.autoCatalog}</p>
          <fieldset className="bpa-q shoe-catalog" data-q="model">
            <legend>{T.modelQ}</legend>
            <div className="shoe-grid">
              {shown.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`shoe-card ${model === m ? 'picked' : ''}`}
                  aria-pressed={model === m}
                  disabled={solved || modelOk}
                  data-opt={m}
                  onClick={() => pickModel(m)}
                >
                  <SolePrint tread={MODELS[m].tread} variant={MODELS[m].variant} seed={d.seed} />
                  <span className="shoe-name">{modelName(m)}</span>
                  <span className="muted small">{X.tread[MODELS[m].tread]}</span>
                </button>
              ))}
            </div>
          </fieldset>
          {modelOk && (
            <>
              <p className="bpa-origin" data-model={d.model}>
                👟 {f(T.modelIs, { m: modelName(d.model) })}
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
          <h4>{T.wearTitle}</h4>
          <div className="shoe-scene tech-view">
            <SoleWear wear={d.wear} />
          </div>
          <p className="muted small">{T.wearHelp}</p>
          <Question q={T.wearQ} options={WEARS.map((w) => ({ id: w, label: X.wear[w] }))} value={wear} disabled={solved || wearOk} name="wear" onPick={pickWear} />
          {wearOk && (
            <>
              <p className="bpa-origin" data-wear={d.wear}>
                🥾 {f(T.wearIs, { w: X.wear[d.wear] })}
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
          <h4>{T.strideTitle}</h4>
          <Trail step={d.step} label={T.strideTitle} />
          <p className="muted small">{T.strideHelp}</p>
          <p className="bpa-origin" data-step={d.step}>
            👣 {f(T.strideLabel, { s: nf(d.step) })}
          </p>
          {manual ? (
            <p className="bpa-origin">
              📏 {T.heightQ}:{' '}
              <NumInput id="height" label={T.heightQ} unit="cm" value={h} check={(v) => v === height} bad={T.badHeight} okLabel="OK" format={(v) => nf(v)} onOk={() => setH(height)} />
            </p>
          ) : (
            <p className="bpa-origin" data-height={height}>
              📐 {f(T.stride, { s: nf(d.step), h: nf(height) })}
            </p>
          )}
          {heightOk && (
            <>
              {manual && (
                <p className="bpa-origin" data-height={height}>
                  📐 {f(T.heightIs, { h: nf(height) })}
                </p>
              )}
              <button className="btn btn-primary btn-block" data-act="bpa-next" onClick={() => setStep(3)}>
                {T.next} →
              </button>
            </>
          )}
        </div>
      )}

      {step === 3 && (
        <div className="bpa-pane">
          <h4>{T.print}</h4>
          <div className="shoe-scene tech-view">
            <SolePrint tread={MODELS[d.model].tread} variant={MODELS[d.model].variant} seed={d.seed} dirty ruler />
          </div>
          <p className="bpa-origin" data-len={d.printLen}>
            📏 {f(T.lenLabel, { l: nf(d.printLen) })}
          </p>
          <p className="muted small">{T.rulerHelp}</p>
          {!manual && (
            <p className="bpa-origin" data-size={d.size}>
              👟 {f(T.sizeIs, { l: nf(d.printLen), n: String(sizeFromLen(d.printLen)) })}
            </p>
          )}
          <Question q={task.question} options={task.options} value={pick} disabled={solved} name="size" onPick={setPick} />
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

// ================================================================ Dibujos

const W = 80;
const H = 200;
// Contorno de una suela (puntera arriba, talón abajo, con el arco marcado).
const SOLE =
  'M40 6 C62 6 73 32 71 68 C70 92 65 102 60 118 C66 134 68 160 57 184 C50 196 30 196 23 184 C12 160 14 134 20 118 C15 102 11 92 10 68 C8 32 19 6 40 6 Z';

/** Formas del dibujo de la suela según la familia y la variante. */
function treadShapes(tread: SoleTread, variant: number): ReactNode[] {
  const out: ReactNode[] = [];
  if (tread === 'chevron') {
    const up = variant === 0;
    for (let i = 0, y = 24; y < 186; y += 15, i++) {
      const dy = up ? -8 : 8;
      out.push(<polyline key={i} points={`16,${y} 40,${y + dy} 64,${y}`} className="shoe-line" />);
    }
  } else if (tread === 'waffle') {
    for (let gy = 0, y = 20; y < 188; y += 16, gy++)
      for (let x = 14; x < 70; x += 14) {
        const s = 5;
        if (variant === 0) out.push(<rect key={`${x}-${y}`} x={x - s} y={y - s} width={s * 2} height={s * 2} rx={1} className="shoe-fill" />);
        else out.push(<rect key={`${x}-${y}`} x={x - s} y={y - s} width={s * 2} height={s * 2} rx={1} transform={`rotate(45 ${x} ${y})`} className="shoe-fill" />);
      }
  } else if (tread === 'bars') {
    for (let i = 0, y = 22; y < 186; y += 13, i++) {
      if (variant === 0) out.push(<rect key={i} x={13} y={y - 3} width={54} height={6} rx={3} className="shoe-fill" />);
      else {
        out.push(<rect key={`${i}a`} x={13} y={y - 3} width={23} height={6} rx={3} className="shoe-fill" />);
        out.push(<rect key={`${i}b`} x={44} y={y - 3} width={23} height={6} rx={3} className="shoe-fill" />);
      }
    }
  } else if (tread === 'lugs') {
    let k = 0;
    for (let y = 22; y < 188; y += 15)
      for (let x = 16 + ((y / 15) % 2 === 0 ? 0 : 8); x < 70; x += 16, k++) {
        if (variant === 0) out.push(<circle key={k} cx={x} cy={y} r={4} className="shoe-fill" />);
        else out.push(<ellipse key={k} cx={x} cy={y} rx={3} ry={5} className="shoe-fill" />);
      }
  } else {
    // hex: panal
    const r = 7;
    const hexAt = (cx: number, cy: number, rot: number, key: string) => {
      const pts = Array.from({ length: 6 }, (_, j) => {
        const a = (Math.PI / 3) * j + rot;
        return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
      }).join(' ');
      return <polygon key={key} points={pts} className="shoe-line" />;
    };
    let k = 0;
    for (let row = 0, y = 24; y < 186; y += 13, row++)
      for (let x = 16 + (row % 2 ? 11 : 0); x < 70; x += 22, k++) out.push(hexAt(x, y, variant ? Math.PI / 6 : 0, `h${k}`));
  }
  return out;
}

/** Dibujo de una suela: el contorno con su dibujo; `dirty` la ensucia y gira un poco (la de la escena); `ruler`, una regla al lado. */
export function SolePrint({ tread, variant, seed, dirty, ruler }: { tread: SoleTread; variant: number; seed: number; dirty?: boolean; ruler?: boolean }) {
  const id = `sole-${tread}-${variant}-${seed}-${dirty ? 'd' : 'c'}`;
  const rot = dirty ? ((seed % 11) - 5) * 0.8 : 0;
  const smudges = useMemo(() => {
    if (!dirty) return [];
    const out: { x: number; y: number; r: number }[] = [];
    let z = seed || 1;
    const rnd = () => ((z = (z * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    for (let i = 0; i < 5; i++) out.push({ x: 12 + rnd() * 56, y: 16 + rnd() * 170, r: 3 + rnd() * 5 });
    return out;
  }, [dirty, seed]);
  return (
    <svg className={`shoe-sole ${dirty ? 'dirty' : ''}`} viewBox={`0 0 ${ruler ? W + 30 : W} ${H}`} role="img" aria-hidden="true">
      <defs>
        <clipPath id={id}>
          <path d={SOLE} />
        </clipPath>
      </defs>
      <g transform={`rotate(${rot} ${W / 2} ${H / 2})`}>
        <path d={SOLE} className="shoe-outline" />
        <g clipPath={`url(#${id})`}>{treadShapes(tread, variant)}</g>
        {dirty && <g className="shoe-smudge">{smudges.map((sm, i) => <circle key={i} cx={sm.x} cy={sm.y} r={sm.r} />)}</g>}
      </g>
      {ruler && (
        <g className="shoe-ruler" transform={`translate(${W + 6} 8)`}>
          <text className="shoe-ruler-unit" x={0} y={-2}>cm</text>
          <line x1={0} y1={0} x2={0} y2={H - 16} />
          {Array.from({ length: 13 }, (_, i) => {
            const yy = (i * (H - 16)) / 12;
            const major = i % 2 === 0;
            return (
              <g key={i}>
                <line x1={0} y1={yy} x2={major ? 9 : 5} y2={yy} />
                {major && (
                  <text className="shoe-ruler-tick" x={12} y={yy + 3}>
                    {i}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      )}
    </svg>
  );
}

/** La suela vista desde abajo con la zona más gastada sombreada. */
function SoleWear({ wear: show }: { wear: ShoeWear }) {
  const spot: Record<ShoeWear, { cx: number; cy: number; rx: number; ry: number }[]> = {
    'heel-out': [{ cx: 55, cy: 168, rx: 13, ry: 16 }],
    'heel-in': [{ cx: 25, cy: 168, rx: 13, ry: 16 }],
    forefoot: [{ cx: 40, cy: 46, rx: 22, ry: 18 }],
    even: [
      { cx: 40, cy: 46, rx: 20, ry: 16 },
      { cx: 40, cy: 168, rx: 18, ry: 16 },
    ],
  };
  const id = `wear-${show}`;
  return (
    <svg className="shoe-sole" viewBox={`0 0 ${W} ${H}`} role="img" aria-hidden="true">
      <defs>
        <clipPath id={id}>
          <path d={SOLE} />
        </clipPath>
      </defs>
      <path d={SOLE} className="shoe-outline" />
      <g clipPath={`url(#${id})`}>
        {spot[show].map((e, i) => (
          <ellipse key={i} cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} className="shoe-worn" />
        ))}
      </g>
    </svg>
  );
}

/** El rastro: dos pisadas y la cota del paso entre ellas. */
function Trail({ step, label }: { step: number; label: string }) {
  const VW = 220;
  const VH = 150;
  return (
    <svg className="shoe-trail" viewBox={`0 0 ${VW} ${VH}`} role="img" aria-label={label}>
      <g transform="translate(26 18) scale(0.42)" className="shoe-mini">
        <path d={SOLE} className="shoe-outline" />
      </g>
      <g transform="translate(150 60) scale(0.42)" className="shoe-mini">
        <path d={SOLE} className="shoe-outline" />
      </g>
      <g className="shoe-cota">
        <line x1={42} y1={120} x2={166} y2={120} />
        <line x1={42} y1={112} x2={42} y2={128} />
        <line x1={166} y1={112} x2={166} y2={128} />
        <text x={104} y={138} textAnchor="middle">
          {step} cm
        </text>
      </g>
    </svg>
  );
}
