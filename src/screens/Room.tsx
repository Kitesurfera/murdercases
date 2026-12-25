import { tasksInPlay } from '../game/call';
import { callsOn } from '../lib/callsOn';
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { buildCase } from '../game/caseBook';
import { cardCase } from '../lib/caseFiles';
import { avatarOfPlayer, recordFrom } from '../game/dossier';
import { MIN_PLAYERS, ROLE_IDS, type Case, type RoomState, type ScoreBreakdown } from '../game/types';
import { campaignText, formatDuration, useT } from '../i18n';
import { health, useRoom } from '../lib/api';
import { DraftScope } from '../lib/draft';
import { EXPRESS } from '../i18n/express';
import { navigate } from '../lib/router';
import { local, useLocal } from '../lib/storage';
import { Chapa, DiffPips, Mugshot, PLAYER_COLORS, Qr, RoleIcon, Siren, Stamp, Tape } from '../ui/Art';
import { AvatarChip, MyAvatarButton } from '../ui/AvatarChip';
import { Loading, Overlays, Sheet, feedback, toast } from '../ui/Kit';
import { TvHelp } from '../ui/TvHelp';
import { isTablet } from '../lib/tvDevice';
import { setScreenUse, useDeviceName } from '../ui/ScreenChoice';
import { loadPlay } from '.';
import { CoverHero, CoverPrint } from '../ui/Cover';
import { Splash } from '../ui/Splash';
import { NotesFab } from '../ui/Notes';
import { useAmbience } from '../lib/ambient';
import { musicHere, musicIntensity, useMusic } from '../lib/music';
import { cardsUrl } from './CardSheet';
import { CHAPTER_IDS, campaignOf, nextChapter } from '../game/campaign';
import { averageRank, liveCase, scaleMinutes, teamLevel } from '../game/adapt';
import { myAvatar, myDiplomas, myRank } from '../lib/account';
import { DiplomaChip } from '../ui/Diploma';
import { useAudioPrefs } from '../lib/sfx';
import { NARRATOR, resultSpeech, useNarrator } from '../lib/narration';
import { Letterhead, SignOff } from '../ui/Official';
import { ListenButton } from '../ui/Listen';
import { useGenVoices, useVoicePack } from '../lib/voicePack';
import { VOICE_STYLE } from '../lib/voice';
import { PosterButton } from '../ui/PosterButton';
import { CallSheet, ModeSwitch, RemoteInvite } from '../ui/Remote';
import { isLocalCode } from '../lib/localRoom';
import { saveReport } from '../lib/reports';
import { StationNews } from '../ui/Station';
import { ReconCard } from '../ui/ReconCard';
import { ReportView } from '../ui/ReportView';
import { FormReview } from '../ui/CaseForm';
import { FORM } from '../i18n/form';
import { prefetchScene } from '../ar/sceneSound';
import { caseSounds } from '../ar/soundPlan';
import { era } from '../ar/era';
import { useCoachText, useCoached } from '../ui/Coach';

