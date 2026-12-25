// La mesa de trabajo (fase 60): leer es subrayar el dato que importa; ordenar, colgar los hechos de un hilo;
// emparejar, unirlos con hilos de colores; y una deducción se sella. Fallar no borra lo hecho: se dice cuántas piezas
// no encajan (no cuáles), y a la segunda se clavan las que ya están bien.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { docUnits, keyHunt, misplaced, mislinked, type KeyHunt } from '../game/keyline';
import type { Case, ChoiceTask, MatchTask, OrderTask, ReadTask } from '../game/types';
import { useT } from '../i18n';
import { DESK, type DeskText } from '../i18n/desk';
import { useDraft } from '../lib/draft';
import { Mugshot } from '../ui/Art';
import { DocView } from '../ui/Doc';
import { feedback } from '../ui/Kit';

type Submit<A> = (a: A) => Promise<boolean>;

const offText = (d: DeskText, n: number) => (n === 1 ? d.off1 : n === 2 ? d.offN.replace('{n}', '2') : d.offMany);

// ——— Leer ———

/** A la segunda marca que no era, se tacha la mitad de lo que seguro que no es; a la cuarta, queda solo lo bueno. */
const NARROW = [2, 4];

export function ReadDoc({ task, c, solved, onSubmit }: { task: ReadTask; c: Case; solved: boolean; onSubmit: () => Promise<boolean> }) {
  const { s } = useT();
  const hunt = useMemo(() => keyHunt(c, task), [task.id, c]);
  if (!hunt)
    return (
      <>
        <DocView doc={task.doc} />
        {!solved && (
          <button className="btn btn-primary btn-block" data-act="read" onClick={() => void onSubmit()}>
            ✍️ {s.play.read}
          </button>
        )}
      </>
    );
  return <Highlighter task={task} hunt={hunt} solved={solved} onSubmit={onSubmit} />;
}

function Highlighter({ task, hunt, solved, onSubmit }: { task: ReadTask; hunt: KeyHunt; solved: boolean; onSubmit: () => Promise<boolean> }) {
  const { lang } = useT();
  const d = DESK[lang];
  const [found, setFound] = useDraft<string[]>('mk-found', [], !solved);
  const [tries, setTries] = useDraft<string[]>('mk-tries', [], !solved);
  const [miss, setMiss] = useState<string | null>(null);
  const [say, setSay] = useState('');
  const groupOf = (id: string) => hunt.groups.findIndex((g) => g.includes(id));
  const hits = new Set(found.map(groupOf));
  const done = solved || hits.size >= hunt.need;
  // Lo tachado: primero la mitad, repartida; luego, todo lo que no es.
  const out = useMemo(() => {
    const bad = docUnits(task.doc).filter((u) => groupOf(u.id) < 0);
    const n = tries.length >= NARROW[1] ? bad.length : tries.length >= NARROW[0] ? Math.ceil(bad.length / 2) : 0;
    const first = bad.filter((u) => tries.includes(u.id));
    const rest = bad.filter((u) => !tries.includes(u.id));
    return new Set([...first, ...rest.filter((_, i) => i % 2 === 0), ...rest.filter((_, i) => i % 2)].slice(0, n).map((u) => u.id));
  }, [tries, task.id]);
  const sent = useRef(false);
  useEffect(() => {
    if (solved || !done || sent.current) return;
    sent.current = true;
    let waiting = true;
    const send = async () => {
      waiting = false;
      if (!(await onSubmit())) sent.current = false;
    };
    const t = setTimeout(send, 900);
    return () => {
      clearTimeout(t);
      // Si se cierra la hoja en ese instante, la tarea está hecha igual: se manda ya, no se pierde.
      if (waiting) void send();
      else sent.current = false;
    };
  }, [done, solved]);
  useEffect(() => {
    if (!miss) return;
    const t = setTimeout(() => setMiss(null), 900);
    return () => clearTimeout(t);
  }, [miss]);
  const onMark = (id: string) => {
    const g = groupOf(id);
    if (g >= 0) {
      if (hits.has(g)) return;
      feedback('stamp', [12, 30, 24]);
      setFound((xs) => [...xs, id]);
      setSay(hits.size + 1 < hunt.need ? d.oneMore : '');
      return;
    }
    feedback('tap', 15);
    setMiss(id);
    const n = new Set([...tries, id]).size;
    setTries((xs) => (xs.includes(id) ? xs : [...xs, id]));
    setSay(NARROW.includes(n) ? d.narrowed : d.nope[(n - 1) % d.nope.length]);
  };
  const state = (id: string) => (found.includes(id) ? 'hit' : solved ? undefined : miss === id ? 'miss' : out.has(id) ? 'out' : undefined);
  return (
    <div className="mk-desk" data-need={hunt.need}>
      {!solved && (
        <p className="mk-ask">
          <span className="mk-pen" aria-hidden="true">
            🖍️
          </span>
          <span>
            <b>{hunt.need > 1 ? d.mark2 : d.mark1}</b>
            {say && (
              <em key={tries.length + found.length} role="status">
                {say}
              </em>
            )}
          </span>
          {hunt.need > 1 && (
            <span className="mk-count">
              {hits.size}/{hunt.need}
            </span>
          )}
        </p>
      )}
      <DocView doc={task.doc} marker={{ state, onMark, label: d.underline, done }} />
    </div>
  );
}

