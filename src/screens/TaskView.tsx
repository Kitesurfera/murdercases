import { Suspense, lazy, useEffect, useId, useMemo, useRef, useState } from 'react';
import { boardClues, hintLevel, hintSteps, solutionText, taskStatus } from '../game/engine';
import { ASSIST_COST, hintPrice } from '../game/score';
import { canAssist } from '../game/adapt';
import type { Case, ChoiceTask, CodeTask, ConfrontTask, DioramaTask, MatchTask, OrderTask, RoomState, SearchTask, Task } from '../game/types';
import { DraftScope, useDraft } from '../lib/draft';
import { SceneCase, sceneInfo } from '../ar/era';
import { WALK } from '../i18n/walk';
import { useT } from '../i18n';
import type { useRoom } from '../lib/api';
import { useLocal } from '../lib/storage';
import { Mugshot } from '../ui/Art';
import { confrontFace } from '../ui/faceMotion';
import { DocView } from '../ui/Doc';
import { Sheet, askConfirm, feedback, toast } from '../ui/Kit';
import { BodyExam, CipherWheel, FramesViewer, Interview, PrintsCompare } from './Minigames';
import { BloodExam } from './BloodTask';
import { GunshotExam, TrajectoryExam } from './BallisticsTask';
import { DeathTimeExam } from './DeathTimeTask';
import { InsectsExam } from './InsectsTask';
import { ToxExam } from './ToxTask';
import { ShoeExam } from './ShoeTask';
import { DnaLab } from './DnaTask';
import { FibreLab } from './FibresTask';
import { MicroLab } from './MicroscopeTask';
import { ToolLab } from './ToolmarkTask';
import { AntennaMap } from './AntennaTask';
import { EnfLab } from './EnfTask';
import { CompositeKit } from './CompositeTask';
import { PhotoExam } from './PhotoTask';
import { ExifExam, PatternExam, RecoverExam } from './DigitalTask';
import { PrintDotsExam, SignatureExam, TypewriterExam, UvExam } from './DocumentTask';
import { ListenButton } from '../ui/Listen';
import { CastScope, useCast } from '../ui/Cast';
import { speak, stopSpeaking, VOICE_STYLE } from '../lib/voice';
import { ArLens } from '../ar/ArLens';
import { Loading } from '../ui/Kit';
import { TutTip } from '../ui/Guide';
import { HowTo, useCoached } from '../ui/Coach';
import { LockHelp } from '../ui/Remote';
const DioramaView = lazy(() => import('../ar/DioramaView'));
const CardScanner = lazy(() => import('../ar/CardScanner'));
const DoorView = lazy(() => import('../ar/DoorView'));
const WalkView = lazy(() => import('../ar/WalkView'));
import { cardTag, caseCards, cardsOfTask, type CaseCard } from '../game/cards';
import { arLensCapable, requestMotionPermission } from '../ar/orientation';

type Act = ReturnType<typeof useRoom>['act'];

