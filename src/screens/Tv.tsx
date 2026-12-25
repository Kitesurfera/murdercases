import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { buildCase } from '../game/caseBook';
import { liveCase } from '../game/adapt';
import { boardClues, timelineUnlocked } from '../game/engine';
import { voteOnTv } from '../game/vote';
import { formatDuration, useT } from '../i18n';
import { sendAction, useRoom } from '../lib/api';
import { TV_BEAT_MS, liveCast } from '../game/cast';
import { navigate } from '../lib/router';
import { DiffPips, PLAYER_COLORS, Qr, RoleIcon, Siren, Stamp, Tape } from '../ui/Art';
import { AvatarChip } from '../ui/AvatarChip';
import { Loading, feedback } from '../ui/Kit';
import { useAmbience } from '../lib/ambient';
import { musicIntensity, useMusic } from '../lib/music';
import { audioState, setAudioPrefs, useAudioPrefs } from '../lib/sfx';
import { useNarrator } from '../lib/narration';
import { unlockSpeechNow, voiceSupported } from '../lib/voice';
import { useGenVoices, useVoicePack } from '../lib/voicePack';
import { useLocal } from '../lib/storage';
import { cardsUrl } from './CardSheet';
import { TvHelp } from '../ui/TvHelp';
import { TvCork, TvTeam, TvTeamNotes, TvTicker, TvTimeline, type TeamMode } from './TvBoard';
import { TvPaged } from './TvPaged';
import { usePagedBoard } from '../lib/tvPages';
import { TvSpotlight } from './TvSpotlight';
import { TvPhotoSpot } from './TvPhotos';
import { TvCast } from './TvCast';
import { callNow, tasksInPlay } from '../game/call';
import { TvCall, useTvRing } from '../ui/Call';
import { TvWarrant, useTvWarrant } from '../ui/Warrant';
import { TvVote } from './TvVote';
import { TvTheory } from './TvTheory';
import { TvWrong } from './TvWrong';
import { TvForm } from '../ui/CaseForm';
import { TvOpening } from './TvOpening';
import { CoverHero } from '../ui/Cover';
import { TvFinale } from './TvFinale';
import {
  fullscreenSupported,
  toggleFullscreen,
  useIdle,
  useIsFullscreen,
  isTablet,
  isTvDevice,
  lastTvRoom,
  setLastTvRoom,
  setTvDevice,
  useRemoteNav,
  useStage,
  oncePerRoom,
  useTvLite,
  useTvOpening,
  useWakeLock,
  type Stage,
} from '../lib/tvDevice';
import { setScreenUse } from '../ui/ScreenChoice';
import { DiplomaChip } from '../ui/Diploma';

/**
 * Pantalla compartida (tele, portátil, AirPlay, Chromecast): un escenario de 1920×1080 que se escala a
 * la pantalla, sin desplazamiento. En la sala de espera, el QR y el equipo; durante la partida, el
 * tablón con hilos, la cronología, las notas del equipo y la radio en la cinta de abajo; cada pista
 * nueva sale primero en grande.
 */
