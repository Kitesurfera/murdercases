import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { buildCase } from '../game/catalog';
import { timelineUnlocked } from '../game/engine';
import { formatDuration, useT } from '../i18n';
import { sendAction, useRoom } from '../lib/api';
import { TV_BEAT_MS, liveCast } from '../game/cast';
import { navigate } from '../lib/router';
import { DiffPips, PLAYER_COLORS, Qr, RoleIcon, Siren, Stamp, Tape } from '../ui/Art';
import { Loading, feedback } from '../ui/Kit';
import { useAmbience } from '../lib/ambient';
import { audioState, useAudioPrefs } from '../lib/sfx';
import { useNarrator } from '../lib/narration';
import { speechSupported, unlockSpeechNow } from '../lib/voice';
import { useLocal } from '../lib/storage';
import { Result } from './Room';
import { cardsUrl } from './CardSheet';
import { TvHelp } from '../ui/TvHelp';
import { TvCork, TvTeamNotes, TvTicker, TvTimeline } from './TvBoard';
import { TvSpotlight } from './TvSpotlight';
import { TvCast } from './TvCast';
import {
  fullscreenSupported,
  toggleFullscreen,
  useIdle,
  useIsFullscreen,
  isTablet,
  useRemoteNav,
  useStage,
  useTvLite,
  useWakeLock,
  type Stage,
} from '../lib/tvDevice';
import { setScreenUse } from '../ui/ScreenChoice';

