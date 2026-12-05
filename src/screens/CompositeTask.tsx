// Retrato robot (fase 28): el testigo describe cuatro rasgos (pelo, ojos, nariz y un detalle) y el interrogador arma el
// montaje. La cara se dibuja con el mismo motor que las fichas policiales (faceOf/Head), así que, bien armado, el retrato
// se parece a la ficha del culpable. En automático (Novato/Detective) la app apunta el rasgo que dijo el testigo; en
// manual (Inspector/Leyenda) hay que sacarlo de la declaración.
import { useId, useMemo } from 'react';
import { applyComposite } from '../game/composite';
import type { CompositeSlot, CompositeTask } from '../game/types';
import { useT } from '../i18n';
import { useDraft } from '../lib/draft';
import { HeadBack, Head } from '../ui/Head';
import { useSubmit } from './BallisticsTask';
import { Question } from './BloodTask';

type Picks = Partial<Record<CompositeSlot, string>>;

/** Rasgos neutros mientras no se elige ninguno: el montaje arranca sin parecerse a nadie. */
const NEUTRAL: Record<CompositeSlot, string> = { hair: 'short', eyes: 'almond', nose: 'straight', extra: 'none' };

function answerPicks(task: CompositeTask): Picks {
  const p: Picks = {};
  task.slots.forEach((sl) => (p[sl.key] = sl.answer));
  return p;
}

export function CompositeKit({ task, solved, onSubmit }: { task: CompositeTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s } = useT();
  const T = s.composite;
  const auto = task.calc === 'auto';
  const uid = useId().replace(/[^a-zA-Z0-9-]/g, '');

  // En automático y cuando ya está resuelta, el montaje arranca con los rasgos que dijo el testigo.
  const [picks, setPicks] = useDraft<Picks>('cpicks', solved || auto ? answerPicks(task) : {}, !solved);
  const { busy, shake, send } = useSubmit(onSubmit);

  const render = useMemo(() => {
    const keys = {} as Record<CompositeSlot, string>;
    task.slots.forEach((sl) => (keys[sl.key] = picks[sl.key] ?? NEUTRAL[sl.key]));
    return applyComposite(task.base, keys);
  }, [task.base, task.slots, picks]);

  const ready = task.slots.every((sl) => picks[sl.key]);
  const code = task.slots.map((sl) => picks[sl.key] ?? '').join('|');
  const set = (key: CompositeSlot, v: string) => setPicks((p) => ({ ...p, [key]: v }));

  return (
    <div className={`bpa composite ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <blockquote className="cmp-witness">🗣️ {task.statement}</blockquote>

      <div className="cmp-sketch tech-view" data-code={solved ? task.answer : code}>
        <svg viewBox="0 0 100 100" role="img" aria-label={T.sketch}>
          <rect className="cmp-paper" x={0} y={0} width={100} height={100} />
          <g transform="translate(50 60) scale(1.3) translate(-50 -60)">
            <HeadBack f={render} />
            <path
              d={`M${50 - (render.female ? 5.6 : 7.2)} 58 C${50 - (render.female ? 5.6 : 7.2)} 66 ${50 - (render.female ? 5.6 : 7.2) - 0.6} 74 ${50 - (render.female ? 5.6 : 7.2) - 1.8} 82 L${50 + (render.female ? 5.6 : 7.2) + 1.8} 82 C${50 + (render.female ? 5.6 : 7.2)} 74 ${50 + (render.female ? 5.6 : 7.2)} 66 ${50 + (render.female ? 5.6 : 7.2)} 58 Z`}
              fill={render.skin}
            />
            <Head f={render} uid={`cmp-${uid}`} />
          </g>
        </svg>
      </div>

      <p className="muted small">{T.help}</p>
      {task.slots.map((sl) => (
        <div key={sl.key} className="cmp-slot">
          <Question q={sl.title} options={sl.options} value={picks[sl.key] ?? null} disabled={solved} name={sl.key} onPick={(v) => set(sl.key, v)} />
          {auto && !solved && (
            <p className="cmp-saw" data-saw={sl.answer}>
              👁️ {T.saw}: {sl.options.find((o) => o.id === sl.answer)?.label}
            </p>
          )}
        </div>
      ))}

      {!solved && (
        <button className="btn btn-primary btn-block" data-act="check" disabled={busy || !ready} onClick={() => ready && send(code)}>
          ✍️ {s.bpa.submit}
        </button>
      )}
    </div>
  );
}
