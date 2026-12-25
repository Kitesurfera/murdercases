// Los mandos de andar en primera persona, para la escena del crimen (WalkView) y la casa del sospechoso (HomeView):
// palanca y dedo en el móvil, WASD y ratón en el ordenador, y lo que se va mandando a la tele.
import { type RefObject, useEffect, useRef } from 'react';
import { TRAIL_MAX, TRAIL_MS, type WalkCast, pack } from '../../game/walk';
import type { Walk } from './engine';

const SEND_MS = 1400;
const fine = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: fine)').matches;

export function useWalkControls(walk: RefObject<Walk | null>, label: string, act: { use: () => void; close: () => void }) {
  const stickRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLElement>(null);
  const mouse = useRef(fine());
  const live = useRef(act);
  live.current = act;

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
      if (e.code === 'Escape') return live.current.close();
      if ((e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') && !e.repeat && !(e.target as HTMLElement)?.closest?.('button')) return live.current.use();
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
  const T = touch.current;
  const knob = (dx: number, dy: number) => {
    const r = 46;
    const l = Math.hypot(dx, dy);
    const k = l > r ? r / l : 1;
    if (knobRef.current) knobRef.current.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    if (walk.current) walk.current.stick = { x: (dx * k) / r, y: (-dy * k) / r };
  };
  const stickMove = (e: React.PointerEvent) => {
    const b = stickRef.current?.getBoundingClientRect();
    if (!b) return;
    knob(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2);
  };
  const letGo = () => {
    T.stick = null;
    knob(0, 0);
  };

  return {
    keys,
    mouse: mouse.current,
    /** Lo que va en el lienzo: arrastrar para mirar. */
    look: {
      onPointerDown: (e: React.PointerEvent) => {
        if (T.look !== null) return;
        T.look = e.pointerId;
        T.x = e.clientX;
        T.y = e.clientY;
        e.currentTarget.setPointerCapture?.(e.pointerId);
      },
      onPointerMove: (e: React.PointerEvent) => {
        if (e.pointerId !== T.look) return;
        walk.current?.drag(e.clientX - T.x, e.clientY - T.y);
        T.x = e.clientX;
        T.y = e.clientY;
      },
      onPointerUp: (e: React.PointerEvent) => void (e.pointerId === T.look && (T.look = null)),
      onPointerCancel: (e: React.PointerEvent) => void (e.pointerId === T.look && (T.look = null)),
    },
    stick: mouse.current ? null : (
      <div
        className="walk-stick"
        role="group"
        ref={stickRef}
        aria-label={label}
        onPointerDown={(e) => {
          T.stick = e.pointerId;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          stickMove(e);
        }}
        onPointerMove={(e) => e.pointerId === T.stick && stickMove(e)}
        onPointerUp={letGo}
        onPointerCancel={letGo}
      >
        <i ref={knobRef} />
      </div>
    ),
  };
}

/** Lo que va a la tele: por dónde se ha ido desde la última vez, qué se ha encontrado y qué se tiene en la mano. */
export function trailSender() {
  let trail: ReturnType<typeof pack>[] = [];
  let lastPt = 0;
  let lastSend = 0;
  let n = 0;
  let sent = '';
  return (now: number, w: Walk, found: string[], held: string | null, push: (walk: WalkCast, first: boolean) => void) => {
    if (now - lastPt >= TRAIL_MS) {
      lastPt = now;
      trail.push(pack(w.held ? w.held.from : w.pose));
      if (trail.length > TRAIL_MAX) trail.shift();
    }
    if (now - lastSend < SEND_MS || !trail.length) return;
    lastSend = now;
    const state = { l: w.viewer.lightMode, f: found, ...(held ? { h: held } : {}) };
    const key = JSON.stringify([trail[trail.length - 1], state]);
    // Quieto y sin novedades, no se manda nada
    if (key !== sent || n === 0) {
      push({ n, p: trail, ...state }, n === 0);
      n++;
      sent = key;
    }
    trail = [];
  };
}
