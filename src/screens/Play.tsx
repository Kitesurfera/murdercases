import { WarrantCard, useWarrantNews } from '../ui/Warrant';
import { useEffect, useMemo, useRef, useState } from 'react';
import { tasksInPlay } from '../game/call';
import { CALL_UI } from '../i18n/call';
import { CallBanner, CallRing } from '../ui/Call';
import { accusationsLeft, boardClues, findTask, privateCluesFor, refutedClues, rolesOf, taskStatus, timelineClues, timelineUnlocked } from '../game/engine';
import { formatClock } from '../game/gen';
import { tvPresent } from '../game/cast';
import { foundTwists, type FoundTwist } from '../game/twists';
import { TWIST_TEXT, callLine } from '../game/twistText';
import { TwistCard } from '../ui/TwistCard';
import { Freed } from '../ui/Freed';
import { clueHeadline, glueUnits } from '../game/headline';
import { ROLE_IDS, type Case, type Clue, type RoleId, type RoomState } from '../game/types';
import { formatDuration, useT } from '../i18n';
import { THEORY } from '../i18n/theory';
import { TheoryCard } from './Theory';
import { useDraft } from '../lib/draft';
import type { Strings } from '../i18n/strings';
import type { useRoom } from '../lib/api';
import { useLocal } from '../lib/storage';
import { Mugshot, PLAYER_COLORS, RoleIcon } from '../ui/Art';
import { AvatarChip } from '../ui/AvatarChip';
import { Sheet, SheetExtra, askConfirm, buzz, feedback, toast } from '../ui/Kit';
import { PhotoWall, photoSets } from '../ui/Polaroid';
import { setAudioPrefs, sfx, useAudioPrefs } from '../lib/sfx';
import { musicHere } from '../lib/music';
import { TaskSheet } from './TaskView';
import { FaultButton } from '../ui/Fault';
import { faultContext } from '../lib/faults';
import { LiveBanner } from '../ui/Cast';
import { VoteBanner, VotePanel } from '../ui/Vote';
import { DuoBanner } from '../ui/Duo';
import { FormCard, formAnswer } from '../ui/CaseForm';
import { formNeeds, formOf } from '../game/form';
import { FORM } from '../i18n/form';
import { radioLine } from '../lib/radioLine';
import { ListenButton } from '../ui/Listen';
import { Letterhead, SignOff } from '../ui/Official';
import { NARRATOR, briefingSpeech } from '../lib/narration';
import { coachStep } from '../game/coach';
import { guideStep } from '../game/tutorial';
import { CoachTour, useAfterCoach, useCoached, useTour } from '../ui/Coach';
import { GuideCard, TutTip, guideTarget, useSharedClues } from '../ui/Guide';
import {
  CallButton,
  InboxBanner,
  LookBanner,
  LookButton,
  PassButton,
  PresenceNotice,
  ReceivedClues,
  TeamRadio,
  WalkieButton,
  useLook,
  radioSeen,
  radioUnread,
  useMentionAlerts,
  useNeeds,
  useVoiceAutoplay,
} from '../ui/Remote';
import { isOnline } from '../game/remote';
import { isLocalCode } from '../lib/localRoom';
import { DiplomaChip } from '../ui/Diploma';

type Act = ReturnType<typeof useRoom>['act'];
type Tab = 'tasks' | 'board' | 'radio' | 'accuse';

/** En el móvil que pone la música (sin tele, el de quien abrió la sala), un botón para callarla o volver a ponerla. */
function MusicToggle({ state, now }: { state: RoomState; now: () => number }) {
  const { s } = useT();
  const { profile } = useLocal();
  const prefs = useAudioPrefs();
  if (!profile.sound || !musicHere(state, profile.playerId, now())) return null;
  return (
    <button
      className={`icon-btn music-btn ${prefs.music ? 'on' : ''}`}
      data-act="music"
      aria-pressed={prefs.music}
      aria-label={s.settings.music}
      title={s.settings.music}
      onClick={() => setAudioPrefs({ music: !prefs.music })}
    >
      {prefs.music ? '🎷' : '🔇'}
    </button>
  );
}