export function Room({ code }: { code: string }) {
  const { s, lang } = useT();
  const { profile } = useLocal();
  const room = useRoom(code);
  const { state, error } = room;
  // El caso tal y como se juega: con los ajustes en directo de las campañas adaptativas (ver adapt.ts).
  const liveKey = state?.live ? JSON.stringify([state.live.calc, state.live.trim]) : '';
  // (Cada consulta trae la sala nueva: el caso se vuelve a montar solo si cambia de verdad.)
  const refKey = state ? JSON.stringify(state.caseRef) : '';
  const c = useMemo(() => {
    const base = state ? buildCase(state.caseRef, lang) : undefined;
    return base && state ? liveCase(base, state) : base;
  }, [refKey, lang, liveKey]);

  const me = state?.players.find((p) => p.id === profile.playerId);

  // Ambiente del caso en la sala de espera (suave) y durante la partida.
  useAmbience(state && c && me && state.phase !== 'ended' ? (c.ambience ?? 'rain') : null, state?.phase === 'playing' ? 0.6 : 0.4);
  // Música policiaca: en la tele; sin tele, solo en un móvil (el de quien abrió la sala).
  const music = !!state && !!c && !!me && state.phase === 'playing' && musicHere(state, me.id, Date.now());
  useMusic(music ? state!.caseRef.id : null, state && c ? musicIntensity(state, tasksInPlay(c, state).length) : 0, 0.8);

  // Sin tele, el móvil que tenga activado «Narrador en este móvil» lee el parte, las pistas y el desenlace.
  const prefs = useAudioPrefs();
  useNarrator(c, state, lang, s, !!me && profile.sound && prefs.voice && prefs.narrator);
  // Voces grabadas del caso (si es escrito): se descargan al entrar en la sala y quedan para jugar sin red.
  useVoicePack(state && !state.caseRef.gen ? state.caseRef.id : undefined, lang, !!me && profile.sound && prefs.voice && prefs.realVoice);
  useGenVoices(state?.caseRef, lang, !!me && profile.sound && prefs.voice && prefs.realVoice);
  // Grabaciones de las habitaciones 3D (fase 43): también al entrar, para que suenen sin red.
  useEffect(() => {
    if (c && me && profile.sound && prefs.ambient) prefetchScene(caseSounds(c, era(c.id)));
  }, [c, !!me, profile.sound, prefs.ambient]);

  // Las herramientas de la partida, mientras se espera: al empezar ya están.
  useEffect(() => void loadPlay().catch(() => {}), []);

  // Recordar la sala para poder volver desde el inicio (y olvidarla cuando termina).
  useEffect(() => {
    if (me && state && state.phase !== 'ended') local.setLastRoom(code);
    if (state?.phase === 'ended' || error === 'not-found') local.setLastRoom(null);
  }, [!!me, state?.phase, error, code]);

  // Las URLs /join/XXXX pasan a /room/XXXX en cuanto el jugador está dentro.
  useEffect(() => {
    if (me && location.pathname.startsWith('/join/')) navigate(`/room/${code}`, true);
  }, [me, code]);

  // Al cambiar de fase (espera → juego → resultado): volver arriba y sonar.
  const prevPhase = useRef(state?.phase);
  useEffect(() => {
    window.scrollTo(0, 0);
    if (state && prevPhase.current && prevPhase.current !== state.phase) {
      if (state.phase === 'playing') feedback('siren', [60, 60, 60]);
      if (state.phase === 'ended') feedback(state.result?.solved ? 'solved' : 'wrong', [80, 40, 200]);
    }
    prevPhase.current = state?.phase;
  }, [state?.phase]);

  useEffect(() => {
    if (!me) return;
    const t = setInterval(() => room.act({ type: 'ping' }), 25_000);
    return () => clearInterval(t);
  }, [!!me, room.act]);

  if (error === 'not-found')
    return (
      <Shell>
        <div className="center-box">
          <Stamp>404</Stamp>
          <p>{s.errors['not-found']}</p>
          <button className="btn btn-primary" onClick={() => navigate('/')}>
            {s.result.home}
          </button>
        </div>
      </Shell>
    );
  if (!state || !c)
    return (
      <Shell>
        <Loading label={room.offline ? s.errors.network : undefined} />
      </Shell>
    );

  return (
    <>
      {room.offline && <div className="offline-bar">{s.errors.network}</div>}
      {!me ? (
        <JoinGate state={state} c={c} act={room.act} />
      ) : state.phase === 'lobby' ? (
        <Lobby state={state} c={c} act={room.act} />
      ) : state.phase === 'playing' ? (
        <DraftScope.Provider value={code}>
          <Suspense fallback={<Splash />}>
            <Play state={state} c={c} act={room.act} now={room.now} />
          </Suspense>
        </DraftScope.Provider>
      ) : (
        <Result state={state} c={c} />
      )}
      {/* En la sala de espera aún no hay nada que apuntar, y el botón taparía los roles. */}
      {me && state.phase !== 'lobby' && <NotesFab room={{ code, state, me, act: room.act }} />}
      <Overlays />
    </>
  );
}

export function Shell({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={`app${wide ? ' wide' : ''}`}>
      <header className="mini-head" onClick={() => navigate('/')}>
        <Siren />
        <span className="brand-sm">{useT().s.brand}</span>
      </header>
      <main className="page">{children}</main>
    </div>
  );
}

// La partida (con todas las herramientas) baja mientras el equipo está en la sala de espera.
const Play = lazy(() => loadPlay().then((m) => ({ default: m.Play })));

