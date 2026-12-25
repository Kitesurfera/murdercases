// «¿A quién afecta?» (fase 60): cada prueba nueva se une ahí mismo a un sospechoso, con el mismo hilo del tablón.
// Nadie dice si está bien: es una sospecha del equipo, y sale en la tele.
import type { Case, RoomState } from '../game/types';
import { useT } from '../i18n';
import { DESK } from '../i18n/desk';
import type { useRoom } from '../lib/api';
import { Mugshot } from './Art';
import { feedback } from './Kit';

type Act = ReturnType<typeof useRoom>['act'];

export function Affects({ c, state, clueId, act }: { c: Case; state: RoomState; clueId: string; act: Act }) {
  const { lang } = useT();
  const d = DESK[lang];
  const on = state.pins?.[clueId];
  const who = c.suspects.find((x) => x.id === on);
  return (
    <div className="affects" data-affects={clueId}>
      <span className="affects-q">🧵 {who ? d.linked.replace('{name}', who.name) : d.who}</span>
      <div className="affects-row" role="group" aria-label={d.who}>
        {c.suspects.map((x) => (
          <button
            key={x.id}
            type="button"
            className={`affects-who ${on === x.id ? 'on' : ''}`}
            data-affects-who={x.id}
            aria-pressed={on === x.id}
            onClick={() => {
              feedback(on === x.id ? 'tap' : 'clue', 15);
              void act({ type: 'pin', clueId, suspectId: on === x.id ? null : x.id });
            }}
          >
            <Mugshot person={x} size={52} />
            <span>{x.name.split(' ')[0]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