export function Play({ state, c, act, now }: { state: RoomState; c: Case; act: Act; now: () => number }) {
  const { s, f } = useT();
  const { profile } = useLocal();
  const myRoles = rolesOf(state, profile.playerId);
  // Pestaña, rol y tarea abierta sobreviven a recargar (ver lib/draft).
  const [tab, setTab] = useDraft<Tab>('tab', 'tasks');
  const [role, setRole] = useDraft<RoleId | null>('role', myRoles[0] ?? null);
  const [openTask, setOpenTask] = useDraft<string | null>('open', null);
  const [team, setTeam] = useState(false);
  const isInspector = myRoles.includes('inspector');
  const remote = !!state.remote;
  const me = profile.playerId;

  // A distancia: los mensajes de voz suenan solos y las menciones avisan.
  useVoiceAutoplay(state, me, remote && profile.sound);
  useMentionAlerts(state, me);
  // Radio sin leer: lo que ha llegado desde la última vez que se abrió.
  const [radioSince, setRadioSince] = useState(() => radioSeen(state.code));
  useEffect(() => {
    if (tab === 'radio') setRadioSince(Number.MAX_SAFE_INTEGER);
    else setRadioSince(radioSeen(state.code));
  }, [tab]);
  const unread = remote && tab !== 'radio' ? radioUnread(state, me, radioSince) : 0;
  // Al cambiar de casa a mitad de partida, todos se enteran.
  const wasRemote = useRef(remote);
  useEffect(() => {
    if (wasRemote.current !== remote) toast(remote ? `🌍 ${s.remote.switchedOn}` : `🛋️ ${s.remote.switchedOff}`, 'info');
    wasRemote.current = remote;
  }, [remote]);

  useEffect(() => {
    if (!role || !myRoles.includes(role)) setRole(myRoles[0] ?? null);
  }, [myRoles.join(',')]);

  // Avisos de pistas nuevas en el tablón encontradas por otros.
  const board = boardClues(c, state);
  const seen = useRef(board.length);
  const [unseenBoard, setUnseenBoard] = useState(0);
  // Los giros salen a pantalla completa en todos los móviles, también en el de quien lo ha encontrado.
  const twists = foundTwists(c, state);
  const seenTwists = useRef(new Set(twists.map((x) => x.clue)));
  const [twistQ, setTwistQ] = useState<FoundTwist[]>([]);
  const twist = twistQ[0];
  useEffect(() => {
    const fresh = twists.filter((x) => !seenTwists.current.has(x.clue));
    if (!fresh.length) return;
    fresh.forEach((x) => seenTwists.current.add(x.clue));
    setTwistQ((q) => [...q, ...fresh]);
  }, [twists.length]);
  useEffect(() => {
    if (!twist) return;
    // Con tele, el golpe de orquesta lo da ella. Sin tele y en la misma sala, solo el móvil de quien lo encontró.
    if (!tvPresent(state, now()) && (remote || twist.by === me)) sfx('twist');
    buzz([60, 90, 60, 420, 320]);
  }, [twist?.clue]);
  useEffect(() => {
    if (board.length > seen.current) {
      const fresh = board.slice(seen.current).filter((b) => b.by !== profile.playerId);
      if (fresh.length) {
        if (fresh.some((b) => !twists.some((x) => x.clue === b.clue.id))) {
          toast(`📌 ${s.play.newBoardClue}`, 'info');
          feedback('clue', [20, 30, 20]);
        }
        if (tab !== 'board') setUnseenBoard((n) => n + fresh.length);
      }
      seen.current = board.length;
    }
  }, [board.length]);
  useEffect(() => {
    if (tab === 'board') setUnseenBoard(0);
  }, [tab]);

  // La orden de registro: ya se puede pedir, o el juez ha contestado.
  useWarrantNews(c, state, () => tab !== 'board' && setUnseenBoard((n) => n + 1));

  // Acusación rechazada.
  const accCount = useRef(state.accusations.length);
  useEffect(() => {
    if (state.accusations.length > accCount.current) {
      const last = state.accusations[state.accusations.length - 1];
      if (!last.correct) {
        toast(s.accuse.rejected, 'bad');
        feedback('wrong', [200, 100, 200]);
      }
      accCount.current = state.accusations.length;
    }
  }, [state.accusations.length]);

  // Campañas adaptativas: aviso cuando el capítulo se ajusta en directo (se atascan o van sobrados).
  const shiftAt = useRef(state.live?.shift?.at);
  useEffect(() => {
    const sh = state.live?.shift;
    if (sh && sh.at !== shiftAt.current) {
      toast(`⇅ ${sh.dir === 1 ? s.level.tightToast : s.level.easeToast}`, sh.dir === 1 ? 'good' : 'info');
      feedback('clue', [20, 40, 20]);
    }
    shiftAt.current = sh?.at;
  }, [state.live?.shift?.at]);

  // Tareas pendientes de mis roles (para contadores y avisos de desbloqueo).
  const openMine = c.tasks.filter((t) => myRoles.includes(t.role) && taskStatus(c, state, t) === 'open');
  const openIds = openMine.map((t) => t.id).join(',');
  const prevOpen = useRef<Set<string> | null>(null);
  useEffect(() => {
    const now = new Set(openMine.map((t) => t.id));
    if (prevOpen.current) {
      const fresh = openMine.filter((t) => !prevOpen.current!.has(t.id) && (t.requires ?? []).length > 0);
      if (fresh.length) {
        toast(`🔓 ${f(s.play.unlocked, { task: fresh.map((t) => t.title).join(', ') })}`, 'good');
        feedback('unlock', [30, 30, 30]);
      }
    }
    prevOpen.current = now;
  }, [openIds]);

  const briefKey = `mc:briefed:${state.code}`;
  const [briefing, setBriefing] = useState(() => {
    try {
      return !localStorage.getItem(briefKey);
    } catch {
      return false;
    }
  });
  const closeBriefing = () => {
    try {
      localStorage.setItem(briefKey, '1');
    } catch {
      /* sin almacenamiento */
    }
    setBriefing(false);
  };

  const solvedCount = Object.keys(state.solved).length;
  // La llamada anónima no cuenta hasta que suena.
  const total = tasksInPlay(c, state).length;
  const task = openTask ? findTask(c, openTask) ?? null : null;

  // Tutorial guiado: qué le toca ahora a este jugador.
  const [shared, markShared] = useSharedClues(state.code);
  // A distancia, una pista ya pasada por la app cuenta como dicha.
  const passed = (state.mail ?? []).filter((m) => m.kind === 'clue' && m.from === profile.playerId && m.clue).map((m) => m.clue!);
  const sharedAll = passed.length ? new Set([...shared, ...passed]) : shared;
  // En los demás casos, a quien juega por primera vez se le guía hasta estrenar cada uno de sus roles.
  const coached = useCoached(c) && myRoles.length > 0;
  const needs = useNeeds(state);
  const [after, setAfter] = useAfterCoach(state.code);
  const [tour, setTour] = useTour();
  const step = !myRoles.length
    ? null
    : c.tutorial
      ? guideStep(c, state, profile.playerId, sharedAll)
      : coached && after !== 'solo'
        ? coachStep(c, state, profile.playerId, { shared: sharedAll, needs, more: after === 'more' })
        : null;
  const tips = c.tutorial || coached;
  const touring = coached && tour && !briefing && !openTask && state.phase === 'playing';
  useEffect(() => {
    if (touring) setTab('tasks');
  }, [touring]);

  // Por si alguien avisa de un fallo: en qué punto de la partida estaba (sin nombres ni código).
  useEffect(
    () =>
      faultContext(
        {
          caseId: state.caseRef.gen || state.caseRef.lvl ? JSON.stringify(state.caseRef) : state.caseRef.id,
          tab,
          role: role ?? undefined,
          solved: Object.keys(state.solved),
          minute: (now() - (state.startedAt ?? now())) / 60_000,
          players: state.players.length,
          remote,
          tv: tvPresent(state, now()),
        },
        state.players.map((p) => p.name),
      ),
    [state.rev, tab, role],
  );

  const walkie = remote ? <WalkieButton act={act} toName={s.remote.toAll} /> : null;

  return (
    <SheetExtra.Provider value={walkie}>
    <div className={`app play ${remote ? 'remote' : ''}`}>
      <header className="play-head">
        <div className="play-title">
          <span>{c.emoji}</span>
          <b>{c.title}</b>
        </div>
        <Timer start={state.startedAt!} minutes={c.minutes} now={now} />
        {remote && <CallButton state={state} act={act} />}
        {walkie}
        <MusicToggle state={state} now={now} />
        <button className="icon-btn" data-act="team" onClick={() => setTeam(true)} aria-label={s.play.team}>
          👥
        </button>
      </header>
      <div className="play-sub">
        <span>{f(s.play.progress, { n: solvedCount, m: total })}</span>
        <div className="progress thin">
          <i style={{ width: `${(solvedCount / total) * 100}%` }} />
        </div>
        {myRoles.length > 1 && tab === 'tasks' && (
          <div className="role-chips">
            {myRoles.map((r) => (
              <button key={r} className={`chip ${role === r ? 'active' : ''}`} onClick={() => setRole(r)}>
                <RoleIcon role={r} /> {s.roles[r]}
                {openMine.some((t) => t.role === r) && <i className="chip-count">{openMine.filter((t) => t.role === r).length}</i>}
              </button>
            ))}
          </div>
        )}
      </div>

      {twist && state.phase === 'playing' && <TwistCard key={twist.clue} c={c} state={state} tw={twist} tv={tvPresent(state, now())} onClose={() => setTwistQ((q) => q.slice(1))} />}

      {/* Avisos a distancia: pegados bajo la cabecera, se ven aunque se haya bajado por la lista o la radio. */}
      {remote && (
        <div className="remote-banners">
          <PresenceNotice state={state} act={act} now={now} />
          <LookBanner c={c} state={state} act={act} now={now} onSee={() => setTab('board')} />
          <InboxBanner
            c={c}
            state={state}
            act={act}
            onOpenTask={(t) => {
              setRole(t.role);
              setOpenTask(t.id);
              setTab('tasks');
            }}
          />
        </div>
      )}
      <LiveBanner c={c} state={state} act={act} now={now} />
      <VoteBanner c={c} state={state} act={act} now={now} />
      <DuoBanner c={c} state={state} />
      <CallBanner c={c} state={state} />
      <main className="page play-page">
        {tab === 'tasks' && step && (
          <GuideCard
            c={c}
            state={state}
            me={profile.playerId}
            step={step}
            onShared={markShared}
            onTask={(t) => {
              setRole(t.role);
              setOpenTask(t.id);
            }}
            onTab={setTab}
            paused={!!openTask}
            act={remote ? act : undefined}
            coach={c.tutorial ? undefined : { more: after === 'more', onTour: () => setTour(true), onAfter: setAfter }}
          />
        )}
        {tab === 'tasks' && (role ? <TasksView c={c} state={state} act={act} role={role} onOpen={setOpenTask} target={guideTarget(step)} tips={tips} /> : <p className="notice">{s.play.noRoles}</p>)}
        {tab === 'board' && tips && (
          <TutTip code={state.code} id="board">
            {s.tut.tipBoard}
          </TutTip>
        )}
        {tab === 'board' && <BoardView c={c} state={state} act={act} now={now} />}
        {tab === 'radio' && (remote ? <TeamRadio c={c} state={state} act={act} logLine={(e) => radioLine(e, c, state, s)} /> : <RadioView c={c} state={state} s={s} />)}
        {tab === 'accuse' && tips && (
          <TutTip code={state.code} id="accuse">
            {s.tut.tipAccuse}
          </TutTip>
        )}
        {tab === 'accuse' && <AccuseView c={c} state={state} act={act} isInspector={isInspector} onTask={(id) => (setTab('tasks'), setRole(findTask(c, id)!.role), setOpenTask(id))} />}
      </main>

      <nav className="tabbar">
        {(['tasks', 'board', 'radio', 'accuse'] as Tab[]).map((t) => (
          <button key={t} data-tab={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
            <span className="tab-ico">{t === 'tasks' ? '🗒️' : t === 'board' ? '📌' : t === 'radio' ? '📻' : '⚖️'}</span>
            <span>{s.play[t]}</span>
            {t === 'board' && unseenBoard > 0 && <i className="dot-badge">{unseenBoard}</i>}
            {t === 'radio' && unread > 0 && (
              <i className="dot-badge" data-unread={unread}>
                {unread}
              </i>
            )}
            {t === 'tasks' && openMine.length > 0 && <i className="dot-badge calm">{openMine.length}</i>}
          </button>
        ))}
      </nav>

      <TaskSheet task={task} c={c} state={state} act={act} now={now} onClose={() => setOpenTask(null)} onOpen={setOpenTask} />
      <CallRing
        c={c}
        state={state}
        act={act}
        hold={briefing || !!twist}
        busy={!!openTask || team}
        onOpen={(t) => {
          setTeam(false);
          setRole(t.role);
          setTab('tasks');
          setOpenTask(t.id);
        }}
      />
      {briefing && <Briefing c={c} roles={myRoles} onClose={closeBriefing} />}
      {touring && tab === 'tasks' && <CoachTour name={profile.name} roles={myRoles} onClose={() => setTour(false)} />}
      <TeamSheet open={team} onClose={() => setTeam(false)} state={state} act={act} now={now} />
    </div>
    </SheetExtra.Provider>
  );
}

/** El mismo corte que en styles.css para el móvil tumbado. */
const LANDSCAPE_PHONE = '(orientation: landscape) and (max-height: 500px)';
function useMedia(query: string) {
  const [on, setOn] = useState(() => typeof matchMedia === 'function' && matchMedia(query).matches);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const m = matchMedia(query);
    const f = () => setOn(m.matches);
    m.addEventListener?.('change', f);
    return () => m.removeEventListener?.('change', f);
  }, [query]);
  return on;
}

