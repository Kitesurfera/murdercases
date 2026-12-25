// Huellas de calzado (fase 25), paso a paso como en el laboratorio del criminalista:
//  1. Catálogo: compara el dibujo de la suela de la escena con el catálogo y busca el modelo (hay modelos de la misma
//     familia casi iguales). En automático la app ya ha reducido la búsqueda a esa familia.
//  2. Desgaste: la suela se gasta por donde más se pisa; esa misma marca está en las huellas que se alejan.
//  3. Zancada: en el rastro, la longitud del paso da la estatura (paso ÷ 0,43). La app la calcula en automático; en
//     manual la calcula el jugador.
//  4. Talla: la longitud de la huella da la talla EU (1,5 × longitud − 2).
import { useId, useMemo, type ReactNode } from 'react';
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

  // El último modelo tocado se ve en transparencia encima de la huella: ahí se nota si casa
  const [over, setOver] = useDraft<string | null>('over', solved ? d.model : null, !solved);
  const pickModel = (m: string) => {
    setOver(m);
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
          <p className="muted small">{manual ? T.catalogHelp : T.autoCatalog}</p>
          <div className="shoe-photo">
            <GroundPrint tread={MODELS[d.model].tread} variant={MODELS[d.model].variant} seed={d.seed} over={over ? MODELS[over] : undefined} fits={over === d.model} />
          </div>
          <fieldset className="bpa-q shoe-catalog" data-q="model">
            <legend>{T.modelQ}</legend>
            <div className="shoe-grid" tabIndex={0}>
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
                  <SolePrint tread={MODELS[m].tread} variant={MODELS[m].variant} />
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
          <div className="shoe-photo">
            <SoleWear wear={d.wear} tread={MODELS[d.model].tread} variant={MODELS[d.model].variant} />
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
          <div className="shoe-photo">
            <GroundPrint tread={MODELS[d.model].tread} variant={MODELS[d.model].variant} seed={d.seed} len={d.printLen} />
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

/** Barro visto de cerca: el grano, la luz rasante y lo que se hunde. `id`: para no repetir los filtros. */
function MudDefs({ id, seed }: { id: string; seed: number }) {
  return (
    <>
      <filter id={`${id}-mud`} x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035 0.045" numOctaves="5" seed={seed % 97} result="n" />
        <feDiffuseLighting in="n" surfaceScale="5" diffuseConstant="1.05" lightingColor="#b08e66">
          <feDistantLight azimuth="215" elevation="48" />
        </feDiffuseLighting>
      </filter>
      {/* La suela, hundida: sombra en un borde y luz en el otro */}
      <filter id={`${id}-sink`} x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.12" numOctaves="3" seed={(seed % 89) + 3} result="w" />
        <feDisplacementMap in="SourceAlpha" in2="w" scale="2.6" xChannelSelector="R" yChannelSelector="G" result="d" />
        <feGaussianBlur in="d" stdDeviation="0.55" result="soft" />
        <feOffset in="soft" dx="-1.1" dy="-1.3" result="up" />
        <feFlood floodColor="#1c0f04" floodOpacity="0.78" result="dark" />
        <feComposite in="dark" in2="soft" operator="in" result="hole" />
        <feComposite in="soft" in2="up" operator="out" result="lip" />
        <feFlood floodColor="#ffe3b4" floodOpacity="0.85" result="lit" />
        <feComposite in="lit" in2="lip" operator="in" result="edge" />
        <feOffset in="soft" dx="-1.8" dy="-2" result="far" />
        <feFlood floodColor="#000" floodOpacity="0.4" result="sh" />
        <feComposite in="sh" in2="far" operator="in" result="cast" />
        <feMerge>
          <feMergeNode in="cast" />
          <feMergeNode in="hole" />
          <feMergeNode in="edge" />
        </feMerge>
      </filter>
    </>
  );
}

/** La huella en el barro, con la escuadra de fotografiar al lado. `over`: la suela del catálogo, en transparencia. */
function GroundPrint({ tread, variant, seed, over, fits, len }: { tread: SoleTread; variant: number; seed: number; over?: { tread: SoleTread; variant: number }; fits?: boolean; len?: number }) {
  const id = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const rot = ((seed % 11) - 5) * 0.8;
  // La escuadra mide de verdad: si se da la longitud, la puntera y el talón caen en ella
  const cm = len ? 190 / len : 7;
  const n = Math.floor(204 / cm);
  return (
    <svg className="shoe-ground" viewBox="0 0 160 220" role="img" aria-hidden="true">
      <defs>
        <MudDefs id={id} seed={seed} />
        <clipPath id={`${id}-c`}>
          <path d={SOLE} />
        </clipPath>
        <radialGradient id={`${id}-v`} cx="0.42" cy="0.45" r="0.8">
          <stop offset="0.45" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.6" />
        </radialGradient>
      </defs>
      <rect width="160" height="220" fill="#7b6044" />
      <rect width="160" height="220" filter={`url(#${id}-mud)`} />
      <g transform={`translate(22 10) rotate(${len ? 0 : rot} 40 100)`}>
        <path d={SOLE} fill="#2a1706" opacity="0.34" />
        <g filter={`url(#${id}-sink)`}>
          <path d={SOLE} fill="none" stroke="#000" strokeWidth="2.6" />
          <g clipPath={`url(#${id}-c)`} className="shoe-raw">
            {treadShapes(tread, variant)}
          </g>
        </g>
        {over && (
          <g className={`shoe-over ${fits ? 'fits' : ''}`} key={`${over.tread}${over.variant}`}>
            <path d={SOLE} fill="none" strokeWidth="1.8" />
            <g clipPath={`url(#${id}-c)`}>{treadShapes(over.tread, over.variant)}</g>
          </g>
        )}
      </g>
      <rect width="160" height="220" fill={`url(#${id}-v)`} />
      <g transform="translate(122 8)">
        <rect width="22" height="204" fill="#f6f3ea" />
        <rect x="-22" y="184" width="44" height="20" fill="#f6f3ea" />
        {Array.from({ length: n + 1 }, (_, i) => (
          <g key={i}>
            {i < n && <rect x="0" y={7 + i * cm} width="5" height={cm} fill={i % 2 ? '#f6f3ea' : '#14110c'} />}
            {i % 5 === 0 && (
              <text x="8" y={7 + i * cm + 2.6} className="shoe-cm">
                {i}
              </text>
            )}
          </g>
        ))}
        <text x="-17" y="198" className="shoe-cm">
          cm
        </text>
      </g>
    </svg>
  );
}

/** Dibujo de una suela para la ficha del catálogo: el contorno y su dibujo, en tinta. */
export function SolePrint({ tread, variant }: { tread: SoleTread; variant: number }) {
  const id = useId().replace(/[^a-zA-Z0-9-]/g, '');
  return (
    <svg className="shoe-sole" viewBox={`0 0 ${W} ${H}`} role="img" aria-hidden="true">
      <defs>
        <clipPath id={id}>
          <path d={SOLE} />
        </clipPath>
      </defs>
      <path d={SOLE} className="shoe-outline" />
      <g clipPath={`url(#${id})`}>{treadShapes(tread, variant)}</g>
    </svg>
  );
}

/** La suela de goma vista desde abajo: donde más se pisa, el dibujo se ha borrado y brilla. */
function SoleWear({ wear: show, tread, variant }: { wear: ShoeWear; tread: SoleTread; variant: number }) {
  const spot: Record<ShoeWear, { cx: number; cy: number; rx: number; ry: number }[]> = {
    'heel-out': [{ cx: 57, cy: 168, rx: 15, ry: 20 }],
    'heel-in': [{ cx: 23, cy: 168, rx: 15, ry: 20 }],
    forefoot: [{ cx: 40, cy: 46, rx: 25, ry: 22 }],
    even: [
      { cx: 40, cy: 46, rx: 23, ry: 20 },
      { cx: 40, cy: 168, rx: 20, ry: 19 },
    ],
  };
  const id = useId().replace(/[^a-zA-Z0-9-]/g, '');
  return (
    <svg className="shoe-ground" viewBox="0 0 160 220" role="img" aria-hidden="true">
      <defs>
        <clipPath id={`${id}-c`}>
          <path d={SOLE} />
        </clipPath>
        <radialGradient id={`${id}-w`}>
          <stop offset="0.5" stopColor="#000" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-g`} cx="0.4" cy="0.35">
          <stop offset="0" stopColor="#d9dde2" stopOpacity="0.75" />
          <stop offset="1" stopColor="#9aa0a8" stopOpacity="0" />
        </radialGradient>
        <mask id={`${id}-m`}>
          <rect width="80" height="200" fill="#fff" />
          {spot[show].map((e, i) => (
            <ellipse key={i} {...e} fill={`url(#${id}-w)`} />
          ))}
        </mask>
        <filter id={`${id}-r`} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="0.7" result="b" />
          <feSpecularLighting in="b" surfaceScale="3" specularConstant="0.9" specularExponent="14" lightingColor="#e6ebf0" result="s">
            <feDistantLight azimuth="225" elevation="42" />
          </feSpecularLighting>
          <feComposite in="s" in2="SourceAlpha" operator="in" result="t" />
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="t" />
          </feMerge>
        </filter>
        <linearGradient id={`${id}-t`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c9c2b0" />
          <stop offset="1" stopColor="#8e8670" />
        </linearGradient>
      </defs>
      <rect width="160" height="220" fill={`url(#${id}-t)`} />
      <ellipse cx="86" cy="116" rx="42" ry="98" fill="#0005" />
      <g transform="translate(40 8)">
        <path d={SOLE} fill="#23262b" stroke="#0a0b0d" strokeWidth="2.5" filter={`url(#${id}-r)`} />
        <g clipPath={`url(#${id}-c)`}>
          <g mask={`url(#${id}-m)`} filter={`url(#${id}-r)`} className="shoe-rubber">
            {treadShapes(tread, variant)}
          </g>
          {spot[show].map((e, i) => (
            <ellipse key={i} {...e} fill={`url(#${id}-g)`} />
          ))}
        </g>
      </g>
    </svg>
  );
}

