// Informática forense con las manos (fase 66):
//  · Mensajes borrados: el móvil de la víctima con sus chats numerados. Donde salta un número falta un mensaje; los
//    restos de la memoria se encajan en su hueco y se recomponen. La hora sale de poner el móvil en invierno o verano.
//  · Fotos del grupo: cada foto se gira para ver cuándo se hizo, se estira si está recortada (el reloj de la pared no
//    miente) y se le pone el sello.
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent, type ReactNode } from 'react';
import { dayMin, fillsGap, idGaps, localMinutes, offsetAt, provesAlibi, timeId, type Carved, type ExifPhoto, type MsgRow } from '../game/digital';
import { clockText } from '../game/forensicText';
import { lockDate } from '../game/digitalText';
import type { Case, ExifTask, Person, RecoverTask } from '../game/types';
import { useT } from '../i18n';
import { PHONE } from '../i18n/phone';
import { useDraft } from '../lib/draft';
import { Mugshot } from '../ui/Art';
import { feedback, toast } from '../ui/Kit';
import { useSubmit } from './BallisticsTask';
import { PhotoArt, dark, takenTrue } from './DigitalTask';

const bad = (msg: string) => {
  feedback('error', [60, 30, 60]);
  toast(msg, 'bad');
};

/** Un reloj de pared pequeño. Las agujas van por el camino corto. */
export function Face({ min, size = 74, label, night }: { min: number; size?: number; label?: string; night?: boolean }) {
  const last = useRef({ h: (min / 720) * 360, m: (min % 60) * 6 });
  const near = (from: number, to: number) => from + ((((to - from) % 360) + 540) % 360) - 180;
  last.current = { h: near(last.current.h, (min / 720) * 360), m: near(last.current.m, (min % 60) * 6) };
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={`pc-face ${night ? 'night' : ''}`} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
      <circle cx="50" cy="50" r="47" className="pc-rim" />
      <circle cx="50" cy="50" r="42" className="pc-dial" />
      {Array.from({ length: 12 }, (_, i) => (
        <line key={i} x1="50" y1="12" x2="50" y2={i % 3 ? 16 : 20} transform={`rotate(${i * 30} 50 50)`} className="pc-tick" strokeWidth={i % 3 ? 1.6 : 3} />
      ))}
      <g style={{ transform: `rotate(${last.current.h}deg)` }} className="pc-hand">
        <line x1="50" y1="55" x2="50" y2="28" strokeWidth="5" />
      </g>
      <g style={{ transform: `rotate(${last.current.m}deg)` }} className="pc-hand">
        <line x1="50" y1="57" x2="50" y2="16" strokeWidth="3" />
      </g>
      <circle cx="50" cy="50" r="3.6" className="pc-pin" />
    </svg>
  );
}

// ================================================================ Mensajes borrados

/** Texto a medio borrar: faltan letras, siempre las mismas. */
function broken(text: string, seed: number): string {
  let h = seed;
  return [...text]
    .map((ch) => {
      h = (h * 1103515245 + 12345) & 0x7fffffff;
      return ch !== ' ' && h % 100 < 34 ? '░▒▓'[h % 3] : ch;
    })
    .join('');
}

/** El mensaje recuperado se recompone letra a letra. */
function Mend({ text, seed, live }: { text: string; seed: number; live: boolean }) {
  const [n, setN] = useState(live ? 0 : 1);
  useEffect(() => {
    if (!live) return;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 900);
      setN(k);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);
  const bits = useMemo(() => [...broken(text, seed)], [text, seed]);
  const cut = Math.round(n * bits.length);
  return (
    <span className="pm-text" aria-label={text}>
      {[...text].slice(0, cut).join('') + bits.slice(cut).join('')}
    </span>
  );
}

