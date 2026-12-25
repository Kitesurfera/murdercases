// Fase 64: el dictamen. Una pregunta de elegir se contesta rellenando un informe: arriba, lo que ya se ha averiguado;
// en medio, el instrumento que toque (el reloj, los retratos, el golpe visto desde arriba) y abajo la firma. Se elige y
// se firma aparte, así que un toque de más no cuesta un error.
import { useRef, useState } from 'react';
import { sideHit, toolOf, type Hand } from '../../game/verdict';
import type { Case, ChoiceTask } from '../../game/types';
import { useT } from '../../i18n';
import { DESK } from '../../i18n/desk';
import { LAB } from '../../i18n/lab';
import { useDraft } from '../../lib/draft';
import { Mugshot } from '../Art';
import { DocView } from '../Doc';
import { feedback } from '../Kit';

/** El reloj del despacho: se ponen las agujas en una de las horas señaladas. */
function Clock({ at, pick, onPick, locked }: { at: [string, number][]; pick: string | null; onPick: (id: string) => void; locked: boolean }) {
  const now = at.find(([id]) => id === pick)?.[1];
  const m = now ?? 10 * 60 + 9;
  // Las agujas van por el camino corto, sin dar la vuelta entera al pasar de las doce
  const last = useRef({ h: (m / 720) * 360, m: (m % 60) * 6 });
  const near = (from: number, to: number) => from + ((((to - from) % 360) + 540) % 360) - 180;
  last.current = { h: near(last.current.h, (m / 720) * 360), m: near(last.current.m, (m % 60) * 6) };
  const drag = (e: React.PointerEvent<SVGSVGElement>) => {
    if (locked) return;
    const r = e.currentTarget.getBoundingClientRect();
    const a = (Math.atan2(e.clientX - r.left - r.width / 2, -(e.clientY - r.top - r.height / 2)) * 180) / Math.PI;
    const gap = (v: number) => Math.abs((((a - (v / 720) * 360) % 360) + 540) % 360 - 180);
    const best = [...at].sort((x, y) => gap(x[1]) - gap(y[1]))[0];
    if (best && best[0] !== pick) onPick(best[0]);
  };
  const p = (deg: number, r: number) => ({ x: 100 + Math.sin((deg * Math.PI) / 180) * r, y: 100 - Math.cos((deg * Math.PI) / 180) * r });
  return (
    <svg viewBox="0 0 200 200" className="vd-clock" aria-hidden onPointerDown={(e) => (e.currentTarget.setPointerCapture(e.pointerId), drag(e))} onPointerMove={(e) => (e.buttons || e.pointerType === 'touch') && drag(e)}>
      <defs>
        <radialGradient id="vd-rim" cx="0.35" cy="0.25" r="0.95">
          <stop offset="0" stopColor="#f7e2a4" />
          <stop offset="0.5" stopColor="#b98a3c" />
          <stop offset="1" stopColor="#4d3410" />
        </radialGradient>
        <radialGradient id="vd-face" cx="0.45" cy="0.35" r="0.8">
          <stop offset="0" stopColor="#fffdf5" />
          <stop offset="1" stopColor="#dfd2b2" />
        </radialGradient>
      </defs>
      <circle cx="100" cy="100" r="98" fill="url(#vd-rim)" />
      <circle cx="100" cy="100" r="87" fill="#2a1d0a" />
      <circle cx="100" cy="100" r="85" fill="url(#vd-face)" />
      {Array.from({ length: 60 }, (_, i) => {
        const [a, b] = [p(i * 6, 82), p(i * 6, i % 5 ? 79 : 74)];
        return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#2b2013" strokeWidth={i % 5 ? 0.8 : 2.4} />;
      })}
      {['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].map((n, i) => {
        const q = p(i * 30, 63);
        return (
          <text key={n} x={q.x} y={q.y} className="vd-num">
            {n}
          </text>
        );
      })}
      {/* Las horas posibles: chinchetas rojas en el borde, donde quedaría la aguja corta */}
      {at.map(([id, v]) => {
        const q = p((v / 720) * 360, 91.5);
        return <circle key={id} cx={q.x} cy={q.y} r={id === pick ? 6 : 4.4} fill={id === pick ? '#ffd23a' : '#d61f33'} stroke="#2a0a0e" strokeWidth="1.4" />;
      })}
      <g className="vd-hand" style={{ transform: `rotate(${last.current.h}deg)`, opacity: now === undefined ? 0.35 : 1 }}>
        <path d="M100 112 L95.5 98 L98.5 58 L100 50 L101.5 58 L104.5 98 Z" fill="#1d160c" />
      </g>
      <g className="vd-hand" style={{ transform: `rotate(${last.current.m}deg)`, opacity: now === undefined ? 0.35 : 1 }}>
        <path d="M100 116 L97 98 L99 34 L100 24 L101 34 L103 98 Z" fill="#1d160c" />
      </g>
      <circle cx="100" cy="100" r="5.5" fill="#b98a3c" stroke="#2b1c06" />
    </svg>
  );
}