export function Tv({ code }: { code: string }) {
  const { s, f, lang } = useT();
  const { state, error, now } = useRoom(code);
  // El caso tal y como se juega: con los ajustes en directo de las campañas adaptativas (ver adapt.ts).
  const liveKey = state?.live ? JSON.stringify([state.live.calc, state.live.trim]) : '';
  // (Cada consulta trae la sala nueva: el caso se vuelve a montar solo si cambia de verdad.)
  const refKey = state ? JSON.stringify(state.caseRef) : '';
  const c = useMemo(() => {
    const base = state ? buildCase(state.caseRef, lang) : undefined;
    return base && state ? liveCase(base, state) : base;
  }, [refKey, lang, liveKey]);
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
  // Y pone la música policiaca mientras se juega (los móviles se callan si hay tele).
  const ringing = useTvRing(c, state);
  const order = useTvWarrant(state, now);
  useMusic(state?.phase === 'playing' && c ? state.caseRef.id : null, state && c ? musicIntensity(state, tasksInPlay(c, state).length) : 0, state && c && callNow(c, state) ? 0.4 : 1);
  const voice = profile.sound && prefs.voice && voiceSupported();
  useVoicePack(state && !state.caseRef.gen ? state.caseRef.id : undefined, lang, voice && prefs.realVoice);
  useGenVoices(state?.caseRef, lang, voice && prefs.realVoice);
  // Chrome no deja hablar hasta que alguien toca la página: el botón de sonido también sirve para eso.
  const activated = (navigator as any).userActivation?.hasBeenActive ?? true;
  const needSound = profile.sound && (audioState() !== 'running' || (voice && !activated));

  // Recordar la sala para ofrecer volver a ella desde /tv (y olvidarla cuando termina o no existe).
  const phase = state?.phase;
  useEffect(() => {
    if (phase && phase !== 'ended') setLastTvRoom(code);
    if (phase === 'ended' || error === 'not-found') setLastTvRoom(null);
  }, [phase, error, code]);

  // La tele avisa de que está abierta: así los móviles ofrecen «Enviar a la tele» y el directo.
  useEffect(() => {
    if (!phase || phase === 'ended') return;
    const beat = () => document.visibilityState === 'visible' && sendAction(code, { type: 'tv' });
    beat();
    const t = setInterval(beat, TV_BEAT_MS);
    return () => clearInterval(t);
  }, [code, phase]);

  const stage = useStage();
  const [lite, setLite] = useTvLite();
  // iPad u ordenador: el tablón por páginas (más grande, pasa solo y se desliza). En una tele, todo en una.
  const [paged, setPaged] = usePagedBoard();
  const [help, setHelp] = useState(false);
  const idle = useIdle(4500);
  const fs = useIsFullscreen();
  useWakeLock(true);
  const root = useRef<HTMLDivElement>(null);
  useRemoteNav(root, help ? () => setHelp(false) : undefined);

  // Apertura de película (Tele 3): si esta tele estaba en la sala de espera cuando empezó la partida, una
  // vez por partida. Se corta en cuanto el equipo se pone en marcha: algo enviado a la tele, una votación
  // o una pista nueva.
  const [openingOn, setOpeningOn] = useTvOpening();
  const [opening, setOpening] = useState(false);
  const sawLobby = useRef(false);
  if (phase === 'lobby') sawLobby.current = true;
  const clues = c && state ? boardClues(c, state).length : 0;
  const cluesAtOpening = useRef(0);
  const presented = useRef(false);
  useEffect(() => {
    if (phase !== 'playing' || !state?.startedAt || !openingOn || !c || !sawLobby.current) return;
    if (now() - state.startedAt > 60_000) return;
    if (!oncePerRoom(`mc:opening:${code}`)) return;
    cluesAtOpening.current = clues;
    presented.current = true;
    setOpening(true);
  }, [phase, !!c]);
  // (Después de decidir si sale la apertura: si sale, el parte lo lee ella.)
  useNarrator(c, state, lang, s, voice, () => presented.current);
  const busy = !!state && (!!liveCast(state, now()) || !!state.vote || clues > cluesAtOpening.current);
  useEffect(() => {
    if (opening && busy) setOpening(false);
  }, [opening, busy]);

  if (error === 'not-found')
    return (
      <div className="tv center-box" data-tv-404>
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

  // El final (Tele 3): la reconstrucción con el sello y las puntuaciones, en el escenario de la tele.
  if (state.phase === 'ended')
    return (
      <TvFrame stage={stage} lite={lite} rootRef={root}>
        <div className="tv tv-staged is-ended">
          <header className="tv-head">
            <Siren />
            <span className="brand-sm">{s.brand}</span>
            <span className="tv-case">
              {c.emoji} {c.title} <DiffPips level={c.difficulty} label={s.diff[c.difficulty]} />
            </span>
          </header>
          <TvFinale c={c} state={state} lite={lite} voice={voice} />
          <Tape text={s.brand.toUpperCase()} />
        </div>
      </TvFrame>
    );

  const url = `${location.origin}/join/${state.code}`;
  const solved = Object.keys(state.solved).length;
  const playing = state.phase === 'playing';
  // La llamada anónima no cuenta hasta que suena.
  const total = tasksInPlay(c, state).length;
  const over = playing && now() - state.startedAt! > c.minutes * 60_000;
  // Lo que un móvil está enseñando en la tele ocupa el sitio del tablón hasta que lo quita; una votación
  // secreta, por encima de todo (hasta un minuto después de abrir los sobres).
  // Columna derecha (fase 47D: la letra grande manda). Con la cronología abierta, solo la cronología; cerrada, el
  // equipo y sus notas mientras hay pocas pistas; con más, la columna se quita y el corcho ocupa toda la tele.
  const timelineOpen = timelineUnlocked(c, state);
  const withRoles = state.players.filter((p) => p.roles.length).length;
  const teamMode: TeamMode = withRoles <= 2 && !stage.portrait ? 'full' : 'rows';
  const teamAside = !timelineOpen && clues <= 6;
  const aside = timelineOpen || teamAside;
  const cast = liveCast(state, now());
  const vote = playing && voteOnTv(state, now()) ? state.vote : undefined;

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
      <button className="tv-ctl" data-act="tv-music" data-tvnav aria-pressed={prefs.music} title={s.settings.musicHint} onClick={() => setAudioPrefs({ music: !prefs.music })}>
        {prefs.music ? '☑' : '☐'} 🎷 {s.settings.music}
      </button>
      <button className="tv-ctl" data-act="tv-paged" data-tvnav aria-pressed={paged} title={s.tv.pagedHint} onClick={() => setPaged(!paged)}>
        {paged ? '☑' : '☐'} 📑 {s.tv.paged}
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
        {state.phase === 'lobby' && <CoverHero id={c.id} c={c} className="tv-back" />}
        <header className="tv-head">
          <Siren />
          {!playing && <span className="brand-sm">{s.brand}</span>}
          <span className="tv-case">
            {c.emoji} {c.title} {!playing && <DiffPips level={c.difficulty} label={s.diff[c.difficulty]} />}
          </span>
          {playing && (
            <>
              <div className="tv-progress" aria-label={f(s.play.progress, { n: solved, m: total })}>
                <b>
                  {solved}/{total}
                </b>
                <div className="progress">
                  <i style={{ width: `${(solved / total) * 100}%` }} />
                </div>
              </div>
              <span className={`timer big ${over ? 'over' : ''}`}>⏱ {formatDuration(now() - state.startedAt!)}</span>
              <div className="tv-mini-join">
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
              <button className="tv-ctl tv-opening-toggle" data-act="tv-opening" data-tvnav aria-pressed={openingOn} title={s.opening.toggleHint} onClick={() => setOpeningOn(!openingOn)}>
                {openingOn ? '☑' : '☐'} 🎬 {s.opening.toggle}
              </button>
              {state.cards && (
                <p className="tv-cards" data-cards>
                  🃏 {s.cards.badge} ·{' '}
                  <a href={cardsUrl(state.caseRef)} target="_blank" rel="noreferrer">
                    {s.cards.print}
                  </a>
                </p>
              )}
            </div>
            {/* Los botones de la tele van debajo del equipo, en el hueco libre: así no cortan el título del caso. */}
            <div className="tv-side-col">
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
                    <AvatarChip p={p} />
                    <b>{p.name}</b>
                    <DiplomaChip ids={p.dipl} big />
                    <span className="player-roles">
                      {p.roles.map((r) => (
                        <RoleIcon key={r} role={r} />
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            {controls}
            </div>
          </div>
        )}

        {vote && (
          <div className="tv-play casting voting">
            <TvVote c={c} state={state} v={vote} now={now} voice={voice} />
          </div>
        )}
        {playing && !vote && cast && (
          <div className="tv-play casting">
            <TvCast key={`${cast.taskId}:${cast.by}:${cast.at}`} c={c} state={state} cast={cast} voice={voice} />
          </div>
        )}
        {playing && !vote && !cast && paged && (
          <div className="tv-play paged">
            <TvPaged c={c} state={state} stage={stage} now={now} />
          </div>
        )}
        {playing && !vote && !cast && !paged && (
          <div className={`tv-play board${aside ? '' : ' wide'}`}>
            <section className="tv-board" aria-label={s.play.board}>
              <TvCork c={c} state={state} stage={stage} now={now} timeline />
            </section>
            {aside && (
              <aside className="tv-aside">
                {timelineOpen ? (
                  <TvTimeline c={c} state={state} perPage={stage.portrait ? 4 : 7} heads />
                ) : (
                  <>
                    <TvTeam c={c} state={state} mode={teamMode} title now={now} />
                    <TvTeamNotes state={state} max={2} fit={`${teamMode}:${withRoles}:${Object.keys(state.solved).length}:${stage.w}x${stage.h}`} />
                  </>
                )}
              </aside>
            )}
          </div>
        )}
        {/* La radio se queda en los móviles (en la tele robaba sitio a la letra); la cinta solo sale con los consejos
            del tutorial y en el tablón por páginas. */}
        {playing ? (c.tutorial || paged) && <TvTicker c={c} state={state} lite={lite} /> : <Tape text={s.brand.toUpperCase()} />}
      </div>
      {playing && <TvPhotoSpot c={c} state={state} lite={lite} />}
      {playing && <TvCall c={c} state={state} big={ringing} sound={!state.remote} />}
      {playing && order && <TvWarrant c={c} ruling={order} name={state.players.find((p) => p.roles.includes('csi'))?.name ?? ''} sound={!state.remote && profile.sound} />}
      {playing && <TvSpotlight hold={ringing || !!order} c={c} state={state} lite={lite} stage={stage} voice={voice} />}
      {playing && !c.tutorial && <TvTheory c={c} state={state} lite={lite} />}
      {playing && !c.tutorial && <TvForm c={c} state={state} />}
      {playing && <TvWrong c={c} state={state} voice={voice} />}
      {playing && opening && <TvOpening c={c} state={state} lite={lite} voice={voice} onDone={() => setOpening(false)} />}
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
  const { s, f } = useT();
  const stage = useStage();
  const [lite] = useTvLite();
  const [code, setCode] = useState('');
  const root = useRef<HTMLDivElement>(null);
  useRemoteNav(root);
  const go = () => code.length === 4 && navigate(`/tv/${code}`);
  const last = lastTvRoom();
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
        <p className="tv-enter-hint">{s.tv.enterHint}</p>
        {(last || isTvDevice()) && (
          <div className="tv-enter-more">
            {last && (
              <button className="tv-ctl" data-act="tv-last" data-tvnav onClick={() => navigate(`/tv/${last}`)}>
                ↩ {f(s.tv.lastRoom, { code: last })}
              </button>
            )}
            {isTvDevice() && (
              <button
                className="tv-ctl"
                data-act="not-tv"
                data-tvnav
                onClick={() => {
                  setTvDevice(false);
                  navigate('/', true);
                }}
              >
                {s.tv.notTv}
              </button>
            )}
          </div>
        )}
        <div className="tv-enter-help">
          <TvHelp big />
        </div>
        <Tape text={s.brand.toUpperCase()} />
      </div>
    </TvFrame>
  );
}