type Act = ReturnType<typeof useRoom>['act'];

function JoinGate({ state, c, act }: { state: RoomState; c: Case; act: Act }) {
  const { s } = useT();
  const { profile } = useLocal();
  const [name, setName] = useState(profile.name);
  const [busy, setBusy] = useState(false);
  const join = async () => {
    const n = name.trim();
    if (!n) return;
    local.setProfile({ name: n });
    setBusy(true);
    const rank = myRank();
    const r = await act({ type: 'join', name: n, ...(rank !== undefined ? { rank } : {}), ...myDiplomas(), ...myAvatar() });
    setBusy(false);
    if (!r.ok) toast(s.errors[r.error ?? 'generic'] ?? s.errors.generic, 'bad');
  };
  return (
    <Shell>
      <div className="join-gate">
        <div className="paper">
          <CoverHero id={c.id} c={c}>
            <div className="join-case">
              <span className="big-emoji">{c.emoji}</span>
              <div>
                <div className="folder-title">{c.title}</div>
                <DiffPips level={c.difficulty} label={s.diff[c.difficulty]} />
              </div>
            </div>
          </CoverHero>
          <div className="code-big">{state.code}</div>
        </div>
        {state.phase !== 'lobby' && <p className="notice">{s.join.started}</p>}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            join();
          }}
        >
          <MyAvatarButton label />
          <label className="field">
            <span>{s.join.yourName}</span>
            <input autoFocus value={name} onChange={(e) => setName(e.target.value.slice(0, 20))} maxLength={20} placeholder="Sam Spade" />
          </label>
          <button className="btn btn-primary btn-block" disabled={busy || !name.trim()}>
            {busy ? s.join.joining : s.join.enter}
          </button>
        </form>
      </div>
    </Shell>
  );
}

/**
 * Campañas adaptativas: el nivel al que se jugará el capítulo. Cambia en directo según quién entra en la sala (rango
 * medio de quien juega con cuenta) y queda fijado al empezar.
 */
function lobbyLevel(state: RoomState, c: Case) {
  const written = c.adapt?.written ?? c.difficulty;
  const ranks = state.players.map((p) => p.rank).filter((r): r is number => r !== undefined);
  const lvl = CHAPTER_IDS.has(state.caseRef.id) && !state.fixedLevel ? teamLevel(written, ranks) : written;
  return { written, ranks, lvl };
}

function LevelLine({ state, c }: { state: RoomState; c: Case }) {
  const { s, f } = useT();
  if (!CHAPTER_IDS.has(state.caseRef.id)) return null;
  const { written, ranks, lvl } = lobbyLevel(state, c);
  if (state.fixedLevel)
    return (
      <p className="level-line" data-level={written} data-level-mode="fixed">
        📕 {f(s.level.fixed, { lvl: s.diff[written] })}
      </p>
    );
  if (!ranks.length)
    return (
      <p className="level-line" data-level={written} data-level-mode="none">
        ⇅ {f(s.level.noRanks, { lvl: s.diff[written] })}
      </p>
    );
  return (
    <p className={`level-line ${lvl !== written ? 'moved' : ''}`} data-level={lvl} data-level-mode="team">
      ⇅ <b>{f(s.level.line, { lvl: s.diff[lvl] })}</b> · {f(s.level.avg, { rank: s.ach.ranks[averageRank(ranks)!] })}
      {lvl !== written && <> · {f(s.level.wasWritten, { lvl: s.diff[written] })}</>}
    </p>
  );
}

function joinUrl(code: string) {
  return `${location.origin}/join/${code}`;
}

