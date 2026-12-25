// Tablón de la tele (escenario de 1920×1080): sospechosos arriba, todas las pistas a la vez debajo (encogen
// según cuántas haya y la última va en grande) y los hilos rojos que tiende el equipo desde cada pista hasta
// su sospechoso. Nada se sale ni hay que desplazarse ni pasar páginas.
import { tasksInPlay } from '../game/call';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { boardClues, refutedClues, taskStatus, timelineClues, timelineUnlocked } from '../game/engine';
import { formatClock } from '../game/gen';
import { clueHeadline, glueUnits, stripClock } from '../game/headline';
import { tvTip } from '../game/tutorial';
import { TWIST_TEXT, callLine } from '../game/twistText';
import { foundTwists } from '../game/twists';
import type { Case, Clue, Lang, RoomState } from '../game/types';
import { formatDuration, useT } from '../i18n';
import { Mugshot, PLAYER_COLORS, RoleIcon } from '../ui/Art';
import { AvatarChip } from '../ui/AvatarChip';
import { radioLine } from '../lib/radioLine';
import { clampClipped, fitText, onFontsReady, unclamp, type Stage } from '../lib/tvDevice';
import { boardCap, boardLayout, namesFit, noteSize, pickNotes, roundedPath, splitName, stringRoute, type Pt } from '../lib/tvLayout';
import { sagPath } from '../lib/tvPages';
import { useLook } from '../ui/Remote';

/** Páginas que pasan solas cada `ms`; vuelve a la primera cuando cambia `reset`. */
export function useAutoPage(total: number, ms: number, reset: unknown): [number, number] {
  const pages = Math.max(1, total);
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [reset]);
  useEffect(() => {
    if (pages <= 1) return;
    const t = setInterval(() => setPage((p) => (p + 1) % pages), ms);
    return () => clearInterval(t);
  }, [pages, ms, reset]);
  return [Math.min(page, pages - 1), pages];
}


export function PageDots({ page, pages }: { page: number; pages: number }) {
  const { s, f } = useT();
  if (pages <= 1) return null;
  return (
    <div className="tv-dots" role="img" aria-label={f(s.tv.page, { n: page + 1, m: pages })} data-page={page + 1} data-pages={pages}>
      {Array.from({ length: pages }, (_, i) => (
        <i key={i} className={i === page ? 'on' : ''} />
      ))}
    </div>
  );
}

interface Line {
  d: string;
  start: Pt;
  end: Pt;
  clue: string;
  suspect: string;
}

/** La hora de una pista con hora, para la etiqueta de la nota y la cronología: «22:52» o «22:15–22:40». */
export function clueClock(clue: Clue, lang: Lang): string {
  return `${formatClock(clue.time!, lang)}${clue.until !== undefined ? `–${formatClock(clue.until, lang)}` : ''}`;
}

/**
 * El corcho. En la tele, todas las pistas a la vez, con su titular en letra grande (fase 47: el texto entero se lee
 * en el móvil), la hora aparte y los hilos por los pasillos entre notas; con la cronología abierta, las pistas con
 * hora que no tienen hilo se quedan solo en la cronología (si está al lado: `timeline`). La letra grande manda
 * (fase 47D): si no caben todas, se quedan las que tienen hilo y las más nuevas, y una etiqueta dice cuántas hay
 * más en los móviles. En el tablón por páginas (iPad, ordenador), solo las
 * pistas de su página (`page`: desde y hasta, contando desde la más nueva), con el texto entero, más grandes, y
 * los hilos tendidos por encima de todo, de la chincheta a la ficha (`straight`).
 */