function Timer({ start, minutes, now }: { start: number; minutes: number; now: () => number }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const elapsed = now() - start;
  const over = elapsed > minutes * 60_000;
  return <div className={`timer ${over ? 'over' : ''}`}>⏱ {formatDuration(elapsed)}</div>;
}

function TasksView({ c, state, act, role, onOpen, target, tips }: { c: Case; state: RoomState; act: Act; role: RoleId; onOpen: (id: string) => void; target?: string | null; tips?: boolean }) {
  const { s, f, lang } = useT();
  const tasks = tasksInPlay(c, state).filter((t) => t.role === role);
  const priv = privateCluesFor(c, state, [role]);
  const owner = (r: RoleId) => state.players.find((p) => p.roles.includes(r));
  const landscape = useMedia(LANDSCAPE_PHONE);
  const meId = useLocal().profile.playerId;
  return (
    <div className="tasks-view">
      <details className="brief">
        <summary>📁 {s.play.briefing}</summary>
        <div className="paper">
          {c.intro.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      </details>
      {/* La misión se pliega sola en cuanto el rol resuelve su primera tarea (y siempre con el móvil tumbado): deja sitio a la lista. */}
      <details className="mission" open={!landscape && !tasks.some((t) => state.solved[t.id])} key={role}>
        <summary className="mission-head">
          <RoleIcon role={role} /> <b>{s.roles[role]}</b>
          <span className="mission-more muted small">{s.play.mission}</span>
        </summary>
        <p>{c.roleBriefs[role]}</p>
      </details>

      {(() => {
        const rank = { open: 0, locked: 1, solved: 2 } as const;
        const sorted = [...tasks].sort((a, b) => rank[taskStatus(c, state, a)] - rank[taskStatus(c, state, b)]);
        const active = sorted.filter((t) => taskStatus(c, state, t) !== 'solved');
        const done = sorted.filter((t) => taskStatus(c, state, t) === 'solved');
        const card = (t: (typeof tasks)[number]) => {
          const st = taskStatus(c, state, t);
          // Lo que falta para abrirla: una fila por tarea, con el rol y quién la lleva (en su color).
          const needs = st === 'locked' ? (t.requires ?? []).filter((r) => !state.solved[r]).map((r) => findTask(c, r)!) : [];
          return (
            <li key={t.id}>
              <button className={`task-card ${st}${t.kind === 'call' && st === 'open' && !state.pickup ? ' ringing' : ''}${t.id === target ? ' guide-target' : ''}`} data-task={t.id} disabled={st === 'locked'} onClick={() => onOpen(t.id)}>
                <span className="task-ico">{st === 'locked' ? '🔒' : t.icon}</span>
                <span className="task-main">
                  <b>{t.title}</b>
                </span>
                <span className={`status status-${st}`}>{st === 'solved' ? '✔' : st === 'open' ? (t.kind === 'call' && !state.pickup ? CALL_UI[lang].rings : s.play.pending) : s.play.locked}</span>
                {needs.length > 0 && (
                  <span className="task-needs">
                    <span className="task-needs-h">⏳ {s.play.needs}</span>
                    {needs.map((req) => {
                      const o = owner(req.role);
                      return (
                        <span key={req.id} className="task-need" data-need={req.id} style={o ? ({ ['--pc' as any]: PLAYER_COLORS[o.color] } as any) : undefined}>
                          <RoleIcon role={req.role} />
                          <span className="tn-title">{req.title}</span>
                          <span className="tn-who">{!o ? s.roles[req.role] : o.id === meId ? s.notes.you : o.name}</span>
                        </span>
                      );
                    })}
                  </span>
                )}
              </button>
            </li>
          );
        };
        return (
          <>
            {tips && active.some((t) => taskStatus(c, state, t) === 'locked') && (
              <TutTip code={state.code} id="locked">
                {s.tut.tipLocked}
              </TutTip>
            )}
            <ul className="task-list">{active.map(card)}</ul>
            {done.length > 0 && (
              <details className="done-tasks" open={active.length === 0}>
                <summary>✔ {f(s.play.solvedSection, { n: done.length })}</summary>
                <ul className="task-list">{done.map(card)}</ul>
              </details>
            )}
          </>
        );
      })()}

      <section className="private">
        <h3>🔒 {s.play.private}</h3>
        {priv.length === 0 ? (
          <p className="muted small">{s.play.noPrivate}</p>
        ) : (
          <>
            <p className="muted small">{state.remote ? s.remote.privateHint : s.play.privateHint}</p>
            {priv.map(({ clue }) => (
              <div key={clue.id} className="clue-card private" data-private={clue.id}>
                <span className="clue-ico">🔒</span>
                <span className="clue-main">{clue.text}</span>
                {state.remote && state.phase === 'playing' && <PassButton c={c} state={state} act={act} clueId={clue.id} />}
              </div>
            ))}
          </>
        )}
      </section>
      {state.remote && <ReceivedClues c={c} state={state} act={act} />}
    </div>
  );
}

/** Informe inicial: el caso a máquina de escribir y la misión de cada rol del jugador. */
function Briefing({ c, roles, onClose }: { c: Case; roles: RoleId[]; onClose: () => void }) {
  const { s, f } = useT();
  const full = c.intro.join('\n\n');
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n >= full.length) return;
    const t = setTimeout(() => {
      setN((x) => Math.min(full.length, x + 2));
      if (n % 9 === 0) sfx('type');
    }, 22);
    return () => clearTimeout(t);
  }, [n, full.length]);
  const done = n >= full.length;
  return (
    <div className="briefing" role="dialog" aria-modal aria-label={s.play.briefingTitle}>
      <div className="briefing-card paper">
        <Letterhead c={c} />
        <div className="briefing-stamp">{s.official.reserved}</div>
        <div className="briefing-head">
          <span className="big-emoji">{c.emoji}</span>
          <div>
            <div className="muted small">{s.play.briefingTitle}</div>
            <h2>{c.title}</h2>
            {c.adapt && (
              <div className="level-chip" data-level={c.adapt.level}>
                ⇅ {f(s.level.adapted, { lvl: s.diff[c.adapt.level], w: s.diff[c.adapt.written] })}
              </div>
            )}
          </div>
        </div>
        <div className="briefing-listen">
          <ListenButton text={[...briefingSpeech(c, s), ...roles.map((r) => `${s.roles[r]}. ${c.roleBriefs[r]}`)]} spec={NARRATOR} />
        </div>
        {/* El texto completo, invisible, reserva el alto: la tarjeta no da saltos mientras se teclea. */}
        <div className="briefing-text" onClick={() => setN(full.length)}>
          <span className="sr-only">{full}</span>
          <span className="ghost" aria-hidden>
            {full}
          </span>
          <span className="typed" aria-hidden>
            {full.slice(0, n)}
            {!done && <span className="caret">▍</span>}
          </span>
        </div>
        <p className="muted small" style={{ visibility: done ? 'hidden' : 'visible' }}>
          {s.play.briefingSkip}
        </p>
        <div className={`briefing-sign ${done ? 'shown' : ''}`} aria-hidden={!done}>
          <SignOff c={c} />
        </div>
        {done && roles.length > 0 && (
          <div className="briefing-roles shown">
            {roles.map((r) => (
              <div key={r} className="briefing-role">
                <b>
                  <RoleIcon role={r} /> {s.roles[r]}
                </b>
                <p>{c.roleBriefs[r]}</p>
              </div>
            ))}
          </div>
        )}
        <div className="briefing-go">
          <button className="btn btn-primary btn-block" data-act="briefing-ok" onClick={onClose}>
            🔦 {s.play.briefingGo}
          </button>
        </div>
      </div>
    </div>
  );
}

