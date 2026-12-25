// Antenas de telefonía (fase 26; rehecha en la 54). El móvil habló con tres antenas y de cada una se sabe hacia qué lado
// estaba y a qué distancia. Una a una, cada antena ilumina en la ciudad el trozo donde pudo estar el móvil y lo demás se
// apaga; donde coinciden las tres luces solo queda un sitio.
//  · En automático, se pregunta a cada antena y los sitios que no encajan se van tachando solos.
//  · En manual, quien juega apunta la antena (el lado) y pone la distancia (pasos de la señal × 550 m) antes de encenderla, y
//    descarta los sitios a ojo.
import { useMemo } from 'react';
import { fitsTower } from '../game/antenna';
import type { AntennaTask, AntennaTower } from '../game/types';
import { useT } from '../i18n';
import { useDraft } from '../lib/draft';
import { feedback, toast } from '../ui/Kit';
import { CityMap } from '../ui/city/CityMap';
import type { Arc } from '../ui/city/cityEngine';
import { useSubmit } from './BallisticsTask';
import { Question } from './BloodTask';

const bad = (msg: string) => (feedback('error', [60, 30, 60]), toast(msg, 'bad'));
/** Lo más lejos que se puede poner la distancia (pasos). */
const MAX_TA = 9;

export function AntennaMap({ task, solved, onSubmit }: { task: AntennaTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, f, lang } = useT();
  const T = s.antenna;
  const d = task.antenna;
  const manual = d.calc === 'manual' && !solved;
  const nf = (v: number) => v.toLocaleString(lang);

  // De la más lejana a la más cercana (A, B y C): la primera deja un arco largo y cada una va cerrando el cerco.
  const order = useMemo(() => [...d.towers].sort((a, b) => b.dist - a.dist), [d]);
  const names = useMemo(() => Object.fromEntries(order.map((t, i) => [t.id, 'ABC'[i]])), [order]);

  const [lit, setLit] = useDraft<number>('lit', 0, !solved);
  const [dir, setDir] = useDraft<number | null>('dir', null, !solved);
  const [ta, setTa] = useDraft<number>('ta', 0, !solved);
  const [pick, setPick] = useDraft<string | null>('pick', solved ? task.answer : null, !solved);
  const { busy, shake, send } = useSubmit(onSubmit);

  const n = solved ? 3 : Math.min(3, lit);
  const cur = order[n];
  const arcOf = (t: AntennaTower): Arc => {
    const i = order.indexOf(t);
    const base = { x: t.x, y: t.y };
    if (i < n) return { ...base, deg: t.sector * 45, dist: t.dist / d.scale, half: d.step / d.scale / 2, state: 'lit' };
    // Lo que se va apuntando a mano, en azul.
    if (i === n && manual && (dir !== null || ta > 0)) return { ...base, deg: dir === null ? undefined : dir * 45, dist: ta ? (ta * d.step) / d.scale : undefined, half: d.step / d.scale / 2, state: 'ask' };
    return { ...base, state: 'off' };
  };
  // Los sitios que ya no pueden ser: los tacha la app en automático (y al resolver); a mano, los descarta quien juega.
  const isOut = (id: string) => {
    if (manual) return false;
    const p = d.places.find((q) => q.id === id)!;
    return !order.slice(0, n).every((t) => fitsTower(d, t, p));
  };
  const pins = task.options.map((o, i) => ({ id: o.id, n: i + 1, label: o.label, out: isOut(o.id) }));
  const left = pins.filter((p) => !p.out).length;

  const turnOn = () => {
    feedback('success', 25);
    setLit(n + 1);
    setDir(null);
    setTa(0);
  };
  const check = () => {
    if (dir !== cur.sector) return bad(f(T.badDir, { d: T.dirs[cur.sector] }));
    if (ta !== cur.ta) return bad(f(T.badDist, { t: cur.ta, m: nf(d.step) }));
    turnOn();
  };

  return (
    <div className={`bpa ant ${manual && n < 3 ? 'aiming' : ''} ${shake ? 'shake' : ''}`}>
      {(n === 0 || solved) && <p className="lock-prompt">{task.prompt}</p>}
      <CityMap
        d={d}
        arcs={d.towers.map(arcOf)}
        pins={pins}
        names={names}
        compass={[T.sectors[0], T.sectors[2], T.sectors[4], T.sectors[6]]}
        pick={pick}
        onPin={!solved && n === 3 ? setPick : undefined}
        label={T.map}
        instant={solved}
      />

      <ol className="ant-log">
        {order.map((t, i) => (
          <li key={t.id} className={i < n ? 'on' : i === n ? 'cur' : ''} data-rec={t.id}>
            <b>{names[t.id]}</b>
            {i < n ? (
              <span title={f(T.toward, { d: T.dirs[t.sector] })}>
                <DirArrow deg={t.sector * 45} /> {T.sectors[t.sector]} · {nf(t.dist)} m
              </span>
            ) : (
              <span aria-label={f(T.quiet, { n: names[t.id] })}>?</span>
            )}
          </li>
        ))}
      </ol>

      {!solved && cur && (
        <div className="bpa-pane ant-pane">
          {manual ? (
            <>
              <p className="ant-say">
                📡 <b>{f(T.record, { n: names[cur.id], d: T.dirs[cur.sector], t: cur.ta })}</b> {f(T.manualHelp, { m: nf(d.step) })}
              </p>
              <div className="ant-dial">
                <div className="ant-rose" role="group" aria-label={T.dirQ}>
                  {T.sectors.map((l, i) => (
                    <button key={i} type="button" className={dir === i ? 'on' : ''} data-dir={i} aria-pressed={dir === i} aria-label={T.dirs[i]} onClick={() => (feedback('tap', 8), setDir(i))} style={{ ['--a' as string]: `${i * 45}deg` }}>
                      <span>{l}</span>
                    </button>
                  ))}
                  <em aria-hidden style={{ transform: `rotate(${(dir ?? 0) * 45}deg)`, opacity: dir === null ? 0.25 : 1 }} />
                </div>
                <div className="ant-far">
                  <label htmlFor="ant-far">{T.distQ}</label>
                  <output htmlFor="ant-far">{ta ? `${nf(ta * d.step)} m` : '—'}</output>
                  <input id="ant-far" type="range" min={0} max={MAX_TA} step={1} value={ta} data-input="ant-far" aria-valuetext={`${nf(ta * d.step)} m`} onChange={(e) => setTa(Number(e.target.value))} />
                </div>
              </div>
              <button className="btn btn-primary btn-block" data-act="ant-on" disabled={dir === null || !ta} onClick={check}>
                💡 {f(T.turnOn, { n: names[cur.id] })}
              </button>
            </>
          ) : (
            <>
              <p className="ant-say">{n === 0 ? T.lead : f(left === 1 ? T.leftOne : T.leftMany, { n: left })}</p>
              <button className="btn btn-primary btn-block" data-act="ant-on" onClick={turnOn}>
                📡 {f(T.ask, { n: names[cur.id] })}
              </button>
            </>
          )}
        </div>
      )}

      {n === 3 && (
        <div className="bpa-pane ant-pane">
          <p className="ant-say">🎯 {T.cross}</p>
          <Question q={task.question} options={task.options.map((o, i) => ({ id: o.id, label: `${i + 1} · ${o.label}` }))} value={pick} disabled={solved} name="place" onPick={setPick} />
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

function DirArrow({ deg }: { deg: number }) {
  return (
    <svg className="ant-arrow" viewBox="0 0 20 20" aria-hidden style={{ transform: `rotate(${deg}deg)` }}>
      <path d="M10 2 L16 17 L10 13.4 L4 17 Z" fill="currentColor" />
    </svg>
  );
}
