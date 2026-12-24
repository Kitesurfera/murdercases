// La mesa de autopsias: en 3D (se carga aparte) y, si el aparato no puede o no hay red, el dibujo de siempre.
import { type ReactNode, Suspense, lazy, useEffect, useState } from 'react';
import type { AutopsyZone } from '../ar/AutopsyView';
import type { BodyTask, BodyZone, Person } from '../game/types';
import { Corpse, corpseZones } from './Corpse';

const AutopsyView = lazy(() => import('../ar/AutopsyView').catch(() => ({ default: NoView })));
function NoView({ onFail }: { onFail: () => void }) {
  useEffect(onFail, [onFail]);
  return <></>;
}

/** Si ya ha fallado una vez, no se vuelve a intentar hasta recargar. */
let broken = false;

export function Morgue({
  task,
  victim,
  zones = [],
  current = null,
  onZone,
  tour,
  className = '',
}: {
  task: BodyTask;
  victim: Person;
  zones?: AutopsyZone[];
  current?: BodyZone | null;
  onZone?: (z: BodyZone) => void;
  tour?: BodyZone[];
  className?: string;
}) {
  const [flat, setFlat] = useState(broken);
  const tag = String((victim.avatar % 9000) + 1000);
  if (!flat) {
    const wait: ReactNode = (
      <div className={`autopsy ${tour ? 'tv' : ''}`} data-autopsy="loading">
        <div className="autopsy-stage">
          <span className="autopsy-wait" aria-hidden="true" />
        </div>
      </div>
    );
    return (
      <div className={`morgue-3d ${className}`}>
        <Suspense fallback={wait}>
          <AutopsyView
            victim={victim}
            marks={task.marks}
            answer={task.answer}
            tag={tag}
            zones={zones}
            current={current}
            onZone={onZone}
            tour={tour}
            label={victim.name}
            onFail={() => {
              broken = true;
              setFlat(true);
            }}
          />
        </Suspense>
      </div>
    );
  }
  const spots = corpseZones(victim);
  return (
    <div className={`${tour ? 'tv-flat' : 'morgue'} ${className}`}>
      <Corpse victim={victim} marks={task.marks} tag={tag} />
      {zones.flatMap((r) =>
        (spots[r.id] ?? []).map((p, i) => (
          <button
            key={`${r.id}-${i}`}
            data-zone={r.id}
            className={`zone ${r.seen ? 'seen' : ''} ${r.marked ? 'marked' : ''} ${current === r.id ? 'current' : ''}`}
            style={{ left: `${p.x}%`, top: `${p.y}%` }}
            onClick={() => onZone?.(r.id)}
            aria-label={r.label}
          />
        )),
      )}
    </div>
  );
}
