// Minijuegos de la fase 3: autopsia, huellas, cifrado, cámara fotograma a fotograma e interrogatorio.
import { useEffect, useId, useRef, useState } from 'react';
import { caesar, simulateInterview } from '../game/engine';
import type { BodyTask, BodyZone, Case, CipherTask, FramesTask, InterviewTask, Person, PrintsTask } from '../game/types';
import { useT } from '../i18n';
import { useDraft } from '../lib/draft';
import { Mugshot } from '../ui/Art';
import { Corpse, corpseZones } from '../ui/Corpse';
import { Fingerprint } from '../ui/Fingerprint';
import { feedback } from '../ui/Kit';
import { ListenButton } from '../ui/Listen';
import { speak, stopSpeaking, VOICE_STYLE } from '../lib/voice';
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
  const uid = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const u = (k: string) => `${uid}-${k}`;
  const fr = task.frames[i];
  const film = !!task.film;
  const marks = [];
  for (let cm = 150; cm <= 200; cm += 5) marks.push(cm);
  const fig = fr.fig;
  const fx = fig ? 8 + fig.x : 0;
  const fh = fig ? fig.h * PX_PER_CM : 0;
  const DOOR_TOP = FLOOR - 200 * PX_PER_CM;
  // Motas del celuloide: cambian de un fotograma a otro.
  const specks = film ? Array.from({ length: 6 }, (_, k) => ({ x: ((i + 3) * 53 + k * 71) % 150 + 5, y: ((i + 5) * 29 + k * 37) % 90 + 5, r: 0.3 + ((i + k) % 3) * 0.25 })) : [];
  return (
    <svg viewBox="0 0 160 100" aria-hidden>
      <defs>
        <linearGradient id={u('wall')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={film ? '#211a12' : '#12161b'} />
          <stop offset="1" stopColor={film ? '#33291d' : '#222930'} />
        </linearGradient>
        <radialGradient id={u('lamp')} cx="0.38" cy="0" r="0.75">
          <stop offset="0" stopColor={film ? '#f3dcae' : '#b9cfdc'} stopOpacity="0.16" />
          <stop offset="1" stopColor={film ? '#f3dcae' : '#b9cfdc'} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={u('floor')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={film ? '#3a2e22' : '#262c33'} />
          <stop offset="1" stopColor={film ? '#4a3b2b' : '#323a43'} />
        </linearGradient>
        <linearGradient id={u('void')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#020304" />
          <stop offset="1" stopColor="#11151a" />
        </linearGradient>
        <radialGradient id={u('vig')} cx="0.5" cy="0.5" r="0.72">
          <stop offset="0.62" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity={film ? 0.75 : 0.55} />
        </radialGradient>
        {/* Cámara de baja resolución: imagen algo blanda y ruido de vídeo (o grano de película). */}
        <filter id={u('soft')} x="0" y="0" width="100%" height="100%">
          <feGaussianBlur stdDeviation={film ? 0.32 : 0.22} />
        </filter>
        <filter id={u('noise')} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency={film ? '0.55' : '1.1 0.7'} numOctaves="2" seed={i * 7 + 1} />
          <feColorMatrix
            type="matrix"
            values={film ? '1.1 0 0 0 0  1 0 0 0 0  0.8 0 0 0 0  0 0 0 0 0.13' : '1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 0 0.07'}
          />
        </filter>
        <pattern id={u('scan')} width="2" height="2" patternUnits="userSpaceOnUse">
          <rect width="2" height="1" fill="#000" />
        </pattern>
      </defs>
      <g filter={`url(#${u('soft')})`}>
        <rect width="160" height="100" fill={`url(#${u('wall')})`} />
        <rect width="160" height="100" fill={`url(#${u('lamp')})`} />
        {/* Zócalo y suelo con baldosas en perspectiva */}
        <rect x="0" y={FLOOR - 2.4} width="160" height="2.4" fill={film ? '#2a2016' : '#191d22'} />
        <polygon points="0,100 160,100 140,92 20,92" fill={`url(#${u('floor')})`} />
        {[-60, -30, 0, 30, 60, 90, 120, 150, 180, 210].map((x) => (
          <line key={x} x1={20 + ((x + 20) * 120) / 160} y1="92" x2={x} y2="100" stroke="#000" strokeWidth="0.25" opacity="0.35" />
        ))}
        <line x1="12" y1="96" x2="148" y2="96" stroke="#000" strokeWidth="0.25" opacity="0.3" />
        <line x1="0" y1={FLOOR} x2="160" y2={FLOOR} stroke={film ? '#54442f' : '#3a424c'} strokeWidth="0.6" />
        {/* Ventanas altas con lamas */}
        {[30, 60, 90].map((x) => (
          <g key={x}>
            <rect x={x - 10} y="14" width="18" height="10" fill={film ? '#43362a' : '#2f3741'} />
            <rect x={x - 10} y="14" width="18" height="10" fill={film ? '#f3dcae' : '#9cb6c8'} opacity="0.12" />
            {[16, 18, 20, 22].map((y) => (
              <line key={y} x1={x - 10} x2={x + 8} y1={y} y2={y} stroke="#000" strokeWidth="0.35" opacity="0.45" />
            ))}
            <rect x={x - 10.6} y="13.4" width="19.2" height="11.2" fill="none" stroke="#000" strokeWidth="0.6" opacity="0.5" />
          </g>
        ))}
        {/* Puerta con marco, cuarterones y su sombra */}
        <rect x="109.5" y={DOOR_TOP - 2.5} width="35" height={FLOOR - DOOR_TOP + 2.5} fill={film ? '#3d3022' : '#2b3138'} />
        <rect
          x="112"
          y={DOOR_TOP}
          width="30"
          height={200 * PX_PER_CM}
          fill={fr.door ? `url(#${u('void')})` : '#4a3a2c'}
          stroke="#6a5a48"
          strokeWidth="0.8"
        />
        {!fr.door && (
          <g fill="none" stroke="#000" strokeWidth="0.45" opacity="0.4">
            <rect x="115.5" y={DOOR_TOP + 4} width="23" height="28" rx="0.6" />
            <rect x="115.5" y={DOOR_TOP + 38} width="23" height="30" rx="0.6" />
          </g>
        )}
        {!fr.door && <circle cx="137" cy={FLOOR - 100 * PX_PER_CM} r="1.1" fill="#c9b37a" />}
        {fr.door && <polygon points={`112,${DOOR_TOP} 118,${DOOR_TOP + 3} 118,${FLOOR - 1} 112,${FLOOR}`} fill="#4a3a2c" stroke="#6a5a48" strokeWidth="0.5" />}
        <rect x="146" y={FLOOR - 42} width="2.4" height="3.6" rx="0.3" fill={film ? '#6b5a44' : '#59626c'} />
        {fig && (
          <>
            <ellipse cx={fx} cy={FLOOR + 0.6} rx={fh * 0.16} ry="1.1" fill="#000" opacity="0.5" />
            <g fill="#050607">
              <circle cx={fx} cy={FLOOR - fh + fh * 0.065} r={fh * 0.065} />
              <path
                d={`M${fx - fh * 0.11} ${FLOOR - fh * 0.82} Q${fx} ${FLOOR - fh * 0.88} ${fx + fh * 0.11} ${FLOOR - fh * 0.82} L${fx + fh * 0.09} ${FLOOR - fh * 0.45} L${fx + fh * 0.06} ${FLOOR} L${fx + fh * 0.01} ${FLOOR} L${fx} ${FLOOR - fh * 0.42} L${fx - fh * 0.01} ${FLOOR} L${fx - fh * 0.06} ${FLOOR} L${fx - fh * 0.09} ${FLOOR - fh * 0.45} Z`}
              />
            </g>
          </>
        )}
      </g>
      {/* La regla de alturas se mantiene nítida: es la que se lee. */}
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
      <rect width="160" height="100" filter={`url(#${u('noise')})`} />
      <rect width="160" height="100" fill={`url(#${u('vig')})`} />
      {film ? (
        <>
          {/* Perforaciones de la película, rayas y motas del celuloide */}
          {Array.from({ length: 10 }, (_, k) => (
            <g key={k} fill="#0d0a07">
              <rect x="1" y={3 + k * 10} width="3" height="5" rx="0.8" />
              <rect x="156" y={3 + k * 10} width="3" height="5" rx="0.8" />
            </g>
          ))}
          <line x1={20 + ((i * 37) % 110)} y1="0" x2={22 + ((i * 37) % 110)} y2="100" stroke="#f3e6c4" strokeWidth="0.25" opacity="0.5" />
          <line x1={70 + ((i * 53) % 80)} y1="0" x2={69 + ((i * 53) % 80)} y2="100" stroke="#000" strokeWidth="0.2" opacity="0.4" />
          {specks.map((p, k) => (
            <circle key={k} cx={p.x} cy={p.y} r={p.r} fill={k % 2 ? '#f3e6c4' : '#000'} opacity="0.55" />
          ))}
          <text x="8" y="7" fontSize="4.2" fill="#f3e6c4" fontFamily="Special Elite, Courier Prime, monospace">
            {task.cam} · {fr.t}
          </text>
        </>
      ) : (
        <>
          <rect width="160" height="100" fill={`url(#${u('scan')})`} opacity="0.22" />
          <text x="4" y="7" fontSize="4.2" fill="#7dffa8" fontFamily="Courier Prime, monospace" className="osd">
            {task.cam} · {fr.t}
          </text>
          <circle cx="146.5" cy="5" r="1.8" fill="#e0303f" className="rec" />
          <text x="150" y="6.5" fontSize="3.6" fill="#e8e2d0" fontFamily="Courier Prime, monospace">
            REC
          </text>
        </>
      )}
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

/**
 * Tira de polígrafo: respiración, sudor (respuesta galvánica) y pulso. Solo ilustra los nervios
 * de cada pregunta (no añade información): sube la línea del sudor y se aceleran pulso y respiración.
 */
function Polygraph({ levels }: { levels: number[] }) {
  const W = 240;
  const n = Math.max(6, levels.length + 1);
  const seg = W / n;
  const x0 = W - levels.length * seg;
  const at = (x: number) => {
    // Nervios en x, con una transición suave entre una pregunta y la siguiente.
    const k = (x - x0) / seg;
    const i = Math.max(0, Math.min(levels.length - 1, Math.floor(k)));
    const prev = levels[Math.max(0, i - 1)];
    const t = Math.min(1, Math.max(0, (k - i) * 3));
    return k < 0 ? levels[0] : prev + (levels[i] - prev) * (t * t * (3 - 2 * t));
  };
  const wob = (x: number, k: number) => Math.sin(x * 0.37 + k) * 0.5 + Math.sin(x * 0.11 + k * 2) * 0.7;
  let resp = '';
  let gsr = '';
  let card = '';
  let ph = 0;
  let pc = 0;
  for (let x = 0; x <= W; x += 0.5) {
    const v = at(x) / 100;
    ph += (Math.PI * 2) / (2 * (30 - v * 14));
    pc += 1 / (2 * (12 - v * 5));
    const yr = 12 + Math.sin(ph) * (2.6 + v * 3) + wob(x, 1) * 0.4;
    const yg = 41 - v * 21 + wob(x, 2) * 0.5;
    const f = pc % 1;
    const qrs = f < 0.07 ? -f * 110 : f < 0.14 ? -7.7 + (f - 0.07) * 150 : f < 0.21 ? 2.8 - (f - 0.14) * 40 : 0;
    const tw = f > 0.4 && f < 0.6 ? -Math.sin(((f - 0.4) / 0.2) * Math.PI) * 1.3 : 0;
    const yc = 53 + qrs + tw + wob(x, 3) * 0.15;
    const c = x ? 'L' : 'M';
    resp += `${c}${x} ${yr.toFixed(1)}`;
    gsr += `${c}${x} ${yg.toFixed(1)}`;
    card += `${c}${x} ${yc.toFixed(1)}`;
  }
  return (
    <svg className="polygraph" viewBox={`0 0 ${W} 62`} aria-hidden>
      <rect width={W} height="62" className="pg-paper" />
      {Array.from({ length: W / 5 + 1 }, (_, k) => (
        <line key={k} x1={k * 5} x2={k * 5} y1="0" y2="62" className={k % 5 ? 'pg-grid' : 'pg-grid major'} />
      ))}
      {[6, 26, 44].map((y) => (
        <line key={y} x1="0" x2={W} y1={y} y2={y} className="pg-grid major" />
      ))}
      {levels.slice(1).map((_, k) => (
        <g key={k} className="pg-mark">
          <line x1={x0 + (k + 1) * seg} x2={x0 + (k + 1) * seg} y1="0" y2="5" />
          <text x={x0 + (k + 1) * seg + 1.5} y="4.6">
            {k + 1}
          </text>
        </g>
      ))}
      <path d={resp} className="pg-trace resp" />
      <path d={gsr} className="pg-trace gsr" />
      <path d={card} className="pg-trace card" />
    </svg>
  );
}

/** Contador de la grabación, hh:mm:ss. */
const tc = (sec: number) => [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60].map((v) => String(v).padStart(2, '0')).join(':');

/** Fecha y hora sobreimpresas en la imagen de la cámara de la sala, al segundo. */
function CamClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const p = (v: number) => String(v).padStart(2, '0');
  return (
    <span className="iv-cam-clock" aria-hidden>
      {p(now.getDate())}/{p(now.getMonth() + 1)} {p(now.getHours())}:{p(now.getMinutes())}:{p(now.getSeconds())}
    </span>
  );
}

/** El sospechoso visto por la cámara de la sala de interrogatorios (en el móvil y en la tele). */
export function RoomCam({ suspect, size, mood, nerves }: { suspect: Person; size: number; mood: 'calm' | 'nervous' | 'angry'; nerves?: number }) {
  const { s } = useT();
  return (
    <div className="iv-cam-wrap">
      <div className="iv-cam">
        {/* Fase 41A: con los nervios del medidor, la cara está viva (y la sigue; un testigo no tiene mentiras que delatar). */}
        <Mugshot person={suspect} label={suspect.name} size={size} mood={mood} photo="photo" live={nerves === undefined ? undefined : { nerves, seed: suspect.name }} />
        <span className="iv-cam-rec" aria-hidden>
          <i className="rec-dot" /> REC
        </span>
        <span className="iv-cam-id" aria-hidden>
          {s.play.camRoom}
        </span>
        <CamClock />
      </div>
      <div className="iv-cam-name">{suspect.name}</div>
    </div>
  );
}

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
    // Con tele, la respuesta suena allí; emitido al equipo sin tele, suena en este móvil.
    if (!cast.live || !cast.screen)
      spoke.current = speak(r.failed ? [reply, task.lawyer] : reply, lang, who, { ...VOICE_STYLE.interview(r.nerves[r.nerves.length - 1]), interrupt: true }) || spoke.current;
    if (r.ok || r.failed) {
      if (r.ok) feedback('success', [30, 40, 60]);
      else feedback('error', [200, 80, 200]);
      await onSubmit(next);
    }
  };
  const available = task.questions.filter((q) => !run.asked.includes(q.id) && (!q.after || run.asked.includes(q.after)));
  // Minutos del contador de la grabación: cada pregunta y cada respuesta llevan su tiempo, siempre el mismo.
  const surname = suspect.name.split(' ').slice(-1)[0].toUpperCase();
  const times: number[] = [];
  {
    let t = 4;
    for (const id of [...run.asked, '_end']) {
      const h = [...id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
      t += 18 + (h % 40);
      times.push(t);
      t += 6 + ((h >> 6) % 30);
      times.push(t);
    }
  }
  const mood = nerves >= 100 ? '🤬' : nerves >= 75 ? '😰' : nerves >= 45 ? '😟' : '😐';
  return (
    <div className="interview-task">
      <div className="interview">
        <RoomCam suspect={suspect} size={150} mood={nerves >= 100 ? 'angry' : nerves >= 60 ? 'nervous' : 'calm'} nerves={nerves} />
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
      <Polygraph levels={run.nerves} />
      {/* Transcripción de la grabación: hora del contador, quién habla y lo que dice, a máquina. */}
      <div className="transcript">
        <header className="tr-head">
          <span className="tr-title">{s.play.transcript}</span>
          <span>{suspect.name}</span>
        </header>
        <p className="tr-note">
          [{tc(0)}] {s.play.recStart}
        </p>
        {run.asked.map((id, i) => {
          const q = task.questions.find((x) => x.id === id)!;
          return (
            <div key={id}>
              <div className="bubble out">
                <span className="tr-t">{tc(times[2 * i])}</span>
                <span className="from">{s.play.agentLabel}</span>
                <span className="tr-x">{q.text}</span>
              </div>
              <div className="bubble in">
                <span className="tr-t">{tc(times[2 * i + 1])}</span>
                <span className="from">{surname}</span>
                <span className="tr-x">{q.reply}</span>
              </div>
            </div>
          );
        })}
        {run.failed && !solved && (
          <div className="bubble in lawyer">
            <span className="tr-t">{tc(times[2 * run.asked.length])}</span>
            <span className="from">{surname}</span>
            <span className="tr-x">{task.lawyer}</span>
          </div>
        )}
      </div>
      {run.asked.length > 0 && (
        <ListenButton
          text={run.failed && !solved ? task.lawyer : (task.questions.find((q) => q.id === run.asked[run.asked.length - 1])?.reply ?? '')}
          spec={who}
          style={VOICE_STYLE.interview(nerves)}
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