export function RecoverExam({ task, c, solved, onSubmit }: { task: RecoverTask; c: Case; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { f, lang } = useT();
  const P = PHONE[lang];
  const db = task.db;
  const manual = db.calc === 'manual' && !solved;
  const gaps = useMemo(() => idGaps(db.rows), [db]);
  const deleted = useMemo(() => db.carved.filter((x) => fillsGap(gaps, x)), [db]);
  const key = deleted.find((x) => x.id === task.key)!;
  const real = offsetAt(db.base, key.ts!);
  const [found, setFound] = useDraft<number[]>('gaps', solved ? gaps.map((g) => g[0]) : [], !solved);
  const [placed, setPlaced] = useDraft<number[]>('carved', solved ? deleted.map((x) => x.id) : [], !solved);
  const [offset, setOffset] = useDraft<number | null>('offset', manual ? null : real, !solved);
  const fresh = useRef<number | null>(null);
  const { busy, shake, send } = useSubmit(onSubmit);
  const gapsOk = gaps.every((g) => found.includes(g[0]));
  const whole = gapsOk && deleted.every((x) => placed.includes(x.id));
  const ready = whole && offset === real;

  /** Hora del móvil de un instante (con el huso elegido en los recuperados; los demás ya la enseñan bien). */
  const at = (ts: number, off = offsetAt(db.base, ts)) => dayMin(localMinutes(db.base, db.date, ts) - offsetAt(db.base, ts) + off);
  const ids = [...db.rows.map((r) => r.id), ...gaps.filter((g) => found.includes(g[0])).flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i))].sort((a, b) => a - b);
  const who = (chat: string): Person | undefined => c.suspects.find((x) => x.name === chat);

  const peek = (r: MsgRow) => {
    const g = gaps.find((x) => x[0] === r.id + 1);
    if (!g) return bad(f(TEXT_NOGAP[lang], { a: r.id, b: r.id + 1 }));
    feedback('success', 15);
    setFound([...found, g[0]]);
  };
  const place = (x: Carved) => {
    if (placed.includes(x.id) && x.kind === 'deleted') return;
    if (!fillsGap(gaps, x)) return bad(x.kind === 'old' ? f(TEXT_OLD[lang], { a: x.id }) : TEXT_OTHER[lang]);
    feedback('success', 15);
    fresh.current = x.id;
    setPlaced([...placed, x.id]);
  };
  // La conversación baja sola al hueco que se acaba de llenar.
  const list = useRef<HTMLOListElement>(null);
  const show = (sel: string) => {
    const box = list.current;
    const el = box?.querySelector<HTMLElement>(sel);
    if (box && el) box.scrollTo({ top: el.offsetTop - box.clientHeight / 2 + el.clientHeight / 2, behavior: 'smooth' });
  };
  useEffect(() => {
    if (fresh.current !== null) show(`[data-msg="${fresh.current}"]`);
  }, [placed.length]);
  useEffect(() => {
    if (whole) {
      const t = setTimeout(() => show(`[data-msg="${task.key}"]`), solved ? 0 : 1100);
      return () => clearTimeout(t);
    }
  }, [whole]);

  const season = (off: number) => {
    setOffset(off);
    if (off === real) feedback('success', 15);
    else bad(P.setSeason);
  };
  const bubble = (id: number): ReactNode => {
    const row = db.rows.find((r) => r.id === id);
    const back = !row ? deleted.find((x) => x.id === id) : undefined;
    const m = row ?? (back && placed.includes(id) ? back : undefined);
    if (!m)
      return (
        <li key={id} className="pm-slot" data-slot={id}>
          <span className="pm-n">{id}</span>
          <i aria-hidden>▒░▒▒░▒░░▒</i>
        </li>
      );
    const p = who(m.chat!);
    const time = row ? clockText(lang, at(row.ts)) : offset === null || !whole ? '··:··' : clockText(lang, at(back!.ts!, offset));
    return (
      <li key={id} className={`pm-msg ${m.fromMe ? 'me' : ''} ${back ? 'back' : ''} ${id === task.key && whole ? 'key' : ''}`} data-msg={id} {...(back ? { 'data-recovered': id } : {})}>
        <span className="pm-who">
          {p ? <Mugshot person={p} size={30} photo="photo" /> : <i className="pm-dot" style={{ ['--h']: (m.chat!.length * 67) % 360 } as CSSProperties}>{m.chat!.slice(0, 1)}</i>}
        </span>
        <div className="pm-bubble">
          <b>
            {m.fromMe ? '→ ' : ''}
            {m.chat}
          </b>
          {back ? <Mend text={m.text} seed={id} live={fresh.current === id} /> : <span className="pm-text">{m.text}</span>}
          <span className="pm-meta">
            <span className="pm-n">{id}</span>
            <time data-time={time}>{time}</time>
          </span>
        </div>
      </li>
    );
  };

  return (
    <div className={`bpa pm ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <div className="pm-phone" data-gaps-found={found.length}>
        <header>
          <b>{P.chats}</b>
          <span>{lockDate(lang, db.date)}</span>
        </header>
        <ol className="pm-thread" ref={list} tabIndex={0} aria-label={P.chats}>
          {ids.map((id, i) => {
            const row = db.rows.find((r) => r.id === id);
            const next = ids[i + 1];
            const seam = row && next !== undefined && db.rows.some((r) => r.id === next) && !gapsOk && !solved;
            return [
              bubble(id),
              seam && (
                <li key={`s${id}`} className="pm-seam">
                  <button type="button" data-row={id} aria-label={f(P.peek, { a: id, b: next })} onClick={() => peek(row)}>
                    <i aria-hidden />
                  </button>
                </li>
              ),
            ];
          })}
        </ol>
        {!gapsOk && (
          <p className="pm-tip">
            {P.findGaps} <b>{f(P.gapsLeft, { n: found.length, m: gaps.length })}</b>
          </p>
        )}
      </div>

      {gapsOk && !whole && (
        <section className="pm-trash">
          <h4>{P.trash}</h4>
          <p className="muted small">{P.trashHelp}</p>
          <ul>
            {db.carved
              .filter((x) => !(x.kind === 'deleted' && placed.includes(x.id)))
              .map((x, i) => (
                <li key={x.off}>
                  <button type="button" className={`pm-scrap k-${x.kind}`} data-carve={x.off} style={{ ['--r']: `${((i * 37) % 5) - 2}deg` } as CSSProperties} onClick={() => place(x)}>
                    <span className="pm-n">{x.kind === 'other' ? '👤' : x.id}</span>
                    <span>{broken(x.text.replace('|', ' '), x.off)}</span>
                  </button>
                </li>
              ))}
          </ul>
        </section>
      )}

      {whole && (
        <section className="pm-time">
          <p>
            <b>{task.question}</b>
          </p>
          <p className="muted small">{P.whichTime}</p>
          <div className="pm-clocks">
            <figure data-utc={at(key.ts!, 0)}>
              <Face min={at(key.ts!, 0)} size={96} />
              <figcaption>
                <b>{clockText(lang, at(key.ts!, 0))}</b>
                {P.greenwich}
              </figcaption>
            </figure>
            <span className="pm-plus" aria-hidden>
              {offset === null ? '+ ?' : `+${offset / 60} h`}
            </span>
            <figure className={offset === null ? 'wait' : ''} data-local={offset === null ? '' : at(key.ts!, offset)}>
              <Face min={at(key.ts!, offset ?? 0)} size={96} />
              <figcaption>
                <b>{offset === null ? '··:··' : clockText(lang, at(key.ts!, offset))}</b>
                {P.phone}
              </figcaption>
            </figure>
          </div>
          <div className="pm-season" role="group">
            <span className="pm-cal">
              <b>{db.date.d}</b>
              {new Intl.DateTimeFormat(lang, { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(db.date.y, db.date.m - 1, db.date.d)))}
            </span>
            {[db.base, db.base + 60].map((o, i) => (
              <button key={o} type="button" data-season={o} aria-pressed={offset === o} className={offset === o ? 'on' : ''} disabled={!manual || offset === real} onClick={() => season(o)}>
                <span aria-hidden>{i ? '☀️' : '❄️'}</span>
                {i ? P.summer : P.winter}
                <b>+{o / 60} h</b>
              </button>
            ))}
          </div>
          {!solved && (
            <button className="btn btn-primary btn-block btn-big" data-act="check" disabled={busy || !ready} onClick={() => void send(timeId(localMinutes(db.base, db.date, key.ts!)))}>
              ✍️ {P.sign}: {offset === null ? '··:··' : clockText(lang, at(key.ts!, offset))}
            </button>
          )}
        </section>
      )}
    </div>
  );
}

const TEXT_NOGAP = { es: 'Entre el {a} y el {b} no falta ninguno.', en: 'Nothing is missing between {a} and {b}.', fr: 'Entre le {a} et le {b}, il n’en manque aucun.', pt: 'Entre a {a} e a {b} não falta nenhuma.', it: 'Tra il {a} e il {b} non ne manca nessuno.', de: 'Zwischen {a} und {b} fehlt keine.' };
const TEXT_OLD = { es: 'El {a} ya está en el móvil: esto es una versión anterior.', en: 'Number {a} is already on the phone: this is an earlier version.', fr: 'Le {a} est déjà dans le téléphone : c’est une version antérieure.', pt: 'A {a} já está no telemóvel: isto é uma versão anterior.', it: 'Il {a} è già sul telefono: questa è una versione precedente.', de: 'Nummer {a} ist schon auf dem Handy: Das ist eine frühere Fassung.' };
const TEXT_OTHER = { es: 'Es un contacto de la agenda, no un mensaje.', en: 'It is a contact, not a message.', fr: 'C’est un contact du répertoire, pas un message.', pt: 'É um contacto da agenda, não uma mensagem.', it: 'È un contatto della rubrica, non un messaggio.', de: 'Das ist ein Kontakt, keine Nachricht.' };

// ================================================================ Fotos del grupo

const span = (m: number) => (Math.abs(m) >= 60 ? `${Math.floor(Math.abs(m) / 60)} h ${String(Math.abs(m) % 60).padStart(2, '0')} min` : `${Math.abs(m)} min`);

export function ExifExam({ task, c, solved, onSubmit }: { task: ExifTask; c: Case; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { f, lang } = useT();
  const P = PHONE[lang];
  const truth = (p: ExifPhoto) => (provesAlibi(p, task.base, task.summer) ? 'ok' : 'old');
  const all = task.photos.map((p) => p.owner);
  const [on, setOn] = useState(all[0]);
  const [flips, setFlips] = useDraft<string[]>('flips', solved ? all : [], !solved);
  const [back, setBack] = useState(false);
  const [cuts, setCuts] = useDraft<string[]>('cuts', solved ? all : [], !solved);
  const [stamps, setStamps] = useDraft<Record<string, 'ok' | 'old'>>('stamps', solved ? Object.fromEntries(task.photos.map((p) => [p.owner, truth(p)])) : {}, !solved);
  const [pick, setPick] = useDraft<string | null>('pick', solved ? task.answer : null, !solved);
  const { busy, shake, send } = useSubmit(onSubmit);
  const p = task.photos.find((x) => x.owner === on)!;
  const t = (m: number) => clockText(lang, dayMin(m));
  const off = task.base + (task.summer ? 60 : 0);
  const known = flips.includes(on);
  const open = cuts.includes(on);
  const fake = p.offset === undefined && !!p.software;
  const done = all.every((o) => stamps[o]);
  // Lo que se sabe de esta foto: lo que pone por detrás y, si se ha estirado, la hora del reloj de la pared.
  const clock = p.thumbClock && open ? takenTrue(p, task) : null;
  const shownAt = clock ?? (known ? p.taken : null);

  // Tras el sello se pasa sola a la siguiente, salvo que en ese segundo se toque otra cosa.
  const next = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(next.current), []);
  const go = (o: string) => {
    clearTimeout(next.current);
    setOn(o);
    setBack(false);
  };
  const flip = () => {
    clearTimeout(next.current);
    feedback('tap');
    if (!known) setFlips([...flips, on]);
    setBack(!back);
  };
  const judge = (v: 'ok' | 'old') => {
    if (!known && !clock) return bad(P.lookFirst);
    if (v !== truth(p)) return bad(`${P.taken}: ${t(shownAt!)} · ${P.sentAt}: ${t(p.sentAt)}`);
    feedback('stamp', 30);
    setBack(false);
    const now = { ...stamps, [on]: v };
    setStamps(now);
    const left = all.find((o) => !now[o]);
    if (left) next.current = setTimeout(() => go(left), 1100);
  };

  return (
    <div className={`bpa px ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <div className="px-tabs" role="tablist">
        {task.photos.map((x) => {
          const who = c.suspects.find((q) => q.id === x.owner);
          return (
            <button key={x.owner} type="button" role="tab" aria-selected={x.owner === on} data-photo-tab={x.owner} data-done={stamps[x.owner] ?? ''} onClick={() => go(x.owner)}>
              {who && <Mugshot person={who} size={46} photo="photo" />}
              <span>{x.ownerName.split(' ')[0]}</span>
              {stamps[x.owner] && <i aria-hidden>{stamps[x.owner] === 'ok' ? '✔' : '✘'}</i>}
            </button>
          );
        })}
      </div>

      <article className="px-card" data-photo={on} data-done={stamps[on] ? 1 : 0} key={on}>
        <p className="px-claim">
          <b>{p.ownerName}</b> {p.claim} <time>{t(p.sentAt)} ✓✓</time>
        </p>
        <div className={`px-flip ${back ? 'back' : ''}`}>
          <div className="px-side px-front" aria-hidden={back}>
            <Snap p={p} task={task} person={c.suspects.find((q) => q.id === p.owner)} open={open || !p.thumbClock} />
            {p.thumbClock && !open && !back && <Corner label={P.uncrop} onOpen={() => (feedback('success', 15), setCuts([...cuts, on]))} />}
            {p.thumbClock && <span className="px-crop">{open ? P.whole : P.cropped}</span>}
            {stamps[on] && <span className={`px-stamp ${stamps[on]}`}>{stamps[on] === 'ok' ? P.stampOk : P.stampOld}</span>}
          </div>
          <div className="px-side px-back" aria-hidden={!back} data-back={known ? 1 : 0}>
            <dl>
              <div className={fake ? 'odd' : ''}>
                <dt>📷 {P.taken}</dt>
                <dd data-taken={p.taken}>{t(p.taken)}</dd>
              </div>
              {p.software && (
                <div className={fake ? 'odd' : ''}>
                  <dt>✏️ {P.touched}</dt>
                  <dd>
                    {p.modified !== undefined && t(p.modified)}
                    <small>{fake ? `${p.software}. ${P.fakeDate}` : p.software}</small>
                  </dd>
                </div>
              )}
              {p.gpsUtc !== undefined && (
                <div>
                  <dt>🛰️ {P.satellite}</dt>
                  <dd>
                    {t(p.gpsUtc)}
                    {off > 0 && <small>{f(P.here, { h: off / 60 })}</small>}
                  </dd>
                </div>
              )}
            </dl>
            <p className="px-make">
              {p.make} {p.model} · {task.gps}
            </p>
          </div>
        </div>
        <button type="button" className="btn btn-ghost btn-block" data-act="flip" onClick={flip}>
          🔄 {back ? P.front : P.flip}
        </button>
        <Line sent={p.sentAt} taken={shownAt} odd={fake && !clock} t={t} P={P} />
        {!stamps[on] && !solved && (
          <div className="px-judge" role="group">
            <button type="button" className="ok" data-opt="ok" onClick={() => judge('ok')}>
              {P.ok}
            </button>
            <button type="button" className="old" data-opt="old" onClick={() => judge('old')}>
              {P.old}
            </button>
          </div>
        )}
      </article>

      {done && (
        <fieldset className="px-when" data-q="time">
          <legend>{task.question}</legend>
          <div>
            {task.options.map((o) => (
              <button key={o.id} type="button" data-opt={o.id} aria-pressed={pick === o.id} className={pick === o.id ? 'on' : ''} disabled={solved} onClick={() => setPick(o.id)}>
                <Face min={Number(o.id.slice(1))} size={62} />
                {o.label}
              </button>
            ))}
          </div>
          {!solved && (
            <button className="btn btn-primary btn-block btn-big" data-act="check" disabled={busy || !pick} onClick={() => pick && void send(pick)}>
              ✍️ {P.sign}
            </button>
          )}
        </fieldset>
      )}
    </div>
  );
}

