// Tutorial guiado: la tarjeta «Ahora te toca…» de arriba del móvil y los consejos que salen la primera vez
// que aparece cada cosa. La lógica (qué toca) está en game/tutorial.ts.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { coachProgress, type CoachStep } from '../game/coach';
import { guideProgress } from '../game/tutorial';
import type { Case, Player, RoomState, Task } from '../game/types';
import { useT } from '../i18n';
import { RoleIcon } from './Art';
import { useCoachText, useSkipCoach } from './Coach';
import { feedback, toast } from './Kit';
import type { useRoom } from '../lib/api';

type Act = ReturnType<typeof useRoom>['act'];

const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* sin almacenamiento: se olvida al recargar */
  }
};

/** Pistas 🔒 que este jugador ya ha dicho en voz alta en esta sala (lo marca él con «Ya se lo he dicho»). */
export function useSharedClues(code: string): [ReadonlySet<string>, (id: string) => void] {
  const key = `mc:tut:shared:${code}`;
  const [ids, setIds] = useState<ReadonlySet<string>>(() => new Set((read(key) ?? '').split(',').filter(Boolean)));
  const add = (id: string) =>
    setIds((prev) => {
      const next = new Set(prev).add(id);
      write(key, [...next].join(','));
      return next;
    });
  return [ids, add];
}

/** La tarea que la guía señala (para resaltarla en la lista). */
export const guideTarget = (step: CoachStep | null) => (step && (step.kind === 'task' || step.kind === 'ask') ? step.task.id : null);