export function TvCork({ c, state, stage, page, straight, now, timeline }: { c: Case; state: RoomState; stage: Stage; page?: { from: number; to: number }; straight?: boolean; now?: () => number; timeline?: boolean }) {
  // A distancia, «Mirad esto» también se ve en la tele de cada casa.
  const look = useLook(state, now);
  const lookBy = look ? state.players.find((p) => p.id === look.by)?.name : undefined;
  const { s, f, lang } = useT();
  const scale = stage.k;
  const pins = state.pins ?? {};
  // Titulares en la tele; texto entero en el tablón por páginas.
  const heads = !page;
  // Las pistas, de la más nueva a la más vieja. En la tele, con la cronología abierta al lado (`timeline`), las
  // que tienen hora y no tienen hilo se leen allí y dejan sitio en el corcho. En la repetición no hay cronología.
  const found = boardClues(c, state).slice().reverse();
  const toTimeline = heads && timeline && timelineUnlocked(c, state) ? found.filter((d) => d.clue.time !== undefined && !pins[d.clue.id]) : [];
  const every = toTimeline.length ? found.filter((d) => !toTimeline.includes(d)) : found;
  // Con muchas pistas, las fichas de los sospechosos se tumban para dejar más sitio a las notas.
  const total = page ? every.slice(page.from, page.to).length : every.length;
  const dense = total > (heads ? 6 : 12);
  const [area, setArea] = useState({ w: Math.max(600, stage.w - 640), h: Math.max(300, stage.h - (dense ? 380 : 470)) });
  // Los giros no se esconden nunca del corcho: son lo que más cuenta. La coartada que dio una llamada, tampoco: hay
  // que ver cómo se cae.
  const twists = new Set(foundTwists(c, state).map((t) => t.clue));
  const refuted = refutedClues(c, state);
  const shown = heads ? pickNotes(every.map((d) => d.clue.id), new Set([...Object.keys(pins), ...twists, ...(c.story ? [c.story.cover] : []), ...(look?.clue ? [look.clue] : [])]), boardCap(area)) : null;
  const all = page ? every.slice(page.from, page.to) : every.filter((d) => shown!.has(d.clue.id));
  const hidden = total - all.length;
  // La última pista va en grande solo en la página donde está.
  const latest = !page || page.from === 0;
  const n = all.length;
  // Si algún nombre no cabe entero: con la foto al lado, va debajo; con la foto encima, en letra estrecha.
  const namesOk = useNamesFit(heads, [c.victim.name, ...c.suspects.map((x) => x.name)], area.w, dense);
  const tight = heads && dense && !namesOk;
  const photo = dense ? (heads ? (tight ? 84 : SIDE_PHOTO) : 72) : heads ? 116 : 104;
  const player = (id: string) => state.players.find((p) => p.id === id);
  const counts: Record<string, number> = {};
  for (const sid of Object.values(pins)) counts[sid] = (counts[sid] ?? 0) + 1;

  // El hueco de las notas se mide (en px del escenario) y con él se eligen columnas y filas.
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const g = root.current?.querySelector<HTMLElement>('.tv-notes-grid');
    if (!g) return;
    const cs = getComputedStyle(g);
    const w = g.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const h = g.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (w > 0 && h > 0 && (Math.abs(w - area.w) > 2 || Math.abs(h - area.h) > 2)) setArea({ w, h });
  });
  // En la tele, la última pista no ocupa cuatro huecos (ya salió en grande al llegar): así todas se leen mejor.
  const lay = boardLayout(n, area, latest && !heads);
  // Letra de los titulares según el hueco de cada nota (luego encoge si no cabe).
  const headPx = Math.round(Math.max(34, Math.min(64, lay.cellH * 0.21, lay.cellW * 0.135)));
  // Lo más que encoge un titular (con más hilos que huecos, un poco más).
  const headMin = n > 18 ? 22 : 28;

  const [lines, setLines] = useState<Line[]>([]);
  const pinKey = JSON.stringify(pins);
  const boardKey = `${hidden}|${all.map((b) => b.clue.id).join()}|${lay.cols}x${lay.rows}|${lay.big}`;
  useLayoutEffect(() => {
    const fit = () => {
      if (!root.current) return;
      for (const p of root.current.querySelectorAll<HTMLElement>('.tv-note p')) {
        unclamp(p);
        p.classList.remove('brk');
        fitText([p], heads ? headMin : p.closest('.compact') ? 13 : 15);
        // Una palabra que ni con la letra más pequeña cabe en la línea se parte (con guion donde se pueda).
        if (p.scrollWidth > p.clientWidth + 1) {
          p.classList.add('brk');
          p.classList.toggle('clip', p.scrollHeight > p.clientHeight + 1);
        }
        // Si ni con la letra más pequeña cabe, se corta en la última línea entera con «…».
        clampClipped(p);
      }
    };
    fit();
    return onFontsReady(fit);
  }, [boardKey, stage.w, stage.h, heads, headMin]);
  // Hilos: de la chincheta de cada nota a la ficha de su sospechoso, por los pasillos que dejan las notas
  // (entre filas, entre columnas y bajo las fichas) para no tapar el texto. En px del escenario.
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const measure = () => {
      const grid = el.querySelector<HTMLElement>('.tv-notes-grid');
      const strip = el.querySelector<HTMLElement>('.tv-suspects');
      if (!grid || !strip) return setLines([]);
      const base = el.getBoundingClientRect();
      // El SVG va dentro del borde del corcho: se mide desde ahí, no desde fuera del marco.
      const X = (v: number) => (v - base.left) / scale - el.clientLeft;
      const Y = (v: number) => (v - base.top) / scale - el.clientTop;
      // Pasillos de la rejilla, a partir de sus columnas y filas ya calculadas (px sin escalar).
      const gb = grid.getBoundingClientRect();
      const cs = getComputedStyle(grid);
      const colW = cs.gridTemplateColumns.split(' ').map(parseFloat);
      const rowH = cs.gridTemplateRows.split(' ').map(parseFloat);
      const cGap = parseFloat(cs.columnGap) || 0;
      const rGap = parseFloat(cs.rowGap) || 0;
      const left = X(gb.left) + parseFloat(cs.paddingLeft);
      const top = Y(gb.top) + parseFloat(cs.paddingTop);
      const gutters = [left - 13];
      let x = left;
      colW.forEach((w, i) => {
        x += w;
        if (i < colW.length - 1) gutters.push(x + cGap / 2);
        x += cGap;
      });
      gutters.push(x - cGap + 13);
      const rowTops: number[] = [];
      let y = top;
      for (const h of rowH) {
        rowTops.push(y);
        y += h + rGap;
      }
      const rowGaps = rowTops.map((t) => t - rGap / 2);
      const channel = (Y(strip.getBoundingClientRect().bottom) + rowTops[0]) / 2 - 3;
      const out: Line[] = [];
      for (const b of all) {
        const sid = pins[b.clue.id];
        if (!sid) continue;
        const note = el.querySelector(`[data-note="${b.clue.id}"]`);
        const pin = note?.querySelector('.pin');
        const card = el.querySelector(`[data-suspect="${sid}"]`);
        if (!note || !pin || !card) continue;
        const a = pin.getBoundingClientRect();
        const z = card.getBoundingClientRect();
        const nb = note.getBoundingClientRect();
        // La fila es la de arriba de la nota (la grande ocupa dos y sale por la primera).
        const topY = Y(nb.top) + 2;
        let row = 0;
        rowTops.forEach((t, i) => {
          if (topY >= t - rGap / 2) row = i;
        });
        const start = { x: X(a.left + a.width / 2), y: Y(a.top + a.height / 2) };
        const end = { x: X(z.left + z.width / 2), y: Y(z.bottom) - 4 };
        if (straight) {
          out.push({ d: sagPath(start, end), start, end, clue: b.clue.id, suspect: sid });
          continue;
        }
        const pts = stringRoute({ pin: start, card: end, row, channel, rowGaps, gutters, lane: out.length });
        out.push({ d: roundedPath(pts, 18), start, end, clue: b.clue.id, suspect: sid });
      }
      setLines(out);
    };
    measure();
    // Las fuentes y los retratos pueden llegar después: se vuelve a medir.
    const t = setTimeout(measure, 600);
    const off = onFontsReady(measure);
    return () => {
      clearTimeout(t);
      off();
    };
  }, [boardKey, pinKey, scale, stage.w, stage.h, straight]);

  return (
    <div className={`tv-cork${dense ? ' dense' : ''}${straight ? ' straight' : ''}${heads ? ' heads' : ''}${tight ? ' tight' : ''}${heads && !dense && !namesOk ? ' narrow' : ''}`} ref={root} data-notes={n} data-hidden={hidden || undefined} data-timeline-moved={toTimeline.length || undefined}>
      <div className="tv-suspects">
        <div className="tv-suspect victim">
          <Mugshot person={c.victim} victim label={c.victim.name} size={photo} />
          <SuspectName name={c.victim.name} big={heads} />
          {!heads && <span className="tv-sus-tag">✝ {s.play.victim}</span>}
        </div>
        {c.suspects.map((x) => {
          const m = state.marks[x.id];
          return (
            <div key={x.id} className={`tv-suspect mark-${m ?? 'none'}${look?.suspect === x.id ? ' looked' : ''}`} data-suspect={x.id}>
              {look?.suspect === x.id && <span className="tv-look">👀 {lookBy}</span>}
              <Mugshot person={x} label={x.name} size={photo} marked={m} />
              <SuspectName name={x.name} big={heads} />
              {/* En la tele, sin letra pequeña: «Sin marcar» no se escribe y los hilos ya se ven. */}
              {(!heads || m) && <span className={`tv-sus-tag mark mark-${m ?? 'none'}`}>{m === 'cleared' ? s.play.cleared : m === 'suspect' ? s.play.suspect : s.play.unmarked}</span>}
              {!heads && counts[x.id] ? (
                <span className="tv-sus-count" data-count={counts[x.id]}>
                  🧵 {counts[x.id]}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
      {all.length === 0 ? (
        <p className="tv-empty">{toTimeline.length ? f(s.tv.onTimeline, { n: toTimeline.length }) : s.play.emptyBoard}</p>
      ) : (
        <div
          className="tv-notes-grid"
          lang={lang}
          data-cols={lay.cols}
          data-rows={lay.rows}
          style={{ ['--cols' as string]: lay.cols, ['--rows' as string]: lay.rows, ['--head-px' as string]: `${headPx}px`, gap: `${lay.gap}px` }}
        >
          {all.map(({ clue, task, by, call }, i) => {
            const p = player(by);
            const sid = pins[clue.id];
            const big = lay.big && i === 0;
            const text = heads ? glueUnits(clueHeadline(clue)) : clue.text;
            const size = heads ? 'h' : big || !lay.compact ? noteSize(text) : 'c';
            return (
              <div
                key={clue.id}
                className={`tv-note size-${size}${big ? ' featured' : ''}${lay.compact && !big ? ' compact' : ''}${sid ? ' strung' : ''}${look?.clue === clue.id ? ' looked' : ''}${twists.has(clue.id) ? ' twist' : ''}${refuted.has(clue.id) ? ' refuted' : ''}`}
                data-note={clue.id}
                data-src={task.role}
                style={{ ['--rot' as string]: `${((i * 37) % 5) - 2}deg`, ['--pc' as string]: p ? PLAYER_COLORS[p.color] : '#999' }}
              >
                <i className="pin" />
                {look?.clue === clue.id && <span className="tv-look">👀 {lookBy}</span>}
                {big && <span className="tv-note-latest">★ {s.tv.latest}</span>}
                <p>{text}</p>
                {refuted.has(clue.id) && <b className="tv-note-refuted">{TWIST_TEXT[lang].stamps.refuted}</b>}
                {/* En la tele, la hora va al pie, junto a quien la encontró: el titular tiene todo el papel. */}
                <span className="tv-note-foot">
                  {heads && clue.time !== undefined && (
                    <span className={`tv-note-time${clue.tod ? ' tod' : ''}`} data-time={clue.time}>
                      {clue.tod ? '✝ ' : ''}
                      {clueClock(clue, lang)}
                    </span>
                  )}
                  {/* En la tele no se escribe quién la encontró: lo dicen el papel y el color de la chincheta. */}
                  {!heads && (
                    <span className="tv-note-by" title={call ? undefined : `${s.roles[task.role]} · ${p?.name ?? '?'}`}>
                      {call ? (
                        <span className="who">{callLine(c, call, TWIST_TEXT[lang])}</span>
                      ) : (
                        <>
                          <RoleIcon role={task.role} /> <span className="who">{p?.name ?? '?'}</span>
                        </>
                      )}
                    </span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      )}
      {hidden > 0 && timeline && (
        <p className="tv-cork-more" data-more={hidden}>
          📱 {f(s.tv.morePhones, { n: hidden })}
        </p>
      )}
      <svg className="tv-strings" width="100%" height="100%" aria-hidden>
        <defs>
          <radialGradient id="tv-pin-head" cx="35%" cy="35%">
            <stop offset="0" stopColor="#ff8a8a" />
            <stop offset="0.6" stopColor="#e0303f" />
            <stop offset="1" stopColor="#6b0d16" />
          </radialGradient>
        </defs>
        {lines.map((l) => (
          <g key={l.clue} data-string={`${l.clue}>${l.suspect}`}>
            <path d={l.d} />
            <circle className="knot" cx={l.end.x} cy={l.end.y} r={7} />
            <circle className="head" cx={l.start.x} cy={l.start.y} r={11} fill="url(#tv-pin-head)" />
          </g>
        ))}
      </svg>
    </div>
  );
}

/** Foto de la ficha cuando va al lado del nombre. */
const SIDE_PHOTO = 92;

/** ¿Caben enteros los nombres de las fichas? Se miden con su letra, y otra vez cuando esta termina de cargar. */
function useNamesFit(on: boolean, names: string[], strip: number, dense: boolean): boolean {
  const [ok, setOk] = useState(true);
  const key = names.join('|');
  useLayoutEffect(() => {
    if (!on) return;
    const g = document.createElement('canvas').getContext('2d');
    if (!g) return;
    const family = getComputedStyle(document.documentElement).getPropertyValue('--font-type') || 'monospace';
    const measure = () =>
      setOk(
        namesFit(key.split('|'), strip, dense, SIDE_PHOTO, (t, px) => {
          g.font = `${px}px ${family}`;
          return Math.ceil(g.measureText(t).width);
        }),
      );
    measure();
    return onFontsReady(measure);
  }, [on, key, strip, dense]);
  return ok;
}

/** Nombre en la ficha: en la tele, el de pila en grande (como en los titulares) y el apellido debajo. */
function SuspectName({ name, big }: { name: string; big: boolean }) {
  if (!big) return <b>{name}</b>;
  const [first, last] = splitName(name);
  return (
    <b className="tv-sus-name">
      <span className="fn">{first}</span> {last && <span className="ln">{last}</span>}
    </b>
  );
}

/** Cronología de la tele: por páginas si no cabe. En la tele (`heads`), con los titulares de las pistas. */
export function TvTimeline({ c, state, perPage, heads }: { c: Case; state: RoomState; perPage: number; heads?: boolean }) {
  const { s, lang } = useT();
  const open = timelineUnlocked(c, state);
  const items = open ? timelineClues(c, state) : [];
  const [page, pages] = useAutoPage(Math.ceil(items.length / perPage), 12000, items.length);
  // Se empieza por el final: lo último que se ha sabido es lo que más interesa.
  const start = Math.max(0, items.length - (page + 1) * perPage);
  const end = items.length - page * perPage;
  const shown = items.slice(start, end);
  const ref = useRef<HTMLElement>(null);
  const key = shown.map((x) => x.clue.id).join();
  useLayoutEffect(() => {
    const fit = () => {
      if (!ref.current) return;
      const els = [...ref.current.querySelectorAll<HTMLElement>('.tl-text')];
      const inner = (el: HTMLElement) => el.querySelector<HTMLElement>('.tl-t') ?? el;
      for (const el of els) unclamp(el, inner(el));
      fitText(els, heads ? 28 : 16);
      // Con titulares, lo que no cabe se corta en la última línea entera con «…» (sin media línea asomando).
      if (heads) for (const el of els) clampClipped(el, inner(el));
    };
    fit();
    return onFontsReady(fit);
  }, [key, heads]);
  return (
    <section className={`tv-panel tv-timeline ${open && items.length ? '' : 'locked'}${heads ? ' heads' : ''}`} ref={ref}>
      <h2>🕰️ {s.play.timelineTab}</h2>
      {!open ? (
        <p className="tv-locked">🔒 {s.play.timelineLocked}</p>
      ) : !items.length ? (
        <p className="tv-locked">{s.play.timelineEmpty}</p>
      ) : (
        <ol>
          {shown.map(({ clue, task }) => (
            <li key={clue.id} className={clue.tod ? 'tod' : ''}>
              <span className="tl-time">
                {formatClock(clue.time!, lang)}
                {clue.until !== undefined && <small>–{formatClock(clue.until, lang)}</small>}
              </span>
              {!heads && <span className="tl-dot">{clue.tod ? '✝' : <RoleIcon role={task.role} />}</span>}
              <span className="tl-text">
                <span className="tl-t">{heads ? `${clue.tod ? '✝ ' : ''}${glueUnits(clueHeadline(clue))}` : stripClock(clue.text)}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
      <PageDots page={page} pages={pages} />
    </section>
  );
}

export type TeamMode = 'full' | 'rows' | 'chips';

/** Quién hace qué: cada jugador con sus roles, cuánto lleva y qué le queda. Ocupa la columna mientras la
 *  cronología está cerrada ('full' con pocos jugadores, 'rows' con muchos); abierta, se queda en una tira ('chips'). */
export function TvTeam({ c, state, mode, title, now }: { c: Case; state: RoomState; mode: TeamMode; title: boolean; now: () => number }) {
  const { s, f } = useT();
  const players = state.players.filter((p) => p.roles.length);
  if (!players.length) return null;
  return (
    <section className={`tv-panel tv-team ${mode}`} data-team-mode={mode}>
      {title && <h2>👥 {s.tv.whoDoesWhat}</h2>}
      <ul>
        {players.map((p) => {
          const mine = tasksInPlay(c, state).filter((t) => p.roles.includes(t.role));
          const done = mine.filter((t) => state.solved[t.id]).length;
          const open = mine.filter((t) => taskStatus(c, state, t) === 'open').length;
          const locked = mine.length - done - open;
          const last = Object.entries(state.solved)
            .filter(([, v]) => v.by === p.id)
            .sort((a, b) => b[1].at - a[1].at)[0];
          const lastTask = last && c.tasks.find((t) => t.id === last[0]);
          const mins = last ? Math.max(1, Math.round((now() - last[1].at) / 60000)) : 0;
          return (
            <li key={p.id} data-player={p.id} style={{ ['--pc' as string]: PLAYER_COLORS[p.color % PLAYER_COLORS.length] }}>
              <div className="tt-top">
                <AvatarChip p={p} />
                <b className="tt-name">{p.name}</b>
                {mode !== 'chips' && (
                  <span className="tt-roles">
                    {p.roles.map((r) => (
                      <RoleIcon key={r} role={r} />
                    ))}
                  </span>
                )}
                <span className="tt-count">
                  {done}/{mine.length}
                </span>
              </div>
              <div className="tt-bar">
                <i style={{ width: `${mine.length ? (100 * done) / mine.length : 0}%` }} />
              </div>
              {mode === 'full' && (
                <>
                  <div className="tt-meta">
                    {open + locked === 0 ? (
                      <span>✔ {s.tv.allDone}</span>
                    ) : (
                      <>
                        <span>🟡 {f(s.tv.todo, { n: open })}</span>
                        {locked > 0 && <span>🔒 {locked}</span>}
                      </>
                    )}
                  </div>
                  <div className="tt-last">{lastTask ? f(s.tv.lastSolved, { t: lastTask.title, n: mins }) : s.tv.nothingYet}</div>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function TvTeamNotes({ state, max, fit }: { state: RoomState; max: number; fit?: string }) {
  const { s } = useT();
  const notes = (state.notes ?? []).slice(-max).reverse();
  // Solo las notas que caben enteras en lo que deja la columna; si no cabe ninguna, el panel no sale.
  const ref = useRef<HTMLElement>(null);
  const key = notes.map((n) => n.id).join();
  useLayoutEffect(() => {
    const el = ref.current;
    const col = el?.parentElement;
    if (!el || !col) return;
    const run = () => {
      const items = [...el.querySelectorAll<HTMLElement>('li')];
      el.style.display = '';
      items.forEach((li) => (li.style.display = ''));
      // En píxeles de pantalla (el escenario va escalado): basta con que la nota quepa en la columna.
      const bottom = col.getBoundingClientRect().bottom;
      let shown = 0;
      for (const li of items) {
        if (li.getBoundingClientRect().bottom > bottom + 0.5) li.style.display = 'none';
        else shown++;
      }
      if (!shown) el.style.display = 'none';
    };
    run();
    return onFontsReady(run);
  }, [key, fit]);
  if (!notes.length) return null;
  return (
    <section className="tv-panel tv-team-notes" ref={ref}>
      <h2>📝 {s.tv.teamNotes}</h2>
      <ul>
        {notes.map((n) => {
          const p = state.players.find((x) => x.id === n.by);
          return (
            <li key={n.id} style={{ ['--pc' as string]: PLAYER_COLORS[(p?.color ?? 0) % PLAYER_COLORS.length] }}>
              <b>{p?.name ?? '—'}</b> {n.text}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** La cinta policial de abajo hace de radio: los últimos avisos pasan de derecha a izquierda. */
export function TvTicker({ c, state, lite }: { c: Case; state: RoomState; lite: boolean }) {
  const { s } = useT();
  const start = state.startedAt ?? state.createdAt;
  const entries = state.log.filter((e) => e.at >= start && e.kind !== 'join').slice(-6).reverse();
  const text = entries.map((e) => `${formatDuration(e.at - start)} · ${radioLine(e, c, state, s)}`);
  const line = text.length ? text.join('   ✦   ') : s.radio.empty;
  // En el tutorial, la cinta da el consejo que toca en vez de la radio (que sigue en los móviles).
  if (c.tutorial) {
    const tip = tvTip(c, state);
    return (
      <div className="tv-ticker tip" data-tvtip={tip}>
        <span className="tv-ticker-label">🎓 {s.tut.tvLabel}</span>
        <div className="tv-ticker-track">
          <span key={tip} className="tv-ticker-tip">
            {tip === 'private' && state.remote ? s.remote.tvPrivate : s.tut.tv[tip]}
          </span>
        </div>
      </div>
    );
  }
  return (
    <div className={`tv-ticker ${lite ? 'static' : ''}`} aria-label={s.play.radio}>
      <span className="tv-ticker-label">📻 {s.play.radio}</span>
      <div className="tv-ticker-track">
        <span key={lite ? 'static' : line} className="tv-ticker-text" data-ticker>
          {lite ? text[0] ?? line : `${line}   ✦   ${line}`}
        </span>
      </div>
    </div>
  );
}