// ——— Deducir ———

export function Choice({ task, solved, onSubmit }: { task: ChoiceTask; solved: boolean; onSubmit: Submit<string> }) {
  const { lang } = useT();
  const d = DESK[lang];
  const [wrong, setWrong] = useDraft<string[]>('choice-no', [], !solved);
  const [busy, setBusy] = useState(false);
  return (
    <div className="choice">
      {task.doc && <DocView doc={task.doc} />}
      <p className="question">{task.question}</p>
      <div className="options">
        {task.options.map((o) => {
          const right = solved && o.id === task.answer;
          const no = wrong.includes(o.id);
          return (
            <button
              key={o.id}
              data-opt={o.id}
              className={`option ${right ? 'right' : ''} ${no ? 'wrong' : ''} ${solved && !right ? 'rest' : ''}`}
              disabled={solved || busy || no}
              onClick={async () => {
                setBusy(true);
                const ok = await onSubmit(o.id);
                setBusy(false);
                if (!ok) setWrong((w) => [...w, o.id]);
              }}
            >
              <span>{o.label}</span>
              {(right || no) && <i className={`opt-stamp ${right ? 'yes' : 'no'}`}>{right ? d.yes : d.no}</i>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ——— Ordenar ———

/** Las piezas que cambian de sitio se deslizan hasta el nuevo. */
function useSlide(key: string) {
  const box = useRef<HTMLDivElement>(null);
  const was = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const next = new Map<string, number>();
    const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const el of box.current?.querySelectorAll<HTMLElement>('[data-item]') ?? []) {
      const id = el.dataset.item!;
      next.set(id, el.offsetTop);
      const y = was.current.get(id);
      if (!calm && y !== undefined && Math.abs(y - el.offsetTop) > 2) el.animate([{ transform: `translateY(${y - el.offsetTop}px)`, zIndex: 2 }, { transform: 'none', zIndex: 2 }], { duration: 260, easing: 'cubic-bezier(.2,.8,.3,1)' });
    }
    was.current = next;
  }, [key]);
  return box;
}

export function Order({ task, solved, onSubmit }: { task: OrderTask; solved: boolean; onSubmit: Submit<string[]> }) {
  const { s, lang } = useT();
  const d = DESK[lang];
  const [seq, setSeq] = useDraft<string[]>('order', solved ? task.answer : [], !solved);
  const [fails, setFails] = useDraft('order-fails', 0, !solved);
  const [off, setOff] = useState<number | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const [busy, setBusy] = useState(false);
  const item = (id: string) => task.items.find((i) => i.id === id)!;
  const list = solved ? task.answer : seq;
  const tray = solved ? [] : task.items.filter((i) => !seq.includes(i.id));
  const full = !tray.length;
  // Tras dos intentos, los que ya están en su sitio se clavan.
  const nailed = (id: string) => solved || (fails >= 2 && full && off !== null && seq.indexOf(id) === task.answer.indexOf(id));
  const box = useSlide(`${list.join()}|${solved}`);
  const tap = (id: string) => {
    if (solved || nailed(id)) return;
    feedback('tap', 15);
    if (!seq.includes(id)) {
      setSeq((xs) => [...xs, id]);
      return;
    }
    // Con sitio libre, tocar uno colgado lo descuelga; con todo colgado, se cambian de dos en dos.
    if (!full) {
      setSeq((xs) => xs.filter((x) => x !== id));
      return;
    }
    if (!pick || pick === id) {
      setPick(pick ? null : id);
      return;
    }
    setSeq((xs) => xs.map((x) => (x === id ? pick : x === pick ? id : x)));
    setPick(null);
    if (fails < 2) setOff(null);
  };
  const submit = async () => {
    setBusy(true);
    setPick(null);
    const ok = await onSubmit(seq);
    setBusy(false);
    if (ok) return;
    setFails((n) => n + 1);
    setOff(misplaced(seq, task.answer));
    setShake(true);
    setTimeout(() => setShake(false), 500);
  };
  return (
    <div className="order">
      <p className="lock-prompt">{task.prompt}</p>
      {!solved && (
        <p className="desk-say" role="status">
          {off !== null && full ? (
            <>
              <b>{offText(d, off)}</b> {fails >= 2 ? d.fixed : ''} {d.swap}
            </>
          ) : full ? (
            d.swap
          ) : null}
        </p>
      )}
      <div ref={box} className={shake ? 'shake' : ''}>
        <ol className="order-list line">
          {list.map((id, i) => (
            <li key={id}>
              <button className={`order-item picked ${pick === id ? 'held' : ''} ${nailed(id) ? 'nailed' : ''}`} data-item={id} aria-pressed={pick === id} onClick={() => tap(id)} disabled={solved || nailed(id)}>
                <span className="order-n">{i + 1}</span>
                <span>{item(id).label}</span>
              </button>
            </li>
          ))}
          {tray.length > 0 && (
            <li className="order-slot" aria-hidden="true">
              <span className="order-n">{seq.length + 1}</span>
            </li>
          )}
        </ol>
        {tray.length > 0 && (
          <ul className="order-list tray">
            {tray.map((it) => (
              <li key={it.id}>
                <button className="order-item" data-item={it.id} onClick={() => tap(it.id)}>
                  <span>{it.label}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {!solved && (
        <button className="btn btn-primary btn-block" data-act="check" disabled={busy || !full} onClick={submit}>
          ✔ {s.play.check}
        </button>
      )}
    </div>
  );
}

// ——— Emparejar ———

const INKS = ['#e4414d', '#4ea3ff', '#f2c230', '#58c27d', '#c27be0', '#ff9148', '#5fd3cf', '#e88fb4'];

export function Match({ task, c, solved, onSubmit }: { task: MatchTask; c: Case; solved: boolean; onSubmit: Submit<Record<string, string>> }) {
  const { s, lang } = useT();
  const d = DESK[lang];
  const [sel, setSel] = useDraft<Record<string, string>>('match', solved ? task.answer : {}, !solved);
  const [fails, setFails] = useDraft('match-fails', 0, !solved);
  const [off, setOff] = useState<number | null>(null);
  const [row, setRow] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const links = solved ? task.answer : sel;
  const complete = task.rows.every((r) => links[r.id]);
  const ink = (id: string) => INKS[task.rows.findIndex((r) => r.id === id) % INKS.length];
  const nailed = (id: string) => solved || (fails >= 2 && off !== null && sel[id] === task.answer[id]);
  const next = (from: Record<string, string>) => task.rows.find((r) => !from[r.id])?.id ?? null;
  const active = solved ? null : (row ?? next(links));

  // Los hilos: de cada fila a con quién va, con la comba de una cuerda.
  const box = useRef<HTMLDivElement>(null);
  const [paths, setPaths] = useState<{ id: string; p: string; x0: number; y0: number; x1: number; y1: number }[]>([]);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const draw = () => {
      const b = el.getBoundingClientRect();
      setPaths(
        task.rows.flatMap((r) => {
          const a = el.querySelector(`[data-row="${CSS.escape(r.id)}"]`)?.getBoundingClientRect();
          const z = links[r.id] ? el.querySelector(`[data-option="${CSS.escape(links[r.id])}"]`)?.getBoundingClientRect() : undefined;
          if (!a || !z) return [];
          const [x0, y0, x1, y1] = [a.right - b.left - 5, a.top + a.height / 2 - b.top, z.left - b.left + 5, z.top + z.height / 2 - b.top];
          const sag = 10 + Math.abs(y1 - y0) * 0.08;
          return [{ id: r.id, x0, y0, x1, y1, p: `M${x0} ${y0} C${x0 + 26} ${y0 + sag} ${x1 - 26} ${y1 + sag} ${x1} ${y1}` }];
        }),
      );
    };
    draw();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(draw);
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [JSON.stringify(links), solved]);

  const join = (opt: string) => {
    if (!active || nailed(active)) return;
    feedback('tap', 15);
    const to = { ...sel, [active]: opt };
    setSel(to);
    setRow(next(to));
    if (fails < 2) setOff(null);
  };
  return (
    <div className="match">
      <p className="lock-prompt">{task.prompt}</p>
      {task.doc && <DocView doc={task.doc} />}
      {!solved && (
        <p className="desk-say" role="status">
          {off !== null && complete ? (
            <>
              <b>{offText(d, off)}</b> {fails >= 2 ? d.fixed : ''}
            </>
          ) : active ? (
            `${d.link} ${d.thenWho}`
          ) : (
            ''
          )}
        </p>
      )}
      <div className="threads" ref={box}>
        <div className="threads-col">
          {task.rows.map((r) => (
            <button
              key={r.id}
              type="button"
              className={`thread-end ${active === r.id ? 'on' : ''} ${links[r.id] ? 'tied' : ''} ${nailed(r.id) ? 'nailed' : ''}`}
              style={{ ['--ink' as string]: ink(r.id) }}
              data-row={r.id}
              data-to={links[r.id]}
              aria-pressed={active === r.id}
              disabled={nailed(r.id)}
              onClick={() => (feedback('tap', 10), setRow(r.id))}
            >
              {r.label}
            </button>
          ))}
        </div>
        <div className="threads-col to">
          {task.options.map((o) => {
            const who = c.suspects.find((x) => x.id === o.id || x.name === o.label);
            return (
              <button key={o.id} type="button" className={`thread-end ${who ? 'face' : ''}`} data-option={o.id} disabled={solved || !active} onClick={() => join(o.id)}>
                {who && <Mugshot person={who} size={46} />}
                <span>{o.label}</span>
              </button>
            );
          })}
        </div>
        <svg className="threads-svg" aria-hidden="true">
          {paths.map((p) => (
            <g key={p.id} style={{ color: ink(p.id) }}>
              <path d={p.p} className="sh" />
              <path d={p.p} pathLength={1} key={links[p.id]} />
              <circle cx={p.x0} cy={p.y0} r="5" />
              <circle cx={p.x1} cy={p.y1} r="5" />
            </g>
          ))}
        </svg>
      </div>
      {!solved && (
        <button
          className="btn btn-primary btn-block"
          data-act="check"
          disabled={!complete || busy}
          onClick={async () => {
            setBusy(true);
            const ok = await onSubmit(sel);
            setBusy(false);
            if (ok) return;
            setFails((n) => n + 1);
            setOff(mislinked(sel, task.answer));
          }}
        >
          ✔ {s.play.check}
        </button>
      )}
    </div>
  );
}
