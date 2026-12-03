// Tablón de la tele (escenario de 1920×1080): sospechosos arriba, notas por páginas que pasan solas y
// los hilos rojos que tiende el equipo desde cada pista hasta su sospechoso. Nada se sale ni hay que
// desplazarse: lo que no cabe va a otra página.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { boardClues, taskStatus, timelineClues, timelineUnlocked } from '../game/engine';
import { formatClock } from '../game/gen';
import type { Case, RoomState } from '../game/types';
import { formatDuration, useT } from '../i18n';
import { Mugshot, PLAYER_COLORS, RoleIcon } from '../ui/Art';
import { radioLine } from './Play';
import { fitText, onFontsReady, type Stage } from '../lib/tvDevice';
import { boardGrid, notePages, noteSize, roundedPath, stringRoute, type Pt } from '../lib/tvLayout';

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

export function TvCork({ c, state, stage }: { c: Case; state: RoomState; stage: Stage }) {
  const { s } = useT();
  const scale = stage.k;
  const { cols, rows } = boardGrid(stage);
  const all = boardClues(c, state).slice().reverse();
  const pins = state.pins ?? {};
  const paged = notePages(all, cols, rows);
  const [page, pages] = useAutoPage(paged.length, 14000, all.length);
  const shown = paged[page] ?? [];
  const player = (id: string) => state.players.find((p) => p.id === id);
  const counts: Record<string, number> = {};
  for (const sid of Object.values(pins)) counts[sid] = (counts[sid] ?? 0) + 1;

  // Hilos: de la chincheta de cada nota visible a la ficha de su sospechoso, por los pasillos que dejan
  // las notas (entre filas, entre columnas y bajo las fichas) para no tapar el texto. En px del escenario.
  const root = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const pinKey = JSON.stringify(pins);
  const pageKey = shown.map((b) => b.clue.id).join();
  useLayoutEffect(() => {
    const fit = () => root.current && fitText(root.current.querySelectorAll<HTMLElement>('.tv-note p'), 15);
    fit();
    return onFontsReady(fit);
  }, [pageKey, stage.w, stage.h]);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const measure = () => {
      const grid = el.querySelector<HTMLElement>('.tv-notes-grid');
      const strip = el.querySelector<HTMLElement>('.tv-suspects');
      if (!grid || !strip) return setLines([]);
      const base = el.getBoundingClientRect();
      const X = (v: number) => (v - base.left) / scale;
      const Y = (v: number) => (v - base.top) / scale;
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
      for (const b of shown) {
        const sid = pins[b.clue.id];
        if (!sid) continue;
        const note = el.querySelector(`[data-note="${b.clue.id}"]`);
        const pin = note?.querySelector('.pin');
        const card = el.querySelector(`[data-suspect="${sid}"]`);
        if (!note || !pin || !card) continue;
        const a = pin.getBoundingClientRect();
        const z = card.getBoundingClientRect();
        const n = note.getBoundingClientRect();
        const mid = Y(n.top + n.height / 2);
        let row = 0;
        rowTops.forEach((t, i) => {
          if (mid >= t) row = i;
        });
        const start = { x: X(a.left + a.width / 2), y: Y(a.top + a.height / 2) };
        const end = { x: X(z.left + z.width / 2), y: Y(z.bottom) - 4 };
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
  }, [pageKey, pinKey, scale, stage.w, stage.h]);

  return (
    <div className="tv-cork" ref={root}>
      <div className="tv-suspects">
        <div className="tv-suspect victim">
          <Mugshot person={c.victim} victim label={c.victim.name} size={104} />
          <b>{c.victim.name}</b>
          <span className="tv-sus-tag">✝ {s.play.victim}</span>
        </div>
        {c.suspects.map((x) => {
          const m = state.marks[x.id];
          return (
            <div key={x.id} className={`tv-suspect mark-${m ?? 'none'}`} data-suspect={x.id}>
              <Mugshot person={x} label={x.name} size={104} marked={m} />
              <b>{x.name}</b>
              <span className={`tv-sus-tag mark mark-${m ?? 'none'}`}>{m === 'cleared' ? s.play.cleared : m === 'suspect' ? s.play.suspect : s.play.unmarked}</span>
              {counts[x.id] ? (
                <span className="tv-sus-count" data-count={counts[x.id]}>
                  🧵 {counts[x.id]}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
      {all.length === 0 ? (
        <p className="tv-empty">{s.play.emptyBoard}</p>
      ) : (
        <div className="tv-notes-grid" data-page={page} style={{ ['--cols' as string]: cols, ['--rows' as string]: rows }}>
          {shown.map(({ clue, task, by }, i) => {
            const p = player(by);
            const sid = pins[clue.id];
            return (
              <div
                key={clue.id}
                className={`tv-note size-${noteSize(clue.text)} ${sid ? 'strung' : ''}`}
                data-note={clue.id}
                style={{ ['--rot' as string]: `${(((page * 6 + i) * 37) % 5) - 2}deg`, ['--pc' as string]: p ? PLAYER_COLORS[p.color] : '#999' }}
              >
                <i className="pin" />
                <p>{clue.text}</p>
                <span className="tv-note-by" title={s.roles[task.role]}>
                  <RoleIcon role={task.role} /> {p?.name ?? '?'}
                </span>
              </div>
            );
          })}
        </div>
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
      <PageDots page={page} pages={pages} />
    </div>
  );
}

/** Cronología de la tele: por páginas si no cabe. */
export function TvTimeline({ c, state, perPage }: { c: Case; state: RoomState; perPage: number }) {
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
    const fit = () => ref.current && fitText(ref.current.querySelectorAll<HTMLElement>('.tl-text'), 16);
    fit();
    return onFontsReady(fit);
  }, [key]);
  return (
    <section className={`tv-panel tv-timeline ${open && items.length ? '' : 'locked'}`} ref={ref}>
      <h2>🕰️ {s.play.timelineTab}</h2>
      {!open ? (
        <p className="tv-locked">🔒 {s.play.timelineLocked}</p>
      ) : !items.length ? (
        <p className="tv-locked">{s.play.timelineEmpty}</p>
      ) : (
        <ol>
          {shown.map(({ clue, task }) => (
            <li key={clue.id} className={clue.tod ? 'tod' : ''}>
              <span className="tl-time">{formatClock(clue.time!, lang)}</span>
              <span className="tl-dot">{clue.tod ? '✝' : <RoleIcon role={task.role} />}</span>
              <span className="tl-text">{clue.text.replace(/^\d{1,2}(?::|h| h )\d{2}(?:\s?[–-]\s?\d{1,2}(?::|h| h )\d{2})?\s·\s/, '')}</span>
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
          const mine = c.tasks.filter((t) => p.roles.includes(t.role));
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
                <span className="tt-dot" />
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
