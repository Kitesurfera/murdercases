// La escena en primera persona en el móvil (fase 59): palanca para andar, el dedo para mirar, linterna o luz UV, y un
// botón cuando se tiene una prueba delante. Si hay una tele en la sala, el equipo lo ve por la cámara de pecho. En un
// ordenador, WASD y el ratón. Se carga aparte (React.lazy), como la maqueta.
import { useEffect, useRef, useState } from 'react';
import type { Case, DioramaTask, SearchTask } from '../game/types';
import { TRAIL_MAX, TRAIL_MS, pack } from '../game/walk';
import { WALK } from '../i18n/walk';
import { useT } from '../i18n';
import { REAL_SIZE } from '../game/roomLayout';
import { SHOUT_ICON, useCast } from '../ui/Cast';
import { Loading, buzz, feedback } from '../ui/Kit';
import { buildRoom } from './diorama';
import { sceneInfo } from './era';
import { loadScene } from './places';
import { SceneSound, type Vec3, prefetchScene } from './sceneSound';
import type { LightMode } from './sceneViewer';
import { Walk } from './walk/engine';

const SEND_MS = 1400;
const fine = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: fine)').matches;

export default function WalkView({ c, task, found, reveal, onFind, onClose, onFail }: { c: Case; task: SearchTask; found: string[]; reveal: boolean; onFind: (id: string) => void; onClose: () => void; onFail: () => void }) {
  const { s, f, lang } = useT();
  const W = WALK[lang];
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stickRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLElement>(null);
  const walkRef = useRef<Walk | null>(null);
  const [ready, setReady] = useState(false);
  const [near, setNear] = useState<string | null>(null);
  const [held, setHeld] = useState<string | null>(null);
  const [light, setLight] = useState<LightMode>('torch');
  const [flash, setFlash] = useState(0);
  const [arrow, setArrow] = useState<'left' | 'right' | 'here' | null>(null);
  const mouse = useRef(fine());
  const cast = useCast();
  const live = useRef({ cast, onFind, found, onFail });
  live.current = { cast, onFind, found, onFail };
  const items = task.scene.items;
  const all = found.length >= items.length;
  // Volver a entrar con todo encontrado: a pasear sin más
  const [visit] = useState(all);

  useEffect(() => {
    let alive = true;
    let stop: (() => void) | null = null;
    (async () => {
      const d = c.tasks.find((t): t is DioramaTask => t.kind === 'diorama');
      const canvas = canvasRef.current;
      if (!d || !canvas) throw new Error('sin escena');
      const info = sceneInfo(c, () => true);
      const tex = await loadScene(info.place);
      if (!alive) return;
      const room = buildRoom(d.scene, undefined, undefined, { ...info, tex });
      const w = new Walk(canvas, room, d.scene, items, live.current.found);
      walkRef.current = w;
      (window as any).__walk = w; // para las pruebas
      const v = w.viewer;
      // El sonido de la sala, con los pasos propios
      let snd: SceneSound | null = null;
      if (v.sound) {
        const spots: Record<string, Vec3> = {};
        for (const [k, p] of Object.entries(v.sound.spots)) if (p) spots[k] = v.meterPoint(p);
        snd = new SceneSound(v.sound.plan, spots, true, REAL_SIZE[d.scene.kind] / 2, !!v.sound.blind);
        prefetchScene(snd.ids());
        v.clockTime = () => snd!.clockSeconds();
        v.onStrike = (delay, n) => snd!.thunder(delay, n);
      }
      const vis = () => {
        const on = document.visibilityState === 'visible';
        v.live = on;
        snd?.setActive(on);
      };
      vis();
      document.addEventListener('visibilitychange', vis);
      // Lo que va a la tele
      let trail: ReturnType<typeof pack>[] = [];
      let lastPt = 0;
      let lastSend = 0;
      let n = 0;
      let sent = '';
      let raf = 0;
      let was: string | null = null;
      let wasHeld: string | null = null;
      let wasArrow: string | null = null;
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        keys(w);
        if (w.tick(now)) {
          const e = v.ear();
          snd?.listen(e.pos, e.fwd, e.up);
        }
        const id = w.near?.id ?? null;
        if (id !== was) {
          was = id;
          setNear(id);
          if (id) buzz(25);
        }
        const h = w.held && !w.held.back ? w.held.spot.id : null;
        if (h !== wasHeld) {
          wasHeld = h;
          setHeld(h);
        }
        const hs = w.reveal && !w.held ? w.hintSide() : null;
        const ar = !hs ? null : Math.abs(hs.side) < 0.35 ? 'here' : hs.side > 0 ? 'left' : 'right';
        if (ar !== wasArrow) setArrow((wasArrow = ar) as typeof arrow);
        const L = live.current;
        if (!L.cast.tv && !L.cast.live) return;
        if (now - lastPt >= TRAIL_MS) {
          lastPt = now;
          trail.push(pack(w.held ? w.held.from : w.pose));
          if (trail.length > TRAIL_MAX) trail.shift();
        }
        if (now - lastSend >= SEND_MS && trail.length) {
          lastSend = now;
          const state = { l: v.lightMode, f: L.found, ...(h ? { h } : {}) };
          const key = JSON.stringify([trail[trail.length - 1], state]);
          // Quieto y sin novedades, no se manda nada
          if (key !== sent || n === 0) {
            L.cast.push({ walk: { n, p: trail, ...state } }, n === 0);
            n++;
            sent = key;
          }
          trail = [];
        }
      };
      raf = requestAnimationFrame(loop);
      setReady(true);
      stop = () => {
        cancelAnimationFrame(raf);
        document.removeEventListener('visibilitychange', vis);
        snd?.dispose();
        w.dispose();
        v.renderer.forceContextLoss();
        walkRef.current = null;
        if ((window as any).__walk === w) (window as any).__walk = null;
      };
      if (!alive) stop();
    })().catch((e) => {
      console.warn(e);
      if (alive) live.current.onFail();
    });
    return () => {
      alive = false;
      stop?.();
    };
  }, []);

  useEffect(() => {
    if (walkRef.current) walkRef.current.reveal = reveal;
  }, [reveal, ready]);
  const changeLight = (m: LightMode) => {
    setLight(m);
    walkRef.current?.setLight(m);
    feedback('tap', 15);
  };
  // Con todo encontrado, se enciende la luz
  useEffect(() => {
    if (all && ready && !held) {
      setLight('day');
      walkRef.current?.setLight('day');
    }
  }, [all, ready, held]);

  const examine = () => {
    const w = walkRef.current;
    if (!w?.near) return;
    w.examine(w.near, performance.now());
    feedback('tap', [20, 30, 20]);
  };
  const leave = () => {
    const w = walkRef.current;
    const id = w?.held?.spot.id;
    if (!w || !id || w.held!.back) return;
    w.putBack(performance.now());
    setFlash((n) => n + 1);
    feedback('shutter', 40);
    live.current.onFind(id);
  };

  // ——— Teclado (ordenador) ———
  const down = useRef(new Set<string>());
  const keys = (w: Walk) => {
    const k = down.current;
    if (touch.current.stick !== null) return;
    const on = (...c: string[]) => (c.some((x) => k.has(x)) ? 1 : 0);
    w.stick = { x: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), y: on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') };
  };
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      if (/^(Key[WASDE]|Arrow|Enter|Space)/.test(e.code) && !(e.target as HTMLElement)?.closest?.('button')) e.preventDefault();
      if (e.code === 'Escape') return onClose();
      if ((e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') && !e.repeat && !(e.target as HTMLElement)?.closest?.('button')) return walkRef.current?.held ? leave() : examine();
      down.current.add(e.code);
    };
    const ku = (e: KeyboardEvent) => down.current.delete(e.code);
    const blur = () => down.current.clear();
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      window.removeEventListener('blur', blur);
    };
  }, []);

  // ——— Dedos: uno en la palanca y otro mirando ———
  const touch = useRef<{ stick: number | null; look: number | null; x: number; y: number }>({ stick: null, look: null, x: 0, y: 0 });
  const knob = (dx: number, dy: number) => {
    const r = 46;
    const l = Math.hypot(dx, dy);
    const k = l > r ? r / l : 1;
    if (knobRef.current) knobRef.current.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    if (walkRef.current) walkRef.current.stick = { x: (dx * k) / r, y: (-dy * k) / r };
  };
  const stickMove = (e: React.PointerEvent) => {
    const b = stickRef.current?.getBoundingClientRect();
    if (!b) return;
    knob(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2);
  };
  const T = touch.current;

  const item = items.find((i) => i.id === held);
  const uvLeft = items.some((i) => i.uv && !found.includes(i.id));
  const say = cast.say && Date.now() - cast.say.at < 6000 ? cast.say : null;
  return (
    <div className={`walk ${light === 'uv' ? 'uv-on' : ''} ${ready ? 'ready' : ''}`} role="dialog" aria-label={task.title} data-walk={task.id}>
      <canvas
        ref={canvasRef}
        className="walk-canvas"
        onPointerDown={(e) => {
          if (T.look !== null) return;
          T.look = e.pointerId;
          T.x = e.clientX;
          T.y = e.clientY;
          e.currentTarget.setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (e.pointerId !== T.look) return;
          walkRef.current?.drag(e.clientX - T.x, e.clientY - T.y);
          T.x = e.clientX;
          T.y = e.clientY;
        }}
        onPointerUp={(e) => e.pointerId === T.look && (T.look = null)}
        onPointerCancel={(e) => e.pointerId === T.look && (T.look = null)}
      />
      {!ready && (
        <div className="walk-loading">
          <Loading label={W.loading} />
        </div>
      )}
      {flash > 0 && <div key={flash} className="camera-flash" />}
      <div className="walk-top">
        <button className="walk-btn" onClick={onClose} aria-label={W.close} data-act="walk-close">
          ✕
        </button>
        {cast.live && (
          <span className="walk-live">
            <i className="rec-dot" aria-hidden /> {W.live}
          </span>
        )}
        <span className="walk-count" data-found={found.length}>
          {f(s.play.found, { n: found.length, m: items.length })}
        </span>
      </div>
      {ready && !held && (!all || visit) && (
        <>
          <div className="walk-lights" role="group">
            {(['torch', 'uv'] as const).map((m) => (
              <button key={m} className={`walk-btn ${light === m ? 'on' : ''}`} aria-pressed={light === m} aria-label={m === 'uv' ? W.uv : W.torch} data-light={m} onClick={() => changeLight(m)}>
                {m === 'uv' ? '🟣' : '🔦'}
                {m === 'uv' && uvLeft && light !== 'uv' && <i className="walk-dot" aria-hidden />}
              </button>
            ))}
          </div>
          <div className="walk-aim" data-near={near ? '1' : '0'} aria-hidden />
          {near ? (
            <button className="walk-act" data-act="examine" onClick={examine}>
              🔍 {W.examine}
            </button>
          ) : (
            <p className="walk-tip">{arrow ? `${{ left: '⬅️', right: '➡️', here: '⬇️' }[arrow]} ${W.arrow[arrow]}` : mouse.current ? W.keys : W.look}</p>
          )}
          {!mouse.current && (
            <div
              className="walk-stick"
              role="group"
              ref={stickRef}
              aria-label={W.move}
              onPointerDown={(e) => {
                T.stick = e.pointerId;
                e.currentTarget.setPointerCapture?.(e.pointerId);
                stickMove(e);
              }}
              onPointerMove={(e) => e.pointerId === T.stick && stickMove(e)}
              onPointerUp={() => {
                T.stick = null;
                knob(0, 0);
              }}
              onPointerCancel={() => {
                T.stick = null;
                knob(0, 0);
              }}
            >
              <i ref={knobRef} />
            </div>
          )}
        </>
      )}
      {say && !held && (
        <p className="walk-say" key={say.at}>
          {SHOUT_ICON[say.k]} {f(W.says, { name: say.name, text: W.shouts[say.k] })}
        </p>
      )}
      {item && (
        <div className="walk-card" data-held={item.id}>
          <span className="ev-tent">{items.indexOf(item) + 1}</span>
          <b>{item.label}</b>
          {walkRef.current?.held?.home && <span className="walk-turn">👆 {W.turnIt}</span>}
          <button className="btn btn-primary btn-block" data-act="mark" onClick={leave}>
            📸 {W.leave}
          </button>
        </div>
      )}
      {all && !visit && !held && ready && (
        <div className="walk-card done" data-done>
          <b>✅ {W.done}</b>
          <button className="btn btn-primary btn-block" data-act="walk-done" onClick={onClose}>
            {W.close}
          </button>
        </div>
      )}
    </div>
  );
}
