import { useEffect, useMemo, useState } from 'react';
import { buildCase } from '../game/catalog';
import { formatDuration, useT } from '../i18n';
import { useRoom } from '../lib/api';
import { navigate } from '../lib/router';
import { DiffPips, PLAYER_COLORS, Qr, RoleIcon, Siren, Stamp, Tape } from '../ui/Art';
import { Loading, feedback } from '../ui/Kit';
import { useAmbience } from '../lib/ambient';
import { audioState, useAudioPrefs } from '../lib/sfx';
import { useNarrator } from '../lib/narration';
import { speechSupported, unlockSpeechNow } from '../lib/voice';
import { useLocal } from '../lib/storage';
import { ClueBoard, RadioView, SuspectRow, Timeline } from './Play';
import { TeamNotesBoard } from '../ui/Notes';
import { Result } from './Room';
import { cardsUrl } from './CardSheet';

/** Pantalla compartida (tele / portátil): QR para unirse, cronómetro, tablón y radio. */
export function Tv({ code }: { code: string }) {
  const { s, f, lang } = useT();
  const { state, error, now } = useRoom(code);
  const c = useMemo(() => (state ? buildCase(state.caseRef, lang) : undefined), [state?.caseRef, lang]);
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);

  // La tele pone el ambiente del caso, más fuerte que los móviles.
  const { profile } = useLocal();
  useAmbience(state && c && state.phase !== 'ended' ? (c.ambience ?? 'rain') : null, 1);

  // La tele es el narrador: lee el parte al empezar, cada pista nueva y el desenlace.
  const prefs = useAudioPrefs();
  const voice = profile.sound && prefs.voice && speechSupported();
  useNarrator(c, state, lang, s, voice);
  // Chrome no deja hablar hasta que alguien toca la página: el botón de sonido también sirve para eso.
  const activated = (navigator as any).userActivation?.hasBeenActive ?? true;

  if (error === 'not-found')
    return (
      <div className="tv center-box">
        <Stamp>404</Stamp>
        <p>{s.errors['not-found']}</p>
        <button className="btn btn-primary" onClick={() => navigate('/')}>
          {s.result.home}
        </button>
      </div>
    );
  if (!state || !c) return <div className="tv"><Loading /></div>;

  const url = `${location.origin}/join/${state.code}`;
  const solved = Object.keys(state.solved).length;

  return (
    <div className="tv">
      <header className="tv-head">
        <Siren />
        <span className="brand-sm">{s.brand}</span>
        <span className="tv-case">
          {c.emoji} {c.title} <DiffPips level={c.difficulty} label={s.diff[c.difficulty]} />
        </span>
        {profile.sound && (audioState() !== 'running' || (voice && !activated)) && (
          <button
            className="btn tv-sound"
            data-act="tv-sound"
            onClick={() => {
              feedback('unlock');
              unlockSpeechNow();
            }}
          >
            🔊 {s.tv.soundOn}
          </button>
        )}
        {state.phase === 'playing' && (
          <span className={`timer big ${now() - state.startedAt! > c.minutes * 60_000 ? 'over' : ''}`}>⏱ {formatDuration(now() - state.startedAt!)}</span>
        )}
      </header>

      {state.phase === 'lobby' && (
        <div className="tv-lobby">
          <div className="tv-join">
            <Qr value={url} size={300} />
            <div className="code-huge">{state.code}</div>
            <p>{f(s.tv.joinAt, { url: url.replace(/^https?:\/\//, '') })}</p>
            {state.cards && (
              <p className="tv-cards" data-cards>
                🃏 {s.cards.badge} ·{' '}
                <a href={cardsUrl(state.caseRef)} target="_blank" rel="noreferrer">
                  {s.cards.print}
                </a>
              </p>
            )}
          </div>
          <div className="tv-side">
            <div className="paper intro">
              {c.intro.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            <h2 className="section">{f(s.lobby.team, { n: state.players.length })}</h2>
            {state.players.length === 0 && <p className="muted">{s.lobby.waiting}</p>}
            <ul className="players big">
              {state.players.map((p) => (
                <li key={p.id} style={{ ['--pc' as any]: PLAYER_COLORS[p.color] }}>
                  <span className="dot" />
                  <b>{p.name}</b>
                  <span className="player-roles">
                    {p.roles.map((r) => (
                      <RoleIcon key={r} role={r} />
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {state.phase === 'playing' && (
        <div className="tv-play">
          <section className="tv-board" tabIndex={0} aria-label={s.play.board}>
            <SuspectRow c={c} state={state} big />
            <ClueBoard c={c} state={state} big />
            <TeamNotesBoard state={state} />
          </section>
          <aside className="tv-aside">
            <div className="tv-progress">
              <b>
                {solved}/{c.tasks.length}
              </b>
              <div className="progress">
                <i style={{ width: `${(solved / c.tasks.length) * 100}%` }} />
              </div>
              <span className="muted small">{f(s.tv.estimate, { n: c.minutes })}</span>
            </div>
            <h2 className="section">🕰️ {s.play.timelineTab}</h2>
            <Timeline c={c} state={state} />
            <h2 className="section">📻 {s.play.radio}</h2>
            <RadioView c={c} state={state} s={s} limit={14} />
            <div className="tv-mini-join">
              <Qr value={url} size={96} />
              <span className="code-big">{state.code}</span>
            </div>
          </aside>
        </div>
      )}

      {state.phase === 'ended' && (
        <div className="tv-result">
          <Result state={state} c={c} tv />
        </div>
      )}
      <Tape text={s.brand.toUpperCase()} />
    </div>
  );
}