/** La foto: el sitio y, delante, quien la manda haciéndose un selfi. */
function Snap({ p, task, person, open }: { p: ExifPhoto; task: ExifTask; person?: Person; open: boolean }) {
  const real = takenTrue(p, task);
  const night = dark(real, task.summer);
  return (
    <div className={`px-snap ${open ? 'open' : ''}`} data-clock={p.thumbClock && open ? real : ''}>
      <PhotoArt sign={p.sign} seed={p.place} clock={p.thumbClock ? real : null} crop={false} night={night} />
      {person && (
        <div className={`px-selfie ${night ? 'night' : ''}`}>
          <Mugshot person={person} size={150} photo="selfie" />
        </div>
      )}
    </div>
  );
}

/** La esquina de la foto recortada: se tira de ella (o se toca) y sale el resto. */
function Corner({ label, onOpen }: { label: string; onOpen: () => void }) {
  const from = useRef<{ x: number; y: number } | null>(null);
  const [d, setD] = useState(0);
  const move = (e: RPointerEvent) => {
    if (!from.current) return;
    const k = Math.max(0, e.clientX - from.current.x + from.current.y - e.clientY);
    setD(Math.min(60, k));
    if (k > 48) {
      from.current = null;
      onOpen();
    }
  };
  return (
    <button
      type="button"
      className="px-corner"
      data-act="uncrop"
      style={{ ['--d']: `${d / 3}px` } as CSSProperties}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        from.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerMove={move}
      onPointerUp={() => ((from.current = null), setD(0))}
      onClick={onOpen}
    >
      <i aria-hidden />
      {label}
    </button>
  );
}