/**
 * Pantalla compartida (tele, portátil, AirPlay, Chromecast): un escenario de 1920×1080 que se escala a
 * la pantalla, sin desplazamiento. En la sala de espera, el QR y el equipo; durante la partida, el
 * tablón con hilos, la cronología, las notas del equipo y la radio en la cinta de abajo; cada pista
 * nueva sale primero en grande.
 */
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
  const needSound = profile.sound && (audioState() !== 'running' || (voice && !activated));

  // La tele avisa de que está abierta: así los móviles ofrecen «Enviar a la tele» y el directo.
  const phase = state?.phase;
  useEffect(() => {
    if (!phase || phase === 'ended') return;
    const beat = () => document.visibilityState === 'visible' && sendAction(code, { type: 'tv' });
    beat();
    const t = setInterval(beat, TV_BEAT_MS);
    return () => clearInterval(t);
  }, [code, phase]);

  const stage = useStage();
  const [lite, setLite] = useTvLite();
  const [help, setHelp] = useState(false);
  const idle = useIdle(4500);
  const fs = useIsFullscreen();
  useWakeLock(true);
  const root = useRef<HTMLDivElement>(null);
  useRemoteNav(root, help ? () => setHelp(false) : undefined);

  if (error === 'not-found')
    return (
      <div className="tv center-box">
        <Stamp>404</Stamp>
        <p>{s.errors['not-found']}</p>
        <button className="btn btn-primary" onClick={() => navigate('/tv')}>
          📺 {s.tv.enterTitle}
        </button>
      </div>
    );
  if (!state || !c)
    return (
      <div className="tv">
        <Loading />
      </div>
    );

  // El desenlace sigue con su página propia (con desplazamiento).
  if (state.phase === 'ended')
    return (
      <div className="tv">
        <header className="tv-head">
          <Siren />
          <span className="brand-sm">{s.brand}</span>
          <span className="tv-case">
            {c.emoji} {c.title} <DiffPips level={c.difficulty} label={s.diff[c.difficulty]} />
          </span>
        </header>
        <div className="tv-result">
          <Result state={state} c={c} tv />
        </div>
        <Tape text={s.brand.toUpperCase()} />
      </div>
    );

  const url = `${location.origin}/join/${state.code}`;
  const solved = Object.keys(state.solved).length;
  const playing = state.phase === 'playing';
  const over = playing && now() - state.startedAt! > c.minutes * 60_000;
  // Lo que un móvil está enseñando en la tele ocupa el sitio del tablón hasta que lo quita.
  const cast = liveCast(state, now());

  const controls = (
    <div className={`tv-controls ${idle && playing && !help ? 'idle' : ''}`}>
      {needSound && (
        <button
          className="tv-ctl tv-sound"
          data-act="tv-sound"
          data-tvnav
          onClick={() => {
            feedback('unlock');
            unlockSpeechNow();
          }}
        >
          🔊 {s.tv.soundOn}
        </button>
      )}
      {fullscreenSupported() && (
        <button className="tv-ctl" data-act="tv-fullscreen" data-tvnav aria-pressed={fs} onClick={toggleFullscreen}>
          ⛶ {s.tv.fullscreen}
        </button>
      )}
      <button className="tv-ctl" data-act="tv-help" data-tvnav onClick={() => setHelp(true)}>
        ❔ {s.tv.help}
      </button>
      <button className="tv-ctl" data-act="tv-lite" data-tvnav aria-pressed={lite} title={s.tv.liteHint} onClick={() => setLite(!lite)}>
        {lite ? '☑' : '☐'} {s.tv.lite}
      </button>
      {isTablet() && (
        <button
          className="tv-ctl"
          data-act="tv-as-player"
          data-tvnav
          onClick={() => {
            setScreenUse(state.code, 'player');
            navigate(`/join/${state.code}`);
          }}
        >
          🙋 {s.tv.asPlayer}
        </button>
      )}
    </div>
  );

  return (
    <TvFrame stage={stage} lite={lite} rootRef={root}>
      <div className={`tv tv-staged ${playing ? 'is-playing' : 'is-lobby'}`}>
        <header className="tv-head">
          <Siren />
          <span className="brand-sm">{s.brand}</span>
          <span className="tv-case">
            {c.emoji} {c.title} <DiffPips level={c.difficulty} label={s.diff[c.difficulty]} />
          </span>
          {!playing && controls}
          {playing && (
            <>
              <div className="tv-progress" aria-label={f(s.play.progress, { n: solved, m: c.tasks.length })}>
                <b>
                  {solved}/{c.tasks.length}
                </b>
                <div className="progress">
                  <i style={{ width: `${(solved / c.tasks.length) * 100}%` }} />
                </div>
                <span className="tv-estimate">{f(s.tv.estimate, { n: c.minutes })}</span>
              </div>
              <span className={`timer big ${over ? 'over' : ''}`}>⏱ {formatDuration(now() - state.startedAt!)}</span>
              <div className="tv-mini-join">
                <Qr value={url} size={88} />
                <span className="code-big">{state.code}</span>
              </div>
            </>
          )}
        </header>
        {playing && controls}

        {state.phase === 'lobby' && (
          <div className="tv-lobby">
            <div className="tv-join">
              <Qr value={url} size={380} />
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
              <p className="tv-place">📍 {c.place}</p>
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

        {playing && cast && (
          <div className="tv-play casting">
            <TvCast key={`${cast.taskId}:${cast.by}:${cast.at}`} c={c} state={state} cast={cast} voice={voice} />
          </div>
        )}
        {playing && !cast && (
          <div className="tv-play">
            <section className="tv-board" aria-label={s.play.board}>
              <TvCork c={c} state={state} stage={stage} />
            </section>
            <aside className="tv-aside">
              <TvTimeline c={c} state={state} perPage={(state.notes ?? []).length ? 4 : 6} />
              <TvTeamNotes state={state} max={timelineUnlocked(c, state) ? 2 : 4} />
            </aside>
          </div>
        )}
        {playing ? <TvTicker c={c} state={state} lite={lite} /> : <Tape text={s.brand.toUpperCase()} />}
      </div>
      {playing && <TvSpotlight c={c} state={state} lite={lite} />}
      {help && (
        <div className="tv-overlay" role="dialog" aria-modal="true" aria-label={s.tvHelp.title}>
          <div className="tv-overlay-card">
            <h2>📺 {s.tvHelp.title}</h2>
            <TvHelp code={state.code} big />
            <button className="tv-ctl tv-close" data-tvnav autoFocus onClick={() => setHelp(false)}>
              ✕ {s.tv.close}
            </button>
          </div>
        </div>
      )}
    </TvFrame>
  );
}

/** Marco de la tele: escala el escenario a la pantalla (tele, portátil, iPad en horizontal o de pie). */
function TvFrame({ stage, lite, rootRef, children }: { stage: Stage; lite: boolean; rootRef: React.RefObject<HTMLDivElement | null>; children: ReactNode }) {
  return (
    <div className={`tv-screen ${lite ? 'lite' : ''} ${stage.portrait ? 'portrait' : ''}`} ref={rootRef}>
      <div
        className="tv-stage"
        style={{ width: stage.w, height: stage.h, transform: `translate(-50%, -50%) scale(${stage.k})`, '--k': stage.k } as React.CSSProperties}
        data-scale={stage.k.toFixed(3)}
        data-w={stage.w}
        data-h={stage.h}
      >
        {children}
      </div>
    </div>
  );
}

/** /tv sin código: para la Smart TV, donde es más cómodo escribir 4 letras con el mando que una dirección. */
export function TvEnter() {
  const { s } = useT();
  const stage = useStage();
  const [lite] = useTvLite();
  const [code, setCode] = useState('');
  const root = useRef<HTMLDivElement>(null);
  useRemoteNav(root);
  const go = () => code.length === 4 && navigate(`/tv/${code}`);
  return (
    <TvFrame stage={stage} lite={lite} rootRef={root}>
      <div className="tv tv-staged tv-enter">
        <header className="tv-head">
          <Siren />
          <span className="brand-sm">{s.brand}</span>
          <span className="tv-case">📺 {s.tv.enterTitle}</span>
        </header>
        <form
          className="tv-enter-form"
          onSubmit={(e) => {
            e.preventDefault();
            go();
          }}
        >
          <label htmlFor="tv-code">{s.tv.enterCode}</label>
          <input
            id="tv-code"
            data-tvnav
            autoFocus
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={4}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))}
          />
          <button className="tv-ctl tv-go" data-tvnav disabled={code.length !== 4}>
            {s.tv.go} →
          </button>
        </form>
        <div className="tv-enter-help">
          <TvHelp big />
        </div>
        <Tape text={s.brand.toUpperCase()} />
      </div>
    </TvFrame>
  );
}
