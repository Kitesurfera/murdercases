// Tablón por páginas (iPad u ordenador haciendo de tablón): las pistas repartidas en páginas más grandes, con
// la cronología y el equipo en las suyas. Las páginas pasan solas; también se deslizan con el dedo o el ratón,
// se eligen en las pestañas de arriba o con las flechas del teclado (Re Pág / Av Pág).
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { boardClues, timelineUnlocked } from '../game/engine';
import type { Case, RoomState } from '../game/types';
import { useT } from '../i18n';
import type { Stage } from '../lib/tvDevice';
import { AUTO_MS, BOARD_PER_PAGE, PAUSE_MS, swipeTarget, tvPages, type TvPage } from '../lib/tvPages';
import { TvCork, TvTeam, TvTeamNotes, TvTimeline } from './TvBoard';

export function TvPaged({ c, state, stage, now }: { c: Case; state: RoomState; stage: Stage; now: () => number }) {
  const { s, f } = useT();
  const clues = boardClues(c, state).length;
  const timeline = timelineUnlocked(c, state);
  const pages = tvPages(clues, stage.portrait ? BOARD_PER_PAGE.portrait : BOARD_PER_PAGE.landscape, timeline);
  const boards = pages.filter((p) => p.kind === 'board').length;
  const [page, setPage] = useState(0);
  // Pasada a mano: la siguiente espera más. `turn` reinicia la cuenta (y la barrita de la pestaña).
  const [manual, setManual] = useState(false);
  const [turn, setTurn] = useState(0);
  const cur = Math.min(page, pages.length - 1);
  const wait = manual ? PAUSE_MS : AUTO_MS;

  const go = (i: number, byHand: boolean) => {
    setPage(((i % pages.length) + pages.length) % pages.length);
    setManual(byHand);
    setTurn((t) => t + 1);
  };

  useEffect(() => {
    if (pages.length <= 1) return;
    const t = setTimeout(() => go(cur + 1, false), wait);
    return () => clearTimeout(t);
  }, [cur, pages.length, turn, wait]);

  // Una pista nueva: a la primera página, que es donde está (en grande).
  const seen = useRef(clues);
  useEffect(() => {
    if (clues > seen.current) go(0, false);
    seen.current = clues;
  }, [clues]);

  // Teclado (ordenador): Re Pág / Av Pág y, si no hay nada enfocado, las flechas.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const free = !document.activeElement || document.activeElement === document.body;
      const dir = e.key === 'PageDown' || (free && e.key === 'ArrowRight') ? 1 : e.key === 'PageUp' || (free && e.key === 'ArrowLeft') ? -1 : 0;
      if (!dir) return;
      e.preventDefault();
      go(cur + dir, true);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [cur, pages.length]);

  // Deslizar: el dedo o el ratón arrastran la página; al soltar, pasa si se arrastró lo bastante. Mientras se
  // arrastra se mueve la tira directamente (sin volver a pintar las notas en cada movimiento).
  const drag = useRef<{ id: number; x: number; y: number; dx: number; on: boolean } | null>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const place = (i: number, dx = 0) => {
    if (!track.current) return;
    track.current.style.transform = `translateX(calc(${-i * 100}% + ${dx}px))`;
    track.current.classList.toggle('dragging', dx !== 0);
  };
  const down = (e: ReactPointerEvent) => {
    if (e.button !== 0) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, on: false };
  };
  const move = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const mx = (e.clientX - d.x) / stage.k;
    const my = (e.clientY - d.y) / stage.k;
    if (!d.on) {
      if (Math.abs(mx) < 12 || Math.abs(mx) < Math.abs(my)) return;
      d.on = true;
      viewport.current?.setPointerCapture(e.pointerId);
    }
    // En la primera y la última página, el borde se resiste.
    const edge = (cur === 0 && mx > 0) || (cur === pages.length - 1 && mx < 0);
    d.dx = edge ? mx / 3 : mx;
    place(cur, d.dx);
  };
  const up = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.on) return;
    const w = viewport.current ? viewport.current.clientWidth / stage.k : stage.w;
    const to = swipeTarget(cur, pages.length, d.dx, w);
    place(to);
    go(to, true);
  };

  const label = (p: TvPage) =>
    p.kind === 'board' ? (boards > 1 ? f(s.tv.boardN, { n: p.index + 1 }) : s.play.board) : p.kind === 'timeline' ? s.play.timelineTab : s.tv.whoDoesWhat;
  const icon = (p: TvPage) => (p.kind === 'board' ? '📌' : p.kind === 'timeline' ? '🕰️' : '👥');
  const withRoles = state.players.filter((p) => p.roles.length).length;

  return (
    <div className="tv-paged" data-page={cur + 1} data-pages={pages.length}>
      <div className="tv-pages" ref={viewport} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <div className="tv-pages-track" ref={track} style={{ transform: `translateX(calc(${-cur * 100}% + 0px))` }}>
          {pages.map((p, i) => (
            <section key={i} className="tv-page" aria-hidden={i !== cur} data-page-kind={p.kind}>
              {/* Solo se dibujan la página que se ve y sus vecinas: el iPad va más suelto. */}
              {Math.abs(i - cur) <= 1 &&
                (p.kind === 'board' ? (
                  <div className="tv-board">
                    <TvCork c={c} state={state} stage={stage} page={p} straight />
                  </div>
                ) : p.kind === 'timeline' ? (
                  <TvTimeline c={c} state={state} perPage={stage.portrait ? 9 : 7} />
                ) : (
                  <div className="tv-page-team">
                    <TvTeam c={c} state={state} mode={withRoles <= 4 ? 'full' : 'rows'} title now={now} />
                    <div className="tv-page-team-side">
                      {!timeline && <TvTimeline c={c} state={state} perPage={3} />}
                      <TvTeamNotes state={state} max={stage.portrait ? 4 : 6} fit={`paged:${withRoles}:${stage.w}x${stage.h}`} />
                    </div>
                  </div>
                ))}
            </section>
          ))}
        </div>
      </div>
      <nav className="tv-tabs" role="tablist" aria-label={s.tv.paged}>
        {pages.map((p, i) => (
          <button
            key={i}
            role="tab"
            aria-selected={i === cur}
            className={`tv-tab ${i === cur ? 'on' : ''}`}
            data-tvnav
            data-page-tab={p.kind === 'board' ? `board-${p.index + 1}` : p.kind}
            onClick={() => go(i, true)}
          >
            <span aria-hidden>{icon(p)}</span> {label(p)}
            {p.kind === 'board' && (
              <span className="tv-tab-count">
                {p.to - p.from}
              </span>
            )}
            {i === cur && pages.length > 1 && <i key={turn} className="tv-tab-timer" style={{ animationDuration: `${wait}ms` }} />}
          </button>
        ))}
      </nav>
    </div>
  );
}