export function SuspectRow({ c, state, act, big, now }: { c: Case; state: RoomState; act?: Act; big?: boolean; now?: () => number }) {
  const { s } = useT();
  const look = useLook(state, now);
  const lookable = !!act && !!state.remote && state.phase === 'playing';
  const cycle = (id: string) => {
    if (!act) return;
    const cur = state.marks[id];
    const next = cur === undefined ? 'suspect' : cur === 'suspect' ? 'cleared' : null;
    act({ type: 'mark', suspectId: id, mark: next });
  };
  return (
    <div className={`suspects ${big ? 'big' : ''}`}>
      <div className="suspect victim">
        <Mugshot person={c.victim} victim label={c.victim.name} size={big ? 110 : 76} />
        <b>{c.victim.name}</b>
        <span className="muted small">✝ {s.play.victim}</span>
      </div>
      {c.suspects.map((x) => {
        const m = state.marks[x.id];
        const card = (
          <button key={x.id} className={`suspect ${look?.suspect === x.id ? 'looked' : ''}`} data-suspect={x.id} onClick={() => cycle(x.id)} disabled={!act}>
            <Mugshot person={x} label={x.name} size={big ? 110 : 76} marked={m} />
            <b>{x.name}</b>
            <span className="muted small">{x.role}</span>
            <span className={`mark mark-${m ?? 'none'}`}>{m === 'cleared' ? s.play.cleared : m === 'suspect' ? s.play.suspect : s.play.unmarked}</span>
          </button>
        );
        // «Mirad esto» va al lado de la tarjeta (un botón no puede ir dentro de otro).
        return lookable ? (
          <div key={x.id} className="suspect-wrap">
            {card}
            <LookButton act={act!} suspectId={x.id} />
          </div>
        ) : (
          card
        );
      })}
    </div>
  );
}

