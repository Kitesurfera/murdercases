// La cámara de pecho en la tele (fase 59): el equipo ve la escena como quien anda por ella, un par de segundos por
// detrás. El móvil manda por dónde va; la tele monta la misma escena y la recorre sin saltos.
import { useEffect, useRef, useState } from 'react';
import type { Case, Cast, DioramaTask, RoomState, SearchTask } from '../game/types';
import { Trail } from '../game/walk';
import { WALK } from '../i18n/walk';
import { useT } from '../i18n';
import { SHOUT_ICON } from '../ui/Cast';
import { buildRoom } from './diorama';
import { sceneInfo } from './era';
import { loadScene } from './places';
import { Walk } from './walk/engine';
import { walkSetup } from './walk/spots';

const SAY_MS = 5000;
const two = (n: number) => String(n).padStart(2, '0');

export default function WalkTv({ c, state, task, cast }: { c: Case; state: RoomState; task: SearchTask; cast: Cast }) {
  const { f, s, lang } = useT();
  const W = WALK[lang];
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const clockRef = useRef<HTMLSpanElement>(null);
  const trail = useRef(new Trail());
  const live = useRef(cast);
  live.current = cast;
  const [ready, setReady] = useState(false);
  const w = cast.walk;
  useEffect(() => {
    if (w) trail.current.add(w, performance.now());
  }, [w?.n]);

  useEffect(() => {
    let alive = true;
    let stop: (() => void) | null = null;
    (async () => {
      const d = c.tasks.find((t): t is DioramaTask => t.kind === 'diorama');
      const canvas = canvasRef.current;
      if (!d || !canvas) return;
      const info = sceneInfo(c, () => true);
      const tex = await loadScene(info.place);
      if (!alive) return;
      const room = buildRoom(d.scene, undefined, undefined, { ...info, tex });
      const walk = new Walk(canvas, room, () => walkSetup(room, d.scene, task.scene.items), [], true);
      walk.viewer.bodyCam();
      (window as any).__walkTv = walk; // para las pruebas
      let raf = 0;
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        const L = live.current.walk;
        const p = trail.current.at(now);
        if (p) walk.follow(p);
        if (L) {
          if (walk.viewer.lightMode !== L.l) walk.setLight(L.l);
          const held = walk.held;
          if (L.h && !held) {
            const spot = walk.spots.find((x) => x.id === L.h);
            if (spot && !walk.found.has(spot.id)) walk.examine(spot, now);
          } else if (held && !held.back && L.h !== held.spot.id) walk.putBack(now);
          if (!walk.held) for (const id of L.f) if (!walk.found.has(id)) walk.mark(id);
        }
        walk.tick(now);
        const el = clockRef.current;
        if (el) {
          const d = new Date();
          const txt = `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
          if (el.textContent !== txt) el.textContent = txt;
        }
      };
      raf = requestAnimationFrame(loop);
      setReady(true);
      stop = () => {
        cancelAnimationFrame(raf);
        walk.dispose();
        walk.viewer.renderer.forceContextLoss();
        if ((window as any).__walkTv === walk) (window as any).__walkTv = null;
      };
    })().catch((e) => console.warn(e));
    return () => {
      alive = false;
      stop?.();
    };
  }, []);

  const name = state.players.find((p) => p.id === cast.by)?.name ?? '?';
  const items = task.scene.items;
  const held = items.find((i) => i.id === w?.h);
  const say = cast.say && state.players.find((p) => p.id === cast.say!.by);
  const [fresh, setFresh] = useState(false);
  useEffect(() => {
    if (!cast.say) return;
    setFresh(true);
    const t = setTimeout(() => setFresh(false), SAY_MS);
    return () => clearTimeout(t);
  }, [cast.say?.at]);
  return (
    <div className="walk-tv" data-ready={ready ? '1' : '0'}>
      <canvas ref={canvasRef} />
      <div className="walk-tv-id">
        <span>
          <i className="rec-dot" aria-hidden /> REC · {W.tv.cam}
        </span>
        <b>
          {name} · {s.roles[task.role]}
        </b>
      </div>
      <span className="walk-tv-clock" ref={clockRef} />
      <span className="walk-tv-count">{f(W.tv.seen, { n: w?.f.length ?? 0, m: items.length })}</span>
      {held && (
        <div className="walk-tv-item" key={held.id}>
          <span>{f(W.tv.found, { n: items.indexOf(held) + 1 })}</span>
          <b>{held.label}</b>
        </div>
      )}
      {fresh && cast.say && say && !held && (
        <p className="walk-tv-say" key={cast.say.at}>
          {SHOUT_ICON[cast.say.k]} {f(W.says, { name: say.name, text: W.shouts[cast.say.k] })}
        </p>
      )}
    </div>
  );
}