export function TaskSheet({ task, c, state, act, now = Date.now, onClose, onOpen }: { task: Task | null; c: Case; state: RoomState; act: Act; now?: () => number; onClose: () => void; onOpen?: (taskId: string) => void }) {
  const { s, f } = useT();
  const coached = useCoached(c);
  const { profile } = useLocal();
  if (!task) return null;
  const status = taskStatus(c, state, task);
  const solved = status === 'solved';
  const level = hintLevel(state, task.id);
  const steps = hintSteps(task, c.adapt);
  const written = task.hints ?? [];
  const showSolution = level > written.length;
  // Sin hook: este componente tiene un return anticipado más arriba. caseCards guarda el resultado por caso.
  const cards = state.cards ? caseCards(c, state.caseRef) : null;

  // Tras la puerta precintada, la escena: si quien la abre también busca las pruebas, entra directamente.
  const mine = state.players.find((p) => p.id === profile.playerId)?.roles ?? [];
  const inside = task.kind === 'diorama' && onOpen ? c.tasks.find((t) => t.kind === 'search' && mine.includes(t.role) && taskStatus(c, state, t) !== 'locked') : undefined;

  const solve = async (answer?: string | string[] | Record<string, string>) => {
    const r = await act({ type: 'solve', taskId: task.id, answer });
    if (!r.ok) {
      toast(s.errors[r.error ?? 'generic'] ?? s.errors.generic, 'bad');
      return false;
    }
    if (r.correct) feedback('success', [30, 40, 60]);
    else {
      feedback('error', [120, 60, 120]);
      if (task.kind !== 'search' && task.kind !== 'interview') toast(s.play.wrong, 'bad');
    }
    return !!r.correct;
  };
  const askHint = async () => {
    const isSolution = level + 1 > written.length;
    const pts = hintPrice(task, level + 1, c.adapt, state.live?.shift?.dir);
    // Gratis (capítulo adaptado por debajo de su nivel, o suavizado en directo): sin confirmación.
    if (pts > 0 && !(await askConfirm(f(isSolution ? s.play.solutionConfirm : s.play.hintCostConfirm, { pts })))) return;
    const r = await act({ type: 'hint', taskId: task.id });
    if (!r.ok) toast(s.errors[r.error ?? 'generic'] ?? s.errors.generic, 'bad');
  };
  // Campañas adaptativas: en una técnica con cálculo a mano, tras dos errores o una ayuda, la app puede hacer las cuentas.
  const assistable = canAssist(c, state, task);
  const liveMode = state.live?.calc?.[task.id];
  const draftScope = liveMode ? `${state.code}:${task.id}:${liveMode}` : `${state.code}:${task.id}`;
  const askAssist = async () => {
    if (!(await askConfirm(f(s.level.assistConfirm, { pts: ASSIST_COST })))) return;
    const r = await act({ type: 'assist', taskId: task.id });
    if (!r.ok) toast(s.errors[r.error ?? 'generic'] ?? s.errors.generic, 'bad');
  };

  return (
    <DraftScope.Provider value={draftScope} key={task.id}>
    <SceneCase.Provider value={sceneInfo(c, (t) => taskStatus(c, state, t) === 'solved')}>
    <Sheet open onClose={onClose} title={<>{task.icon} {task.title}</>}>
      <CastScope task={task} state={state} act={act} now={now}>
      {/* Si el modo de cálculo cambia en directo («Que la app haga las cuentas»), la prueba empieza de nuevo en ese modo. */}
      <div className={`task task-${task.kind}`} data-task={task.id} key={draftScope}>
        {/* A distancia, el consejo de los candados («te lo dirá en voz alta») lo da LockHelp, adaptado. */}
        {c.tutorial && !solved && s.tut.kinds[task.kind] && !(state.remote && task.kind === 'code') && (
          <p className="tut-how" data-tip-kind={task.kind}>
            🎓 {s.tut.kinds[task.kind]}
          </p>
        )}
        {coached && !solved && <HowTo c={c} state={state} task={task} />}
        <LockHelp c={c} state={state} act={act} task={task} solved={solved} />
        {task.kind === 'read' && <DocView doc={task.doc} />}
        {task.kind === 'code' && <CodeLock task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'diorama' && <DioramaTaskView task={task} solved={solved} onSubmit={solve} next={inside && (() => onOpen!(inside.id))} />}
        {task.kind === 'choice' && <Choice task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'search' && (
          <SearchScene task={task} solved={solved} reveal={showSolution} cards={cards} tag={cards ? cardTag(state.caseRef) : ''} c={c} onComplete={(ids) => solve(ids)} />
        )}
        {task.kind === 'confront' && <Confront task={task} c={c} state={state} solved={solved} onSubmit={solve} />}
        {task.kind === 'order' && <Order task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'match' && <Match task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'body' && <BodyExam task={task} victim={c.victim} solved={solved} onSubmit={solve} />}
        {task.kind === 'prints' && <PrintsCompare task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'cipher' && <CipherWheel task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'frames' && <FramesViewer task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'interview' && <Interview task={task} c={c} solved={solved} onSubmit={solve} />}
        {task.kind === 'blood' && <BloodExam task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'trajectory' && <TrajectoryExam task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'gunshot' && <GunshotExam task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'deathtime' && <DeathTimeExam task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'insects' && <InsectsExam task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'tox' && <ToxExam task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'shoe' && <ShoeExam task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'dna' && <DnaLab task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'fibres' && <FibreLab task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'microscope' && <MicroLab task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'toolmark' && <ToolLab task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'antenna' && <AntennaMap task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'enf' && <EnfLab task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'composite' && <CompositeKit task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'pattern' && <PatternExam task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'recover' && <RecoverExam task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'exif' && <ExifExam task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'signature' && <SignatureExam task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'uvdoc' && <UvExam task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'printdots' && <PrintDotsExam task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'typewriter' && <TypewriterExam task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'photo' && <PhotoExam task={task} c={c} state={state} act={act} solved={solved} />}

        {task.kind === 'read' && !solved && (
          <button className="btn btn-primary btn-block" data-act="read" onClick={() => solve()}>
            ✍️ {s.play.read}
          </button>
        )}

        {steps > 0 && !solved && (c.tutorial || coached) && (
          <TutTip code={state.code} id="hint">
            {s.tut.tipHint}
          </TutTip>
        )}
        {steps > 0 && !solved && (
          <div className="hint-box">
            {written.slice(0, Math.min(level, written.length)).map((h, i) => (
              <p key={i}>
                <b>
                  💡 {s.play.hintTitle} {i + 1}:
                </b>{' '}
                {h}
              </p>
            ))}
            {showSolution && (
              <p className="solution">
                <b>🔑 {s.play.solution}:</b>{' '}
                {task.kind === 'search'
                  ? cards
                    ? f(s.cards.solution, { list: cardsOfTask(cards, task.id).join(', ') })
                    : s.play.searchSolution
                  : solutionText(c, task)}
              </p>
            )}
            {level < steps && (
              <button className="btn btn-link" data-act="hint" onClick={askHint}>
                {level < written.length ? `💡 ${f(s.play.hintNext, { n: level + 1, m: written.length })}` : `🔑 ${s.play.hintSolution}`}
              </button>
            )}
          </div>
        )}

        {assistable && (
          <div className="assist-box" data-assist={task.id}>
            <p className="muted small">🧮 {s.level.assistNote}</p>
            <button className="btn btn-ghost btn-block" data-act="assist" onClick={askAssist}>
              🧮 {s.level.assist}
            </button>
          </div>
        )}

        {solved && task.reveals.length > 0 && (
          <div className="revealed">
            <h4>{s.play.newClues}</h4>
            {task.reveals.map((id) => {
              const clue = c.clues[id];
              return (
                <div key={id} className={`clue-card ${clue.private ? 'private' : ''}`}>
                  <span className="clue-ico">{clue.private ? '🔒' : '📌'}</span>
                  <span>{clue.text}</span>
                </div>
              );
            })}
            {task.reveals.some((id) => c.clues[id].private) && <p className="muted small">{s.play.privateHint}</p>}
          </div>
        )}
      </div>
      </CastScope>
    </Sheet>
    </SceneCase.Provider>
    </DraftScope.Provider>
  );
}

