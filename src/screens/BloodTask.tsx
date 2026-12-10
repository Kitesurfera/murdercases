// Tarea del forense: análisis de manchas de sangre, paso a paso como en un laboratorio.
//  1. Medir con el calibre digital sobre la foto con escala (ancho y largo, sin la cola).
//  2. Ángulo de impacto: arcsen(ancho ÷ largo). La app lo calcula o el jugador, con la calculadora.
//  3. Planta: tender los hilos hacia atrás y fijar la zona de convergencia.
//  4. Alzado: método de las tangentes (altura = distancia × tan α) → zona de origen → postura.
//  5. Pared: rastros proyectados por el arma → golpes mínimos.
import { Suspense, lazy, useId, useMemo, useRef, useState, type PointerEvent as RPointerEvent, type ReactElement } from 'react';
import { bloodLayout, convergence, impactAngle, TOL, type BloodLayout, type Stain } from '../game/blood';
import type { BloodTask, Posture } from '../game/types';
import { useT } from '../i18n';
import { useDraft } from '../lib/draft';
import { Loading, feedback, toast } from '../ui/Kit';
const DioramaView = lazy(() => import('../ar/DioramaView'));

const DEG = Math.PI / 180;
const r1 = (v: number) => Math.round(v * 10) / 10;
const parseNum = (v: string) => parseFloat(v.replace(',', '.').replace(/[^\d.-]/g, ''));

type Meas = Record<number, { w?: number; l?: number }>;