/** La pista en el corcho del móvil: su titular en grande, como en la tele, y el texto entero debajo (si es largo, plegado). */
function NoteText({ clue, more }: { clue: Clue; more: string }) {
  const [open, setOpen] = useState(false);
  const text = clue.text;
  const head = clue.headline && text.length > 90 ? glueUnits(clueHeadline(clue)) : null;
  if (!head) return <p>{text}</p>;
  const long = text.length > 150;
  return (
    <>
      <h3 className="note-head">{head}</h3>
      <p className={long && !open ? 'clamp' : ''}>{text}</p>
      {long && !open && (
        <button className="note-more" onClick={() => setOpen(true)}>
          {more}
        </button>
      )}
    </>
  );
}

export function ClueBoard({ c, state, big, act, now }: { c: Case; state: RoomState; big?: boolean; act?: Act; now?: () => number }) {
  const { s, f, lang } = useT();
  const look = useLook(state, now);
  const lookable = !!act && !!state.remote && state.phase === 'playing';
  const clues = boardClues(c, state).slice().reverse();
  const player = (id: string) => state.players.find((p) => p.id === id);
  const [picking, setPicking] = useState<string | null>(null);
  const [show, setShow] = useDraft<string>('board-show', 'all');
  const twists = foundTwists(c, state);
  const refuted = refutedClues(c, state);
  const [replay, setReplay] = useState<FoundTwist | null>(null);
  if (!clues.length) return <p className="muted center">{s.play.emptyBoard}</p>;
  const pins = state.pins ?? {};
  // Con cuatro pistas o más, se puede ver solo lo de un sospechoso o lo que nadie ha relacionado aún.
  const loose = clues.filter((x) => !pins[x.clue.id]).length;
  const filters = clues.length >= 4 && loose < clues.length;
  const only = filters ? show : 'all';
  const shown = only === 'all' ? clues : clues.filter((x) => (only === 'loose' ? !pins[x.clue.id] : pins[x.clue.id] === only));
  return (
    <>
      {filters && (
        <div className="board-filter" role="group" data-board-filter>
          {(['all', 'loose'] as const).map((k) => (
            <button key={k} className={`bf-chip ${only === k ? 'active' : ''}`} data-show={k} aria-pressed={only === k} onClick={() => setShow(k)}>
              {k === 'all' ? s.play.boardAll : s.play.boardLoose} <b>{k === 'all' ? clues.length : loose}</b>
            </button>
          ))}
          {c.suspects.map((x) => {
            const n = clues.filter((k) => pins[k.clue.id] === x.id).length;
            return (
              <button key={x.id} className={`bf-chip face ${only === x.id ? 'active' : ''}`} data-show={x.id} aria-pressed={only === x.id} aria-label={`${x.name}: ${n}`} onClick={() => setShow(only === x.id ? 'all' : x.id)}>
                <Mugshot person={x} label={x.name} size={38} marked={state.marks[x.id]} />
                <b>{n}</b>
              </button>
            );
          })}
        </div>
      )}
      {!shown.length && <p className="muted center">{only === 'loose' ? s.play.boardNoLoose : f(s.play.boardNone, { name: c.suspects.find((x) => x.id === only)?.name ?? '' })}</p>}
      <div className={`cork ${big ? 'big' : ''}`} hidden={!shown.length}>
        {shown.map(({ clue, task, by, call }, i) => {
          const p = player(by);
          const tw = twists.find((x) => x.clue === clue.id);
          const pinned = pins[clue.id] ? c.suspects.find((x) => x.id === pins[clue.id]) : undefined;
          return (
            <div
              key={clue.id}
              className={`note ${look?.clue === clue.id ? 'looked' : ''}${tw ? ' twist' : ''}${refuted.has(clue.id) ? ' refuted' : ''}`}
              data-clue={clue.id}
              data-src={task.role}
              style={{ ['--rot' as any]: `${((i * 37) % 7) - 3}deg`, ['--pc' as any]: p ? PLAYER_COLORS[p.color] : '#999' }}
            >
              <i className="pin" />
              {lookable && <LookButton act={act!} clueId={clue.id} />}
              {tw && (
                <button className="note-twist" data-act="twist" onClick={() => setReplay(tw)}>
                  ⚡ {TWIST_TEXT[lang].title}
                </button>
              )}
              <NoteText clue={clue} more={s.play.noteMore} />
              {refuted.has(clue.id) && <b className="note-refuted">{TWIST_TEXT[lang].stamps.refuted}</b>}
              <div className="note-foot">
              <span className="note-by">
                {call ? (
                  callLine(c, call, TWIST_TEXT[lang])
                ) : (
                  <>
                    <RoleIcon role={task.role} /> {f(s.play.foundBy, { name: p?.name ?? '?', role: s.roles[task.role] })}
                  </>
                )}
              </span>
              {act && state.phase === 'playing' && (
                <button
                  className={`note-string ${pinned ? 'on' : ''}`}
                  data-act="pin"
                  aria-label={pinned ? f(s.play.pinnedTo, { name: pinned.name }) : s.play.pinTo}
                  onClick={() => setPicking(clue.id)}
                >
                  {pinned ? <Mugshot person={pinned} label="" size={26} /> : '🧵'} {pinned ? pinned.name.split(' ')[0] : s.play.pinShort}
                </button>
              )}
              </div>
            </div>
          );
        })}
      </div>
      {replay && <TwistCard c={c} state={state} tw={replay} tv={false} stay onClose={() => setReplay(null)} />}
      {act && (
        <Sheet open={!!picking} onClose={() => setPicking(null)} title={`🧵 ${s.play.pinTitle}`}>
          {picking && (
            <div className="pin-picker">
              <p className="paper pin-clue">{c.clues[picking]?.text}</p>
              <div className="pick-suspects">
                {c.suspects.map((x) => (
                  <button
                    key={x.id}
                    className={`suspect ${pins[picking] === x.id ? 'picked' : ''}`}
                    data-pin-suspect={x.id}
                    onClick={() => {
                      feedback('tap', 15);
                      act({ type: 'pin', clueId: picking, suspectId: x.id });
                      setPicking(null);
                    }}
                  >
                    <Mugshot person={x} label={x.name} size={64} marked={state.marks[x.id]} />
                    <b>{x.name}</b>
                  </button>
                ))}
              </div>
              {pins[picking] && (
                <button
                  className="btn btn-ghost btn-block"
                  data-act="unpin"
                  onClick={() => {
                    act({ type: 'pin', clueId: picking, suspectId: null });
                    setPicking(null);
                  }}
                >
                  ✂️ {s.play.unpin}
                </button>
              )}
            </div>
          )}
        </Sheet>
      )}
    </>
  );
}

