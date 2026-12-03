// Apertura de película (Tele 3): al empezar la partida, la tele presenta el caso como el principio de una
// película (título, el parte como subtítulos mientras el narrador lo lee, la víctima, los sospechosos y el
// equipo). Se puede saltar, y se corta sola en cuanto alguien envía algo a la tele.
import { useEffect, useMemo, useState } from 'react';
import type { Case, RoomState } from '../game/types';
import { useT } from '../i18n';
import { DiffPips, PLAYER_COLORS, RoleIcon } from '../ui/Art';
import { Mugshot } from '../ui/Portrait';

type Scene = { k: 'presents' | 'title' | 'victim' | 'suspects' | 'team'; ms: number } | { k: 'intro'; i: number; ms: number };

/** Escenas y duración: el parte va al ritmo aproximado del narrador (~0,38 s por palabra). */
export function openingScenes(c: Case): Scene[] {
  const words = (t: string) => t.split(/\s+/).filter(Boolean).length;
  return [
    { k: 'presents', ms: 3000 },
    { k: 'title', ms: 6000 },
    ...c.intro.map((p, i) => ({ k: 'intro' as const, i, ms: Math.min(12_000, Math.max(4500, words(p) * 380)) })),
    { k: 'victim', ms: 5000 },
    { k: 'suspects', ms: 2600 + 1100 * c.suspects.length },
    { k: 'team', ms: 5000 },
  ];
}

export function TvOpening({ c, state, lite, onDone }: { c: Case; state: RoomState; lite: boolean; onDone: () => void }) {
  const { s, f } = useT();
  const scenes = useMemo(() => openingScenes(c), [c]);
  const [i, setI] = useState(0);
  useEffect(() => {
    if (i >= scenes.length) {
      onDone();
      return;
    }
    const t = setTimeout(() => setI((n) => n + 1), scenes[i].ms);
    return () => clearTimeout(t);
  }, [i]);
  // Mando: Atrás la salta entera; la flecha derecha pasa a la escena siguiente.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Backspace' || e.key === 'GoBack') onDone();
      else if (e.key === 'ArrowRight' || e.key === 'MediaFastForward') setI((n) => n + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const sc = scenes[Math.min(i, scenes.length - 1)];
  const total = scenes.reduce((a, x) => a + x.ms, 0);
  const done = scenes.slice(0, i).reduce((a, x) => a + x.ms, 0);

  return (
    <div className={`tv-opening ${lite ? 'lite' : ''}`} data-opening={sc.k} role="dialog" aria-modal="true" aria-label={c.title}>
      <div className="tv-op-rain" aria-hidden />
      <div className="tv-op-bar top" aria-hidden />
      <div className="tv-op-scene" key={i}>
        {sc.k === 'presents' && <p className="tv-op-presents">{s.opening.presents}</p>}
        {sc.k === 'title' && (
          <div className="tv-op-title">
            <div className="tv-op-emoji" aria-hidden>
              {c.emoji}
            </div>
            <h1>{c.title}</h1>
            <p className="tv-op-tagline">{c.tagline}</p>
            <p className="tv-op-place">
              📍 {c.place} <DiffPips level={c.difficulty} label={s.diff[c.difficulty]} />
            </p>
          </div>
        )}
        {sc.k === 'intro' && (
          <div className="tv-op-intro">
            <div className="tv-op-emoji ghost" aria-hidden>
              {c.emoji}
            </div>
            <p className="tv-op-sub">{c.intro[sc.i]}</p>
          </div>
        )}
        {sc.k === 'victim' && (
          <div className="tv-op-victim">
            <span className="tv-op-kicker">{s.opening.victim}</span>
            <Mugshot person={c.victim} size={300} victim />
            <h2>{c.victim.name}</h2>
            <p>
              {c.victim.role}
              {c.victim.age ? ` · ${f(s.opening.age, { n: c.victim.age })}` : ''}
            </p>
          </div>
        )}
        {sc.k === 'suspects' && (
          <div className="tv-op-suspects">
            <span className="tv-op-kicker">{s.opening.suspects}</span>
            <ul style={{ ['--n' as any]: c.suspects.length }}>
              {c.suspects.map((x, k) => (
                <li key={x.id} style={{ animationDelay: `${0.4 + k * 1.1}s` }}>
                  <Mugshot person={x} size={c.suspects.length > 4 ? 190 : 230} />
                  <b>{x.name}</b>
                  <span>
                    {x.role}
                    {x.age ? ` · ${f(s.opening.age, { n: x.age })}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {sc.k === 'team' && (
          <div className="tv-op-team">
            <span className="tv-op-kicker">{s.opening.team}</span>
            <ul>
              {state.players.map((p) => (
                <li key={p.id} style={{ ['--pc' as any]: PLAYER_COLORS[p.color] }}>
                  <b>{p.name}</b>
                  <span className="player-roles">
                    {p.roles.map((r) => (
                      <RoleIcon key={r} role={r} />
                    ))}
                  </span>
                </li>
              ))}
            </ul>
            <p className="tv-op-begin">{s.opening.begin}</p>
          </div>
        )}
      </div>
      <div className="tv-op-bar bottom" aria-hidden />
      <div className="tv-op-progress" aria-hidden>
        <i style={{ width: `${(done / total) * 100}%` }} />
      </div>
      <button className="tv-ctl tv-op-skip" data-act="skip-opening" data-tvnav autoFocus onClick={onDone}>
        ⏭ {s.opening.skip}
      </button>
    </div>
  );
}