export function BloodExam({ task, solved, onSubmit }: { task: BloodTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f, lang } = useT();
  const B = s.bpa;
  const nf = (v: number, d: number) => v.toLocaleString(lang, { minimumFractionDigits: d, maximumFractionDigits: d });
  const lay = useMemo(() => bloodLayout(task.room, task.blood), [task]);
  const conv = useMemo(() => convergence(lay.stains), [lay]);
  const manual = task.blood.calc === 'manual';
  const cast = task.blood.castoff > 0;
  const nums = lay.stains.map((st) => st.n);
  const [ansPosture, ansBlows] = task.answer.split('-');

  const [step, setStep] = useDraft<number>('step', 0, !solved);
  const [meas, setMeas] = useDraft<Meas>('meas', solved ? Object.fromEntries(lay.stains.map((st) => [st.n, { w: st.w, l: st.l }])) : {}, !solved);
  const [angles, setAngles] = useDraft<Record<number, number>>('angles', {}, !solved);
  const [strung, setStrung] = useDraft<number[]>('strung', solved ? nums : [], !solved);
  const [convOk, setConvOk] = useDraft<boolean>('convok', solved, !solved);
  const [heights, setHeights] = useDraft<Record<number, number>>('heights', {}, !solved);
  const [posture, setPosture] = useDraft<Posture | null>('posture', solved ? (ansPosture as Posture) : null, !solved);
  const [blows, setBlows] = useDraft<number | null>('blows', solved && ansBlows ? Number(ansBlows) : null, !solved);
  const [show3d, setShow3d] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);

  const measured = (n: number) => meas[n]?.w !== undefined && meas[n]?.l !== undefined;
  const alphaOf = (n: number) => (measured(n) ? impactAngle(meas[n].w!, meas[n].l!) : 0);
  const allMeasured = nums.every(measured);
  const angleDone = (n: number) => measured(n) && (!manual || solved || angles[n] !== undefined);
  const anglesDone = allMeasured && nums.every(angleDone);
  const dist = (st: Stain) => Math.hypot(st.x - conv.x, st.z - conv.z);
  const calcH = (st: Stain) => dist(st) * Math.tan(alphaOf(st.n) * DEG);
  const hOf = (st: Stain) => (manual && !solved ? heights[st.n] : calcH(st));
  const heightsDone = convOk && lay.stains.every((st) => hOf(st) !== undefined);
  const originH = heightsDone ? lay.stains.reduce((a, st) => a + hOf(st)!, 0) / lay.stains.length : 0;

  const labels = cast ? B.steps : B.steps.slice(0, 4);
  const unlocked = [true, allMeasured, anglesDone, anglesDone && convOk, heightsDone];
  const go = (i: number) => unlocked[i] && setStep(i);

  const submit = async () => {
    if (!posture || (cast && !blows)) return;
    setBusy(true);
    const ok = await onSubmit(cast ? `${posture}-${blows}` : posture);
    setBusy(false);
    if (!ok) {
      setShake(true);
      setTimeout(() => setShake(false), 500);
    }
  };

  return (
    <div className={`bpa ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <ol className="bpa-steps" role="tablist">
        {labels.map((l, i) => (
          <li key={i} role="presentation">
            <button
              type="button"
              role="tab"
              aria-selected={step === i}
              className={`${step === i ? 'active' : ''} ${unlocked[i] ? '' : 'locked'}`}
              disabled={!unlocked[i]}
              data-step={i}
              onClick={() => go(i)}
            >
              <span className="bpa-num">{i + 1}</span> <span className="bpa-label">{l}</span>
            </button>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <MeasureStep
          lay={lay}
          meas={meas}
          setMeas={setMeas}
          solved={solved}
          floor={task.room.palette[0]}
          onDone={() => {
            feedback('success', 20);
            setStep(1);
          }}
        />
      )}

      {step === 1 && (
        <div className="bpa-pane">
          <p className="muted small">{manual && !solved ? B.anglesManual : B.anglesAuto}</p>
          <table className="bpa-table">
            <thead>
              <tr>
                <th>#</th>
                <th>{B.width}</th>
                <th>{B.length}</th>
                {(!manual || solved) && <th>{B.ratio}</th>}
                <th>α</th>
              </tr>
            </thead>
            <tbody>
              {lay.stains.map((st) => (
                <tr key={st.n}>
                  <td>{st.n}</td>
                  <td>{nf(meas[st.n]?.w ?? 0, 1)}</td>
                  <td>{nf(meas[st.n]?.l ?? 0, 1)}</td>
                  {(!manual || solved) && <td>{nf((meas[st.n]?.w ?? 0) / (meas[st.n]?.l ?? 1), 3)}</td>}
                  <td>
                    {manual && !solved ? (
                      <NumInput
                        id={`a${st.n}`}
                        label={`${B.angle} ${st.n}`}
                        unit="°"
                        value={angles[st.n]}
                        check={(v) => Math.abs(v - alphaOf(st.n)) <= TOL.calcAngle}
                        bad={f(B.angleBad, { n: st.n })}
                        okLabel={B.check}
                        format={(v) => nf(v, 1)}
                        onOk={(v) => setAngles((a) => ({ ...a, [st.n]: v }))}
                      />
                    ) : (
                      `${nf(alphaOf(st.n), 1)}°`
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {manual && !solved && <Calculator title={B.calc} />}
          {anglesDone && (
            <button className="btn btn-primary btn-block" data-act="bpa-next" onClick={() => setStep(2)}>
              {B.next} →
            </button>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="bpa-pane">
          <p className="muted small">{B.stringsHelp}</p>
          <PlanView
            lay={lay}
            conv={conv}
            strung={strung}
            convOk={convOk}
            solved={solved}
            fmt={(d) => `${nf(d, 2)} m`}
            onString={(n) => {
              if (!strung.includes(n)) {
                feedback('tap', 10);
                setStrung((xs) => [...xs, n]);
              }
            }}
            onFix={(p) => {
              if (Math.hypot(p.x - conv.x, p.z - conv.z) <= 0.2) {
                feedback('success', 25);
                setConvOk(true);
                toast(B.convOk);
              } else {
                feedback('error', [80, 40, 80]);
                toast(B.convBad, 'bad');
              }
            }}
            labels={{ fix: B.fixConv, left: f(B.stringsLeft, { n: nums.length - strung.length }), plan: B.plan }}
          />
          {convOk && (
            <button className="btn btn-primary btn-block" data-act="bpa-next" onClick={() => setStep(3)}>
              {B.next} →
            </button>
          )}
        </div>
      )}

      {step === 3 && (
        <div className="bpa-pane">
          <p className="muted small">{manual && !solved ? B.originManual : B.originAuto}</p>
          <table className="bpa-table">
            <thead>
              <tr>
                <th>#</th>
                <th>{B.distance}</th>
                <th>α</th>
                <th>{B.height}</th>
              </tr>
            </thead>
            <tbody>
              {lay.stains.map((st) => (
                <tr key={st.n}>
                  <td>{st.n}</td>
                  <td>{nf(dist(st), 2)} m</td>
                  <td>{nf(alphaOf(st.n), 1)}°</td>
                  <td>
                    {manual && !solved ? (
                      <NumInput
                        id={`h${st.n}`}
                        label={`${B.height} ${st.n}`}
                        unit="m"
                        value={heights[st.n]}
                        check={(v) => Math.abs(v - calcH(st)) <= Math.max(0.04, calcH(st) * 0.05)}
                        bad={f(B.heightBad, { n: st.n })}
                        okLabel={B.check}
                        format={(v) => nf(v, 2)}
                        onOk={(v) => setHeights((h) => ({ ...h, [st.n]: v }))}
                      />
                    ) : (
                      `${nf(calcH(st), 2)} m`
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {manual && !solved && <Calculator title={B.calc} />}
          <SideView lay={lay} dist={dist} alpha={alphaOf} h={hOf} labels={{ side: B.side, height: B.height }} fmt={(v) => nf(v, 1)} />
          {heightsDone && (
            <>
              <p className="bpa-origin" data-origin={originH.toFixed(2)}>
                🎯 <b>{f(B.origin, { h: nf(originH, 2) })}</b>
              </p>
              <p className="muted small">{B.overestimate}</p>
              <button className="btn btn-ghost btn-block" data-act="bpa-3d" onClick={() => setShow3d((v) => !v)}>
                🧵 {B.view3d}
              </button>
              {show3d && (
                <Suspense fallback={<Loading />}>
                  <DioramaView spec={task.room} blood={task.blood} real arLabel={s.play.arRealBtn} alt={task.title} />
                  <p className="muted small center">{f(s.play.realHint, { m: 4 })}</p>
                </Suspense>
              )}
              <Question
                q={B.postureQ}
                options={task.options.map((o) => ({ id: o.id, label: o.label }))}
                value={posture}
                disabled={solved}
                name="posture"
                onPick={(v) => setPosture(v as Posture)}
              />
              {cast ? (
                <button className="btn btn-primary btn-block" data-act="bpa-next" disabled={!posture} onClick={() => setStep(4)}>
                  {B.next} →
                </button>
              ) : (
                !solved && (
                  <button className="btn btn-primary btn-block" data-act="check" disabled={busy || !posture} onClick={submit}>
                    ✍️ {B.submit}
                  </button>
                )
              )}
            </>
          )}
        </div>
      )}

      {step === 4 && cast && (
        <div className="bpa-pane">
          <p className="muted small">{B.castHelp}</p>
          <CastoffWall lay={lay} color={task.room.palette[1]} label={B.wall} />
          <Question
            q={B.blowsQ}
            options={[1, 2, 3, 4, 5, 6].map((n) => ({ id: String(n), label: String(n) }))}
            value={blows === null ? null : String(blows)}
            disabled={solved}
            name="blows"
            onPick={(v) => setBlows(Number(v))}
          />
          {!solved && (
            <button className="btn btn-primary btn-block" data-act="check" disabled={busy || !posture || !blows} onClick={submit}>
              ✍️ {B.submit}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function Question({
  q,
  options,
  value,
  disabled,
  name,
  onPick,
}: {
  q: string;
  options: { id: string; label: string }[];
  value: string | null;
  disabled: boolean;
  name: string;
  onPick: (id: string) => void;
}) {
  return (
    <fieldset className="bpa-q" data-q={name}>
      <legend>{q}</legend>
      <div className="bpa-opts">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            className={`btn btn-ghost ${value === o.id ? 'picked' : ''}`}
            aria-pressed={value === o.id}
            disabled={disabled}
            data-opt={o.id}
            onClick={() => onPick(o.id)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Casilla numérica que se comprueba al pulsar: si la cuenta está bien, queda fijada. */
export function NumInput({
  id,
  label,
  unit,
  value,
  check,
  bad,
  okLabel,
  format,
  onOk,
}: {
  id: string;
  label: string;
  unit: string;
  value: number | undefined;
  check: (v: number) => boolean;
  bad: string;
  okLabel: string;
  format: (v: number) => string;
  onOk: (v: number) => void;
}) {
  const [text, setText] = useState('');
  if (value !== undefined)
    return (
      <span className="bpa-ok" data-input={id}>
        ✓ {format(value)}
        {unit === '°' ? '°' : ` ${unit}`}
      </span>
    );
  const test = () => {
    const v = parseNum(text);
    if (Number.isFinite(v) && check(v)) {
      feedback('success', 15);
      onOk(v);
    } else {
      feedback('error', [60, 30, 60]);
      toast(bad, 'bad');
    }
  };
  return (
    <span className="bpa-in">
      <input
        inputMode="decimal"
        aria-label={label}
        data-input={id}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && test()}
      />
      <button type="button" className="btn btn-sm" data-act={`ok-${id}`} aria-label={`${okLabel} ${label}`} onClick={test}>
        ✓
      </button>
    </span>
  );
}

// ---------------------------------------------------------------- Calculadora pericial

function evaluate(expr: string): number {
  // Solo números y + − × ÷, con prioridad de × y ÷.
  const tokens = expr.match(/\d*\.?\d+(?:e[-+]?\d+)?|[+\-×÷]/g) ?? [];
  const vals: number[] = [];
  const ops: string[] = [];
  let neg = false;
  let expectNum = true;
  for (const t of tokens) {
    if (expectNum) {
      if (t === '-' || t === '−') {
        neg = !neg;
        continue;
      }
      const v = parseFloat(t) * (neg ? -1 : 1);
      neg = false;
      const op = ops[ops.length - 1];
      if (op === '×' || op === '÷') {
        ops.pop();
        const a = vals.pop()!;
        vals.push(op === '×' ? a * v : a / v);
      } else vals.push(v);
      expectNum = false;
    } else {
      ops.push(t === '−' ? '-' : t);
      expectNum = true;
    }
  }
  let acc = vals[0] ?? 0;
  let k = 1;
  for (const op of ops) {
    if (op === '+') acc += vals[k++] ?? 0;
    else if (op === '-') acc -= vals[k++] ?? 0;
  }
  return acc;
}

export function Calculator({ title }: { title: string }) {
  const { lang } = useT();
  const [expr, setExpr] = useState('');
  const [out, setOut] = useState<string | null>(null);
  const dec = (0.5).toLocaleString(lang).charAt(1);
  const show = (v: number) => (Number.isFinite(v) ? String(Math.round(v * 1e4) / 1e4) : 'Error');
  const press = (k: string) => {
    feedback('tap', 5);
    if (k === 'C') {
      setExpr('');
      setOut(null);
      return;
    }
    if (k === '⌫') {
      setExpr((e) => e.slice(0, -1));
      setOut(null);
      return;
    }
    const cur = out !== null ? out : expr;
    if (k === '=') {
      const v = show(evaluate(cur));
      setOut(v);
      setExpr(v);
      return;
    }
    if (k === 'sin⁻¹' || k === 'tan') {
      const x = evaluate(cur);
      const v = k === 'tan' ? Math.tan(x * DEG) : Math.asin(x) / DEG;
      const sv = show(v);
      setOut(sv);
      setExpr(sv);
      return;
    }
    setOut(null);
    setExpr((e) => (out !== null && /[\d.]/.test(k) ? k : e + k));
  };
  const keys = ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', '=', '+', 'C', '⌫', 'sin⁻¹', 'tan'];
  const display = (out ?? expr).replace(/\./g, dec) || '0';
  return (
    <div className="calc" role="group" aria-label={title}>
      <div className="calc-head">
        🧮 {title} <span className="muted small">(°)</span>
      </div>
      <output className="calc-display" data-calc-display>
        {display}
      </output>
      <div className="calc-keys">
        {keys.map((k) => (
          <button key={k} type="button" className={`calc-key ${/[÷×−+=]/.test(k) ? 'op' : ''} ${k.length > 2 ? 'fn' : ''}`} data-key={k} onClick={() => press(k === '−' ? '-' : k)}>
            {k === '.' ? dec : k}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Paso 1: medir con el calibre

/** Contorno de la mancha (mm): elipse con el borde algo festoneado, cola hacia +x y gotitas satélite. */
export function stainShape(st: Stain, cx: number, cy: number) {
  const rx = st.l / 2;
  const ry = st.w / 2;
  let seed = st.seed;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const ph = rnd() * 6;
  const pts: string[] = [];
  for (let i = 0; i < 96; i++) {
    const t = (i / 96) * Math.PI * 2;
    const k = 1 + 0.012 * Math.sin(11 * t + ph) + 0.006 * Math.sin(23 * t + ph * 2);
    pts.push(`${(cx + Math.cos(t) * rx * k).toFixed(3)},${(cy + Math.sin(t) * ry * k).toFixed(3)}`);
  }
  const x0 = cx + rx * 0.86;
  const hw = ry * 0.5;
  const tip = cx + rx + st.tail;
  const tail = `M${x0},${cy - hw} Q${cx + rx + st.tail * 0.35},${cy - hw * 0.35} ${tip},${cy + (rnd() - 0.5) * 0.2} Q${cx + rx + st.tail * 0.35},${cy + hw * 0.35} ${x0},${cy + hw} Z`;
  const sats = Array.from({ length: 2 + Math.floor(rnd() * 3) }, () => ({
    x: tip + 0.4 + rnd() * st.tail * 0.6,
    y: cy + (rnd() - 0.5) * st.w * 0.6,
    r: 0.12 + rnd() * 0.22,
  }));
  return { body: `M${pts.join(' L')} Z`, tail, sats };
}

/** Encuadre de la foto (mm): la mancha a la derecha de la regla vertical y por encima de la horizontal. */
function photoGeom(st: Stain) {
  const W = Math.max(18, st.l + st.tail * 1.6 + 7);
  const H = Math.max(st.w * 3.2 + 3.4, W * 0.62);
  return { W, H, cx: Math.max(W * 0.42, st.l / 2 + 4.2), cy: (H - 2.8) / 2 + 0.2 };
}

function MeasureStep({
  lay,
  meas,
  setMeas,
  solved,
  floor,
  onDone,
}: {
  lay: BloodLayout;
  meas: Meas;
  setMeas: (fn: (m: Meas) => Meas) => void;
  solved: boolean;
  floor: string;
  onDone: () => void;
}) {
  const { s, f, lang } = useT();
  const B = s.bpa;
  const nf = (v: number, d: number) => v.toLocaleString(lang, { minimumFractionDigits: d, maximumFractionDigits: d });
  const firstOpen = lay.stains.find((st) => !(meas[st.n]?.w && meas[st.n]?.l))?.n ?? 1;
  const [cur, setCur] = useState(firstOpen);
  const [mode, setMode] = useState<'l' | 'w'>(meas[firstOpen]?.l ? 'w' : 'l');
  const st = lay.stains.find((x) => x.n === cur)!;
  const { W, H, cx, cy } = photoGeom(st);
  const shape = useMemo(() => stainShape(st, cx, cy), [st, cx, cy]);
  const fid = `bp${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  const init = (m: 'l' | 'w') => (m === 'l' ? [r1(cx - st.l / 2 - 1.6), r1(cx + st.l / 2 + st.tail * 0.7 + 1)] : [r1(cy - st.w / 2 - 1.3), r1(cy + st.w / 2 + 1.3)]);
  const [jaws, setJaws] = useState<number[]>(() => init(mode));
  const [sel, setSel] = useState(0);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<number | null>(null);
  const reading = r1(Math.abs(jaws[1] - jaws[0]));

  const pick = (n: number, m: 'l' | 'w' = 'l') => {
    setCur(n);
    setMode(m);
    const s2 = lay.stains.find((x) => x.n === n)!;
    const { cx: c2x, cy: c2y } = photoGeom(s2);
    setJaws(m === 'l' ? [r1(c2x - s2.l / 2 - 1.6), r1(c2x + s2.l / 2 + s2.tail * 0.7 + 1)] : [r1(c2y - s2.w / 2 - 1.3), r1(c2y + s2.w / 2 + 1.3)]);
    setSel(0);
  };
  const switchMode = (m: 'l' | 'w') => {
    setMode(m);
    setJaws(init(m));
    setSel(0);
  };
  const toSvg = (e: RPointerEvent) => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    return mode === 'l' ? p.x : p.y;
  };
  const down = (e: RPointerEvent<SVGSVGElement>) => {
    if (solved) return;
    const v = toSvg(e);
    const i = Math.abs(v - jaws[0]) <= Math.abs(v - jaws[1]) ? 0 : 1;
    drag.current = i;
    setSel(i);
    e.currentTarget.setPointerCapture(e.pointerId);
    setJaws((j) => j.map((x, k) => (k === i ? r1(v) : x)));
  };
  const move = (e: RPointerEvent<SVGSVGElement>) => {
    if (drag.current === null) return;
    const v = toSvg(e);
    const i = drag.current;
    setJaws((j) => j.map((x, k) => (k === i ? r1(v) : x)));
  };
  const up = () => (drag.current = null);
  const nudge = (d: number) => setJaws((j) => j.map((x, k) => (k === sel ? r1(x + d) : x)));

  const record = () => {
    const v = reading;
    const truth = mode === 'l' ? st.l : st.w;
    if (Math.abs(v - truth) > TOL.mm + 1e-9) {
      feedback('error', [80, 40, 80]);
      toast(mode === 'l' && v >= st.l + st.tail * 0.45 ? B.tailWarn : B.offWarn, 'bad');
      return;
    }
    const next = { ...(meas[cur] ?? {}), [mode]: v };
    if (next.w !== undefined && next.l !== undefined && Math.abs(impactAngle(next.w, next.l) - impactAngle(st.w, st.l)) > TOL.angle) {
      feedback('error', [80, 40, 80]);
      toast(f(B.angleWarn, { n: cur }), 'bad');
      setMeas((m) => ({ ...m, [cur]: {} }));
      switchMode('l');
      return;
    }
    feedback('success', 15);
    const all = { ...meas, [cur]: next };
    setMeas(() => all);
    const done = (n: number) => all[n]?.w !== undefined && all[n]?.l !== undefined;
    if (next.w === undefined) switchMode('w');
    else if (next.l === undefined) switchMode('l');
    else {
      const open = lay.stains.find((x) => !done(x.n));
      if (open) pick(open.n, 'l');
      else onDone();
    }
  };

  // Regla en L (mm): marcas cada milímetro, más largas cada 5 y con número cada 5.
  const X0 = 1.8;
  const ticks: ReactElement[] = [];
  for (let x = 0; X0 + x <= W - 0.9; x += 1) {
    const big = x % 5 === 0;
    ticks.push(<line key={`t${x}`} x1={X0 + x} x2={X0 + x} y1={H - 2.8} y2={H - 2.8 + (big ? 1.1 : 0.6)} />);
    if (big && x > 0 && X0 + x < W - 3.4)
      ticks.push(
        <text key={`n${x}`} x={X0 + x} y={H - 0.75} className="ruler-num">
          {x}
        </text>,
      );
  }
  const jawLines =
    mode === 'l'
      ? jaws.map((x, i) => <line key={i} className={`jaw ${sel === i ? 'sel' : ''}`} x1={x} x2={x} y1={cy - st.w * 1.1 - 1.2} y2={cy + st.w * 1.1 + 1.2} />)
      : jaws.map((y, i) => <line key={i} className={`jaw ${sel === i ? 'sel' : ''}`} x1={cx - st.l / 2 - 1.6} x2={cx + st.l / 2 + 1.6} y1={y} y2={y} />);

  return (
    <div className="bpa-pane">
      <p className="muted small">{B.measureHelp}</p>
      <div className="bpa-chips" role="group">
        {lay.stains.map((x) => {
          const done = meas[x.n]?.w !== undefined && meas[x.n]?.l !== undefined;
          return (
            <button key={x.n} type="button" className={`chip ${cur === x.n ? 'active' : ''} ${done ? 'done' : ''}`} data-stain={x.n} onClick={() => pick(x.n, meas[x.n]?.l ? 'w' : 'l')}>
              {done ? '✓' : '🩸'} {f(B.stain, { n: x.n })}
            </button>
          );
        })}
      </div>
      <div className="seg" role="group">
        <button type="button" className={mode === 'l' ? 'active' : ''} aria-pressed={mode === 'l'} data-act="mode-l" onClick={() => switchMode('l')}>
          ⟷ {B.length} {meas[cur]?.l !== undefined ? `✓ ${nf(meas[cur].l!, 1)}` : ''}
        </button>
        <button type="button" className={mode === 'w' ? 'active' : ''} aria-pressed={mode === 'w'} data-act="mode-w" onClick={() => switchMode('w')}>
          ↕ {B.width} {meas[cur]?.w !== undefined ? `✓ ${nf(meas[cur].w!, 1)}` : ''}
        </button>
      </div>
      <div className="caliper-display" aria-live="polite" data-reading={reading.toFixed(1)}>
        <span className="lcd">{nf(reading, 1)}</span> mm
      </div>
      <svg
        ref={svgRef}
        className="stain-photo"
        viewBox={`0 0 ${W.toFixed(2)} ${H.toFixed(2)}`}
        data-stain-photo={cur}
        data-cx={cx.toFixed(3)}
        data-cy={cy.toFixed(3)}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        role="img"
        aria-label={f(B.stain, { n: cur })}
      >
        <defs>
          {/* Sangre seca: centro algo más claro y brillante, y un anillo de secado oscuro en el borde. */}
          <radialGradient id={`${fid}-sg`} cx="42%" cy="46%" r="62%">
            <stop offset="0%" stopColor="#8c1621" />
            <stop offset="55%" stopColor="#690c15" />
            <stop offset="86%" stopColor="#4a070d" />
            <stop offset="100%" stopColor="#2c0307" />
          </radialGradient>
          <radialGradient id={`${fid}-gloss`}>
            <stop offset="0%" stopColor="#fff" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <clipPath id={`${fid}-clip`}>
            <path d={shape.body} />
            <path d={shape.tail} />
          </clipPath>
          {/* Superficie: grano fino y poros (unidades en mm) */}
          <filter id={`${fid}-surf`} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="3" seed={st.seed % 97} result="n" />
            <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.25  0 0 0 0 0.2  0 0 0 0 0.14  0.42 0 0 0 -0.14" />
          </filter>
          {/* Luz rasante del flash de mano: más clara arriba a la izquierda, viñeta en las esquinas */}
          <radialGradient id={`${fid}-lit`} cx="28%" cy="22%" r="95%">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.22" />
            <stop offset="45%" stopColor="#fff" stopOpacity="0" />
            <stop offset="100%" stopColor="#3a2a18" stopOpacity="0.3" />
          </radialGradient>
        </defs>
        <rect width={W} height={H} fill="#e3dccd" />
        <rect width={W} height={H} fill={floor} opacity={0.08} />
        <rect width={W} height={H} filter={`url(#${fid}-surf)`} pointerEvents="none" />
        <g className="stain" fill={`url(#${fid}-sg)`} stroke="#2c0307" strokeWidth={0.08}>
          <path d={shape.tail} />
          <path d={shape.body} />
          {shape.sats.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={p.r} />
          ))}
        </g>
        <g clipPath={`url(#${fid}-clip)`} pointerEvents="none">
          <path d={shape.body} fill="none" stroke="#1e0204" strokeWidth={0.55} opacity={0.55} />
          <ellipse cx={cx - st.l * 0.1} cy={cy - st.w * 0.14} rx={st.l * 0.26} ry={st.w * 0.16} fill={`url(#${fid}-gloss)`} />
        </g>
        <rect width={W} height={H} fill={`url(#${fid}-lit)`} pointerEvents="none" />
        <text x={W - 0.8} y={1.9} className="evid-tag">
          #{cur}
        </text>
        <g className="ruler">
          <rect x={0.6} y={H - 2.8} width={W - 1.2} height={2.4} rx={0.2} />
          <rect x={0.6} y={0.6} width={X0 - 0.6} height={H - 3.4} rx={0.2} />
          {/* Brazo vertical de la regla en L: bloques blancos y negros de 5 mm, como las escalas fotográficas */}
          {Array.from({ length: Math.floor((H - 3.4) / 5) }, (_, i) => (i % 2 === 0 ? <rect key={`b${i}`} className="blk" x={0.75} y={H - 2.8 - (i + 1) * 5} width={X0 - 0.9} height={5} /> : null))}
          <g className="ruler-ticks">{ticks}</g>
          <text x={W - 1} y={H - 0.75} className="ruler-num unit">
            mm
          </text>
        </g>
        <g className="caliper">{jawLines}</g>
      </svg>
      {!solved && (
        <div className="caliper-ctrl">
          <div className="seg" role="group">
            {[0, 1].map((i) => (
              <button key={i} type="button" className={sel === i ? 'active' : ''} aria-pressed={sel === i} data-jaw={i} onClick={() => setSel(i)}>
                {f(B.jaw, { n: i + 1 })}
              </button>
            ))}
          </div>
          <button type="button" className="btn btn-sm" data-act="nudge-" onClick={() => nudge(-0.1)}>
            {B.minus}
          </button>
          <button type="button" className="btn btn-sm" data-act="nudge+" onClick={() => nudge(0.1)}>
            {B.plus}
          </button>
        </div>
      )}
      {!solved && (
        <button className="btn btn-primary btn-block" data-act="record" onClick={record}>
          📏 {mode === 'l' ? B.recordLength : B.recordWidth} · {nf(reading, 1)} mm
        </button>
      )}
      {lay.stains.every((x) => meas[x.n]?.w !== undefined && meas[x.n]?.l !== undefined) && (
        <>
          <p className="muted small center">✓ {B.allMeasured}</p>
          <button className="btn btn-primary btn-block" data-act="bpa-next" onClick={onDone}>
            {B.next} →
          </button>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Paso 3: planta con los hilos

export function PlanView({
  lay,
  conv,
  strung,
  convOk,
  solved,
  fmt,
  onString,
  onFix,
  labels,
}: {
  lay: BloodLayout;
  conv: { x: number; z: number };
  strung: number[];
  convOk: boolean;
  solved: boolean;
  fmt: (d: number) => string;
  onString: (n: number) => void;
  onFix: (p: { x: number; z: number }) => void;
  labels: { fix: string; left: string; plan: string };
}) {
  const L = lay.room;
  const h = L.half;
  const [ring, setRing] = useState<{ x: number; z: number }>({ x: 0, z: h * 0.55 });
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const allStrung = lay.stains.every((st) => strung.includes(st.n));
  const canRing = allStrung && !convOk && !solved;
  const at = convOk ? conv : ring;
  const toRoom = (e: RPointerEvent) => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    return { x: Math.max(-h, Math.min(h, p.x)), z: Math.max(-h, Math.min(h, p.y)) };
  };
  const head = L.head;
  const feet = L.feet;
  const ang = Math.atan2(feet.z - head.z, feet.x - head.x);
  const len = Math.hypot(feet.x - head.x, feet.z - head.z);
  const fid = `pv${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  return (
    <>
      <svg
        ref={svgRef}
        className="bpa-plan"
        viewBox={`${-h} ${-h} ${2 * h} ${2 * h}`}
        role="group"
        aria-label={labels.plan}
        data-ring={`${at.x.toFixed(3)},${at.z.toFixed(3)}`}
        onPointerDown={(e) => {
          if (!canRing) return;
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          setRing(toRoom(e));
        }}
        onPointerMove={(e) => dragging.current && setRing(toRoom(e))}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
      >
        <defs>
          {/* Croquis de la escena: muebles rayados con sombra, suelo con grano de papel */}
          <pattern id={`${fid}-hatch`} width={0.07} height={0.07} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1={0} y1={0} x2={0} y2={0.07} stroke="#4a3d2c" strokeWidth={0.008} opacity={0.45} />
          </pattern>
          <filter id={`${fid}-shadow`} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx={0.03} dy={0.04} stdDeviation={0.025} floodColor="#000" floodOpacity={0.35} />
          </filter>
          <filter id={`${fid}-paper`} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="22" numOctaves="3" seed={5} result="n" />
            <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.2  0 0 0 0 0.16  0 0 0 0 0.1  0.22 0 0 0 -0.08" />
          </filter>
        </defs>
        <rect x={-h} y={-h} width={2 * h} height={2 * h} className="plan-floor" />
        <rect x={-h} y={-h} width={2 * h} height={2 * h} filter={`url(#${fid}-paper)`} pointerEvents="none" />
        {/* Rejilla de 50 cm */}
        {Array.from({ length: Math.floor((2 * h) / 0.5) + 1 }, (_, i) => -h + i * 0.5).map((v) => (
          <g key={v} className="plan-grid">
            <line x1={v} x2={v} y1={-h} y2={h} />
            <line y1={v} y2={v} x1={-h} x2={h} />
          </g>
        ))}
        <rect x={-h} y={-h} width={2 * h} height={0.1} className="plan-wall" />
        <rect x={-h} y={-h} width={0.1} height={2 * h} className="plan-wall" />
        {L.props.map((p, i) => (
          <g key={i} pointerEvents="none">
            <rect x={p.rect[0]} y={p.rect[2]} width={p.rect[1] - p.rect[0]} height={p.rect[3] - p.rect[2]} className="plan-prop" rx={0.04} filter={`url(#${fid}-shadow)`} />
            <rect x={p.rect[0]} y={p.rect[2]} width={p.rect[1] - p.rect[0]} height={p.rect[3] - p.rect[2]} fill={`url(#${fid}-hatch)`} rx={0.04} />
          </g>
        ))}
        {/* El cadáver en el croquis */}
        <g className="plan-body" transform={`translate(${head.x} ${head.z}) rotate(${(ang * 180) / Math.PI})`}>
          <circle cx={-0.02} cy={0} r={0.13} />
          <rect x={0.12} y={-0.2} width={len - 0.12} height={0.4} rx={0.18} />
        </g>
        {/* Hilos */}
        {lay.stains
          .filter((st) => strung.includes(st.n))
          .map((st) => {
            const bx = Math.cos(st.dir + Math.PI);
            const bz = Math.sin(st.dir + Math.PI);
            const far = convOk ? Math.hypot(st.x - conv.x, st.z - conv.z) : 4;
            return (
              <g key={`s${st.n}`}>
                <line className="plan-string" x1={st.x} y1={st.z} x2={st.x + bx * far} y2={st.z + bz * far} />
                {convOk && <circle className="plan-pin" cx={st.x + bx * far} cy={st.z + bz * far} r={0.018} />}
                {convOk && (
                  <text className="plan-dist" x={st.x + bx * far * 0.5} y={st.z + bz * far * 0.5 - 0.05}>
                    {fmt(far)}
                  </text>
                )}
              </g>
            );
          })}
        {/* Manchas (dibujadas grandes; la cola apunta hacia donde iba la gota) */}
        {lay.stains.map((st) => (
          <g
            key={st.n}
            className={`plan-stain ${strung.includes(st.n) ? 'strung' : ''}`}
            data-plan-stain={st.n}
            transform={`translate(${st.x} ${st.z}) rotate(${(st.dir * 180) / Math.PI})`}
            onPointerDown={(e) => {
              e.stopPropagation();
              onString(st.n);
            }}
            role="button"
            aria-label={`#${st.n}`}
          >
            <circle r={0.13} className="hit" />
            <ellipse rx={0.06} ry={0.06 * (st.w / st.l)} />
            <path d={`M0.05,${-0.012} L0.13,0 L0.05,0.012 Z`} />
            <text x={0} y={-0.09} transform={`rotate(${(-st.dir * 180) / Math.PI})`} className="plan-num">
              {st.n}
            </text>
          </g>
        ))}
        {/* Barra de escala del croquis: 1 m en dos tramos */}
        <g className="plan-scale" pointerEvents="none">
          <rect x={-h + 0.12} y={h - 0.16} width={0.5} height={0.035} className="k" />
          <rect x={-h + 0.62} y={h - 0.16} width={0.5} height={0.035} className="w" />
          <text x={-h + 0.62} y={h - 0.19}>
            1 m
          </text>
        </g>
        {(allStrung || convOk) && (
          <g className={`plan-ring ${convOk ? 'ok' : ''}`}>
            <circle cx={at.x} cy={at.z} r={0.18} />
            <line x1={at.x - 0.06} x2={at.x + 0.06} y1={at.z} y2={at.z} />
            <line y1={at.z - 0.06} y2={at.z + 0.06} x1={at.x} x2={at.x} />
          </g>
        )}
      </svg>
      {!allStrung && <p className="muted small center">🧵 {labels.left}</p>}
      {canRing && (
        <button className="btn btn-primary btn-block" data-act="fix-conv" onClick={() => onFix(ring)}>
          🎯 {labels.fix}
        </button>
      )}
    </>
  );
}

// ---------------------------------------------------------------- Paso 4: alzado (método de las tangentes)

export function SideView({
  lay,
  dist,
  alpha,
  h,
  labels,
  fmt,
}: {
  lay: BloodLayout;
  dist: (st: Stain) => number;
  alpha: (n: number) => number;
  h: (st: Stain) => number | undefined;
  labels: { side: string; height: string };
  fmt: (v: number) => string;
}) {
  const maxD = Math.max(...lay.stains.map(dist), 1);
  const X0 = -0.35;
  const W = Math.max(maxD + 0.6, 2);
  // Los números de manchas casi a la misma distancia se apartan un poco hacia fuera para no pisarse.
  const labelX = new Map<number, number>();
  let prev = -Infinity;
  for (const st of [...lay.stains].sort((a, b) => dist(a) - dist(b))) {
    prev = Math.max(dist(st), prev + 0.11);
    labelX.set(st.n, prev);
  }
  const H = 2.2;
  const known = lay.stains.map((st) => h(st)).filter((v): v is number => v !== undefined);
  const lo = known.length ? Math.min(...known) : 0;
  const hi = known.length ? Math.max(...known) : 0;
  return (
    <svg className="bpa-side" viewBox={`${X0} ${-H} ${W} ${H + 0.25}`} role="img" aria-label={labels.side}>
      <rect x={X0} y={-H} width={W} height={H} className="side-wall" />
      {[0.5, 1, 1.5, 2].map((y) => (
        <g key={y} className="side-grid">
          <line x1={X0} x2={X0 + W} y1={-y} y2={-y} />
          <text x={X0 + 0.03} y={-y - 0.03}>
            {fmt(y)} m
          </text>
        </g>
      ))}
      <line x1={0} x2={0} y1={0} y2={-H} className="side-axis" />
      {/* Cinta métrica amarilla en el eje de la zona de convergencia, con marca cada 10 cm */}
      <g className="side-tape" aria-hidden="true">
        <rect x={-0.035} y={-H} width={0.03} height={H} />
        {Array.from({ length: Math.round(H * 10) }, (_, i) => (
          <line key={i} x1={-0.035} x2={i % 5 === 0 ? -0.012 : -0.022} y1={-i * 0.1} y2={-i * 0.1} />
        ))}
      </g>
      <line x1={X0} x2={X0 + W} y1={0} y2={0} className="side-floor" />
      {lay.stains.map((st) => {
        const d = dist(st);
        const hh = h(st);
        return (
          <g key={st.n}>
            {hh !== undefined && <line className="side-string" x1={d} y1={0} x2={0} y2={-d * Math.tan(alpha(st.n) * (Math.PI / 180))} />}
            <circle cx={d} cy={0} r={0.035} className="side-stain" />
            {hh !== undefined && <circle cx={d} cy={0} r={0.014} className="side-pin" />}
            {Math.abs(labelX.get(st.n)! - d) > 0.005 && <line x1={d} y1={0.04} x2={labelX.get(st.n)} y2={0.09} className="side-lead" />}
            <text x={labelX.get(st.n)} y={0.17} className="side-num">
              {st.n}
            </text>
          </g>
        );
      })}
      {known.length === lay.stains.length && (
        <rect x={-0.09} y={-hi - 0.04} width={0.18} height={hi - lo + 0.08} className="side-origin" rx={0.03} />
      )}
    </svg>
  );
}

// ---------------------------------------------------------------- Paso 5: rastros proyectados en la pared

export function CastoffWall({ lay, color, label }: { lay: BloodLayout; color: string; label: string }) {
  const drops = lay.castoff.trails.flat();
  const us = drops.map((d) => d.u);
  const u0 = Math.min(...us) - 0.35;
  const u1 = Math.max(...us) + 0.35;
  const v0 = 0.9;
  const v1 = Math.min(lay.room.wallH, Math.max(...drops.map((d) => d.v)) + 0.3);
  // Algunas gotitas sueltas de la salpicadura (no forman línea): para que haya que fijarse.
  const loose = useMemo(() => {
    let seed = (lay.stains[0]?.seed ?? 7) * 31;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    return Array.from({ length: 14 }, () => ({ u: u0 + 0.1 + rnd() * (u1 - u0 - 0.2), v: v0 + 0.05 + rnd() * 0.35, r: 0.005 + rnd() * 0.006 }));
  }, [lay, u0, u1]);
  const K = 0.0055; // las gotas se dibujan unas 5 veces más grandes para que se vean en la foto
  const fid = `cw${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  // Escala fotográfica de 50 cm en bloques de 10 (negro y blanco alternos), apoyada abajo a la derecha.
  const sx = u1 - 0.62;
  const sy = -v0 - 0.12;
  return (
    <svg className="bpa-wall" viewBox={`${u0} ${-v1} ${u1 - u0} ${v1 - v0}`} role="img" aria-label={label} data-trails={lay.castoff.trails.length}>
      <defs>
        {/* Yeso pintado: moteado y grano finos (unidades en metros) */}
        <filter id={`${fid}-plaster`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="60" numOctaves="3" seed={11} result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.26 0 0 0 -0.08" />
        </filter>
        <radialGradient id={`${fid}-drop`} cx="40%" cy="40%" r="65%">
          <stop offset="0%" stopColor="#8a1420" />
          <stop offset="70%" stopColor="#5e0a12" />
          <stop offset="100%" stopColor="#300307" />
        </radialGradient>
        <radialGradient id={`${fid}-lit`} cx="30%" cy="15%" r="100%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.18" />
          <stop offset="50%" stopColor="#fff" stopOpacity="0" />
          <stop offset="100%" stopColor="#2a2016" stopOpacity="0.28" />
        </radialGradient>
      </defs>
      <rect x={u0} y={-v1} width={u1 - u0} height={v1 - v0} fill={color} />
      <rect x={u0} y={-v1} width={u1 - u0} height={v1 - v0} filter={`url(#${fid}-plaster)`} pointerEvents="none" />
      <rect x={u0} y={-v1} width={u1 - u0} height={v1 - v0} className="wall-shade" />
      <g fill={`url(#${fid}-drop)`} stroke="#2a0306" strokeWidth={0.0012}>
        {loose.map((p, i) => (
          <circle key={`l${i}`} cx={p.u} cy={-p.v} r={p.r} className="cast-drop" />
        ))}
        {drops.map((d, i) => (
          <ellipse key={i} cx={d.u} cy={-d.v} rx={(d.l * K) / 2} ry={(d.w * K) / 2} transform={`rotate(${(-d.a * 180) / Math.PI} ${d.u} ${-d.v})`} className="cast-drop" />
        ))}
      </g>
      <rect x={u0} y={-v1} width={u1 - u0} height={v1 - v0} fill={`url(#${fid}-lit)`} pointerEvents="none" />
      <g className="wall-scale">
        <rect className="frame" x={sx - 0.012} y={sy - 0.012} width={0.524} height={0.059} />
        {[0, 1, 2, 3, 4].map((i) => (
          <rect key={i} className={i % 2 ? 'w' : 'k'} x={sx + i * 0.1} y={sy} width={0.1} height={0.035} />
        ))}
        <text x={sx + 0.25} y={sy - 0.03}>
          50 cm
        </text>
      </g>
    </svg>
  );
}