/** El rastro: pisadas en el barro y la cinta métrica del paso entre ellas. */
function Trail({ step, label }: { step: number; label: string }) {
  const id = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const at = [
    [16, 74],
    [116, 26],
    [216, 74],
  ];
  return (
    <svg className="shoe-trail" viewBox="0 0 300 170" role="img" aria-label={label}>
      <defs>
        <MudDefs id={id} seed={step} />
        <clipPath id={`${id}-c`}>
          <path d={SOLE} />
        </clipPath>
      </defs>
      <rect width="300" height="170" fill="#7b6044" />
      <rect width="300" height="170" filter={`url(#${id}-mud)`} />
      {at.map(([x, y], i) => (
        <g key={i} transform={`translate(${x + 76} ${y - 6}) rotate(90) scale(0.38)`}>
          <path d={SOLE} fill="#2a1706" opacity="0.4" />
          <g filter={`url(#${id}-sink)`}>
            <path d={SOLE} fill="none" stroke="#000" strokeWidth="5" />
            <g clipPath={`url(#${id}-c)`} className="shoe-raw">
              {treadShapes('bars', 0)}
            </g>
          </g>
        </g>
      ))}
      {/* La cinta, de talón a talón */}
      <g transform="translate(16 128)">
        <path d="M0 -46 V-4 M100 -70 V-4" stroke="#ffd23a" strokeWidth="1.4" strokeDasharray="4 3" />
        <rect x="0" y="-4" width="100" height="15" fill="#ffd23a" />
        {Array.from({ length: 21 }, (_, i) => (
          <line key={i} x1={i * 5} x2={i * 5} y1="-4" y2={i % 5 ? 0 : 5} stroke="#1a1405" strokeWidth="0.8" />
        ))}
        <rect x="-5" y="-6" width="6" height="19" rx="1" fill="#b8bcc2" />
        <rect x="100" y="-9" width="24" height="25" rx="4" fill="#d42a35" />
        <text x="50" y="30" className="shoe-step">
          {step} cm
        </text>
      </g>
    </svg>
  );
}
