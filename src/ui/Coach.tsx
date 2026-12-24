// Guía para jugadores nuevos dentro de cualquier caso: la bienvenida con sus roles, el recorrido por la pantalla
// (un foco sobre cada parte de verdad) y «Cómo se hace» en cada herramienta. La lógica está en game/coach.ts, los
// textos en i18n/coach.ts y la tarjeta «Ahora te toca», en Guide.tsx.
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { wantsCoach } from '../game/coach';
import type { Case, RoleId, RoomState, Task } from '../game/types';
import { useT } from '../i18n';
import { COACH, type CoachText, type TourStop } from '../i18n/coach';
import { TOUR_KEY, local, useLocal } from '../lib/storage';
import { RoleIcon } from './Art';
import { toast } from './Kit';

const get = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const set = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* sin almacenamiento: se olvida al recargar */
  }
};

export function useCoachText(): CoachText {
  const { lang } = useT();
  return COACH[lang] ?? COACH.es;
}

/** ¿Se guía a este jugador en este caso? (El tutorial lleva su propia guía.) */
export function useCoached(c: Pick<Case, 'tutorial'>): boolean {
  const d = useLocal();
  return !c.tutorial && wantsCoach(d);
}

/** «Ya sé jugar»: se quita la guía y se dice dónde volver a ponerla. */
export function useSkipCoach() {
  const { s } = useT();
  const t = useCoachText();
  return () => {
    local.setProfile({ guide: 'off' });
    toast(`⚙️ ${s.tabs.settings} · ${t.setTitle}: ${t.setOff}`);
  };
}

/** Lo que eligió al terminar la guía en esta sala: seguir solo o que se le siga guiando. */
export function useAfterCoach(code: string): ['solo' | 'more' | null, (v: 'solo' | 'more') => void] {
  const key = `mc:coach:${code}`;
  const [v, setV] = useState(() => get(key) as 'solo' | 'more' | null);
  return [
    v,
    (x) => {
      set(key, x);
      setV(x);
    },
  ];
}

/** ¿Ya ha hecho el recorrido (en este móvil)? */
export function useTour(): [boolean, (open: boolean) => void] {
  const [open, setOpen] = useState(() => !get(TOUR_KEY));
  return [
    open,
    (o) => {
      if (!o) set(TOUR_KEY, '1');
      setOpen(o);
    },
  ];
}

/** Dónde está cada parte de la pantalla (si no está, esa parada no sale). */
const STOPS: [TourStop, string][] = [
  ['roles', '.play .role-chips'],
  ['guide', '.play .guide'],
  ['tasks', '.play .tasks-view .task-list'],
  ['private', '.play .private'],
  ['board', '.play .tabbar [data-tab="board"]'],
  ['radio', '.play .tabbar [data-tab="radio"]'],
  ['accuse', '.play .tabbar [data-tab="accuse"]'],
  ['team', '.play-head [data-act="team"]'],
  ['notes', '.notes-fab'],
];

type Box = { x: number; y: number; w: number; h: number };

/** El hueco del foco: la parte señalada, sin salirse de la pantalla ni comerse el sitio de la explicación. */
function boxOf(el: Element, cardH: number): Box {
  const r = el.getBoundingClientRect();
  const x = Math.max(4, r.left - 6);
  const y = Math.max(4, r.top - 6);
  // Una parte alta (la lista de tareas) se recorta por abajo para que quepa la explicación.
  const room = r.height > 120 ? Math.max(60, Math.min(innerHeight * 0.5, innerHeight - y - cardH - 26)) : Infinity;
  return { x, y, w: Math.min(innerWidth - 4, r.right + 6) - x, h: Math.min(innerHeight - 4, r.bottom + 6, y + room) - y };
}