/** En la cronología la hora ya va a la izquierda: se quita si la pista empieza por ella («21:40 · …», «21 h 40 · …»). */
const stripTime = (text: string) => text.replace(/^\d{1,2}(?::|h| h )\d{2}(?:\s?[–-]\s?\d{1,2}(?::|h| h )\d{2})?\s·\s/, '');

export function Timeline({ c, state, big }: { c: Case; state: RoomState; big?: boolean }) {
  const { s, lang } = useT();
  if (!timelineUnlocked(c, state)) return <p className="notice">🔒 {s.play.timelineLocked}</p>;
  const items = timelineClues(c, state);
  if (!items.length) return <p className="muted center">{s.play.timelineEmpty}</p>;
  return (
    <ol className={`timeline ${big ? 'big' : ''}`}>
      {items.map(({ clue, task }) => (
        <li key={clue.id} className={clue.tod ? 'tod' : ''}>
          <span className="tl-time">
            {formatClock(clue.time!, lang)}
            {clue.until !== undefined && <small>–{formatClock(clue.until, lang)}</small>}
          </span>
          <span className="tl-dot">{clue.tod ? '✝' : <RoleIcon role={task.role} />}</span>
          <span className="tl-text">
            {/* «Hora de la muerte.» delante, salvo si la pista ya empieza así. */}
            {clue.tod && !stripTime(clue.text).toLowerCase().startsWith(s.play.tod.toLowerCase()) && <b>{s.play.tod}. </b>}
            {stripTime(clue.text)}
          </span>
        </li>
      ))}
    </ol>
  );
}