function CodeLock({ task, solved, onSubmit }: { task: Pick<CodeTask, 'lock' | 'prompt' | 'answer'>; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s } = useT();
  const len = task.answer.length;
  const [value, setValue] = useDraft('code', solved ? task.answer : '', !solved);
  const [shake, setShake] = useState(false);
  const [busy, setBusy] = useState(false);
  const press = (d: string) => !solved && setValue((v) => (v.length < len ? v + d : v));
  const submit = async () => {
    if (value.length !== len || busy) return;
    setBusy(true);
    const ok = await onSubmit(value);
    setBusy(false);
    if (!ok) {
      setShake(true);
      setTimeout(() => setShake(false), 500);
      setValue('');
    }
  };
  return (
    <div className={`lock ${solved ? 'open' : ''}`}>
      {task.prompt && <p className="lock-prompt">{task.prompt}</p>}
      <div className="lock-device">
        <div className="lock-label">{task.lock}</div>
        <div className={`lock-screen ${shake ? 'shake' : ''}`}>
          {Array.from({ length: len }, (_, i) => (
            <span key={i}>{value[i] ?? '·'}</span>
          ))}
          <i className="led" />
        </div>
        {!solved && (
          <div className="keypad">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
              <button key={d} onClick={() => press(d)}>
                {d}
              </button>
            ))}
            <button className="k-clear" onClick={() => setValue('')} aria-label={s.play.clear}>
              ⌫
            </button>
            <button onClick={() => press('0')}>0</button>
            <button className="k-ok" disabled={value.length !== len || busy} onClick={submit} aria-label={s.play.check}>
              ✔
            </button>
          </div>
        )}
        {solved && <div className="lock-open">🔓</div>}
      </div>
    </div>
  );
}

