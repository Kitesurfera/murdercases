// Minijuegos de la fase 3: autopsia, huellas, cifrado, cámara fotograma a fotograma e interrogatorio.
import { useState } from 'react';
import { caesar, simulateInterview } from '../game/engine';
import type { BodyTask, BodyZone, Case, CipherTask, FramesTask, InterviewTask, PrintsTask } from '../game/types';
import { useT } from '../i18n';
import { Mugshot } from '../ui/Art';
import { Fingerprint } from '../ui/Fingerprint';
import { feedback } from '../ui/Kit';

type Submit<T> = (a: T) => Promise<boolean>;

// ---------------------------------------------------------------- Autopsia

const ZONE_POS: Record<BodyZone, { x: number; y: number }[]> = {
  head: [{ x: 50, y: 10 }],
  neck: [{ x: 50, y: 20 }],
  chest: [{ x: 50, y: 31 }],
  abdomen: [{ x: 50, y: 44 }],
  arms: [
    { x: 30, y: 33 },
    { x: 70, y: 33 },
  ],
  hands: [
    { x: 22, y: 52 },
    { x: 78, y: 52 },
  ],
  legs: [
    { x: 44, y: 76 },
    { x: 56, y: 76 },
  ],
  pocket: [{ x: 60, y: 56 }],
};

export function BodyExam({ task, solved, onSubmit }: { task: BodyTask; solved: boolean; onSubmit: Submit<BodyZone[]> }) {
  const { s, f } = useT();
  const [examined, setExamined] = useState<BodyZone[]>(solved ? task.regions.map((r) => r.id) : []);
  const [marked, setMarked] = useState<BodyZone[]>(solved ? task.answer : []);
  const [current, setCurrent] = useState<BodyZone | null>(null);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const region = task.regions.find((r) => r.id === current);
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
      <div className={`morgue ${shake ? 'shake' : ''}`}>
        <svg viewBox="0 0 100 100" className="body-svg" aria-hidden>
          <rect x="6" y="2" width="88" height="96" rx="6" className="slab" />
          <g className="body-shape">
            <circle cx="50" cy="10" r="6.5" />
            <rect x="47" y="15" width="6" height="6" rx="2" />
            <path d="M36 21 Q50 18 64 21 L66 50 Q50 54 34 50 Z" />
            <path d="M36 22 Q29 24 27 32 L21 50 Q20 54 23 54 L30 36 Z" />
            <path d="M64 22 Q71 24 73 32 L79 50 Q80 54 77 54 L70 36 Z" />
            <path d="M35 50 Q50 55 65 50 L63 92 Q58 95 54 92 L51 62 L49 62 L46 92 Q42 95 37 92 Z" />
          </g>
          <path d="M34 50 Q50 54 66 50 L66 58 Q50 62 34 58 Z" className="sheet-cloth" />
        </svg>
        {task.regions.flatMap((r) =>
          (ZONE_POS[r.id] ?? []).map((p, i) => (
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
  const [pick, setPick] = useState<string | null>(solved ? task.answer : null);
  const [wrong, setWrong] = useState<string[]>([]);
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
  const [k, setK] = useState(solved ? Number(task.answer) : 0);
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

export function FramesViewer({ task, solved, onSubmit }: { task: FramesTask; solved: boolean; onSubmit: Submit<string> }) {
  const { s, f, lang } = useT();
  const [i, setI] = useState(0);
  const [wrong, setWrong] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const fr = task.frames[i];
  const n = task.frames.length;
  const marks = [];
  for (let cm = 150; cm <= 200; cm += 5) marks.push(cm);
  const fig = fr.fig;
  const fx = fig ? 8 + fig.x : 0;
  const fh = fig ? fig.h * PX_PER_CM : 0;
  return (
    <div className="frames">
      <p className="lock-prompt">{task.prompt}</p>
      <div className="cctv">
        <svg viewBox="0 0 160 100" aria-hidden>
          <rect width="160" height="100" fill="#1b2026" />
          <polygon points="0,100 160,100 140,92 20,92" fill="#262c33" />
          <line x1="0" y1={FLOOR} x2="160" y2={FLOOR} stroke="#3a424c" strokeWidth="0.6" />
          {[30, 60, 90].map((x) => (
            <rect key={x} x={x - 10} y="14" width="18" height="10" fill="#2f3741" />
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
          <rect width="160" height="100" fill="url(#scan)" opacity="0.25" />
          <text x="4" y="7" fontSize="4.2" fill="#7dffa8" fontFamily="Courier Prime, monospace">
            {task.cam} · {fr.t}
          </text>
          <circle cx="152" cy="5" r="1.8" fill="#e0303f" className="rec" />
          <defs>
            <pattern id="scan" width="2" height="2" patternUnits="userSpaceOnUse">
              <rect width="2" height="1" fill="#000" />
            </pattern>
          </defs>
        </svg>
      </div>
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
  const { s } = useT();
  const suspect = c.suspects.find((x) => x.id === task.suspectId)!;
  const [seq, setSeq] = useState<string[]>(solved ? task.answer : []);
  const run = simulateInterview(task, seq);
  const nerves = run.nerves[run.nerves.length - 1];
  const done = solved || run.ok;
  const ask = async (id: string) => {
    const next = [...seq, id];
    setSeq(next);
    const r = simulateInterview(task, next);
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
        <Mugshot seed={suspect.avatar} name={suspect.name} size={86} />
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
      {done ? (
        <p className="good">✔ {s.play.interviewDone}</p>
      ) : run.failed ? (
        <button className="btn btn-ghost btn-block" data-act="retry" onClick={() => setSeq([])}>
          ↺ {s.play.retry}
        </button>
      ) : (
        <div className="questions">
          {available.map((q) => (
            <button key={q.id} className="option" data-q={q.id} onClick={() => ask(q.id)}>
              ❓ {q.text}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