function BoardView({ c, state, act, now }: { c: Case; state: RoomState; act: Act; now: () => number }) {
  const { s } = useT();
  const [view, setView] = useDraft<'notes' | 'timeline'>('board', 'notes');
  const unlocked = timelineUnlocked(c, state);
  return (
    <div className="board-view">
      <h2 className="section">{s.play.suspects}</h2>
      <SuspectRow c={c} state={state} act={act} now={now} />
      <WarrantCard c={c} state={state} act={act} />
      <div className="seg board-seg">
        <button className={view === 'notes' ? 'active' : ''} onClick={() => setView('notes')}>
          🧷 {s.play.notesTab}
        </button>
        <button className={view === 'timeline' ? 'active' : ''} onClick={() => setView('timeline')}>
          {unlocked ? '🕰️' : '🔒'} {s.play.timelineTab}
        </button>
      </div>
      {view === 'notes' ? <ClueBoard c={c} state={state} act={act} now={now} /> : <Timeline c={c} state={state} />}
      {view === 'notes' && photoSets(c, state).map((set) => <PhotoWall key={set.task.id} set={set} state={state} title={s.photo.board} />)}
    </div>
  );
}

export function RadioView({ c, state, s, limit }: { c: Case; state: RoomState; s: Strings; limit?: number }) {
  const start = state.startedAt ?? state.createdAt;
  const entries = state.log.filter((e) => e.at >= start).slice().reverse().slice(0, limit ?? 80);
  if (!entries.length) return <p className="muted center">{s.radio.empty}</p>;
  return (
    <ul className="radio">
      {entries.map((e, i) => (
        <li key={`${e.at}-${i}`} className={`radio-${e.kind}`}>
          <span className="t">{formatDuration(e.at - start)}</span>
          <span>{radioLine(e, c, state, s)}</span>
        </li>
      ))}
    </ul>
  );
}