export function GuideCard({
  c,
  state,
  me,
  step,
  onShared,
  onTask,
  onTab,
  paused,
  act,
  coach,
}: {
  c: Case;
  state: RoomState;
  me: string;
  step: CoachStep;
  onShared: (clueId: string) => void;
  onTask: (t: Task) => void;
  onTab: (tab: 'board' | 'accuse') => void;
  /** Hay una tarea abierta: el nuevo paso se enseña al cerrarla. */
  paused?: boolean;
  /** A distancia: las pistas se pasan y los datos se piden por la app. */
  act?: Act;
  /** Guía de un jugador nuevo en un caso que no es el tutorial. */
  coach?: { more: boolean; onTour: () => void; onAfter: (v: 'solo' | 'more') => void };
}) {
  const { s, f } = useT();
  const t = useCoachText();
  const skip = useSkipCoach();
  const ref = useRef<HTMLElement>(null);
  const starting = !!coach && !coach.more;
  const { done, total } = starting ? coachProgress(c, state, me) : guideProgress(c, state, me);
  const who = (p?: Player) => (!p ? s.tut.someone : p.id === me ? s.tut.you : p.name);
  const open = (t: Task) => (
    <button className="btn btn-primary btn-block" data-act="guide-open" onClick={() => onTask(t)}>
      {t.icon} {f(s.tut.open, { task: t.title })}
    </button>
  );
  const remote = !!state.remote && !!act;
  const send = async (a: Parameters<Act>[0], ok: string) => {
    const r = await act!(a);
    if (!r.ok) return toast(s.errors[r.error ?? 'generic'] ?? s.errors.generic, 'bad'), false;
    feedback('stamp', [20, 30]);
    toast(ok, 'good');
    return true;
  };
  let body: ReactNode;
  switch (step.kind) {
    case 'share':
      if (remote) {
        const to = step.to && step.to.id !== me ? step.to : undefined;
        const name = to ? to.name : s.remote.everyone;
        body = (
          <>
            <p>{f(s.remote.tutShare, { name, task: step.task.title })}</p>
            <div className="clue-card private guide-clue">
              <span className="clue-ico">🔒</span>
              <span>{step.text}</span>
            </div>
            <button
              className="btn btn-primary btn-block"
              data-act="guide-pass"
              onClick={async () => {
                if (await send({ type: 'pass', clueId: step.clueId, to: to?.id ?? '*' }, `📨 ${f(s.remote.passedToast, { name })}`)) onShared(step.clueId);
              }}
            >
              📨 {f(s.remote.tutShareBtn, { name })}
            </button>
          </>
        );
        break;
      }
      body = (
        <>
          <p>{f(s.tut.share, { name: who(step.to), task: step.task.title })}</p>
          <div className="clue-card private guide-clue">
            <span className="clue-ico">🔒</span>
            <span>{step.text}</span>
          </div>
          <button className="btn btn-primary btn-block" data-act="guide-shared" onClick={() => onShared(step.clueId)}>
            {s.tut.shareDone}
          </button>
        </>
      );
      break;
    case 'ask':
      if (remote) {
        const from = step.from && step.from.id !== me ? step.from : undefined;
        const name = from ? from.name : s.remote.everyone;
        const asked = (state.mail ?? []).some((m) => m.kind === 'ask' && m.task === step.task.id && m.from === me);
        body = (
          <>
            <p>{f(s.remote.tutAsk, { task: step.task.title, name })}</p>
            {asked ? (
              <p className="muted small" data-guide-asked>
                ⏳ {s.remote.waitingFor}
              </p>
            ) : (
              <button
                className="btn btn-block"
                data-act="guide-ask"
                onClick={() => send({ type: 'ask', taskId: step.task.id, to: from?.id ?? '*' }, `🙋 ${s.remote.askedToast}`)}
              >
                🙋 {f(s.remote.tutAskBtn, { name })}
              </button>
            )}
            {open(step.task)}
          </>
        );
        break;
      }
      body = (
        <>
          <p>{f(s.tut.ask, { task: step.task.title, name: who(step.from) })}</p>
          {open(step.task)}
        </>
      );
      break;
    case 'task': {
      const tip = coach ? t.kinds[step.task.kind][0] : s.tut.kinds[step.task.kind];
      body = (
        <>
          <p className="guide-task">
            <RoleIcon role={step.task.role} /> {f(s.tut.task, { task: step.task.title })}
          </p>
          {tip && <p className="guide-how">{tip}</p>}
          {open(step.task)}
        </>
      );
      break;
    }
    case 'wait': {
      const list = step.needs.map((n) => f(s.tut.item, { task: n.task.title, who: n.who ? who(n.who) : s.roles[n.task.role] })).join(', ');
      body = (
        <>
          <p>{f(s.tut.wait, { task: step.task.title, list })}</p>
          <button className="btn btn-block" data-act="guide-board" onClick={() => onTab('board')}>
            📌 {s.tut.toBoard}
          </button>
        </>
      );
      break;
    }
    case 'board':
      body = (
        <>
          <p>{s.tut.board}</p>
          <button className="btn btn-block" data-act="guide-board" onClick={() => onTab('board')}>
            📌 {s.tut.toBoard}
          </button>
        </>
      );
      break;
    case 'graduate':
      body = (
        <>
          <p>{t.grad}</p>
          <button className="btn btn-primary btn-block" data-act="coach-solo" onClick={() => coach?.onAfter('solo')}>
            {t.gradSolo}
          </button>
          <button className="btn btn-ghost btn-block" data-act="coach-more" onClick={() => coach?.onAfter('more')}>
            {t.gradMore}
          </button>
        </>
      );
      break;
    case 'accuse':
      body = (
        <>
          <p>{s.tut.accuse}</p>
          <button className="btn btn-primary btn-block" data-act="guide-accuse" onClick={() => onTab('accuse')}>
            ⚖️ {s.tut.toAccuse}
          </button>
        </>
      );
      break;
  }
  const key = step.kind + ('task' in step ? `:${step.task.id}` : '') + ('clueId' in step ? `:${step.clueId}` : '');
  // Si cambia el paso mientras la tarjeta está fuera de la vista (has bajado por la lista), vuelve a ella.
  const shown = useRef(key);
  useEffect(() => {
    if (paused || shown.current === key) return;
    shown.current = key;
    const el = ref.current;
    const head = document.querySelector('.play-head')?.getBoundingClientRect().bottom ?? 0;
    const r = el?.getBoundingClientRect();
    if (el && r && (r.top < head || r.top > innerHeight - 120)) {
      const smooth = !matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      scrollTo({ top: Math.max(0, scrollY + r.top - head - 12), behavior: smooth ? 'smooth' : 'auto' });
    }
  }, [key, paused]);
  return (
    <section ref={ref} className={`guide guide-${step.kind}`} data-guide={step.kind} data-target={'task' in step ? step.task.id : undefined} aria-live="polite" key={key}>
      <header className="guide-head">
        <span className="guide-badge">{coach ? t.badge : s.tut.badge}</span>
        <span className="guide-progress">{f(starting ? t.progress : s.tut.progress, { n: done, m: total })}</span>
      </header>
      <div className="progress thin">
        <i style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
      </div>
      <h3 className="guide-now">{step.kind === 'graduate' ? `🎉 ${t.gradTitle}` : `👉 ${s.tut.now}`}</h3>
      {body}
      {coach && step.kind !== 'graduate' && (
        <footer className="guide-foot">
          <button className="btn btn-link" data-act="coach-tour" onClick={coach.onTour}>
            👀 {t.tourAgain}
          </button>
          <button className="btn btn-link" data-act="coach-off" onClick={skip}>
            {t.skip}
          </button>
        </footer>
      )}
    </section>
  );
}

/** Un consejo que sale una vez por sala y se cierra con «Entendido». */
export function TutTip({ code, id, children }: { code: string; id: string; children: ReactNode }) {
  const { s } = useT();
  const key = `mc:tut:${code}:${id}`;
  const [hidden, setHidden] = useState(() => read(key) === '1');
  if (hidden) return null;
  return (
    <div className="tut-tip" data-tip={id} role="note">
      <p>{children}</p>
      <button
        className="btn btn-link"
        data-act="tip-ok"
        onClick={() => {
          write(key, '1');
          setHidden(true);
        }}
      >
        {s.tut.ok}
      </button>
    </div>
  );
}