/** La noche en una línea: cuándo se mandó y cuándo se hizo. */
function Line({ sent, taken, odd, t, P }: { sent: number; taken: number | null; odd: boolean; t: (m: number) => string; P: (typeof PHONE)['es'] }) {
  const id = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const far = taken === null ? 60 : Math.max(60, sent - taken);
  const [a, b] = [sent - far - far * 0.16, sent + far * 0.16];
  const x = (m: number) => 16 + ((m - a) / (b - a)) * 308;
  const step = far > 240 ? 120 : far > 100 ? 60 : 30;
  const ticks: number[] = [];
  for (let m = Math.ceil(a / step) * step; m <= b; m += step) ticks.push(m);
  const gap = taken === null ? null : sent - taken;
  const wide = gap !== null && gap > 10;
  const close = gap !== null && x(sent) - x(taken!) < 92;
  return (
    <svg className={`px-line ${odd || gap === null ? '' : wide ? 'wide' : 'near'}`} viewBox="0 0 340 92" role="img" aria-label={gap === null ? `${P.sentAt}: ${t(sent)}` : `${P.taken}: ${t(taken!)}. ${P.sentAt}: ${t(sent)}. ${span(gap)}`} data-gap={gap ?? ''}>
      <defs>
        <linearGradient id={`${id}-n`}>
          <stop offset="0" stopColor="#24435e" />
          <stop offset="1" stopColor="#0d1730" />
        </linearGradient>
      </defs>
      <rect x="6" y="42" width="328" height="12" rx="6" fill={`url(#${id}-n)`} />
      {ticks.map((m) => (
        <g key={m}>
          <line x1={x(m)} x2={x(m)} y1="42" y2="54" stroke="#ffffff40" />
          {Math.abs(x(m) - x(sent)) > 4 && (
            <text x={Math.max(20, Math.min(320, x(m)))} y="67" className="px-tick">
              {t(m)}
            </text>
          )}
        </g>
      ))}
      {gap !== null && <line x1={x(taken!)} x2={x(sent)} y1="48" y2="48" className="px-gap" />}
      <g transform={`translate(${x(sent)} 48)`}>
        <circle r="8" fill="#4cc9f0" />
        <text x={close ? 6 : 0} y="-14" textAnchor={close ? 'end' : 'middle'} className="px-lab" style={{ transform: close ? 'translateX(12px)' : undefined }}>
          {P.sentAt} {t(sent)}
        </text>
      </g>
      {gap !== null && (
        <g transform={`translate(${x(taken!)} 48)`}>
          <circle r="8" fill={odd ? '#8a8f98' : '#f2c230'} />
          {!close && (
            <text x="0" y="-14" textAnchor="middle" className="px-lab">
              {odd && '⚠ '}
              {P.taken} {t(taken!)}
            </text>
          )}
        </g>
      )}
      <text x="170" y="86" className="px-span">
        {gap === null ? '?' : `${odd ? '⚠ ' : ''}${span(gap)} ${P.gap}`}
      </text>
    </svg>
  );
}