/** El golpe visto desde arriba: quién pega, con qué mano y dónde cae según estén de frente o por detrás. */
function Strike({ hand, front, onFront, L }: { hand: Hand | null; front: boolean; onFront: (f: boolean) => void; L: (typeof LAB)['es'] }) {
  const h = hand === 'R' || hand === 'L' ? hand : null;
  const dir = h === 'L' ? -1 : 1;
  const side = h && sideHit(h, front);
  const body = (color: string, hair: string) => (
    <>
      <ellipse cx="0" cy="4" rx="46" ry="19" fill={color} />
      <ellipse cx="0" cy="0" rx="19" ry="22" fill="#d9a986" />
      <path d="M-19 0 C-19 26 19 26 19 0 C16 -8 -16 -8 -19 0 Z" fill={hair} />
      <path d="M-4 -21 L0 -28 L4 -21 Z" fill="#d9a986" />
    </>
  );
  return (
    <div className="vd-strike">
      <svg viewBox="0 0 260 220" aria-hidden>
        <rect width="260" height="220" rx="10" fill="#22303a" />
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d={`M${i * 24} 0 V220 M0 ${i * 24} H260`} stroke="#ffffff0d" />
        ))}
        <g className="vd-victim" style={{ transform: `translate(130px, 58px) rotate(${front ? 180 : 0}deg)` }}>{body('#6d7884', '#4a3423')}</g>
        <g transform="translate(130 176)">{body('#14181d', '#0c0d0f')}</g>
        {h && (
          <g key={`${h}${front}`} className="vd-arm">
            <path d={`M${130 + dir * 42} 176 C${130 + dir * 72} 150 ${130 + dir * 64} 96 ${130 + dir * 24} 62`} fill="none" stroke="#14181d" strokeWidth="15" strokeLinecap="round" />
            <path d={`M${130 + dir * 86} 150 C${130 + dir * 98} 110 ${130 + dir * 72} 66 ${130 + dir * 34} 54`} fill="none" stroke="#ffd23a" strokeWidth="3" strokeDasharray="7 6" />
            <circle cx={130 + dir * 20} cy="58" r="10" fill="#e0182c" />
            <circle cx={130 + dir * 20} cy="58" r="17" fill="none" stroke="#e0182c" strokeWidth="2.5" />
          </g>
        )}
        <text x="130" y="18" className="vd-tag">
          {L.victim}
        </text>
        <text x="130" y="214" className="vd-tag">
          {L.attacker}
        </text>
      </svg>
      <div className="vd-toggle" role="group">
        {[true, false].map((v) => (
          <button key={String(v)} type="button" className={`chip ${front === v ? 'active' : ''}`} aria-pressed={front === v} data-front={v ? 1 : 0} onClick={() => (onFront(v), feedback('tap'))}>
            {v ? L.facing : L.behind}
          </button>
        ))}
      </div>
      <p className="muted small center">{side ? (side === 'R' ? L.hitsRight : L.hitsLeft) : L.tryHand}</p>
    </div>
  );
}