function Choice({ task, solved, onSubmit }: { task: ChoiceTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const [wrong, setWrong] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  return (
    <div className="choice">
      {task.doc && <DocView doc={task.doc} />}
      <p className="question">{task.question}</p>
      <div className="options">
        {task.options.map((o) => {
          const isAnswer = solved && o.id === task.answer;
          return (
            <button
              key={o.id}
              data-opt={o.id}
              className={`option ${isAnswer ? 'right' : ''} ${wrong.includes(o.id) ? 'wrong' : ''}`}
              disabled={solved || busy || wrong.includes(o.id)}
              onClick={async () => {
                setBusy(true);
                const ok = await onSubmit(o.id);
                setBusy(false);
                if (!ok) setWrong((w) => [...w, o.id]);
              }}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Confront({ task, c, state, solved, onSubmit }: { task: ConfrontTask; c: Case; state: RoomState; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, lang } = useT();
  const suspect = c.suspects.find((x) => x.id === task.suspectId)!;
  // En voz alta: la declaración al abrir el careo y la réplica al presentar la prueba buena.
  const who = { gender: suspect.gender, seed: suspect.name };
  const spoke = useRef(false);
  const wasSolved = useRef(solved);
  // Con tele, el careo se ve y se oye allí, como una grabación: el móvil solo la vuelve a poner.
  const cast = useCast();
  const auto = useRef(false);
  useEffect(() => {
    if (!auto.current) {
      auto.current = true;
      if (cast.tv && !solved) cast.push({ play: true }, true);
      else if (!solved) spoke.current = speak(task.statement, lang, who, { ...VOICE_STYLE.statement, interrupt: true }) || spoke.current;
    }
    return () => {
      if (spoke.current) stopSpeaking();
    };
  }, []);
  useEffect(() => {
    if (solved && !wasSolved.current && !cast.live) spoke.current = speak(task.reply, lang, who, { ...VOICE_STYLE.caught, interrupt: true }) || spoke.current;
    wasSolved.current = solved;
  }, [solved]);
  const evidence = boardClues(c, state);
  const [pick, setPick] = useDraft<string | null>('pick', null, !solved);
  const [wrong, setWrong] = useDraft<string[]>('wrong', [], !solved);
  const [busy, setBusy] = useState(false);
  return (
    <div className="confront">
      <div className="interview">
        <Mugshot person={suspect} name={suspect.name} size={96} mood={solved ? 'nervous' : 'calm'} live={confrontFace(c, suspect.name, solved)} />
        <div className="speech">
          <div className="muted small">{s.play.statement}</div>
          <p>{task.statement}</p>
        </div>
      </div>
      {cast.live && !solved ? (
        <button className="btn btn-ghost voice-repeat" data-act="play-on-tv" onClick={() => cast.push({ play: true })}>
          ▶ {s.cast.playOnTv}
        </button>
      ) : (
        <ListenButton
          text={solved ? task.reply : task.statement}
          spec={who}
          style={solved ? VOICE_STYLE.caught : VOICE_STYLE.statement}
          label={s.voice.repeat}
          className="btn btn-ghost voice-repeat"
        />
      )}
      {solved ? (
        <div className="speech reply">
          <div className="muted small">{s.play.reply}</div>
          <p>{task.reply}</p>
        </div>
      ) : (
        <>
          <p className="question">{s.play.pickEvidence}</p>
          {evidence.length === 0 && <p className="muted">{s.play.noEvidence}</p>}
          <div className="evidence-list">
            {evidence.map(({ clue }) => (
              <button
                key={clue.id}
                data-clue={clue.id}
                className={`clue-card selectable ${pick === clue.id ? 'picked' : ''} ${wrong.includes(clue.id) ? 'wrong' : ''}`}
                disabled={wrong.includes(clue.id)}
                onClick={() => setPick(clue.id)}
              >
                <span className="clue-ico">📌</span>
                <span>{clue.text}</span>
              </button>
            ))}
          </div>
          <button
            className="btn btn-primary btn-block sticky-bottom"
            data-act="present"
            disabled={!pick || busy}
            onClick={async () => {
              if (!pick) return;
              setBusy(true);
              const ok = await onSubmit(pick);
              setBusy(false);
              if (!ok) {
                setWrong((w) => [...w, pick]);
                setPick(null);
              }
            }}
          >
            ⚖️ {s.play.present}
          </button>
        </>
      )}
    </div>
  );
}

/** Escena a oscuras: el dedo mueve una linterna; hay que tocar cada prueba iluminada. */
/** La puerta precintada; y, para verla con calma o en RA, la maqueta en la mesa o la escena a tamaño real. */
function DioramaTaskView({ task, solved, onSubmit, next }: { task: DioramaTask; solved: boolean; onSubmit: (a: string) => Promise<boolean>; next?: () => void }) {
  const { s, f, lang } = useT();
  const W = WALK[lang];
  const [view, setView] = useDraft<'door' | 'table' | 'real'>('view', 'door');
  const [noDoor, setNoDoor] = useState(false);
  const real = view === 'real';
  // Las pestañas quedan debajo del teclado: al cambiar, se sube para que se vea lo elegido.
  const top = useRef<HTMLParagraphElement>(null);
  return (
    <>
      <p className="lock-prompt" ref={top}>
        {task.prompt}
      </p>
      {view === 'door' && !noDoor ? (
        <Suspense fallback={<Loading />}>
          <DoorView spec={task.scene} open={solved} alt={task.title} onFail={() => (setNoDoor(true), setView('table'))} />
        </Suspense>
      ) : (
        <>
          <Suspense fallback={<Loading />}>
            <DioramaView spec={task.scene} real={real} arLabel={real ? s.play.arRealBtn : s.play.arDioramaBtn} alt={task.title} />
          </Suspense>
          <p className="muted small center">{real ? f(s.play.realHint, { m: task.scene.kind === 'elevator' ? 3 : 4 }) : s.play.dioramaHint}</p>
        </>
      )}
      {solved &&
        (next ? (
          <button className="btn btn-primary btn-block" data-act="go-in" onClick={next}>
            🚶 {W.door.enter}
          </button>
        ) : (
          <p className="notice ok">🚪 {W.door.wait}</p>
        ))}
      {!solved && <CodeLock task={{ lock: task.lock, prompt: '', answer: task.answer }} solved={solved} onSubmit={onSubmit} />}
      <div className="seg seg-scale" role="group">
        {(
          [
            ['door', '🚪', task.title, 'scale-door'],
            ['table', '🧩', s.play.scaleTable, 'scale-table'],
            ['real', '📐', s.play.scaleReal, 'scale-real'],
          ] as const
        )
          .filter(([k]) => k !== 'door' || !noDoor)
          .map(([k, icon, label, act]) => (
            <button key={k} type="button" className={view === k ? 'active' : ''} aria-pressed={view === k} data-act={act} onClick={() => (setView(k), top.current?.scrollIntoView({ block: 'start' }))}>
              {icon} {label}
            </button>
          ))}
      </div>
    </>
  );
}

function SearchScene({
  task,
  solved,
  reveal,
  cards,
  tag,
  c,
  onComplete,
}: {
  task: SearchTask;
  c: Case;
  solved: boolean;
  reveal: boolean;
  cards: CaseCard[] | null;
  tag: string;
  onComplete: (ids: string[]) => void;
}) {
  const { s, f, lang } = useT();
  const W = WALK[lang];
  // En la escena en 3D (fase 59) o en el dibujo de siempre. Un móvil sin 3D va directo al dibujo.
  const [flat, setFlat] = useDraft<boolean>('flat', false, !solved);
  const [inside, setInside] = useState(false);
  const all = useMemo(() => task.scene.items.map((i) => i.id), [task]);
  const [found, setFound] = useDraft<string[]>('found', solved ? all : [], !solved);
  // Partida con tarjetas impresas (se puede jugar la escena sin ellas si no hay cámara o tarjetas).
  const [noCards, setNoCards] = useDraft<boolean>('nocards', false, !solved);
  const [scanning, setScanning] = useState(false);
  const [pos, setPos] = useState({ x: 50, y: 40 });
  const [flash, setFlash] = useState(0);
  const [ar, setAr] = useState(false);
  // Luz ultravioleta (luminol): saca los rastros que a simple vista no se ven.
  const [uvOn, setUvOn] = useState(false);
  const hasUv = task.scene.items.some((i) => i.uv);
  const ref = useRef<HTMLDivElement>(null);
  const sent = useRef(false);
  const canAr = useMemo(() => arLensCapable() || /[?&]ar=1/.test(location.search), []);
  const openAr = async () => {
    // El permiso de movimiento tiene que pedirse dentro del propio toque.
    if ((await requestMotionPermission()) !== 'granted') return toast(s.play.arDenied, 'bad');
    setAr(true);
  };
  const seed = useMemo(() => task.scene.items.reduce((a, it) => a + it.x * 31 + it.y * 7, task.id.length), [task]);

  useEffect(() => {
    if (!solved && found.length === all.length && !sent.current) {
      sent.current = true;
      onComplete(found);
    }
  }, [found, all.length, solved, onComplete]);

  const move = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    setPos({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
  };
  const lit = solved || found.length === all.length;
  const uvLeft = task.scene.items.some((i) => i.uv && !found.includes(i.id));
  const uvButton = !lit ? (
    <button type="button" className={`btn btn-ghost uv-btn ${uvOn ? 'on' : ''}`} data-act="uv" aria-pressed={uvOn} onClick={() => setUvOn((v) => !v)}>
      🟣 {uvOn ? s.uv.off : s.uv.on}
    </button>
  ) : null;
  useEffect(() => {
    if (!ar || !lit) return;
    const t = setTimeout(() => setAr(false), 1200);
    return () => clearTimeout(t);
  }, [ar, lit]);

  const find = (id: string) => setFound((xs) => (xs.includes(id) ? xs : [...xs, id]));
  // La cámara de las tarjetas sigue abierta un momento al completar la escena (para ver el «¡todo encontrado!»).
  const scanner =
    scanning && cards ? (
      <Suspense fallback={<Loading />}>
        <CardScanner
          tag={tag}
          cards={cards}
          taskId={task.id}
          items={task.scene.items}
          found={found}
          onFind={find}
          onClose={() => setScanning(false)}
          onFail={() => {
            setScanning(false);
            toast(s.cards.denied, 'bad');
          }}
          uv={uvOn}
          onUv={setUvOn}
        />
      </Suspense>
    ) : null;
  if (cards && !noCards && !lit) {
    const missing = cards.filter((k) => k.taskId === task.id && k.itemId && !found.includes(k.itemId)).map((k) => k.n);
    return (
      <div className="search search-cards">
        <p className="lock-prompt">{s.cards.searchPrompt}</p>
        <button className="btn btn-primary btn-block" data-act="scan" onClick={() => setScanning(true)}>
          📷 {s.cards.scan}
        </button>
        {scanner}
        <div className="search-status">
          <span>🃏 {s.cards.badge}</span>
          <span className="count">{f(s.play.found, { n: found.length, m: all.length })}</span>
        </div>
        {hasUv && uvLeft && <p className="muted small uv-hint">🟣 {s.uv.hint}</p>}
        {reveal && missing.length > 0 && <p className="notice">{f(s.cards.solution, { list: missing.join(', ') })}</p>}
        {found.length > 0 && (
          <ol className="found-list">
            {found.map((id) => {
              const it = task.scene.items.find((x) => x.id === id)!;
              return (
                <li key={id}>
                  {it.emoji} {it.label}
                </li>
              );
            })}
          </ol>
        )}
        <button className="btn btn-link" data-act="no-cards" onClick={() => setNoCards(true)}>
          🔦 {s.cards.useFlashlight}
        </button>
      </div>
    );
  }

  const three = !flat && !lit;
  const mood = /^(.+?[.!?…])\s+\S/.exec(task.prompt)?.[1];
  const walk = inside ? (
    <Suspense fallback={<div className="walk"><Loading label={W.loading} /></div>}>
      <WalkView
        c={c}
        task={task}
        found={found}
        reveal={reveal}
        onFind={find}
        onClose={() => setInside(false)}
        onFail={() => {
          setInside(false);
          setFlat(true);
          toast(W.failed, 'bad');
        }}
      />
    </Suspense>
  ) : null;
  return (
    <div className="search">
      {scanner}
      {walk}
      {/* Andando por ella no hace falta que expliquen la linterna del dibujo: se queda la frase de ambiente. */}
      {(!three || mood) && <p className="lock-prompt">{three ? mood : task.prompt}</p>}
      {cards && !lit && (
        <button className="btn btn-link" data-act="use-cards" onClick={() => setNoCards(false)}>
          🃏 {s.cards.useCards}
        </button>
      )}
      {three && (
        <button className="walk-hero" data-act="walk" onClick={() => setInside(true)}>
          <span aria-hidden>🔦</span>
          <b>{W.go}</b>
          <small>{W.goHint}</small>
        </button>
      )}
      {canAr && !lit && (
        <>
          <button className={`btn ${three ? 'btn-ghost' : 'btn-primary'} btn-block ar-btn`} data-act="ar" onClick={openAr}>
            📱 {s.play.arLensBtn}
          </button>
          {!three && <p className="muted small center">{s.play.arOr}</p>}
        </>
      )}
      {!lit && (
        <button className="btn btn-link" data-act={flat ? 'use-3d' : 'flat'} onClick={() => setFlat(!flat)}>
          {flat ? `🚶 ${W.back3d}` : `🔦 ${W.flat}`}
        </button>
      )}
      {ar && (
        <ArLens
          seed={seed}
          items={task.scene.items}
          found={found}
          uv={uvOn}
          onUv={setUvOn}
          onFind={(id) => setFound((xs) => (xs.includes(id) ? xs : [...xs, id]))}
          onClose={() => setAr(false)}
          onFail={(why) => {
            setAr(false);
            toast(why === 'camera' ? s.play.arDenied : s.play.arNoGyro, 'bad');
          }}
        />
      )}
      {!three && (
        <>
      <div
        ref={ref}
        className={`scene ${lit ? 'lit' : ''} ${uvOn && !lit ? 'uv' : ''}`}
        style={{ background: `linear-gradient(180deg, ${task.scene.bg[0]}, ${task.scene.bg[1]})`, ['--lx' as any]: `${pos.x}%`, ['--ly' as any]: `${pos.y}%` }}
        onPointerMove={move}
        onPointerDown={move}
      >
        <SceneProps props={task.scene.props} />
        {task.scene.items.map((it, i) => {
          const isFound = found.includes(it.id);
          // Los rastros de luminol solo aparecen con la luz ultravioleta (o con la última ayuda).
          if (it.uv && !uvOn && !isFound && !lit && !reveal) return null;
          return (
            <button
              key={it.id}
              data-item={it.id}
              className={`evidence ${isFound ? 'found' : ''} ${reveal && !isFound ? 'hinted' : ''} ${it.uv ? 'uv-item' : ''}`}
              style={{ left: `${it.x}%`, top: `${it.y}%` }}
              aria-label={isFound ? it.label : '?'}
              onClick={() => {
                if (isFound || lit) return;
                setFound((xs) => [...xs, it.id]);
                setFlash((n) => n + 1);
                feedback('shutter', 40);
              }}
            >
              <span className="ev-emoji">{it.emoji}</span>
              {isFound && <span className="ev-tent">{found.indexOf(it.id) + 1 || i + 1}</span>}
            </button>
          );
        })}
        {!lit && <div className="darkness" />}
        {flash > 0 && <div key={flash} className="camera-flash" />}
      </div>
      {uvButton}
      {hasUv && uvLeft && !lit && <p className="muted small uv-hint">🟣 {s.uv.hint}</p>}
        </>
      )}
      <div className="search-status">
        {lit ? <b className="good">📸 {s.play.allFound}</b> : <span>{three ? '' : `🔦 ${s.play.flashlight}`}</span>}
        <span className="count">{f(s.play.found, { n: found.length, m: all.length })}</span>
      </div>
      {found.length > 0 && (
        <ol className="found-list">
          {found.map((id) => {
            const it = task.scene.items.find((x) => x.id === id)!;
            return (
              <li key={id}>
                {it.emoji} {it.label}
              </li>
            );
          })}
        </ol>
      )}
      {lit && (
        <button className="btn btn-ghost btn-block" data-act="walk" onClick={() => setInside(true)}>
          🚶 {W.go}
        </button>
      )}
    </div>
  );
}

function Order({ task, solved, onSubmit }: { task: OrderTask; solved: boolean; onSubmit: (a: string[]) => Promise<boolean> }) {
  const { s } = useT();
  const [seq, setSeq] = useDraft<string[]>('order', solved ? task.answer : [], !solved);
  const [shake, setShake] = useState(false);
  const [busy, setBusy] = useState(false);
  const items = solved ? task.answer.map((id) => task.items.find((i) => i.id === id)!) : task.items;
  const tap = (id: string) => {
    if (solved) return;
    setSeq((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));
    feedback('tap', 15);
  };
  const submit = async () => {
    setBusy(true);
    const ok = await onSubmit(seq);
    setBusy(false);
    if (!ok) {
      setShake(true);
      setTimeout(() => setShake(false), 500);
      setSeq([]);
    }
  };
  return (
    <div className="order">
      <p className="lock-prompt">{task.prompt}</p>
      {!solved && <p className="muted small">{s.play.orderPick}</p>}
      <ol className={`order-list ${shake ? 'shake' : ''}`}>
        {items.map((it) => {
          const n = seq.indexOf(it.id);
          return (
            <li key={it.id}>
              <button className={`order-item ${n >= 0 ? 'picked' : ''}`} data-item={it.id} onClick={() => tap(it.id)} disabled={solved}>
                <span className="order-n">{n >= 0 ? n + 1 : ''}</span>
                <span>{it.label}</span>
              </button>
            </li>
          );
        })}
      </ol>
      {!solved && (
        <div className="row">
          <button className="btn btn-ghost" onClick={() => setSeq([])} disabled={!seq.length}>
            {s.play.orderReset}
          </button>
          <button className="btn btn-primary" style={{ flex: 1 }} data-act="check" disabled={busy || seq.length !== task.items.length} onClick={submit}>
            ✔ {s.play.check}
          </button>
        </div>
      )}
    </div>
  );
}

function Match({ task, solved, onSubmit }: { task: MatchTask; solved: boolean; onSubmit: (a: Record<string, string>) => Promise<boolean> }) {
  const { s } = useT();
  const [sel, setSel] = useDraft<Record<string, string>>('match', solved ? task.answer : {}, !solved);
  const [busy, setBusy] = useState(false);
  const complete = task.rows.every((r) => sel[r.id]);
  return (
    <div className="match">
      <p className="lock-prompt">{task.prompt}</p>
      {task.doc && <DocView doc={task.doc} />}
      <div className="match-rows">
        {task.rows.map((r) => (
          <label key={r.id} className="match-row">
            <span>{r.label}</span>
            <select data-row={r.id} value={sel[r.id] ?? ''} disabled={solved} onChange={(e) => setSel((x) => ({ ...x, [r.id]: e.target.value }))}>
              <option value="" disabled>
                {s.play.matchPick}
              </option>
              {task.options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {!solved && (
        <button
          className="btn btn-primary btn-block"
          data-act="check"
          disabled={!complete || busy}
          onClick={async () => {
            setBusy(true);
            await onSubmit(sel);
            setBusy(false);
          }}
        >
          ✔ {s.play.check}
        </button>
      )}
    </div>
  );
}

function SceneProps({ props }: { props: string[] }) {
  const uid = useId().replace(/[^a-zA-Z0-9-]/g, '');
  return (
    <svg className="scene-props" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
      <defs>
        {/* Yeso de la pared y polvo del suelo: textura fina para que no parezca un fondo plano. */}
        <filter id={`${uid}-grain`} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="1.4 1.05" numOctaves="2" seed="4" />
          <feColorMatrix type="matrix" values="1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 0 0.07" />
        </filter>
        <filter id={`${uid}-stain`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.06 0.09" numOctaves="3" seed="9" />
          <feColorMatrix type="matrix" values="0 0 0 0 0.05  0 0 0 0 0.04  0 0 0 0 0.03  0 0 0 1.2 -0.55" />
        </filter>
        <linearGradient id={`${uid}-wall`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.45" />
          <stop offset="0.3" stopColor="#000" stopOpacity="0" />
          <stop offset="0.9" stopColor="#000" stopOpacity="0.1" />
          <stop offset="1" stopColor="#000" stopOpacity="0.3" />
        </linearGradient>
        <linearGradient id={`${uid}-floor`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.55" />
          <stop offset="0.25" stopColor="#000" stopOpacity="0.3" />
          <stop offset="1" stopColor="#000" stopOpacity="0.45" />
        </linearGradient>
      </defs>
      <rect width="100" height="78" fill={`url(#${uid}-wall)`} />
      <rect width="100" height="100" filter={`url(#${uid}-stain)`} />
      <rect x="0" y="78" width="100" height="22" fill={`url(#${uid}-floor)`} />
      {/* Tablas del suelo en perspectiva y zócalo */}
      <g stroke="#000" strokeOpacity="0.35" strokeWidth="0.25">
        {[-70, -40, -12, 14, 38, 62, 86, 112, 140, 170].map((x) => (
          <line key={x} x1={50 + (x - 50) * 0.55} y1="78" x2={x} y2="100" />
        ))}
        <line x1="0" y1="85" x2="100" y2="85" strokeOpacity="0.18" />
        <line x1="0" y1="93" x2="100" y2="93" strokeOpacity="0.18" />
      </g>
      <rect x="0" y="76.6" width="100" height="1.6" fill="#000" opacity="0.35" />
      <line x1="0" y1="76.6" x2="100" y2="76.6" stroke="#fff" strokeOpacity="0.08" strokeWidth="0.3" />
      {props.includes('elevator') && (
        <g>
          <rect x="6" y="6" width="88" height="72" fill="#5b6470" opacity="0.35" />
          {[18, 30, 42, 54, 66, 78].map((x) => (
            <line key={x} x1={x} x2={x} y1="6" y2="78" stroke="#c9d1db" strokeOpacity="0.15" strokeWidth="0.4" />
          ))}
          <rect x="84" y="24" width="8" height="26" rx="1" fill="#1b1f24" stroke="#9aa4af" strokeOpacity="0.4" strokeWidth="0.4" />
          {[28, 33, 38, 43].map((y) => (
            <circle key={y} cx="88" cy={y} r="1.3" fill="#e9c46a" opacity="0.6" />
          ))}
          <rect x="6" y="70" width="88" height="3" fill="#9aa4af" opacity="0.3" />
        </g>
      )}
      {props.includes('window') && (
        <g>
          <rect x="60" y="10" width="28" height="34" fill="#2b4a6b" opacity="0.45" stroke="#c7b28a" strokeOpacity="0.4" strokeWidth="0.8" />
          <line x1="74" x2="74" y1="10" y2="44" stroke="#c7b28a" strokeOpacity="0.4" strokeWidth="0.6" />
          <line x1="60" x2="88" y1="27" y2="27" stroke="#c7b28a" strokeOpacity="0.4" strokeWidth="0.6" />
        </g>
      )}
      {props.includes('bed') && <rect x="8" y="52" width="40" height="18" rx="2" fill="#7b2d3a" opacity="0.45" />}
      {props.includes('porthole') && (
        <g>
          <circle cx="25" cy="28" r="10" fill="#1f4e79" opacity="0.5" stroke="#d4af37" strokeOpacity="0.5" strokeWidth="1" />
          <circle cx="75" cy="28" r="10" fill="#1f4e79" opacity="0.5" stroke="#d4af37" strokeOpacity="0.5" strokeWidth="1" />
        </g>
      )}
      {props.includes('frame') && <rect x="14" y="12" width="26" height="20" fill="#3d2f1f" opacity="0.5" stroke="#d4af37" strokeOpacity="0.5" strokeWidth="1.2" />}
      {props.includes('curtain') && (
        <g opacity="0.55">
          <path d="M0 0 Q10 40 4 78 L0 78 Z" fill="#8b1e2d" />
          <path d="M100 0 Q90 40 96 78 L100 78 Z" fill="#8b1e2d" />
        </g>
      )}
      {props.includes('spot') && (
        <g opacity="0.5">
          <circle cx="20" cy="8" r="4" fill="#ddd" />
          <circle cx="80" cy="8" r="4" fill="#ddd" />
          <rect x="30" y="40" width="40" height="30" fill="#334" />
        </g>
      )}
      <rect width="100" height="100" filter={`url(#${uid}-grain)`} />
    </svg>
  );
}