function AccuseView({ c, state, act, isInspector, onTask }: { c: Case; state: RoomState; act: Act; isInspector: boolean; onTask: (id: string) => void }) {
  const { s, f, lang } = useT();
  const [myWho, setWho] = useDraft<string | null>('who', null);
  const [myHow, setHow] = useDraft<string | null>('how', null);
  // Lo que no se haya tocado aquí sale de lo que dice el informe.
  const who = myWho ?? formAnswer(state, 'who');
  const picked = myHow ?? formAnswer(state, 'how');
  // Si la recreación encaja con las pruebas, el cómo ya está demostrado.
  const proven = !!state.theory?.ok;
  const how = proven ? c.solution.methodId : picked;
  const [myWhy, setWhy] = useDraft<string | null>('why', null);
  const why = myWhy ?? formAnswer(state, 'why');
  const fromForm = !!formAnswer(state, 'who') && !myWho && !myHow && !myWhy;
  const pending = !!formOf(c) && !formNeeds(c, state).length && !state.form?.reads;
  const [busy, setBusy] = useState(false);
  const left = accusationsLeft(state);
  const failed = state.accusations.filter((a) => !a.correct);

  const submit = async () => {
    if (!who || !how || !why) return toast(s.accuse.incomplete, 'bad');
    if (!(await askConfirm(`${pending ? `${FORM[lang].noReport} ` : ''}${s.accuse.confirm}`, { danger: true, ok: s.accuse.submit }))) return;
    setBusy(true);
    const r = await act({ type: 'accuse', suspectId: who, methodId: how, motiveId: why });
    setBusy(false);
    if (!r.ok) toast(s.errors[r.error ?? 'generic'] ?? s.errors.generic, 'bad');
  };

  return (
    <div className="accuse">
      <h2 className="section">⚖️ {s.accuse.title}</h2>
      {failed.length > 0 && <Freed c={c} state={state} suspect={failed[failed.length - 1].suspectId} />}
      {!isInspector && <p className="notice">{s.accuse.onlyInspector}</p>}
      <TheoryCard c={c} state={state} act={act} onTask={onTask} />
      <VotePanel c={c} state={state} act={act} isInspector={isInspector} onUse={setWho} />
      <FormCard c={c} state={state} act={act} />
      <p className="muted small">{f(s.accuse.left, { n: left })}</p>

      {fromForm && <p className="notice" data-from-form>📋 {FORM[lang].used}</p>}
      <h3>{s.accuse.who}</h3>
      <div className="pick-suspects">
        {c.suspects.map((x) => (
          <button key={x.id} className={`suspect ${who === x.id ? 'picked' : ''}`} disabled={!isInspector} onClick={() => setWho(x.id)}>
            <Mugshot person={x} label={x.name} size={70} marked={state.marks[x.id]} />
            <b>{x.name}</b>
          </button>
        ))}
      </div>
      <h3>{s.accuse.how}</h3>
      {proven && <p className="notice good" data-proven>🎬 {THEORY[lang].howProven}</p>}
      <div className="options">
        {c.methods.map((m) => (
          <button key={m.id} className={`option ${how === m.id ? 'picked' : ''}`} disabled={!isInspector || proven} onClick={() => setHow(m.id)}>
            {m.label}
          </button>
        ))}
      </div>
      <h3>{s.accuse.why}</h3>
      <div className="options">
        {c.motives.map((m) => (
          <button key={m.id} className={`option ${why === m.id ? 'picked' : ''}`} disabled={!isInspector} onClick={() => setWhy(m.id)}>
            {m.label}
          </button>
        ))}
      </div>
      {isInspector && (
        <button className="btn btn-danger btn-block btn-big" disabled={busy || !who || !how || !why} onClick={submit}>
          ⚖️ {s.accuse.submit}
        </button>
      )}
    </div>
  );
}

function TeamSheet({ open, onClose, state, act, now }: { open: boolean; onClose: () => void; state: RoomState; act: Act; now: () => number }) {
  const { s, f } = useT();
  const { profile } = useLocal();
  const t = now();
  const owner = useMemo(() => (r: RoleId) => state.players.find((p) => p.roles.includes(r)), [state.players]);
  return (
    <Sheet open={open} onClose={onClose} title={`👥 ${s.play.team}`}>
      <ul className="players">
        {state.players.map((p) => (
          <li key={p.id} style={{ ['--pc' as any]: PLAYER_COLORS[p.color] }} data-player={p.id}>
            <AvatarChip p={p} />
            <b>{p.name}</b>
            <DiplomaChip ids={p.dipl} />
            {state.remote && p.id !== profile.playerId && (
              <span className={`rc-dot ${isOnline(p, t) ? 'on' : ''}`} title={isOnline(p, t) ? s.remote.online : s.remote.offline} aria-label={isOnline(p, t) ? s.remote.online : s.remote.offline} />
            )}
            {p.id === profile.playerId && <em> ({s.lobby.you})</em>}
            <span className="muted small">· {f(s.play.tasksDone, { n: Object.values(state.solved).filter((x) => x.by === p.id).length })}</span>
            <span className="player-roles">
              {p.roles.map((r) => (
                <RoleIcon key={r} role={r} />
              ))}
            </span>
          </li>
        ))}
      </ul>
      <div className="role-grid compact">
        {ROLE_IDS.map((r) => {
          const o = owner(r);
          const mine = o?.id === profile.playerId;
          return (
            <div key={r} className={`role-card ${mine ? 'mine' : 'taken'}`} style={o ? ({ ['--pc' as any]: PLAYER_COLORS[o.color] } as any) : undefined}>
              <RoleIcon role={r} />
              <b>{s.roles[r]}</b>
              <span className="owner">{o ? f(s.play.roleOf, { name: o.name }) : s.lobby.free}</span>
              {!mine && (
                <button className="btn btn-ghost btn-sm" onClick={() => act({ type: 'role', role: r, take: true })}>
                  {s.play.takeRole}
                </button>
              )}
            </div>
          );
        })}
      </div>
      {/* Si alguien se va a su casa a mitad de partida, se pasa a «a distancia» y se sigue jugando. */}
      {!isLocalCode(state.code) && (
      <section className={`lobby-option remote-toggle ${state.remote ? 'on' : ''}`}>
        <button
          role="switch"
          aria-checked={!!state.remote}
          className="option-switch"
          data-act="remote-toggle"
          onClick={async () => {
            const r = await act({ type: 'options', remote: !state.remote });
            if (!r.ok) toast(s.errors[r.error ?? 'generic'] ?? s.errors.generic, 'bad');
          }}
        >
          <span className="sw" aria-hidden>
            <i />
          </span>
          <span className="option-text">
            <b>🌍 {s.remote.switchOn}</b>
            <span className="muted small">{s.remote.switchOnHint}</span>
          </span>
        </button>
      </section>
      )}
      <FaultButton />
    </Sheet>
  );
}
