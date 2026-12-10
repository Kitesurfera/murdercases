// Antenas de telefonía (fase 26), paso a paso como en el análisis de llamadas del analista:
//  1. Alcance: la antena servidora (la más cercana) da el avance de tiempo; la distancia es ta × 550 m (un anillo). En
//     automático la app la calcula; en manual la calcula quien juega.
//  2. Cruce: las otras dos antenas añaden su sector y su anillo; en manual se clasifica la distancia de la segunda. Con
//     las tres, el móvil queda en una sola zona.
//  3. Lugar: de los sitios marcados en el mapa, solo uno cae en el cruce.
import { useMemo } from 'react';
import { bandOf, servingTower } from '../game/antenna';
import type { AntennaSpec, AntennaTask, AntennaTower } from '../game/types';
import { useT } from '../i18n';
import { useDraft } from '../lib/draft';
import { feedback, toast } from '../ui/Kit';
import { Steps, useSubmit } from './BallisticsTask';
import { NumInput, Question } from './BloodTask';

const good = () => feedback('success', 15);
const bad = (msg: string) => (feedback('error', [60, 30, 60]), toast(msg, 'bad'));

export function AntennaMap({ task, solved, onSubmit }: { task: AntennaTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f, lang } = useT();
  const T = s.antenna;
  const d = task.antenna;
  const manual = d.calc === 'manual' && !solved;
  const nf = (v: number) => v.toLocaleString(lang);
  const km = (m: number) => `${(m / 1000).toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`;
  const scene = useMemo(() => d.places.find((p) => p.id === d.answer)!, [d]);

  // Antena servidora (la más cercana) y las otras dos, de más cerca a más lejos.
  const serving = useMemo(() => servingTower(d), [d]);
  const others = useMemo(() => d.towers.filter((t) => t.id !== serving.id).sort((a, b) => a.dist - b.dist), [d, serving]);
  const [second, third] = others;

  const [step, setStep] = useDraft<number>('step', 0, !solved);
  const [dist, setDist] = useDraft<number | undefined>('dist', manual ? undefined : serving.dist, !solved);
  const [band, setBand] = useDraft<number | null>('band', manual ? null : bandOf(second.dist), !solved);
  const [pick, setPick] = useDraft<string | null>('pick', solved ? task.answer : null, !solved);
  const { busy, shake, send } = useSubmit(onSubmit);

  const distOk = dist !== undefined;
  const bandOk = band === bandOf(second.dist);
  const unlocked = [true, distOk, distOk && bandOk];

  // Qué anillos se dibujan ya en el mapa.
  const rings = new Set<string>();
  if (distOk) rings.add(serving.id);
  if (step >= 1 && bandOk) rings.add(second.id), rings.add(third.id);
  if (solved) d.towers.forEach((t) => rings.add(t.id));
  const wedges = step === 0 && !solved ? [serving.id] : d.towers.map((t) => t.id);
  const zone = rings.size === 3;
  const showPins = step === 2 || solved;

  const pickBand = (b: number) => (b === bandOf(second.dist) ? (good(), setBand(b)) : bad(f(T.badBand, { k: km(second.dist) })));

  const record = (t: AntennaTower) => (
    <span className="ant-rec" data-tower={t.id}>
      <b>{T.sectors[t.sector]}</b> · {T.ta} {t.ta}
    </span>
  );

  return (
    <div className={`bpa ant ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <Steps labels={T.steps} step={step} unlocked={unlocked} onGo={setStep} />

      <div className="tech-view">
        <CellMap d={d} scene={scene} serving={serving.id} rings={rings} wedges={wedges} zone={zone} pins={showPins ? task.options : []} label={T.map} />
      </div>

      {step === 0 && (
        <div className="bpa-pane">
          <h4>{T.serving}</h4>
          <p className="bpa-origin">📡 {record(serving)}</p>
          <p className="muted small">{T.distHelp}</p>
          {manual ? (
            <p className="bpa-origin">
              📏 {T.distQ}:{' '}
              <NumInput id="dist" label={T.distQ} unit="m" value={dist} check={(v) => v === serving.dist} bad={T.badDist} okLabel="OK" format={(v) => nf(v)} onOk={() => setDist(serving.dist)} />
            </p>
          ) : (
            <p className="bpa-origin" data-dist={serving.dist}>
              📐 {f(T.distIs, { k: km(serving.dist), b: T.bands[bandOf(serving.dist)] })}
            </p>
          )}
          {distOk && (
            <>
              {manual && (
                <p className="bpa-origin" data-dist={serving.dist}>
                  📐 {f(T.distIs, { k: km(serving.dist), b: T.bands[bandOf(serving.dist)] })}
                </p>
              )}
              <button className="btn btn-primary btn-block" data-act="bpa-next" onClick={() => setStep(1)}>
                {T.next} →
              </button>
            </>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="bpa-pane">
          <h4>{T.crossTitle}</h4>
          <ul className="ant-list">
            <li>📡 {record(second)} — {km(second.dist)}</li>
            <li>📡 {record(third)} — {km(third.dist)} ({T.bands[bandOf(third.dist)]})</li>
          </ul>
          <p className="muted small">{T.ringHelp}</p>
          {manual ? (
            <Question q={f(T.bandQ, { k: km(second.dist) })} options={T.bands.map((b, i) => ({ id: String(i), label: b }))} value={band === null ? null : String(band)} disabled={solved || bandOk} name="band" onPick={(v) => pickBand(Number(v))} />
          ) : (
            <p className="bpa-origin" data-band={bandOf(second.dist)}>
              📐 {f(T.distIs, { k: km(second.dist), b: T.bands[bandOf(second.dist)] })}
            </p>
          )}
          {bandOk && (
            <>
              {manual && (
                <p className="bpa-origin" data-band={bandOf(second.dist)}>
                  📐 {f(T.distIs, { k: km(second.dist), b: T.bands[bandOf(second.dist)] })}
                </p>
              )}
              <p className="bpa-origin" data-cross={zone ? 1 : 0}>
                🎯 {T.crossIs}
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
          <h4>{T.placeTitle}</h4>
          <p className="muted small">{T.placeHelp}</p>
          <Question q={task.question} options={task.options} value={pick} disabled={solved} name="place" onPick={setPick} />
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

// ================================================================ Mapa

const rad = (deg: number) => (deg * Math.PI) / 180;
/** Vector unitario hacia el centro de un sector (0=N arriba, horario; y crece hacia abajo). */
const dirOf = (deg: number) => ({ x: Math.sin(rad(deg)), y: -Math.cos(rad(deg)) });

/** Mapa del barrio con las antenas (gajo del sector y anillo de distancia), el cruce y los sitios marcados. */
export function CellMap({
  d,
  scene,
  serving,
  rings,
  wedges,
  zone,
  pins,
  label,
  names,
}: {
  d: AntennaSpec;
  scene: { x: number; y: number };
  serving: string;
  rings: Set<string>;
  wedges: string[];
  zone: boolean;
  pins: { id: string; label: string }[];
  label: string;
  /** Rótulo de cada antena (la Academia las numera como en el registro de la operadora). */
  names?: Record<string, string>;
}) {
  const L = 150;
  const srv = d.towers.find((t) => t.id === serving) ?? d.towers[0];
  return (
    <svg className="ant-map" viewBox="0 0 100 100" role="img" aria-label={label}>
      <defs>
        {d.towers.map((t) => (
          <radialGradient key={`g${t.id}`} id={`ant-cov-${t.id}`} gradientUnits="userSpaceOnUse" cx={t.x} cy={t.y} r={78}>
            <stop offset="0%" stopColor="var(--tape)" stopOpacity="0.4" />
            <stop offset="42%" stopColor="var(--tape)" stopOpacity="0.14" />
            <stop offset="100%" stopColor="var(--tape)" stopOpacity="0" />
          </radialGradient>
        ))}
      </defs>
      <rect x={0} y={0} width={100} height={100} className="ant-bg" />
      {Array.from({ length: 4 }, (_, i) => (i + 1) * 20).map((g) => (
        <g key={g} className="ant-grid">
          <line x1={g} y1={0} x2={g} y2={100} />
          <line x1={0} y1={g} x2={100} y2={g} />
        </g>
      ))}
      {/* Graticula de alcance alrededor de la antena servidora (escala del visor) */}
      <g className="ant-scale" aria-hidden="true">
        {[16, 32, 48, 64].map((r) => (
          <circle key={r} cx={srv.x} cy={srv.y} r={r} />
        ))}
      </g>
      {/* Gajos de los sectores (lóbulo de señal que se desvanece con la distancia) */}
      {d.towers.filter((t) => wedges.includes(t.id)).map((t) => {
        const a = t.sector * 45;
        const e1 = dirOf(a - 22.5);
        const e2 = dirOf(a + 22.5);
        return (
          <path key={`w${t.id}`} className="ant-wedge" fill={`url(#ant-cov-${t.id})`} d={`M ${t.x} ${t.y} L ${t.x + L * e1.x} ${t.y + L * e1.y} L ${t.x + L * e2.x} ${t.y + L * e2.y} Z`} />
        );
      })}
      {/* Anillos de distancia */}
      {d.towers.filter((t) => rings.has(t.id)).map((t) => (
        <circle key={`r${t.id}`} className="ant-ring" cx={t.x} cy={t.y} r={t.dist / d.scale} />
      ))}
      {/* Cruce */}
      {zone && <circle className="ant-zone" cx={scene.x} cy={scene.y} r={8} />}
      {/* Antenas */}
      {d.towers.map((t) => (
        <g key={`t${t.id}`} className="ant-tower">
          <circle cx={t.x} cy={t.y} r={2.6} />
          <text x={t.x} y={t.y - 4} textAnchor="middle">📡</text>
          {names?.[t.id] && (
            <text className="ant-tname" x={t.x + 3.4} y={t.y - 0.4}>
              {names[t.id]}
            </text>
          )}
        </g>
      ))}
      {/* Sitios marcados */}
      {pins.map((p, i) => {
        const pl = d.places.find((q) => q.id === p.id);
        if (!pl) return null;
        const left = pl.x > 62;
        return (
          <g key={`p${p.id}`} className={`ant-pin ${p.id === d.answer && zone ? 'in' : ''}`} data-pin={p.id}>
            <circle cx={pl.x} cy={pl.y} r={2.4} />
            <text x={pl.x + (left ? -3.5 : 3.5)} y={pl.y + 1.2} textAnchor={left ? 'end' : 'start'}>
              {i + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