/** La bienvenida y el recorrido por la pantalla. Se puede saltar siempre. */
export function CoachTour({ name, roles, onClose }: { name: string; roles: RoleId[]; onClose: () => void }) {
  const { s, f } = useT();
  const t = useCoachText();
  const skip = useSkipCoach();
  const [stops, setStops] = useState<typeof STOPS>([]);
  const [i, setI] = useState(-1);
  const [box, setBox] = useState<Box | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLButtonElement>(null);
  const stop = stops[i];

  useLayoutEffect(() => {
    if (!stop) return setBox(null);
    const el = document.querySelector(stop[1]);
    if (!el) return;
    if (el.closest('main')) {
      const head = document.querySelector('.play-head')?.getBoundingClientRect().bottom ?? 0;
      scrollTo({ top: Math.max(0, scrollY + el.getBoundingClientRect().top - head - (innerHeight < 700 ? 12 : 60)), behavior: 'instant' });
    }
    const place = () => setBox(boxOf(el, card.current?.offsetHeight ?? 230));
    place();
    addEventListener('resize', place);
    addEventListener('scroll', place, { passive: true });
    return () => {
      removeEventListener('resize', place);
      removeEventListener('scroll', place);
    };
  }, [stop]);
  useEffect(() => main.current?.focus({ preventScroll: true }), [i]);

  const close = () => {
    scrollTo({ top: 0, behavior: 'instant' });
    onClose();
  };
  const start = () => {
    const here = STOPS.filter(([, sel]) => document.querySelector(sel));
    if (!here.length) return close();
    setStops(here);
    setI(0);
  };
  const next = () => (i + 1 < stops.length ? setI(i + 1) : close());
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') return close();
    if (e.key !== 'Tab') return;
    // El foco del teclado no sale de la tarjeta.
    const all = [...(card.current?.querySelectorAll('button') ?? [])];
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    e.preventDefault();
    all[(at + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus();
  };

  if (!stop)
    return (
      <div className="coach-tour hello" role="dialog" aria-modal aria-labelledby="coach-h" onKeyDown={keys}>
        <div className="coach-card" ref={card} data-tour="hello">
          <span className="guide-badge">{t.badge}</span>
          <h2 id="coach-h">{f(t.helloTitle, { name })}</h2>
          <p>{t.hello}</p>
          <h3>{t.yours}</h3>
          <ul className="coach-roles">
            {roles.map((r) => (
              <li key={r}>
                <RoleIcon role={r} />
                <span>
                  <b>{s.roles[r]}</b>
                  {t.roles[r]}
                </span>
              </li>
            ))}
          </ul>
          <button className="btn btn-primary btn-block" ref={main} data-act="tour-start" onClick={start}>
            👀 {t.start}
          </button>
          <button
            className="btn btn-link"
            data-act="coach-off"
            onClick={() => {
              skip();
              close();
            }}
          >
            {t.skip}
          </button>
        </div>
      </div>
    );

  const below = !box || innerHeight - box.y - box.h > box.y;
  const [title, text] = t.tour[stop[0]];
  return (
    <div className="coach-tour" role="dialog" aria-modal aria-labelledby="coach-h" onKeyDown={keys}>
      {box && <i className="coach-spot" aria-hidden style={{ left: box.x, top: box.y, width: box.w, height: box.h }} />}
      <div
        className={`coach-card ${below ? 'below' : 'above'}`}
        ref={card}
        data-tour={stop[0]}
        key={stop[0]}
        style={box ? (below ? { top: box.y + box.h + 14 } : { bottom: innerHeight - box.y + 14 }) : undefined}
      >
        <header>
          <h2 id="coach-h">{title}</h2>
          <span className="coach-n">
            {i + 1}/{stops.length}
          </span>
          <button className="icon-btn" data-act="tour-close" aria-label={s.play.close} onClick={close}>
            ✕
          </button>
        </header>
        <p>{text}</p>
        <div className="coach-nav">
          <button className="btn btn-ghost" data-act="tour-back" onClick={() => setI(i - 1)}>
            {t.back}
          </button>
          <button className="btn btn-primary" ref={main} data-act="tour-next" onClick={next}>
            {i + 1 < stops.length ? t.next : `🔦 ${t.done}`}
          </button>
        </div>
      </div>
    </div>
  );
}

/** «Cómo se hace», paso a paso, dentro de la tarea: abierto la primera vez que usa esa herramienta. */
export function HowTo({ c, state, task }: { c: Case; state: Pick<RoomState, 'solved'>; task: Task }) {
  const t = useCoachText();
  const me = useLocal().profile.playerId;
  const known = c.tasks.some((x) => x.kind === task.kind && state.solved[x.id]?.by === me);
  return (
    <details className="tut-how coach-how" data-tip-kind={task.kind} open={!known}>
      <summary>🎓 {t.how}</summary>
      <ol>
        {t.kinds[task.kind].map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ol>
    </details>
  );
}