function Lobby({ state, c, act }: { state: RoomState; c: Case; act: Act }) {
  const { s, f } = useT();
  const { profile } = useLocal();
  const [storage, setStorage] = useState<string | null>(null);
  const [tvHelp, setTvHelp] = useState(false);
  const [callOpen, setCallOpen] = useState(false);
  const coached = useCoached(c);
  const coachText = useCoachText();
  // En un iPad que eligió ser jugador, todavía puede pasar a ser el tablón antes de empezar.
  const tablet = isTablet();
  const device = useDeviceName();
  useEffect(() => {
    health().then(setStorage);
  }, []);
  const url = joinUrl(state.code);
  const isLocalhost = /^(localhost|127\.)/.test(location.hostname);
  const ownerOf = (r: string) => state.players.find((p) => p.roles.includes(r as any));
  // Al empezar, el servidor reparte solo los roles que nadie ha cogido.
  const freeRoles = ROLE_IDS.filter((r) => !ownerOf(r)).length;
  // Nivel previsto del capítulo (cambia según quién entra) y sus minutos.
  const { written, lvl } = lobbyLevel(state, c);

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: `${s.brand} · ${c.title}`, url });
      else {
        await navigator.clipboard.writeText(url);
        toast(s.lobby.copied, 'good');
      }
    } catch {
      /* cancelado */
    }
  };
  const run = async (p: Promise<{ ok: boolean; error?: string }>) => {
    const r = await p;
    if (!r.ok) toast(s.errors[r.error ?? 'generic'] ?? s.errors.generic, 'bad');
  };

  return (
    <Shell wide>
      <div className="lobby">
        {/* En pantallas anchas: el caso y la invitación a la izquierda; equipo, roles y empezar a la derecha. */}
        <div className="lobby-side">
        <div className="lobby-case shot">
          <CoverHero id={c.id} c={c}>
            <span className="big-emoji">{c.emoji}</span>
            <div>
              <div className="folder-title">{c.title}</div>
              <div className="folder-meta" data-level={lvl}>
                <DiffPips level={lvl} label={s.diff[lvl]} />
                <span>⏱ {f(s.cases.minutes, { n: scaleMinutes(c.minutes, lvl - written) })}</span>
              </div>
            </div>
          </CoverHero>
        </div>
        <LevelLine state={state} c={c} />
        {/* Una sala sin conexión (un solo móvil) no se puede jugar a distancia. */}
        {!isLocalCode(state.code) && <ModeSwitch state={state} act={act} />}

        {/* Invitación compacta: el QR sigue a la vista, y los tres botones van en una fila para que los roles suban.
            A distancia, un mensaje con el enlace para mandar por WhatsApp o Telegram (y el código bien grande). */}
        <div className={`invite ${state.remote ? 'away' : ''}`} data-invite={state.remote ? 'away' : 'here'}>
          {!state.remote && <Qr value={url} size={124} />}
          <div className="invite-side">
            <div className="muted small">{s.lobby.code}</div>
            <div className="code-big">{state.code}</div>
            {!state.remote && <div className="muted small">{s.lobby.scan}</div>}
          </div>
          {state.remote && <RemoteInvite state={state} c={c} url={url} />}
          <div className="invite-actions">
            {!state.remote && (
              <button className="btn btn-ghost" data-act="share" title={s.lobby.share} onClick={share}>
                <span aria-hidden>🔗</span>
                {s.lobby.shareShort}
              </button>
            )}
            {state.remote && (
              <button className={`btn btn-ghost ${state.call ? 'on' : ''}`} data-act="call" title={s.remote.callSet} onClick={() => setCallOpen(true)}>
                <span aria-hidden>📞</span>
                {s.remote.call}
              </button>
            )}
            <a className="btn btn-ghost" data-act="open-tv" title={s.lobby.tv} href={`/tv/${state.code}`} target="_blank" rel="noreferrer">
              <span aria-hidden>📺</span>
              {s.lobby.tvShort}
            </a>
            <button className="btn btn-ghost" data-act="tv-help" title={s.lobby.tvHelp} onClick={() => setTvHelp(true)}>
              <span aria-hidden>❔</span>
              {s.lobby.tvHelpShort}
            </button>
          </div>
        </div>
        {state.remote && <CallSheet open={callOpen} onClose={() => setCallOpen(false)} state={state} act={act} />}
        <Sheet open={tvHelp} onClose={() => setTvHelp(false)} title={`📺 ${s.tvHelp.title}`}>
          <TvHelp code={state.code} />
        </Sheet>
        {isLocalhost && <p className="notice">{s.lobby.localhost}</p>}
        {storage === 'memory' && !isLocalhost && !/^\d+\./.test(location.hostname) && <p className="notice">{s.lobby.memory}</p>}
        </div>

        <div className="lobby-main">
        <h2 className="section">{f(s.lobby.team, { n: state.players.length })}</h2>
        <ul className="players">
          {state.players.map((p) => (
            <li key={p.id} style={{ ['--pc' as any]: PLAYER_COLORS[p.color] }}>
              {p.id === profile.playerId ? <MyAvatarButton color={p.color} onSave={(av) => act({ type: 'join', name: p.name, av })} /> : <AvatarChip p={p} />}
              <b>{p.name}</b>
              <DiplomaChip ids={p.dipl} />
              {p.id === profile.playerId && <em> ({s.lobby.you})</em>}
              <span className="player-roles">
                {p.roles.map((r) => (
                  <RoleIcon key={r} role={r} />
                ))}
              </span>
            </li>
          ))}
        </ul>

        <h2 className="section">{s.lobby.roles}</h2>
        {coached && (
          <p className="tut-how" data-coach-lobby>
            🎓 {coachText.lobby}
          </p>
        )}
        <div className="role-grid">
          {ROLE_IDS.map((r) => {
            const owner = ownerOf(r);
            const mine = owner?.id === profile.playerId;
            return (
              <button
                key={r}
                className={`role-card ${mine ? 'mine' : owner ? 'taken' : ''}`}
                style={owner ? ({ ['--pc' as any]: PLAYER_COLORS[owner.color] } as any) : undefined}
                onClick={() => run(act({ type: 'role', role: r, take: !mine }))}
              >
                <RoleIcon role={r} />
                <b>{s.roles[r]}</b>
                <span className="muted small">{s.roleDesc[r]}</span>
                <span className="owner">{owner ? owner.name : s.lobby.free}</span>
              </button>
            );
          })}
        </div>

        <section className={`lobby-option ${state.cards ? 'on' : ''}`}>
          <button
            role="switch"
            aria-checked={!!state.cards}
            className="option-switch"
            data-act="cards-toggle"
            onClick={() => run(act({ type: 'options', cards: !state.cards }))}
          >
            <span className="sw" aria-hidden>
              <i />
            </span>
            <span className="option-text">
              <b>🃏 {s.cards.toggle}</b>
              <span className="muted small">{s.cards.toggleHint}</span>
            </span>
          </button>
          {state.cards && (
            <a className="btn btn-ghost btn-sm" href={cardsUrl(state.caseRef)} target="_blank" rel="noreferrer" data-act="print-cards">
              🖨️ {s.cards.print}
            </a>
          )}
        </section>

        <div className="lobby-actions">
          <button className="btn btn-ghost" onClick={() => run(act({ type: 'autoAssign' }))}>
            🎲 {s.lobby.auto}
          </button>
          {tablet && (
            <button
              className="btn btn-ghost"
              data-act="as-board"
              onClick={async () => {
                await act({ type: 'leave' });
                setScreenUse(state.code, 'board');
                navigate(`/tv/${state.code}`);
              }}
            >
              📌 {f(s.screen.asBoard, { device })}
            </button>
          )}
          <button
            className="btn btn-link"
            onClick={async () => {
              await act({ type: 'leave' });
              navigate('/');
            }}
          >
            {s.lobby.leave}
          </button>
        </div>
        <div className="sticky-cta">
          {state.players.length < MIN_PLAYERS ? (
            <p className="muted small center">{s.lobby.needPlayers}</p>
          ) : (
            freeRoles > 0 && (
              <p className="free-left" data-free={freeRoles}>
                🎲 {f(s.lobby.freeLeft, { n: freeRoles })}
              </p>
            )
          )}
          <button className="btn btn-primary btn-big btn-block" disabled={state.players.length < MIN_PLAYERS} onClick={() => run(act({ type: 'start', call: callsOn(), home: callsOn() }))}>
            🚨 {s.lobby.start}
          </button>
        </div>
        </div>
      </div>
    </Shell>
  );
}

