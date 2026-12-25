// Fase 63: la rueda de cifrado, dos discos de latón. El de dentro se gira con el dedo (o con − y +) y encaja letra a
// letra; el papel se va descifrando debajo.
import { useRef, useState } from 'react';
import { caesar } from '../../game/engine';
import type { CipherTask } from '../../game/types';
import { useT } from '../../i18n';
import { LAB } from '../../i18n/lab';
import { useDraft } from '../../lib/draft';
import { feedback } from '../Kit';

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const STEP = 360 / 26;
const at = (i: number, r: number) => {
  const a = ((i * STEP - 90) * Math.PI) / 180;
  return { x: 150 + Math.cos(a) * r, y: 150 + Math.sin(a) * r };
};

export function CipherWheel({ task, solved, onSubmit }: { task: CipherTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s, lang } = useT();
  const L = LAB[lang];
  const [k, setK] = useDraft('shift', solved ? Number(task.answer) : 0, !solved);
  // Lo girado sin dar la vuelta al llegar a 26 (para que el disco no retroceda) y lo que lleva el dedo
  const [turn, setTurn] = useState(k);
  const [free, setFree] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const grab = useRef<{ a: number; from: number; sum: number } | null>(null);
  const preview = caesar(task.cipher, -k);
  // Por palabras, para que ninguna se parta al final de la línea
  const words = [...task.cipher.matchAll(/\S+/g)].map((m) => ({ at: m.index, text: m[0] }));
  const go = (n: number) => {
    if (solved || n === turn) return;
    setTurn(n);
    setK(((n % 26) + 26) % 26);
    feedback('tap', 8);
  };
  const angle = (e: React.PointerEvent<Element>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return (Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180) / Math.PI;
  };
  // La letra clara que cae bajo la cifrada i es i − k: el disco interior gira k pasos en el sentido del reloj.
  const rot = (free ?? turn) * STEP;
  return (
    <div className="cipher">
      <p className="lock-prompt">{task.prompt}</p>
      <div className={`cipher-text preview ${solved ? 'done' : ''} ${shake ? 'shake' : ''}`} data-plain={preview}>
        {words.map((w) => (
          <span key={w.at} className="word">
            {[...w.text].map((ch, i) => (
              <span key={i}>
                <small>{/[A-Z]/.test(ch) ? ch : '\u00a0'}</small>
                <b>{preview[w.at + i]}</b>
              </span>
            ))}
          </span>
        ))}
      </div>
      <div className="wheel-row">
        <button className="dial-btn" onClick={() => go(turn - 1)} disabled={solved} aria-label="−">
          −
        </button>
        <svg
          viewBox="0 0 300 300"
          className={`cipher-wheel ${solved ? 'done' : ''}`}
          role="slider"
          aria-label={s.play.cipherShift}
          aria-valuemin={0}
          aria-valuemax={25}
          aria-valuenow={k}
          onPointerDown={(e) => {
            if (solved) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            grab.current = { a: angle(e), from: turn, sum: 0 };
          }}
          onPointerMove={(e) => {
            const g = grab.current;
            if (!g) return;
            const a = angle(e);
            g.sum += ((a - g.a + 540) % 360) - 180;
            g.a = a;
            const f = g.from + g.sum / STEP;
            setFree(f);
            go(Math.round(f));
          }}
          onPointerUp={() => ((grab.current = null), setFree(null))}
          onPointerCancel={() => ((grab.current = null), setFree(null))}
        >
          <defs>
            <radialGradient id="cw-out" cx="0.38" cy="0.3" r="0.85">
              <stop offset="0" stopColor="#f6dc94" />
              <stop offset="0.45" stopColor="#c89a45" />
              <stop offset="1" stopColor="#6b4717" />
            </radialGradient>
            <radialGradient id="cw-in" cx="0.62" cy="0.7" r="0.9">
              <stop offset="0" stopColor="#5a4a35" />
              <stop offset="0.5" stopColor="#33291c" />
              <stop offset="1" stopColor="#15100a" />
            </radialGradient>
            <linearGradient id="cw-hub" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#fbeab8" />
              <stop offset="1" stopColor="#7a5520" />
            </linearGradient>
          </defs>
          <circle cx="150" cy="150" r="148" fill="#3b270c" />
          <circle cx="150" cy="150" r="145" fill="url(#cw-out)" />
          {[143, 101].map((r) => (
            <circle key={r} cx="150" cy="150" r={r} fill="none" stroke="#4a3010" strokeWidth="1.4" />
          ))}
          {ABC.map((ch, i) => {
            const p = at(i, 122);
            const [a, b] = [at(i + 0.5, 102), at(i + 0.5, 142)];
            return (
              <g key={ch}>
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#4a3010" strokeWidth="0.9" opacity="0.7" />
                <text x={p.x} y={p.y} transform={`rotate(${i * STEP} ${p.x} ${p.y})`} className="cw-out">
                  {ch}
                </text>
              </g>
            );
          })}
          <g className={free === null ? 'cw-turn' : ''} style={{ transform: `rotate(${rot}deg)`, transformOrigin: '150px 150px' }}>
            <circle cx="150" cy="150" r="99" fill="url(#cw-in)" stroke="#0c0804" strokeWidth="2" />
            {ABC.map((ch, i) => {
              const p = at(i, 82);
              const [a, b] = [at(i + 0.5, 66), at(i + 0.5, 98)];
              return (
                <g key={ch}>
                  <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#e7c878" strokeWidth="0.7" opacity="0.4" />
                  <text x={p.x} y={p.y} transform={`rotate(${i * STEP} ${p.x} ${p.y})`} className="cw-in">
                    {ch}
                  </text>
                </g>
              );
            })}
            <circle cx="150" cy="150" r="64" fill="none" stroke="#e7c878" strokeWidth="0.8" opacity="0.5" />
            {/* El asa: por aquí se coge */}
            {Array.from({ length: 30 }, (_, i) => {
              const [a, b] = [at((i * 26) / 30, 50), at((i * 26) / 30, 60)];
              return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#e7c878" strokeWidth="2" strokeLinecap="round" opacity="0.55" />;
            })}
          </g>
          <circle cx="150" cy="150" r="42" fill="url(#cw-hub)" stroke="#3b270c" strokeWidth="1.5" />
          <text x="150" y="146" className="cw-k">
            {k}
          </text>
          <text x="150" y="172" className="cw-kl">
            {`${ABC[k]} → A`}
          </text>
          {/* La ventanilla de arriba */}
          <path d="M134 3 L166 3 L163 101 L137 101 Z" fill="none" stroke="#b3121f" strokeWidth="2.6" strokeLinejoin="round" />
        </svg>
        <button className="dial-btn" onClick={() => go(turn + 1)} disabled={solved} aria-label="+">
          +
        </button>
      </div>
      {!solved && <p className="muted small center">{L.wheel}</p>}
      {!solved && (
        <button
          className="btn btn-primary btn-block"
          data-act="check"
          disabled={busy || k === 0}
          onClick={async () => {
            setBusy(true);
            const ok = await onSubmit(String(k));
            setBusy(false);
            if (!ok) {
              setShake(true);
              setTimeout(() => setShake(false), 500);
            }
          }}
        >
          🔓 {s.play.cipherSubmit}
        </button>
      )}
    </div>
  );
}
