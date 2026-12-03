// Minijuegos de la fase 3: autopsia, huellas, cifrado, cámara fotograma a fotograma e interrogatorio.
import { useEffect, useRef, useState } from 'react';
import { caesar, simulateInterview } from '../game/engine';
import type { BodyTask, BodyZone, Case, CipherTask, FramesTask, InterviewTask, Person, PrintsTask } from '../game/types';
import { useT } from '../i18n';
import { useDraft } from '../lib/draft';
import { Mugshot } from '../ui/Art';
import { Corpse, corpseZones } from '../ui/Corpse';
import { Fingerprint } from '../ui/Fingerprint';
import { feedback } from '../ui/Kit';
import { ListenButton } from '../ui/Listen';
import { speak, stopSpeaking } from '../lib/voice';
import { useCast } from '../ui/Cast';

type Submit<T> = (a: T) => Promise<boolean>;

// ---------------------------------------------------------------- Autopsia

export function BodyExam({ task, victim, solved, onSubmit }: { task: BodyTask; victim: Person; solved: boolean; onSubmit: Submit<BodyZone[]> }) {
  const { s, f } = useT();
  const [examined, setExamined] = useDraft<BodyZone[]>('examined', solved ? task.regions.map((r) => r.id) : [], !solved);
  const [marked, setMarked] = useDraft<BodyZone[]>('marked', solved ? task.answer : [], !solved);
  const [current, setCurrent] = useDraft<BodyZone | null>('current', null, !solved);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const region = task.regions.find((r) => r.id === current);
  const zones = corpseZones(victim);
  const open = (z: BodyZone) => {
    setCurrent(z);
    if (!examined.includes(z)) setExamined((xs) => [...xs, z]);
    feedback('tap', 10);
  };
  const toggle = (z: BodyZone) => !solved && setMarked((xs) => (xs.includes(z) ? xs.filter((x) => x !== z) : [...xs, z]));
  const submit = async () => {
    setBusy(true);
    const ok = await onSubmit(marked);
    setBusy(false);
    if (!ok) {
      setShake(true);
      setTimeout(() => setShake(false), 500);
    }
  };
  return (
    <div className="body-exam">
      <p className="lock-prompt">{task.prompt}</p>
      <div className="victim-card">
        <Mugshot person={victim} label={victim.name} size={52} victim />
        <div>
          <div className="muted small">† {s.play.victim}</div>
          <b>{victim.name}</b>
          <div className="muted small">{victim.role}</div>
        </div>
      </div>
      <div className={`morgue ${shake ? 'shake' : ''}`}>
        <Corpse victim={victim} marks={task.marks} tag={String((victim.avatar % 9000) + 1000)} />
        {task.regions.flatMap((r) =>
          (zones[r.id] ?? []).map((p, i) => (
            <button
              key={`${r.id}-${i}`}
              data-zone={r.id}
              className={`zone ${examined.includes(r.id) ? 'seen' : ''} ${marked.includes(r.id) ? 'marked' : ''} ${current === r.id ? 'current' : ''}`}
              style={{ left: `${p.x}%`, top: `${p.y}%` }}
              onClick={() => open(r.id)}
              aria-label={r.label}
            />
          )),
        )}
      </div>
      <p className="muted small">
        {s.play.bodyTap} {f(s.play.bodyExamined, { n: examined.length, m: task.regions.length })}
      </p>
      {region && (
        <div className={`finding ${marked.includes(region.id) ? 'marked' : ''}`}>
          <b>{region.label}</b>
          <p>{region.finding}</p>
          {!solved && (
            <button className="btn btn-ghost btn-sm" data-act="mark" onClick={() => toggle(region.id)}>
              {marked.includes(region.id) ? `✕ ${s.play.bodyUnmark}` : `🩸 ${s.play.bodyMark}`}
            </button>
          )}
        </div>
      )}
      {examined.length > 0 && (
        <ul className="finding-list">
          {task.regions
            .filter((r) => examined.includes(r.id))
            .map((r) => (
              <li key={r.id} className={marked.includes(r.id) ? 'marked' : ''} onClick={() => setCurrent(r.id)}>
                {marked.includes(r.id) ? '🩸' : '·'} <b>{r.label}:</b> {r.finding}
              </li>
            ))}
        </ul>
      )}
      {!solved && (
        <button className="btn btn-primary btn-block" data-act="check" disabled={busy || marked.length === 0} onClick={submit}>
          ✍️ {f(s.play.bodySubmit, { n: marked.length })}
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Huellas

export function PrintsCompare({ task, solved, onSubmit }: { task: PrintsTask; solved: boolean; onSubmit: Submit<string> }) {
  const { s } = useT();
  const [pick, setPick] = useDraft<string | null>('pick', solved ? task.answer : null, !solved);
  const [wrong, setWrong] = useDraft<string[]>('wrong', [], !solved);
  const [busy, setBusy] = useState(false);
  return (
    <div className="prints-task">
      <p className="lock-prompt">{task.prompt}</p>
      <div className="latent-box">
        <Fingerprint spec={task.latent} size={150} label={s.play.printsLatent} />
      </div>
      <p className="question">{s.play.printsPick}</p>
      <div className="print-options">
        {task.options.map((o) => (
          <button
            key={o.id}
            data-opt={o.id}
            className={`print-opt ${pick === o.id ? 'picked' : ''} ${wrong.includes(o.id) ? 'wrong' : ''} ${solved && o.id === task.answer ? 'right' : ''}`}
            disabled={solved || wrong.includes(o.id)}
            onClick={() => setPick(o.id)}
          >
            <Fingerprint spec={o.spec} size={84} label={o.label} />
          </button>
        ))}
      </div>
      {!solved && (
        <button
          className="btn btn-primary btn-block"
          data-act="check"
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
          🔍 {s.play.printsCompare}
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Cifrado

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function CipherWheel({ task, solved, onSubmit }: { task: CipherTask; solved: boolean; onSubmit: Submit<string> }) {
  const { s } = useT();
  const [k, setK] = useDraft('shift', solved ? Number(task.answer) : 0, !solved);
  const [busy, setBusy] = useState(false);
  const preview = caesar(task.cipher, -k);
  const set = (n: number) => !solved && setK(((n % 26) + 26) % 26);
  return (
    <div className="cipher">
      <p className="lock-prompt">{task.prompt}</p>
      <div className="cipher-text">{task.cipher}</div>
      <div className="cipher-dial">
        <button className="dial-btn" onClick={() => set(k - 1)} disabled={solved} aria-label="−">
          −
        </button>
        <div className="dial-value">
          <span className="muted small">{s.play.cipherShift}</span>
          <b>{k > 0 ? `+${k}` : k}</b>
        </div>
        <button className="dial-btn" onClick={() => set(k + 1)} disabled={solved} aria-label="+">
          +
        </button>
      </div>
      <input
        type="range"
        min={0}
        max={25}
        value={k}
        disabled={solved}
        data-act="shift"
        onChange={(e) => set(Number(e.target.value))}
        className="dial-range"
        aria-label={s.play.cipherShift}
      />
      <div className="alphabet" aria-hidden>
        <div>{ABC.split('').map((ch) => <span key={ch}>{ch}</span>)}</div>
        <div className="plain">{ABC.split('').map((ch) => <span key={ch}>{caesar(ch, -k)}</span>)}</div>
      </div>
      <p className="muted small">{s.play.cipherPreview}</p>
      <div className={`cipher-text preview ${solved ? 'done' : ''}`}>{preview}</div>
      {!solved && (
        <button
          className="btn btn-primary btn-block"
          data-act="check"
          disabled={busy || k === 0}
          onClick={async () => {
            setBusy(true);
            await onSubmit(String(k));
            setBusy(false);
          }}
        >
          🔓 {s.play.cipherSubmit}
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Cámara

const FLOOR = 92;
const PX_PER_CM = 0.38;

function fmtHeight(cm: number, lang: string) {
  const v = (cm / 100).toFixed(2);
  return lang === 'en' ? v : v.replace('.', ',');
}

/** Un fotograma de la cámara (o de la película de época). Lo usan el móvil y la tele. */
export function CctvFrame({ task, i }: { task: FramesTask; i: number }) {
  const { lang } = useT();
  const fr = task.frames[i];
  const marks = [];
  for (let cm = 150; cm <= 200; cm += 5) marks.push(cm);
  const fig = fr.fig;
  const fx = fig ? 8 + fig.x : 0;
  const fh = fig ? fig.h * PX_PER_CM : 0;
  return (
    <svg viewBox="0 0 160 100" aria-hidden>
      <rect width="160" height="100" fill={task.film ? '#2a2118' : '#1b2026'} />
      <polygon points="0,100 160,100 140,92 20,92" fill={task.film ? '#3a2e22' : '#262c33'} />
      <line x1="0" y1={FLOOR} x2="160" y2={FLOOR} stroke={task.film ? '#54442f' : '#3a424c'} strokeWidth="0.6" />
      {[30, 60, 90].map((x) => (
        <rect key={x} x={x - 10} y="14" width="18" height="10" fill={task.film ? '#43362a' : '#2f3741'} />
      ))}
      <rect x="112" y={FLOOR - 200 * PX_PER_CM} width="30" height={200 * PX_PER_CM} fill={fr.door ? '#0c0e11' : '#4a3a2c'} stroke="#6a5a48" strokeWidth="0.8" />
      {!fr.door && <circle cx="137" cy={FLOOR - 100 * PX_PER_CM} r="1.1" fill="#c9b37a" />}
      {task.marks &&
        marks.map((cm) => (
          <g key={cm}>
            <line x1={cm % 10 === 0 ? 105 : 108} x2="111" y1={FLOOR - cm * PX_PER_CM} y2={FLOOR - cm * PX_PER_CM} stroke="#e8e2d0" strokeWidth="0.5" />
            {cm % 10 === 0 && (
              <text x="104" y={FLOOR - cm * PX_PER_CM + 1.2} fontSize="3.2" textAnchor="end" fill="#e8e2d0" fontFamily="Courier Prime, monospace">
                {fmtHeight(cm, lang)}
              </text>
            )}
          </g>
        ))}
      {fig && (
        <g fill="#050607" opacity="0.92">
          <circle cx={fx} cy={FLOOR - fh + fh * 0.065} r={fh * 0.065} />
          <path
            d={`M${fx - fh * 0.11} ${FLOOR - fh * 0.82} Q${fx} ${FLOOR - fh * 0.88} ${fx + fh * 0.11} ${FLOOR - fh * 0.82} L${fx + fh * 0.09} ${FLOOR - fh * 0.45} L${fx + fh * 0.06} ${FLOOR} L${fx + fh * 0.01} ${FLOOR} L${fx} ${FLOOR - fh * 0.42} L${fx - fh * 0.01} ${FLOOR} L${fx - fh * 0.06} ${FLOOR} L${fx - fh * 0.09} ${FLOOR - fh * 0.45} Z`}
          />
        </g>
      )}
      {task.film ? (
        <>
          {/* Perforaciones de la película y rayas del celuloide */}
          {Array.from({ length: 10 }, (_, k) => (
            <g key={k} fill="#0d0a07">
              <rect x="1" y={3 + k * 10} width="3" height="5" rx="0.8" />
              <rect x="156" y={3 + k * 10} width="3" height="5" rx="0.8" />
            </g>
          ))}
          <line x1={20 + ((i * 37) % 110)} y1="0" x2={22 + ((i * 37) % 110)} y2="100" stroke="#f3e6c4" strokeWidth="0.25" opacity="0.5" />
          <text x="8" y="7" fontSize="4.2" fill="#f3e6c4" fontFamily="Special Elite, Courier Prime, monospace">
            {task.cam} · {fr.t}
          </text>
        </>
      ) : (
        <>
          <rect width="160" height="100" fill="url(#scan)" opacity="0.25" />
          <text x="4" y="7" fontSize="4.2" fill="#7dffa8" fontFamily="Courier Prime, monospace">
            {task.cam} · {fr.t}
          </text>
          <circle cx="152" cy="5" r="1.8" fill="#e0303f" className="rec" />
        </>
      )}
      <defs>
        <pattern id="scan" width="2" height="2" patternUnits="userSpaceOnUse">
          <rect width="2" height="1" fill="#000" />
        </pattern>
      </defs>
    </svg>
  );
}

export function FramesViewer({ task, solved, onSubmit }: { task: FramesTask; solved: boolean; onSubmit: Submit<string> }) {
  const { s, f } = useT();
  const [i, setI] = useDraft('frame', 0, !solved);
  const [wrong, setWrong] = useDraft<string[]>('wrong', [], !solved);
  const [busy, setBusy] = useState(false);
  const n = task.frames.length;
  // Con tele, la grabación solo se ve allí y este móvil hace de mando (se puede ver aquí también).
  const cast = useCast();
  const [here, setHere] = useState(false);
  const auto = useRef(false);
  useEffect(() => {
    if (cast.tv && !solved && !auto.current) {
      auto.current = true;
      cast.push({ frame: i }, true);
    }
  }, [cast.tv]);
  useEffect(() => {
    if (!cast.live) return;
    const t = setTimeout(() => cast.push({ frame: i }), 200);
    return () => clearTimeout(t);
  }, [i, cast.live]);
  return (
    <div className="frames">
      <p className="lock-prompt">{task.prompt}</p>
      {cast.live && !here ? (
        <div className="cctv-remote" data-remote>
          <span aria-hidden>📺</span>
          <p>{s.cast.remote}</p>
          <button className="btn btn-link" data-act="show-here" onClick={() => setHere(true)}>
            👁 {s.cast.showHere}
          </button>
        </div>
      ) : (
      <div className={`cctv ${task.film ? 'film' : ''}`}>
        <CctvFrame task={task} i={i} />
      </div>
      )}
      <div className="scrub">
        <button className="dial-btn" onClick={() => setI((x) => Math.max(0, x - 1))} aria-label="◀">
          ◀
        </button>
        <input type="range" min={0} max={n - 1} value={i} data-act="scrub" onChange={(e) => setI(Number(e.target.value))} aria-label={s.play.framesHint} />
        <button className="dial-btn" onClick={() => setI((x) => Math.min(n - 1, x + 1))} aria-label="▶">
          ▶
        </button>
      </div>
      <p className="muted small center">
        {f(s.play.frameN, { n: i + 1, m: n })} · {s.play.framesHint}
      </p>
      <p className="question">{task.question}</p>
      <div className="options">
        {task.options.map((o) => (
          <button
            key={o.id}
            data-opt={o.id}
            className={`option ${solved && o.id === task.answer ? 'right' : ''} ${wrong.includes(o.id) ? 'wrong' : ''}`}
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
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Interrogatorio

export function Interview({ task, c, solved, onSubmit }: { task: InterviewTask; c: Case; solved: boolean; onSubmit: Submit<string[]> }) {
  const { s, f, lang } = useT();
  const suspect = c.suspects.find((x) => x.id === task.suspectId)!;
  // Cada sospechoso contesta en voz alta con su propia voz (si la voz está activada).
  const who = { gender: suspect.gender, seed: suspect.name };
  const spoke = useRef(false);
  useEffect(
    () => () => {
      if (spoke.current) stopSpeaking();
    },
    [],
  );
  // Las preguntas hechas se guardan: recargar ya no devuelve los nervios a cero.
  const [seq, setSeq] = useDraft<string[]>('asked', solved ? task.answer : [], !solved);
  const run = simulateInterview(task, seq);
  const nerves = run.nerves[run.nerves.length - 1];
  const done = solved || run.ok;
  // Con tele, el interrogatorio va en directo: se ve y se oye allí, y el equipo sugiere preguntas.
  const cast = useCast();
  const auto = useRef(false);
  useEffect(() => {
    if (cast.tv && !solved && !auto.current) {
      auto.current = true;
      cast.push({ asked: seq }, true);
    }
  }, [cast.tv]);
  const ask = async (id: string) => {
    const next = [...seq, id];
    setSeq(next);
    const r = simulateInterview(task, next);
    const reply = task.questions.find((q) => q.id === id)?.reply ?? '';
    if (cast.live) cast.push({ asked: next });
    else spoke.current = speak(r.failed ? [reply, task.lawyer] : reply, lang, who, { interrupt: true }) || spoke.current;
    if (r.ok || r.failed) {
      if (r.ok) feedback('success', [30, 40, 60]);
      else feedback('error', [200, 80, 200]);
      await onSubmit(next);
    }
  };
  const available = task.questions.filter((q) => !run.asked.includes(q.id) && (!q.after || run.asked.includes(q.after)));
  const mood = nerves >= 100 ? '🤬' : nerves >= 75 ? '😰' : nerves >= 45 ? '😟' : '😐';
  return (
    <div className="interview-task">
      <div className="interview">
        <Mugshot person={suspect} name={suspect.name} size={86} mood={nerves >= 100 ? 'angry' : nerves >= 60 ? 'nervous' : 'calm'} />
        <div className="nerves">
          <div className="nerves-head">
            <span>{s.play.nerves}</span>
            <span className="mood">{mood}</span>
          </div>
          <div className="nerves-bar">
            <i style={{ width: `${nerves}%`, background: nerves >= 75 ? 'var(--red)' : nerves >= 45 ? 'var(--tape)' : 'var(--green)' }} />
          </div>
          <p className="muted small">{task.intro}</p>
        </div>
      </div>
      <div className="transcript">
        {run.asked.map((id) => {
          const q = task.questions.find((x) => x.id === id)!;
          return (
            <div key={id}>
              <div className="bubble out">
                <div className="from">{s.play.you}</div>
                {q.text}
              </div>
              <div className="bubble in">
                <div className="from">{suspect.name}</div>
                {q.reply}
              </div>
            </div>
          );
        })}
        {run.failed && !solved && (
          <div className="bubble in lawyer">
            <div className="from">{suspect.name}</div>
            {task.lawyer}
          </div>
        )}
      </div>
      {run.asked.length > 0 && (
        <ListenButton
          text={run.failed && !solved ? task.lawyer : (task.questions.find((q) => q.id === run.asked[run.asked.length - 1])?.reply ?? '')}
          spec={who}
          label={s.voice.repeat}
          className="btn btn-ghost voice-repeat"
        />
      )}
      {done ? (
        <p className="good">✔ {s.play.interviewDone}</p>
      ) : run.failed ? (
        <button
          className="btn btn-ghost btn-block"
          data-act="retry"
          onClick={() => {
            setSeq([]);
            cast.push({ asked: [] });
          }}
        >
          ↺ {s.play.retry}
        </button>
      ) : (
        <div className="questions">
          {available.map((q) => (
            <button key={q.id} className={`option ${cast.tips[q.id] ? 'tipped' : ''}`} data-q={q.id} onClick={() => ask(q.id)}>
              ❓ {q.text}
              {cast.tips[q.id] && <span className="tip-badge">💡 {f(s.cast.tipBy, { name: cast.tips[q.id] })}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