function ScorePanel({ score }: { score: ScoreBreakdown }) {
  const { s, f, lang } = useT();
  const pts = (n: number) => f(s.result.points, { n: n.toLocaleString() });
  return (
    <section className="score">
      <div className="score-total">
        <span className="muted">{s.result.team}</span>
        <b>{score.total.toLocaleString()}</b>
      </div>
      <div className="score-lines">
        <span>
          {s.result.tasksPts}: {pts(score.tasks)}
        </span>
        <span>
          {s.result.accusationPts}: {pts(score.accusation)}
        </span>
        {!!score.form && (
          <span data-form-points>
            {FORM[lang].points}: {pts(score.form)}
          </span>
        )}
        <span>
          {s.result.timePts}: {pts(score.time)}
        </span>
        <span>{f(s.result.multiplier, { x: score.multiplier })}</span>
      </div>
      <h3>{s.result.byRole}</h3>
      <table className="score-table">
        <tbody>
          {[...score.roles]
            .sort((a, b) => b.points - a.points)
            .map((r) => (
              <tr key={r.role}>
                <td>
                  <RoleIcon role={r.role} /> {s.roles[r.role]}
                  <div className="muted small">{r.players.join(', ')}</div>
                </td>
                <td className="num">
                  {r.tasks}/{r.total}
                </td>
                <td className="num">
                  {r.mistakes > 0 && <span title={s.result.mistakes}>✘{r.mistakes} </span>}
                  {r.hints > 0 && <span title={s.result.hints}>💡{r.hints}</span>}
                </td>
                <td className="num">
                  <b>{r.points}</b>
                </td>
              </tr>
            ))}
        </tbody>
      </table>
      {score.awards.length > 0 && (
        <>
          <h3>{s.result.awards}</h3>
          <ul className="awards">
            {score.awards.map((a, i) => (
              <li key={i}>
                <span className="award-ico">{{ mvp: '🥇', flawless: '💎', sharp: '🦅', speed: '⚡', closer: '🎯' }[a.id]}</span>
                <span>
                  <b>{s.result.award[a.id][0]}</b>
                  {a.role && <> · {s.roles[a.role]}</>}
                  <span className="muted small"> — {s.result.award[a.id][1]}</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/** Guarda la chapa y la partida en este dispositivo (una sola vez por sala). Los casos nuevos ya no se crean solos:
 *  se piden al generador, con el nivel y la duración que se quieran. */
export function useRewards(state: RoomState, c: Case, withBadge: boolean) {
  const { profile } = useLocal();
  useEffect(() => {
    if (state.phase !== 'ended' || !state.result) return;
    // Expediente: la partida cuenta, resuelta o no.
    const rec = withBadge ? recordFrom(state, c, profile.playerId) : null;
    if (rec) local.addRecord(rec);
    // Informe final (fase 42): se guarda en este dispositivo para verlo luego desde el archivo de casos.
    if (withBadge) saveReport(state);
    if (!state.result.solved) return;
    const me = state.players.find((p) => p.id === profile.playerId);
    if (withBadge && me) {
      local.addBadge({
        room: state.code,
        caseRef: state.caseRef,
        difficulty: c.difficulty,
        minutes: c.minutes,
        stars: state.result.stars,
        timeMs: state.result.timeMs,
        hints: state.result.hints,
        mistakes: state.result.mistakes,
        roles: me.roles,
        team: state.players.map((p) => p.name),
        looks: state.players.map(avatarOfPlayer),
        solvedAt: state.endedAt ?? Date.now(),
        score: state.result.score?.total,
      });
    }
  }, [state.phase, state.result?.solved]);
}

export function Result({ state, c, tv }: { state: RoomState; c: Case; tv?: boolean }) {
  const { s, f, lang } = useT();
  const r = state.result!;
  useRewards(state, c, !tv);
  const culprit = c.suspects.find((x) => x.id === c.solution.suspectId)!;
  const last = state.accusations[state.accusations.length - 1];
  const label = (list: { id: string; label: string }[], id?: string) => list.find((x) => x.id === id)?.label ?? '—';
  const campaign = c.campaign;
  const nextChId = campaign ? nextChapter(c.id) : null;
  const nextCh = nextChId ? cardCase({ id: nextChId }, lang) : undefined;

  const body = (
      <div className={`result ${r.solved ? 'win' : 'lose'}`}>
        <Tape text={r.solved ? s.result.solved.toUpperCase() : s.result.failed.toUpperCase()} tilt={-3} />
        <div className="result-head">
          <Stamp color={r.solved ? 'green' : 'red'}>{r.solved ? s.result.solved : s.result.failed}</Stamp>
          {r.solved && (
            <div className="result-badge">
              <Chapa level={c.difficulty} emoji={c.emoji} title={c.title} stars={r.stars} serial={state.code} size={tv ? 220 : 180} shine />
              {!tv && <p className="good">{s.result.badge}</p>}
              {!tv && <StationNews c={c} room={state.code} />}
            </div>
          )}
        </div>

        <dl className="stats">
          <div>
            <dt>{s.result.time}</dt>
            <dd>{formatDuration(r.timeMs)}</dd>
          </div>
          <div>
            <dt>{s.result.attempts}</dt>
            <dd>{r.attempts}</dd>
          </div>
          <div>
            <dt>{s.result.hints}</dt>
            <dd>{r.hints}</dd>
          </div>
          <div>
            <dt>{s.result.mistakes}</dt>
            <dd>{r.mistakes}</dd>
          </div>
        </dl>

        {last && (
          <ul className="verdict">
            <li className={r.culpritOk ? 'ok' : 'ko'}>
              {r.culpritOk ? '✔' : '✘'} {s.result.culprit}: {c.suspects.find((x) => x.id === last.suspectId)?.name}
            </li>
            <li className={r.methodOk ? 'ok' : 'ko'}>
              {r.methodOk ? '✔' : '✘'} {s.result.method}: {label(c.methods, last.methodId)}
            </li>
            <li className={r.motiveOk ? 'ok' : 'ko'}>
              {r.motiveOk ? '✔' : '✘'} {s.result.motive}: {label(c.motives, last.motiveId)}
            </li>
          </ul>
        )}

        {r.score && <ScorePanel score={r.score} />}

        <FormReview c={c} state={state} />

        <ReportView c={c} input={state} />

        <ReconCard c={c} />

        <div className="paper story">
          <Letterhead c={c} />
          <h3>{s.result.story}</h3>
          {!tv && <ListenButton text={resultSpeech(c, r.solved, s)} spec={NARRATOR} style={VOICE_STYLE.verdict} />}
          <div className="story-culprit">
            <Mugshot person={culprit} label={culprit.name} size={72} booking={state.result?.solved} />
            <div>
              <b>{culprit.name}</b>
              <div className="muted small">
                {label(c.methods, c.solution.methodId)} · {label(c.motives, c.solution.motiveId)}
              </div>
            </div>
          </div>
          {c.solution.story.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          {r.solved && (
            <div className="story-sign">
              <SignOff c={c} />
            </div>
          )}
        </div>

        {campaign && r.solved && (
          <div className="campaign-result" data-campaign-result>
            <div className="campaign-kicker">
              {campaignOf(c.id)?.emoji} {campaignText(s, campaign.id).newClue}
            </div>
            <p className="paper">{c.campaign!.dossier}</p>
            {nextCh ? (
              <div className="folder new-case">
                <div className="folder-tab">📕 {f(s.campaign.chapter, { n: c.campaign!.chapter + 1 })}</div>
                <div className="folder-body">
                  <CoverPrint id={nextChId!} c={nextCh} />
                  <div className="folder-main">
                    <div className="folder-title">{nextCh.title}</div>
                    <div className="folder-sub">{nextCh.tagline}</div>
                  </div>
                </div>
              </div>
            ) : (
              <p className="good">🏅 {campaignText(s, campaign.id).done}</p>
            )}
          </div>
        )}

        {!tv && (
          <div className="result-actions">
            {nextChId && r.solved && (
              <button className="btn btn-primary btn-block" data-act="next-chapter" onClick={() => navigate(`/?tab=campaigns&open=${nextChId}`)}>
                📕 {s.campaign.next}
              </button>
            )}
            {r.solved && (
              <button className={`btn ${nextChId ? 'btn-ghost' : 'btn-primary'} btn-block`} data-act="gen-another" onClick={() => navigate(c.express ? '/?express=1' : `/?gen=${c.difficulty}`)}>
                {c.express ? `⚡ ${EXPRESS[lang].again}` : `🎲 ${s.result.genAnother}`}
              </button>
            )}
            <PosterButton c={c} state={state} />
            {r.solved && (
              <button className="btn btn-ghost btn-block" onClick={() => navigate('/?tab=achievements')}>
                🎖️ {s.result.achievements}
              </button>
            )}
            <button className="btn btn-link" onClick={() => navigate('/')}>
              {s.result.home}
            </button>
          </div>
        )}
      </div>
  );
  return tv ? body : <Shell>{body}</Shell>;
}
