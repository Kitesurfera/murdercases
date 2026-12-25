// Apertura de película (Tele 3): al empezar la partida, la tele presenta el caso como el principio de una
// película (título, el parte como subtítulos, cada párrafo mientras el narrador lo lee, la víctima, los sospechosos y el
// equipo). Se puede saltar, y se corta sola en cuanto alguien envía algo a la tele.
import { Suspense, lazy, useMemo, useState } from 'react';
import type { Case, RoomState } from '../game/types';
import { useT } from '../i18n';
import { briefingSpeech } from '../lib/speechLines';
import { stillOf } from '../ar/nightPlan';
import { hasGpu } from '../lib/gpu';
import { useScenes, type Scene as Spoken } from '../lib/tvScenes';
import { DiffPips, PLAYER_COLORS, RoleIcon } from '../ui/Art';
import { AvatarChip } from '../ui/AvatarChip';
import { Mugshot } from '../ui/Portrait';

type Scene = Spoken & ({ k: 'presents' | 'title' | 'victim' | 'suspects' | 'team' } | { k: 'intro'; i: number });

// Fase 62: detrás de los textos, la llegada en 3D a la calle del crimen. Donde no se puede (modo ligero, sin tarjeta
// gráfica) hay una foto fija de la misma calle.
const NightView = lazy(() => import('../ar/NightView'));

/** Escenas, lo que lee el narrador en cada una y lo que duran sin voz (el parte, ~0,38 s por palabra). */
export function openingScenes(c: Case, film = false): Scene[] {
  const intro = briefingSpeech(c).length - c.intro.length;
  const words = (t: string) => t.split(/\s+/).filter(Boolean).length;
  return [
    { k: 'presents', ms: film ? 5600 : 3000 },
    { k: 'title', ms: 6000, say: briefingSpeech(c).slice(0, intro), after: 900, min: 5000 },
    ...c.intro.map((p, i) => ({ k: 'intro' as const, i, ms: Math.min(12_000, Math.max(4500, words(p) * 380)), say: [p] })),
    { k: 'victim', ms: 5000 },
    { k: 'suspects', ms: 2600 + 1100 * c.suspects.length },
    { k: 'team', ms: 5000 },
  ];
}

export function TvOpening({ c, state, lite, voice, onDone }: { c: Case; state: RoomState; lite: boolean; voice: boolean; onDone: () => void }) {
  const { s, f, lang } = useT();
  const [film, setFilm] = useState(() => !lite && hasGpu());
  const [ready, setReady] = useState(false);
  const [still, setStill] = useState(true);
  const scenes = useMemo(() => openingScenes(c, film), [c, film]);
  const { i } = useScenes(scenes, { voice, lang }, onDone);
  const sc = scenes[i];
  const total = scenes.reduce((a, x) => a + x.ms, 0);
  const done = scenes.slice(0, i).reduce((a, x) => a + x.ms, 0);

  // El plano de cada escena: el coche que llega, la fachada, detalles mientras se lee el parte y, con el último
  // párrafo, la puerta precintada: ahí se queda la imagen, donde empieza la inspección.
  const shot = sc.k === 'presents' ? 'arrive' : sc.k === 'title' ? 'wide' : sc.k === 'intro' ? (sc.i === c.intro.length - 1 ? 'door' : sc.i % 2 ? 'windows' : 'tape') : 'hold';

  return (
    <div className={`tv-opening ${lite ? 'lite' : ''} ${film ? (ready ? 'film' : '') : still ? 'film' : ''}`} data-opening={sc.k} role="dialog" aria-modal="true" aria-label={c.title}>
      <div className="tv-op-rain" aria-hidden />
      {film && (
        <div className={`tv-op-film ${shot}`}>
          <Suspense fallback={null}>
            <NightView c={c} shot={shot} duration={shot === 'arrive' ? 5 : shot === 'door' ? Math.min(9, sc.ms / 1000) : (sc.ms / 1000) * 1.3} onReady={() => setReady(true)} onFail={() => (setReady(false), setFilm(false))} />
          </Suspense>
        </div>
      )}
      {!film && still && (
        <div className={`tv-op-film still ${shot}`}>
          <img className="night-canvas on" src={`/street/${stillOf(c)}-wide.jpg`} alt="" onError={() => setStill(false)} />
        </div>
      )}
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
              {c.victim.age && !c.victim.role.includes(String(c.victim.age)) ? ` · ${f(s.opening.age, { n: c.victim.age })}` : ''}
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
                  <AvatarChip p={p} />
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
