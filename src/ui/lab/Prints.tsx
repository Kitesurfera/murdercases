// Fase 63: el laboratorio de huellas. Primero se empolva el objeto con la brocha hasta que sale la huella; después se
// pone su calco encima de cada ficha y se gira hasta ver si las crestas casan. Decidir es cosa de quien mira: el juego
// solo enseña los doce puntos cuando se acierta.
import { useEffect, useMemo, useRef, useState } from 'react';
import { rng } from '../../game/rng';
import type { PrintSpec, PrintsTask } from '../../game/types';
import { useT } from '../../i18n';
import { LAB } from '../../i18n/lab';
import { useDraft } from '../../lib/draft';
import { Fingerprint, PrintTrace, printTurn } from '../Fingerprint';
import { feedback } from '../Kit';

const W = 300;
const H = 426;

/** El objeto a oscuras: la brocha va dejando el polvo y descubre la huella. */
function Dusting({ spec, label, onDone }: { spec: PrintSpec; label: string; onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const cells = useRef(new Set<number>());
  const [out, setOut] = useState(false);
  useEffect(() => {
    const g = ref.current?.getContext('2d');
    if (!g) return;
    // Metal cepillado, con el brillo de lado y el vaho de la huella
    const r = rng(spec.seed);
    const b = g.createLinearGradient(0, 0, W, H);
    b.addColorStop(0, '#2b3038');
    b.addColorStop(0.45, '#59626d');
    b.addColorStop(0.55, '#3c434c');
    b.addColorStop(1, '#171a1f');
    g.fillStyle = b;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 700; i++) {
      g.fillStyle = `rgba(${r.next() > 0.5 ? '255,255,255' : '0,0,0'},${r.next() * 0.07})`;
      g.fillRect(0, r.next() * H, W, 1);
    }
    const v = g.createRadialGradient(W / 2, H * 0.45, 10, W / 2, H * 0.45, 130);
    v.addColorStop(0, 'rgba(225,235,245,.2)');
    v.addColorStop(1, 'rgba(225,235,245,0)');
    g.fillStyle = v;
    g.fillRect(0, 0, W, H);
  }, [spec.seed]);

  const brush = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = ref.current?.getContext('2d');
    if (!g || out) return;
    const r = e.currentTarget.getBoundingClientRect();
    const p = { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    const from = last.current ?? p;
    last.current = p;
    const d = Math.hypot(p.x - from.x, p.y - from.y);
    const n = Math.max(1, Math.ceil(d / 7));
    g.globalCompositeOperation = 'destination-out';
    for (let i = 1; i <= n; i++) {
      const x = from.x + ((p.x - from.x) * i) / n;
      const y = from.y + ((p.y - from.y) * i) / n;
      const q = g.createRadialGradient(x, y, 4, x, y, 42);
      q.addColorStop(0, 'rgba(0,0,0,.3)');
      q.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = q;
      g.fillRect(x - 42, y - 42, 84, 84);
      // Los pelos de la brocha dejan motas sueltas
      g.fillStyle = 'rgba(0,0,0,.75)';
      for (let k = 0; k < 14; k++) {
        const a = Math.random() * 6.283;
        const m = Math.random() * 46;
        g.fillRect(x + Math.cos(a) * m, y + Math.sin(a) * m, 1 + Math.random() * 2, 1 + Math.random() * 2);
      }
      cells.current.add(Math.floor(x / 38) + 100 * Math.floor(y / 38));
    }
    // Basta con pasar por algo más de la mitad
    if (cells.current.size > 42 && !out) {
      setOut(true);
      feedback('stamp', 30);
      setTimeout(onDone, 750);
    }
  };
  return (
    <div className={`dusting ${out ? 'out' : ''}`} data-dusting>
      <Fingerprint spec={spec} size={210} label={label} />
      <canvas
        ref={ref}
        width={W}
        height={H}
        aria-hidden
        onPointerDown={(e) => (e.currentTarget.setPointerCapture(e.pointerId), (last.current = null), feedback('tap'), brush(e))}
        onPointerMove={(e) => (e.buttons || e.pointerType === 'touch') && brush(e)}
        onPointerUp={() => (last.current = null)}
      />
    </div>
  );
}

