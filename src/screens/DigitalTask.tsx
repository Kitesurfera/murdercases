// Informática forense (fase 20), las tres tareas del analista digital:
//  · Patrón de desbloqueo: con la lámpara de lado se ven las manchas de grasa del dedo; se dibuja el patrón.
//  · Mensajes borrados: huecos en la numeración de la base de datos, registros del diario (WAL) que los llenan y
//    la hora Unix pasada a la hora del móvil (con el horario de verano).
//  · Metadatos de foto: la hora de cada foto (EXIF, GPS y miniatura) contra la hora a la que se mandó.
import { useEffect, useId, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import {
  BEST_LIGHT,
  SCREEN,
  addDot,
  dotAt,
  exifDate,
  fillsGap,
  hexLine,
  idGaps,
  localMinutes,
  offsetAt,
  offsetText,
  patternId,
  patternSegments,
  provesAlibi,
  smudgeVisibility,
  utcText,
  type ExifPhoto,
  type MsgRow,
} from '../game/digital';
import { clockText } from '../game/forensicText';
import type { ExifTask, PatternTask, RecoverTask } from '../game/types';
import { useT } from '../i18n';
import { useDraft } from '../lib/draft';
import { feedback, toast } from '../ui/Kit';
import { Steps, svgPoint, useSubmit } from './BallisticsTask';
import { Question } from './BloodTask';

const MAX_TRIES = 5;
const LOCK_S = 30;

// ================================================================ Patrón de desbloqueo

export function PatternExam({ task, solved, onSubmit }: { task: PatternTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f } = useT();
  const T = s.dig;
  const sm = task.smudge;
  const [light, setLight] = useDraft<number>('light', solved ? BEST_LIGHT.plain : 15, !solved);
  const [drawn, setDrawn] = useState<number[]>(solved ? sm.path : []);
  // Lo dibujado también en una referencia: al levantar el dedo se comprueba sin esperar a que React pinte.
  const drawnRef = useRef<number[]>(drawn);
  const put = (next: number[]) => {
    drawnRef.current = next;
    setDrawn(next);
  };
  /** Puntos añadidos en el gesto actual: un arrastre (dos o más) se comprueba al soltar, como en el móvil. */
  const gesture = useRef(0);
  const [fails, setFails] = useDraft<number>('fails', 0, !solved);
  const [until, setUntil] = useDraft<number>('until', 0, !solved);
  const [now, setNow] = useState(() => Date.now());
  const dragging = useRef(false);
  const ref = useRef<SVGSVGElement>(null);
  const { busy, shake, send } = useSubmit(onSubmit);

  useEffect(() => {
    if (until <= Date.now()) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [until]);
  const lockedFor = Math.max(0, Math.ceil((until - now) / 1000));
  const vis = solved ? 0.8 : smudgeVisibility(light, sm.faint);

  const nearDot = (x: number, y: number) => {
    for (let d = 0; d < 9; d++) {
      const p = dotAt(d);
      if (Math.hypot(p.x - x, p.y - y) <= SCREEN.hit) return d;
    }
    return null;
  };
  const touch = (e: RPointerEvent<SVGSVGElement>, start: boolean) => {
    if (solved || lockedFor || !ref.current) return;
    const p = svgPoint(ref.current, e);
    const d = nearDot(p.x, p.y);
    if (start) {
      if (d === null) return;
      dragging.current = true;
      gesture.current = 0;
      (e.target as Element).setPointerCapture?.(e.pointerId);
    }
    if (!dragging.current || d === null || drawnRef.current.includes(d)) return;
    feedback('tap', 6);
    gesture.current += 1;
    put(addDot(drawnRef.current, d));
  };
  const release = () => {
    const was = dragging.current;
    dragging.current = false;
    if (!was || gesture.current < 2 || solved || lockedFor) return;
    if (drawnRef.current.length < 4) {
      put([]);
      return toast(T.tooShort, 'bad');
    }
    unlock();
  };
  const tapDot = (d: number) => !solved && !lockedFor && !drawnRef.current.includes(d) && put(addDot(drawnRef.current, d));

  function unlock() {
    const drawn = drawnRef.current;
    if (drawn.length < 4) return toast(T.tooShort, 'bad');
    if (patternId(drawn) === task.answer) {
      feedback('success', 20);
      send(task.answer);
      return;
    }
    feedback('error', [80, 40, 80]);
    const n = fails + 1;
    put([]);
    if (n >= MAX_TRIES) {
      setFails(0);
      setUntil(Date.now() + LOCK_S * 1000);
      setNow(Date.now());
      toast(f(T.lockedOut, { s: LOCK_S }), 'bad');
    } else {
      setFails(n);
      toast(`${T.wrongPattern} ${f(T.attempts, { n: MAX_TRIES - n })}`, 'bad');
    }
  }

  const segs = patternSegments(sm.path);
  const bend = (a: number, b: number) => ((a * 7 + b * 13) % 5) - 2;
  const line = drawn.map((d) => `${dotAt(d).x},${dotAt(d).y}`).join(' ');
  const start = dotAt(sm.path[0]);
  const end = dotAt(sm.path[sm.path.length - 1]);

  return (
    <div className={`bpa dig ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <div className="dig-pattern">
        <svg
          ref={ref}
          className="dig-screen"
          viewBox={`0 0 ${SCREEN.w} ${SCREEN.h}`}
          role="group"
          aria-label={T.drawHelp}
          data-light={light}
          data-drawn={patternId(drawn)}
          onPointerDown={(e) => touch(e, true)}
          onPointerMove={(e) => touch(e, false)}
          onPointerUp={release}
          onPointerCancel={() => (dragging.current = false)}
        >
          <defs>
            <linearGradient id="dig-glare" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={SCREEN.w} y2={SCREEN.h}>
              <stop offset={Math.max(0, light / 100 - 0.25)} stopColor="#fff" stopOpacity="0" />
              <stop offset={light / 100} stopColor="#fff" stopOpacity={0.05 + (light / 90) * 0.12} />
              <stop offset={Math.min(1, light / 100 + 0.25)} stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            {/* Grasa del dedo: difusa y a vetas, no un trazo liso. */}
            <filter id="dig-blur" x="-20%" y="-20%" width="140%" height="140%">
              <feTurbulence type="fractalNoise" baseFrequency="0.06 0.22" numOctaves="2" seed="4" result="n" />
              <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.5 0.15" result="streak" />
              <feComposite in="SourceGraphic" in2="streak" operator="in" />
              <feGaussianBlur stdDeviation="2.6" />
            </filter>
            <radialGradient id="dig-wall" cx="50%" cy="18%" r="85%">
              <stop offset="0" stopColor="#1b2230" />
              <stop offset="1" stopColor="#07090d" />
            </radialGradient>
          </defs>
          <rect x={2} y={2} width={SCREEN.w - 4} height={SCREEN.h - 4} rx={34} className="dig-glass" />
          <rect x={6} y={6} width={SCREEN.w - 12} height={SCREEN.h - 12} rx={30} fill="url(#dig-wall)" opacity={0.8} />
          {/* Barra de estado y cámara frontal */}
          <circle cx={SCREEN.w / 2} cy={22} r={6} className="dig-cam" />
          <circle cx={SCREEN.w / 2 + 1.5} cy={20.5} r={1.6} fill="#3a4a6a" />
          <g className="dig-status">
            {[0, 1, 2, 3].map((k) => (
              <rect key={k} x={30 + k * 5} y={26 - k * 2.5} width={3} height={4 + k * 2.5} rx={0.6} opacity={k < 3 ? 1 : 0.35} />
            ))}
            <rect x={SCREEN.w - 52} y={17} width={22} height={11} rx={3} fill="none" stroke="currentColor" strokeWidth={1.2} />
            <rect x={SCREEN.w - 50} y={19} width={9} height={7} rx={1.5} />
            <rect x={SCREEN.w - 29} y={20.5} width={2} height={4} rx={0.8} />
          </g>
          {/* Polvo y rayas finas del cristal: como la grasa, solo se ven con la luz tumbada. */}
          <g className="dig-scratches" opacity={vis * 0.35}>
            {Array.from({ length: 9 }, (_, k) => {
              const x = 30 + ((k * 97 + task.lock.time.length * 13) % 240);
              const y = 60 + ((k * 151) % 440);
              const a = ((k * 47) % 180) * (Math.PI / 180);
              const l = 5 + ((k * 29) % 14);
              return <line key={k} x1={x} y1={y} x2={x + Math.cos(a) * l} y2={y + Math.sin(a) * l} />;
            })}
          </g>
          <text x={SCREEN.w / 2} y={118} textAnchor="middle" className="dig-clock">
            {task.lock.time}
          </text>
          <text x={SCREEN.w / 2} y={146} textAnchor="middle" className="dig-date">
            {task.lock.date}
          </text>
          <text x={SCREEN.w / 2} y={200} textAnchor="middle" className="dig-owner">
            🔒 {task.lock.owner}
          </text>
          {/* Manchas de grasa: solo con luz rasante */}
          <g className="dig-smudges" opacity={vis} filter="url(#dig-blur)" data-vis={vis.toFixed(2)}>
            {segs.map(([a, b]) => {
              const p = dotAt(a);
              const q = dotAt(b);
              const k = bend(a, b) * 4;
              const mx = (p.x + q.x) / 2 + (q.y - p.y === 0 ? 0 : k);
              const my = (p.y + q.y) / 2 + (q.x - p.x === 0 ? 0 : k);
              return <path key={`${a}-${b}`} d={`M${p.x},${p.y} Q${mx},${my} ${q.x},${q.y}`} className="dig-smear" data-seg={`${a}-${b}`} />;
            })}
            <ellipse cx={start.x + 2} cy={start.y + 3} rx={19} ry={16} className="dig-blob" data-start={sm.path[0]} />
            <ellipse cx={end.x} cy={end.y} rx={9} ry={8} className="dig-lift" />
            {sm.decoys.includes('swipe-up') && <path d={`M${SCREEN.w / 2 + 4},${SCREEN.h - 8} L${SCREEN.w / 2 - 2},330`} className="dig-smear wide" data-decoy="swipe-up" />}
            {sm.decoys.includes('shade') && <path d={`M${SCREEN.w / 2 - 40},8 L${SCREEN.w / 2 - 34},170`} className="dig-smear wide" data-decoy="shade" />}
            {sm.decoys.includes('tap-sos') && <ellipse cx={62} cy={SCREEN.h - 42} rx={14} ry={12} className="dig-blob" data-decoy="tap-sos" />}
          </g>
          <rect x={2} y={2} width={SCREEN.w - 4} height={SCREEN.h - 4} rx={34} fill="url(#dig-glare)" pointerEvents="none" />
          {drawn.length > 1 && <polyline points={line} className="dig-line" />}
          {Array.from({ length: 9 }, (_, d) => {
            const p = dotAt(d);
            const on = drawn.includes(d);
            return (
              <g
                key={d}
                role="button"
                tabIndex={solved ? -1 : 0}
                aria-label={f(T.dotLabel, { n: d + 1 })}
                aria-pressed={on}
                data-dot={d}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), tapDot(d))}
              >
                <circle cx={p.x} cy={p.y} r={SCREEN.hit} className="dig-dot-hit" />
                <circle cx={p.x} cy={p.y} r={on ? 9 : 6} className={`dig-dot ${on ? 'on' : ''}`} />
              </g>
            );
          })}
          <text x={62} y={SCREEN.h - 20} textAnchor="middle" className="dig-sos">
            {T.emergency}
          </text>
        </svg>
        {!solved && (
          <div className="dig-side">
            <label className="dig-lamp">
              <span>
                💡 {T.light}: <b>{f(T.lightAngle, { a: light })}</b>
              </span>
              <input type="range" min={0} max={90} step={1} value={light} data-act="light" aria-label={T.light} onChange={(e) => setLight(Number(e.target.value))} />
            </label>
            <p className="muted small">{T.lightHelp}</p>
            <p className="muted small">{T.tip}</p>
            <p className="muted small">{T.drawHelp}</p>
            {lockedFor > 0 ? (
              <p className="bad small" data-locked={lockedFor}>
                ⏳ {f(T.lockedOut, { s: lockedFor })}
              </p>
            ) : (
              <p className="small" data-attempts={MAX_TRIES - fails}>
                {f(T.attempts, { n: MAX_TRIES - fails })}
              </p>
            )}
            <div className="row gap">
              <button type="button" className="btn btn-ghost" data-act="clear" disabled={!drawn.length} onClick={() => put([])}>
                ↺ {T.clear}
              </button>
              <button type="button" className="btn btn-primary" data-act="unlock" disabled={busy || lockedFor > 0 || drawn.length < 4} onClick={unlock}>
                🔓 {T.unlock}
              </button>
            </div>
          </div>
        )}
        {solved && <p className="good center">✓ {T.unlocked}</p>}
      </div>
    </div>
  );
}

// ================================================================ Mensajes borrados

export function RecoverExam({ task, solved, onSubmit }: { task: RecoverTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f, lang } = useT();
  const T = s.dig;
  const db = task.db;
  const manual = db.calc === 'manual' && !solved;
  const gaps = useMemo(() => idGaps(db.rows), [db]);
  const deleted = db.carved.filter((c) => fillsGap(gaps, c));
  const keyRow = deleted.find((c) => c.id === task.key)!;
  const realOffset = offsetAt(db.base, keyRow.ts!);
  const [step, setStep] = useDraft<number>('step', 0, !solved);
  const [found, setFound] = useDraft<number[]>('gaps', solved ? gaps.map((g) => g[0]) : [], !solved);
  const [picked, setPicked] = useDraft<number[]>('carved', solved ? deleted.map((c) => c.off) : [], !solved);
  const [conv, setConv] = useDraft<number | null>('conv', solved ? task.key : null, !solved);
  const [offset, setOffset] = useDraft<number | null>('offset', manual ? null : realOffset, !solved);
  const [pick, setPick] = useDraft<string | null>('pick', solved ? task.answer : null, !solved);
  const { busy, shake, send } = useSubmit(onSubmit);

  const gapsOk = gaps.every((g) => found.includes(g[0]));
  const carvedOk = deleted.every((c) => picked.includes(c.off));
  const offsetOk = offset === realOffset;
  const unlocked = [true, gapsOk, gapsOk && carvedOk, gapsOk && carvedOk && offsetOk];
  const recovered = deleted.filter((c) => picked.includes(c.off)).sort((a, b) => a.id - b.id);
  const local = (ts: number, off = offset ?? realOffset) => clockText(lang, (((localMinutes(db.base, db.date, ts) - offsetAt(db.base, ts) + off) % 1440) + 1440) % 1440);
  const gapText = (g: [number, number]) => (g[0] === g[1] ? f(T.gapOne, { a: g[0] }) : f(T.gapFound, { a: g[0], b: g[1] }));

  const tapRow = (r: MsgRow) => {
    const g = gaps.find((x) => x[0] === r.id + 1);
    if (!g) {
      feedback('error', [60, 30, 60]);
      return toast(T.noGap, 'bad');
    }
    feedback('success', 15);
    if (!found.includes(g[0])) setFound([...found, g[0]]);
  };
  const tapCarve = (off: number) => {
    const c = db.carved.find((x) => x.off === off)!;
    if (picked.includes(off)) return;
    if (!fillsGap(gaps, c)) {
      feedback('error', [60, 30, 60]);
      return toast(c.kind === 'old' ? T.carveOld : T.carveOther, 'bad');
    }
    feedback('success', 15);
    setPicked([...picked, off]);
  };

  return (
    <div className={`bpa dig ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <Steps labels={T.recSteps} step={step} unlocked={unlocked} onGo={setStep} />

      {step === 0 && (
        <div className="bpa-pane">
          <p className="muted small">{T.gapHelp}</p>
          <div className="dig-scroll">
            <table className="bpa-table dig-db" data-db>
              <caption>{T.dbTitle}</caption>
              <thead>
                <tr>
                  <th>{T.cols.id}</th>
                  <th>{T.cols.chat}</th>
                  <th>{T.cols.me}</th>
                  <th>{T.cols.ts}</th>
                  <th>{T.cols.text}</th>
                </tr>
              </thead>
              <tbody>
                {db.rows.flatMap((r) => {
                  const g = gaps.find((x) => x[0] === r.id + 1 && found.includes(x[0]));
                  const out = [
                    <tr key={r.id} data-id={r.id}>
                      <td>
                        <button type="button" className="dig-row" data-row={r.id} disabled={solved} onClick={() => tapRow(r)}>
                          {r.id}
                        </button>
                      </td>
                      <td>{r.chat}</td>
                      <td>{r.fromMe ? '1' : '0'}</td>
                      <td className="mono">{r.ts}</td>
                      <td className="dig-text">{r.text}</td>
                    </tr>,
                  ];
                  if (g)
                    out.push(
                      <tr key={`g${r.id}`} className="dig-gap" data-gap={`${g[0]}-${g[1]}`}>
                        <td colSpan={5}>⚠ {gapText(g)}</td>
                      </tr>,
                    );
                  return out;
                })}
              </tbody>
            </table>
          </div>
          <p className="small" data-gaps-found={found.length}>
            {f(T.gapsLeft, { n: found.length, m: gaps.length })}
          </p>
          {gapsOk && (
            <button className="btn btn-primary btn-block" data-act="bpa-next" onClick={() => setStep(1)}>
              {T.next} →
            </button>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="bpa-pane">
          <p className="muted small">{T.walHelp}</p>
          <p className="small">{gaps.map(gapText).join(' ')}</p>
          <ul className="dig-wal" aria-label={T.walTitle}>
            {db.carved.map((c) => {
              const h = hexLine(c);
              const on = picked.includes(c.off);
              return (
                <li key={c.off}>
                  <button type="button" className={`dig-carve ${on ? 'on' : ''}`} aria-pressed={on} data-carve={c.off} disabled={solved} onClick={() => tapCarve(c.off)}>
                    <span className="dig-off">0x{h.off}</span>
                    <span className="dig-hex">{h.hex}</span>
                    <span className="dig-ascii">{h.ascii}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {carvedOk && (
            <>
              <h4>♻️ {T.recovered}</h4>
              <ul className="dig-recovered">
                {recovered.map((c) => (
                  <li key={c.off} data-recovered={c.id}>
                    <b>{c.id}</b> · {c.chat} {c.fromMe ? '←' : '→'} «{c.text}»
                  </li>
                ))}
              </ul>
              <button className="btn btn-primary btn-block" data-act="bpa-next" onClick={() => setStep(2)}>
                {T.next} →
              </button>
            </>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="bpa-pane">
          <p className="muted small">{T.convHelp}</p>
          <ul className="dig-times">
            {recovered.map((c) => (
              <li key={c.off}>
                <button type="button" className={`dig-ts ${conv === c.id ? 'on' : ''}`} data-ts-row={c.id} aria-pressed={conv === c.id} onClick={() => setConv(c.id)}>
                  <span className="mono">{c.ts}</span> · {c.chat}: «{c.text.length > 38 ? `${c.text.slice(0, 36)}…` : c.text}»
                </button>
              </li>
            ))}
          </ul>
          {conv !== null && (
            <p className="bpa-origin dig-conv" data-utc={utcText(recovered.find((c) => c.id === conv)!.ts!)}>
              🧮 {T.converter}: <span className="mono">{recovered.find((c) => c.id === conv)!.ts}</span> → <b className="mono">{utcText(recovered.find((c) => c.id === conv)!.ts!)} UTC</b>
            </p>
          )}
          <div className="dig-settings">
            <p>⚙️ {f(T.phoneZone, { zone: db.zone })}</p>
            <p className="muted small">{T.dstRule}</p>
          </div>
          {manual && offset === null ? (
            <Question
              q={T.pickOffset}
              name="offset"
              options={[db.base, db.base + 60].map((o) => ({ id: String(o), label: `UTC${offsetText(o)}` }))}
              value={null}
              disabled={false}
              onPick={(id) => {
                if (Number(id) === realOffset) {
                  feedback('success', 15);
                  setOffset(realOffset);
                } else {
                  feedback('error', [60, 30, 60]);
                  toast(T.wrongOffset, 'bad');
                }
              }}
            />
          ) : (
            <>
              <p className="small" data-offset={offset ?? realOffset}>
                {T.localTime}: UTC{offsetText(offset ?? realOffset)}
              </p>
              <table className="bpa-table dig-local">
                <tbody>
                  {recovered.map((c) => (
                    <tr key={c.off} data-local-row={c.id}>
                      <th>{c.id}</th>
                      <td className="mono">{utcText(c.ts!).slice(11, 16)} UTC</td>
                      <td data-local={local(c.ts!)}>
                        <b>{local(c.ts!)}</b>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {offsetOk && (
            <button className="btn btn-primary btn-block" data-act="bpa-next" onClick={() => setStep(3)}>
              {T.next} →
            </button>
          )}
        </div>
      )}

      {step === 3 && (
        <div className="bpa-pane">
          <blockquote className="dig-quote">
            {keyRow.chat}: «{keyRow.text}»
          </blockquote>
          <Question q={task.question} name="time" options={task.options} value={pick} disabled={solved} onPick={setPick} />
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

// ================================================================ Metadatos de foto

export function ExifExam({ task, solved, onSubmit }: { task: ExifTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f, lang } = useT();
  const T = s.dig;
  const summer = task.summer;
  const truth = (p: ExifPhoto) => (provesAlibi(p, task.base, summer) ? 'ok' : 'old');
  const [verdicts, setVerdicts] = useDraft<Record<string, 'ok' | 'old'>>('verdicts', solved ? Object.fromEntries(task.photos.map((p) => [p.owner, truth(p)])) : {}, !solved);
  const [open, setOpen] = useDraft<string[]>('open', [], !solved);
  const [thumbs, setThumbs] = useDraft<string[]>('thumbs', [], !solved);
  const [pick, setPick] = useDraft<string | null>('pick', solved ? task.answer : null, !solved);
  const { busy, shake, send } = useSubmit(onSubmit);
  const done = task.photos.every((p) => verdicts[p.owner] === truth(p));
  const t = (m: number) => clockText(lang, ((m % 1440) + 1440) % 1440);

  const judge = (p: ExifPhoto, v: 'ok' | 'old') => {
    if (v !== truth(p)) {
      feedback('error', [60, 30, 60]);
      return toast(T.wrongVerdict, 'bad');
    }
    feedback('success', 15);
    setVerdicts({ ...verdicts, [p.owner]: v });
  };
  const toggle = (list: string[], set: (x: string[]) => void, id: string) => set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  return (
    <div className={`bpa dig ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <p className="muted small">{T.exifHelp}</p>
      <ul className="dig-photos">
        {task.photos.map((p) => {
          const rows: [string, string][] = [
            ['Make', p.make],
            ['Model', p.model],
            ['DateTimeOriginal', exifDate(task.date, p.taken, 7 + (p.taken % 40))],
          ];
          if (p.offset !== undefined) rows.push(['OffsetTimeOriginal', offsetText(p.offset)]);
          if (p.software) rows.push(['Software', p.software]);
          if (p.modified !== undefined) rows.push(['ModifyDate', exifDate(task.date, p.modified, 31)]);
          if (p.gpsUtc !== undefined) rows.push(['GPSDateStamp / GPSTimeStamp', `${exifDate(task.date, p.gpsUtc, 4 + (p.taken % 40))} (UTC)`]);
          rows.push(['GPSLatitude / GPSLongitude', task.gps]);
          const v = verdicts[p.owner];
          return (
            <li key={p.owner} className="dig-photo" data-photo={p.owner} data-done={v === truth(p) ? 1 : 0}>
              <div className="dig-photo-head">
                <b>{p.ownerName}</b> <span className="muted small">{f(T.sent, { t: t(p.sentAt) })}</span>
              </div>
              <p className="dig-bubble">{p.claim}</p>
              <PhotoArt sign={p.sign} seed={p.place} clock={null} crop={!!p.thumbClock} night={dark(takenTrue(p, task), summer)} />
              <div className="row gap wrap">
                <button type="button" className="btn btn-ghost btn-sm" data-act="exif" aria-expanded={open.includes(p.owner)} onClick={() => toggle(open, setOpen, p.owner)}>
                  🏷️ {T.exifShow}
                </button>
                {p.thumbClock && (
                  <button type="button" className="btn btn-ghost btn-sm" data-act="thumb" aria-expanded={thumbs.includes(p.owner)} onClick={() => toggle(thumbs, setThumbs, p.owner)}>
                    🖼️ {T.thumb}
                  </button>
                )}
              </div>
              {(open.includes(p.owner) || solved) && (
                <table className="bpa-table dig-exif">
                  <tbody>
                    {rows.map(([k, val]) => (
                      <tr key={k}>
                        <th>{k}</th>
                        <td className="mono">{val}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {p.thumbClock && thumbs.includes(p.owner) && (
                <figure className="dig-thumb">
                  <figcaption className="muted small">{T.thumbHelp}</figcaption>
                  <PhotoArt sign={p.sign} seed={p.place} clock={takenTrue(p, task)} crop={false} small night={dark(takenTrue(p, task), summer)} />
                </figure>
              )}
              <fieldset className="bpa-q" data-q={`verdict-${p.owner}`}>
                <legend>{T.verdictQ}</legend>
                <div className="bpa-opts">
                  {(['ok', 'old'] as const).map((x) => (
                    <button key={x} type="button" className={`btn btn-ghost ${v === x ? 'picked' : ''}`} aria-pressed={v === x} disabled={!!v || solved} data-opt={x} onClick={() => judge(p, x)}>
                      {x === 'ok' ? `✓ ${T.verdictOk}` : `✗ ${T.verdictOld}`}
                    </button>
                  ))}
                </div>
              </fieldset>
            </li>
          );
        })}
      </ul>
      {done && (
        <>
          <Question q={task.question} name="time" options={task.options} value={pick} disabled={solved} onPick={setPick} />
          {!solved && (
            <button className="btn btn-primary btn-block" data-act="check" disabled={busy || !pick} onClick={() => pick && send(pick)}>
              ✍️ {s.bpa.submit}
            </button>
          )}
        </>
      )}
    </div>
  );
}

/** ¿Era de noche? La ventana de la foto enseña la luz de cuando se hizo de verdad (en invierno anochece antes). */
export const dark = (m: number, summer: boolean) => (summer ? m < 6 * 60 + 30 || m > 21 * 60 + 30 : m < 8 * 60 || m > 18 * 60);

/** Hora real de la foto (la que enseña el reloj de la miniatura). */
export const takenTrue = (p: ExifPhoto, task: ExifTask) => (p.gpsUtc !== undefined && p.offset === undefined ? p.gpsUtc + task.base + (task.summer ? 60 : 0) : p.taken);

/** La foto: una sala con el letrero del lugar; la miniatura, sin recortar, enseña además el reloj de pared. */
export function PhotoArt({ sign, seed, clock, crop, small, night }: { sign: string; seed: number; clock: number | null; crop: boolean; small?: boolean; night: boolean }) {
  const hues = [28, 200, 140, 340, 260, 50];
  const h = hues[seed % hues.length];
  const W = 320;
  const vb = crop ? `0 30 230 170` : `0 0 ${W} 200`;
  const hh = clock === null ? 0 : ((clock / 60) % 12) * 30;
  const mm = clock === null ? 0 : (clock % 60) * 6;
  const hand = (deg: number, len: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return { x2: 268 + Math.cos(a) * len, y2: 46 + Math.sin(a) * len };
  };
  const u = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const id = (k: string) => `${u}-${k}`;
  // Foto de móvil: luz que entra por la ventana (o de una lámpara de noche), sombras, ruido del sensor y viñeta.
  return (
    <svg className={`dig-art ${small ? 'small' : ''}`} viewBox={vb} role="img" aria-label={sign} data-clock={clock ?? ''}>
      <defs>
        <radialGradient id={id('light')} cx={night ? '0.25' : '0.55'} cy={night ? '0.1' : '0.35'} r="0.8">
          <stop offset="0" stopColor={night ? '#ffd9a0' : '#fff6e0'} stopOpacity={night ? 0.12 : 0.18} />
          <stop offset="1" stopColor="#000" stopOpacity={night ? 0.45 : 0.25} />
        </radialGradient>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={night ? '#0b1426' : '#7fb3e0'} />
          <stop offset="1" stopColor={night ? '#1d2d4a' : '#d7e9f5'} />
        </linearGradient>
        <linearGradient id={id('floor')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.35" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={id('vig')} cx="0.5" cy="0.5" r="0.75">
          <stop offset="0.6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.5" />
        </radialGradient>
        <filter id={id('soft')} x="0" y="0" width="100%" height="100%">
          <feGaussianBlur stdDeviation="0.45" />
        </filter>
        <filter id={id('iso')} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed={seed % 97} />
          <feColorMatrix type="matrix" values={`1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 0 ${night ? 0.26 : 0.16}`} />
        </filter>
        <filter id={id('shadow')} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>
      <g filter={`url(#${id('soft')})`}>
      <rect x={0} y={0} width={W} height={200} fill={`hsl(${h} 25% 30%)`} />
      <rect x={0} y={140} width={W} height={60} fill={`hsl(${h} 18% 18%)`} />
      <rect x={0} y={140} width={W} height={60} fill={`url(#${id('floor')})`} />
      <rect x={0} y={137} width={W} height={4} fill="#000" opacity="0.25" />
      {/* Ventana: cielo y montañas (de noche, unas luces a lo lejos) */}
      <rect x={140} y={40} width={70} height={70} rx={4} fill={`url(#${id('sky')})`} stroke="#2a2018" strokeWidth={4} />
      <path d={`M142 ${night ? 96 : 92} L156 80 L166 88 L182 70 L196 84 L208 78 L208 108 L142 108 Z`} fill={night ? '#070b14' : '#6d8aa3'} opacity={night ? 1 : 0.8} />
      {night && [150, 163, 188, 199].map((x, k) => <circle key={x} cx={x} cy={100 + (k % 2) * 3} r={0.9} fill="#ffd27a" />)}
      <rect x={143} y={43} width={64} height={64} fill="#fff" opacity="0.06" />
      <line x1={175} y1={40} x2={175} y2={110} stroke="#2a2018" strokeWidth={3} />
      {!night && <polygon points="140,110 210,110 236,150 150,150" fill="#fff6e0" opacity="0.08" />}
      <ellipse cx={90} cy={157} rx={62} ry={4} fill="#000" opacity="0.4" filter={`url(#${id('shadow')})`} />
      <ellipse cx={230} cy={158} rx={18} ry={3} fill="#000" opacity="0.45" filter={`url(#${id('shadow')})`} />
      <rect x={16} y={44} width={108} height={26} rx={4} fill="#f1e8d0" />
      <text x={70} y={62} textAnchor="middle" className="dig-sign">
        {sign.length > 16 ? `${sign.slice(0, 15)}…` : sign}
      </text>
      <rect x={30} y={118} width={120} height={8} rx={2} fill="#6b4b2e" />
      <rect x={40} y={126} width={6} height={30} fill="#4d3520" />
      <rect x={134} y={126} width={6} height={30} fill="#4d3520" />
      <rect x={80} y={106} width={14} height={12} rx={2} fill="#eee" />
      <circle cx={230} cy={128} r={14} fill="#2f6b3a" />
      <rect x={224} y={138} width={12} height={20} fill="#7a4a2a" />
      {clock !== null && (
        <g className="dig-wallclock">
          <circle cx={268} cy={46} r={22} fill="#f8f4e8" stroke="#222" strokeWidth={3} />
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i * 30 * Math.PI) / 180;
            return <line key={i} x1={268 + Math.sin(a) * 17} y1={46 - Math.cos(a) * 17} x2={268 + Math.sin(a) * 20} y2={46 - Math.cos(a) * 20} stroke="#222" strokeWidth={1.5} />;
          })}
          <line x1={268} y1={46} {...hand(hh + mm / 12, 11)} stroke="#111" strokeWidth={3} strokeLinecap="round" />
          <line x1={268} y1={46} {...hand(mm, 17)} stroke="#111" strokeWidth={2} strokeLinecap="round" />
        </g>
      )}
      <rect x={0} y={0} width={W} height={200} fill={`url(#${id('light')})`} />
      </g>
      <rect x={0} y={0} width={W} height={200} filter={`url(#${id('iso')})`} style={{ mixBlendMode: 'overlay' }} />
      <rect x={0} y={0} width={W} height={200} fill={`url(#${id('vig')})`} />
    </svg>
  );
}