export function Verdict({ task, c, solved, onSubmit }: { task: ChoiceTask; c: Case; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, lang } = useT();
  const L = LAB[lang];
  const D = DESK[lang];
  const tool = toolOf(c, task);
  const [wrong, setWrong] = useDraft<string[]>('choice-no', [], !solved);
  const [picked, setPick] = useDraft<string | null>('choice-pick', null, !solved);
  const [front, setFront] = useDraft('choice-front', true, !solved);
  const [busy, setBusy] = useState(false);
  const [slam, setSlam] = useState(false);
  const pick = solved ? task.answer : picked;
  const chosen = task.options.find((o) => o.id === pick);
  // Lo que ya se sabe por las tareas que abrieron esta (solo lo del mismo papel, o lo que es de todos)
  const known = task.doc
    ? []
    : (task.requires ?? [])
        .flatMap((id) => c.tasks.filter((t) => t.id === id))
        .flatMap((t) => t.reveals.map((r) => c.clues[r]).filter((k) => k && (!k.private || t.role === task.role)))
        .slice(0, 3);
  const choose = (id: string) => {
    if (solved || wrong.includes(id)) return;
    setPick(id);
    feedback('tap', 8);
  };
  const sign = async () => {
    if (!picked) return;
    setBusy(true);
    const ok = await onSubmit(picked);
    setBusy(false);
    if (ok) return;
    setWrong((w) => [...w, picked]);
    setPick(null);
    setSlam(true);
    setTimeout(() => setSlam(false), 500);
  };
  return (
    <div className="dictum" data-tool={tool.kind}>
      {task.doc && <DocView doc={task.doc} />}
      <p className="question">{task.question}</p>
      <div className={`vd-paper ${slam ? 'shake' : ''} ${solved ? 'signed' : ''}`}>
        <header>
          <b>{tool.kind === 'cause' ? L.certificate : L.report}</b>
          <small>{s.roles[task.role]}</small>
        </header>
        {tool.kind === 'cause' && (
          <p className="vd-row">
            <i>{L.victim}</i>
            <span>
              {c.victim.name}
              {c.victim.age ? ` · ${c.victim.age}` : ''}
            </span>
          </p>
        )}
        {known.length > 0 && (
          <div className="vd-known">
            <i>{L.findings}</i>
            <ul>
              {known.map((k) => (
                <li key={k.id}>{k.text}</li>
              ))}
            </ul>
          </div>
        )}
        {tool.kind === 'clock' && <Clock at={task.options.filter((o) => !wrong.includes(o.id)).map((o) => [o.id, tool.at[o.id]])} pick={pick} onPick={choose} locked={solved} />}
        {tool.kind === 'hand' && <Strike hand={pick ? tool.hand[pick] : null} front={front} onFront={setFront} L={L} />}
        <div className={`vd-options ${tool.kind === 'faces' ? 'faces' : tool.kind === 'clock' && task.options.every((o) => o.label.length < 9) ? 'short' : ''}`}>
          {task.options.map((o) => {
            const no = wrong.includes(o.id);
            const who = tool.kind === 'faces' ? c.suspects.find((x) => x.id === tool.who[o.id]) : undefined;
            return (
              <button key={o.id} type="button" data-opt={o.id} aria-pressed={pick === o.id} className={`${pick === o.id ? 'on' : ''} ${no ? 'no' : ''} ${solved && pick !== o.id ? 'rest' : ''}`} disabled={solved || busy || no} onClick={() => choose(o.id)}>
                {who && <Mugshot person={who} size={64} />}
                <span>{o.label}</span>
                {no && <em>{D.no}</em>}
              </button>
            );
          })}
        </div>
        <p className="vd-row vd-sign">
          <i>{task.title}</i>
          <span className={chosen ? '' : 'blank'}>{chosen?.label.split(',')[0] ?? '\u00a0'}</span>
        </p>
        {solved && (
          <>
            <b className="vd-stamp">{D.yes}</b>
            <svg viewBox="0 0 120 40" className="vd-name" aria-hidden>
              <path d="M4 28 C14 4 22 6 18 24 C16 36 26 30 32 20 C36 12 40 14 38 24 C38 32 46 26 50 20 C54 14 58 18 56 24 C56 30 64 26 70 16 C74 8 80 8 76 22 C74 32 84 26 92 18 C98 12 102 20 116 10" pathLength="1" />
            </svg>
          </>
        )}
      </div>
      {!solved && (
        <button className="btn btn-primary btn-block" data-act="sign" disabled={!picked || busy} onClick={sign}>
          ✍️ {L.sign}
        </button>
      )}
    </div>
  );
}