export function PrintsLab({ task, solved, onSubmit }: { task: PrintsTask; solved: boolean; onSubmit: (id: string) => Promise<boolean> }) {
  const { s, lang } = useT();
  const L = LAB[lang];
  const [dusted, setDusted] = useDraft('dusted', solved, !solved);
  const [pick, setPick] = useDraft<string | null>('pick', solved ? task.answer : null, !solved);
  const [wrong, setWrong] = useDraft<string[]>('wrong', [], !solved);
  const [pos, setPos] = useDraft('trace', { x: 16, y: -9, a: 0 }, !solved);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  // Al acertar, que se vean los doce puntos (el botón queda mucho más abajo)
  const was = useRef(solved);
  useEffect(() => {
    if (solved && !was.current) stage.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    was.current = solved;
  }, [solved]);
  const grab = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const cur = task.options.find((o) => o.id === (solved ? task.answer : pick));
  // La ficha de quien la dejó se dibuja con las mismas crestas que la latente: solo así casan de verdad.
  const card = (id: string, spec: PrintSpec): PrintSpec => (id === task.answer ? { ...task.latent, latent: false } : spec);
  // Al resolver, el calco se coloca solo en su sitio
  const fit = cur ? printTurn(card(cur.id, cur.spec)) - printTurn(task.latent) : 0;
  const t = solved ? { x: 0, y: 0, a: fit } : pos;
  const points = useMemo(() => {
    const r = rng(task.latent.seed ^ 0x77);
    return Array.from({ length: 12 }, (_, i) => {
      const a = i * 2.4 + r.next();
      const m = 9 + i * 2.5;
      return { x: 50 + Math.cos(a) * m * 0.95, y: 64 + Math.sin(a) * m * 1.25 };
    });
  }, [task.latent.seed]);
  return (
    <div className="prints-task">
      <p className="lock-prompt">{task.prompt}</p>
      {!dusted && !solved ? (
        <>
          <Dusting spec={task.latent} label={s.play.printsLatent} onDone={() => setDusted(true)} />
          <p className="muted small center">🖌 {L.dust}</p>
        </>
      ) : (
        <>
          <div className="compare">
            <div className="compare-latent">
              <Fingerprint spec={task.latent} size={112} label={s.play.printsLatent} />
            </div>
            <div
              className={`compare-stage ${shake ? 'shake' : ''} ${solved ? 'done' : ''}`}
              data-stage
              ref={stage}
              onPointerDown={(e) => {
                if (solved || !cur) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                grab.current = { x: pos.x, y: pos.y, px: e.clientX, py: e.clientY };
              }}
              onPointerMove={(e) => {
                const g = grab.current;
                if (!g) return;
                const k = 100 / e.currentTarget.clientWidth;
                const lim = (v: number) => Math.max(-45, Math.min(45, v));
                setPos((q) => ({ ...q, x: lim(g.x + (e.clientX - g.px) * k), y: lim(g.y + (e.clientY - g.py) * k) }));
              }}
              onPointerUp={() => (grab.current = null)}
              onPointerCancel={() => (grab.current = null)}
            >
              {cur ? (
                <>
                  <Fingerprint spec={card(cur.id, cur.spec)} size={200} label={cur.label} />
                  <div className="trace" style={{ transform: `translate(${t.x}%, ${(t.y * 100) / 130}%) rotate(${t.a}deg)` }}>
                    <PrintTrace spec={task.latent} color="#e0182c" />
                  </div>
                  {solved && (
                    <svg viewBox="0 0 100 130" className="points" aria-hidden>
                      {points.map((p, i) => (
                        <g key={i} style={{ animationDelay: `${0.5 + i * 0.09}s` }}>
                          <circle cx={p.x} cy={p.y} r="2.6" />
                          <text x={p.x + 3.4} y={p.y + 1.6}>
                            {i + 1}
                          </text>
                        </g>
                      ))}
                    </svg>
                  )}
                </>
              ) : (
                <p>{L.chooseCard}</p>
              )}
            </div>
          </div>
          {cur && !solved && (
            <label className="turn">
              <span className="muted small">{L.overlay}</span>
              <input type="range" min={-60} max={60} step={0.5} value={pos.a} data-act="turn" aria-label={L.turn} onChange={(e) => setPos((q) => ({ ...q, a: Number(e.target.value) }))} />
            </label>
          )}
          {solved && <p className="points-ok">{L.twelve}</p>}
        </>
      )}
      <p className="question">{s.play.printsPick}</p>
      <div className="print-options">
        {task.options.map((o) => (
          <button
            key={o.id}
            data-opt={o.id}
            className={`print-opt ${pick === o.id ? 'picked' : ''} ${wrong.includes(o.id) ? 'wrong' : ''} ${solved && o.id === task.answer ? 'right' : ''}`}
            disabled={solved || wrong.includes(o.id)}
            onClick={() => (setPick(o.id), feedback('tap'))}
          >
            <Fingerprint spec={card(o.id, o.spec)} size={84} label={o.label} />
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
              setShake(true);
              setTimeout(() => setShake(false), 500);
            }
          }}
        >
          🔍 {L.same}
        </button>
      )}
    </div>
  );
}
