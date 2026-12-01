import { useEffect, useMemo, useRef, useState } from 'react';
import { boardClues, taskStatus } from '../game/engine';
import type { Case, ChoiceTask, CodeTask, ConfrontTask, RoomState, SearchTask, Task } from '../game/types';
import { useT } from '../i18n';
import type { useRoom } from '../lib/api';
import { Mugshot } from '../ui/Art';
import { DocView } from '../ui/Doc';
import { Sheet, buzz, toast } from '../ui/Kit';

type Act = ReturnType<typeof useRoom>['act'];

export function TaskSheet({ task, c, state, act, onClose }: { task: Task | null; c: Case; state: RoomState; act: Act; onClose: () => void }) {
  const { s } = useT();
  if (!task) return null;
  const status = taskStatus(c, state, task);
  const solved = status === 'solved';
  const hintUsed = state.hints.includes(task.id);

  const solve = async (answer?: string | string[]) => {
    const r = await act({ type: 'solve', taskId: task.id, answer });
    if (!r.ok) {
      toast(s.errors[r.error ?? 'generic'] ?? s.errors.generic, 'bad');
      return false;
    }
    if (r.correct) buzz([30, 40, 60]);
    else {
      buzz([120, 60, 120]);
      if (task.kind !== 'search') toast(s.play.wrong, 'bad');
    }
    return !!r.correct;
  };
  const askHint = async () => {
    if (!confirm(s.play.hintConfirm)) return;
    await act({ type: 'hint', taskId: task.id });
  };

  return (
    <Sheet open onClose={onClose} title={<>{task.icon} {task.title}</>}>
      <div className={`task task-${task.kind}`}>
        {task.kind === 'read' && <DocView doc={task.doc} />}
        {task.kind === 'code' && <CodeLock task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'choice' && <Choice task={task} solved={solved} onSubmit={solve} />}
        {task.kind === 'search' && <SearchScene task={task} solved={solved} onComplete={(ids) => solve(ids)} />}
        {task.kind === 'confront' && <Confront task={task} c={c} state={state} solved={solved} onSubmit={solve} />}

        {task.kind === 'read' && !solved && (
          <button className="btn btn-primary btn-block" onClick={() => solve()}>
            ✍️ {s.play.read}
          </button>
        )}

        {task.hint && !solved && (
          <div className="hint-box">
            {hintUsed ? (
              <p>
                <b>💡 {s.play.hintTitle}:</b> {task.hint}
              </p>
            ) : (
              <button className="btn btn-link" onClick={askHint}>
                💡 {s.play.hint}
              </button>
            )}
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
    </Sheet>
  );
}

function CodeLock({ task, solved, onSubmit }: { task: CodeTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s } = useT();
  const len = task.answer.length;
  const [value, setValue] = useState(solved ? task.answer : '');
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
      <p className="lock-prompt">{task.prompt}</p>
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
  const { s } = useT();
  const suspect = c.suspects.find((x) => x.id === task.suspectId)!;
  const evidence = boardClues(c, state);
  const [pick, setPick] = useState<string | null>(null);
  const [wrong, setWrong] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  return (
    <div className="confront">
      <div className="interview">
        <Mugshot seed={suspect.avatar} name={suspect.name} size={96} />
        <div className="speech">
          <div className="muted small">{s.play.statement}</div>
          <p>{task.statement}</p>
        </div>
      </div>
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
function SearchScene({ task, solved, onComplete }: { task: SearchTask; solved: boolean; onComplete: (ids: string[]) => void }) {
  const { s, f } = useT();
  const all = useMemo(() => task.scene.items.map((i) => i.id), [task]);
  const [found, setFound] = useState<string[]>(solved ? all : []);
  const [pos, setPos] = useState({ x: 50, y: 40 });
  const [flash, setFlash] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const sent = useRef(false);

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

  return (
    <div className="search">
      <p className="lock-prompt">{task.prompt}</p>
      <div
        ref={ref}
        className={`scene ${lit ? 'lit' : ''}`}
        style={{ background: `linear-gradient(180deg, ${task.scene.bg[0]}, ${task.scene.bg[1]})`, ['--lx' as any]: `${pos.x}%`, ['--ly' as any]: `${pos.y}%` }}
        onPointerMove={move}
        onPointerDown={move}
      >
        <SceneProps props={task.scene.props} />
        {task.scene.items.map((it, i) => {
          const isFound = found.includes(it.id);
          return (
            <button
              key={it.id}
              className={`evidence ${isFound ? 'found' : ''}`}
              style={{ left: `${it.x}%`, top: `${it.y}%` }}
              aria-label={isFound ? it.label : '?'}
              onClick={() => {
                if (isFound || lit) return;
                setFound((xs) => [...xs, it.id]);
                setFlash((n) => n + 1);
                buzz(40);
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
      <div className="search-status">
        {lit ? <b className="good">📸 {s.play.allFound}</b> : <span>🔦 {s.play.flashlight}</span>}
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
    </div>
  );
}

function SceneProps({ props }: { props: string[] }) {
  return (
    <svg className="scene-props" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
      <rect x="0" y="78" width="100" height="22" fill="#00000055" />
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
    </svg>
  );
}
