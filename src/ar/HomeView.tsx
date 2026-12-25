// El registro de la casa en primera persona (fase 87): se anda por ella con la linterna y se abre lo que destella: el
// abrigo, los libros, los cajones, debajo de la cama, el armario. Lo que no viene a cuento se deja; lo importante se
// lleva como prueba. Si hay una tele, el equipo lo ve por la cámara de pecho.
import { useEffect, useRef, useState } from 'react';
import type { HomeSpot } from '../game/home';
import type { Case, HomeTask } from '../game/types';
import { HOME_UI } from '../i18n/home';
import { WALK } from '../i18n/walk';
import { useT } from '../i18n';
import { SHOUT_ICON, useCast } from '../ui/Cast';
import { Loading, buzz, feedback } from '../ui/Kit';
import { loadHome } from './home/load';
import { SceneSound, type Vec3, prefetchScene } from './sceneSound';
import { trailSender, useWalkControls } from './walk/controls';
import { Walk } from './walk/engine';

export default function HomeView({ c, task, looked, done, onLook, onTake, onClose, onFail }: { c: Case; task: HomeTask; looked: HomeSpot[]; done: boolean; onLook: (id: HomeSpot) => void; onTake: (id: HomeSpot) => void; onClose: () => void; onFail: () => void }) {
  const { f, lang } = useT();
  const H = HOME_UI[lang];
  const W = WALK[lang];
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const walkRef = useRef<Walk | null>(null);
  const [ready, setReady] = useState(false);
  const [near, setNear] = useState<HomeSpot | null>(null);
  const [held, setHeld] = useState<HomeSpot | null>(null);
  // Al volver con la tarea resuelta se pasea sin más: la ficha del final solo sale en el momento
  const [back] = useState(done);
  const cast = useCast();
  const ctl = useRef<ReturnType<typeof useWalkControls>>(null!);
  const live = useRef({ cast, looked, onFail });
  live.current = { cast, looked, onFail };

  useEffect(() => {
    let alive = true;
    let stop: (() => void) | null = null;
    (async () => {
      const home = await loadHome(c, task);
      const canvas = canvasRef.current;
      if (!alive || !canvas) return;
      const w = new Walk(canvas, home.root, home.setup, live.current.looked);
      walkRef.current = w;
      (window as any).__walk = w; // para las pruebas
      const v = w.viewer;
      let snd: SceneSound | null = null;
      if (v.sound) {
        const spots: Record<string, Vec3> = {};
        for (const [k, p] of Object.entries(v.sound.spots)) if (p) spots[k] = v.meterPoint(p);
        snd = new SceneSound(v.sound.plan, spots, true, 3.2, false);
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
      const send = trailSender();
      let raf = 0;
      let was: string | null = null;
      let wasHeld: string | null = null;
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        ctl.current.keys(w);
        if (w.tick(now)) {
          const e = v.ear();
          snd?.listen(e.pos, e.fwd, e.up);
        }
        const id = w.near?.id ?? null;
        if (id !== was) {
          was = id;
          setNear(id as HomeSpot | null);
          if (id) buzz(25);
        }
        // La ficha sale cuando ya se tiene en la mano
        const h = w.held && !w.held.back && w.inHand(now) ? w.held.spot.id : null;
        if (h !== wasHeld) {
          wasHeld = h;
          setHeld(h as HomeSpot | null);
          if (h) feedback('clue', [20, 40, 20]);
        }
        const L = live.current;
        if (L.cast.tv || L.cast.live) send(now, w, L.looked, w.held && !w.held.back ? w.held.spot.id : null, (walk, first) => L.cast.push({ walk }, first));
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
    })().catch((e) => {
      console.warn(e);
      if (alive) live.current.onFail();
    });
    return () => {
      alive = false;
      stop?.();
    };
  }, []);

  // Con la prueba en la bolsa, se enciende la luz
  useEffect(() => {
    if (done && ready) walkRef.current?.setLight('day');
  }, [done, ready]);

  const open = () => {
    const w = walkRef.current;
    if (!w?.near || w.held) return;
    w.examine(w.near, performance.now());
    feedback('unlock', [20, 30, 20]);
  };
  const leave = () => {
    const w = walkRef.current;
    const id = w?.held?.spot.id as HomeSpot | undefined;
    if (!w || !id || w.held!.back || !w.inHand(performance.now())) return;
    if (id === task.answer && !done) {
      w.take();
      feedback('shutter', 40);
      onTake(id);
    } else feedback('tap', 15);
    w.putBack(performance.now());
    onLook(id);
  };
  const ctrl = useWalkControls(walkRef, W.move, { use: () => (walkRef.current?.held ? leave() : open()), close: onClose });
  ctl.current = ctrl;

  const spot = task.spots.find((x) => x.id === held);
  const key = spot?.id === task.answer;
  const say = cast.say && Date.now() - cast.say.at < 6000 ? cast.say : null;
  return (
    <div className={`walk home-walk ${ready ? 'ready' : ''}`} role="dialog" aria-label={task.title} data-walk={task.id}>
      <canvas ref={canvasRef} className="walk-canvas" {...ctrl.look} />
      {!ready && (
        <div className="walk-loading">
          <Loading label={H.loading} />
        </div>
      )}
      <div className="walk-top">
        <button className="walk-btn" onClick={onClose} aria-label={H.close} data-act="walk-close">
          ✕
        </button>
        {cast.live && (
          <span className="walk-live">
            <i className="rec-dot" aria-hidden /> {W.live}
          </span>
        )}
        <span className="walk-count" data-found={looked.length} aria-label={f(H.looked, { n: looked.length, m: task.spots.length })}>
          🗄️ {looked.length}/{task.spots.length}
        </span>
      </div>
      {ready && !held && !done && (
        <>
          <div className="walk-aim" data-near={near ? '1' : '0'} aria-hidden />
          {near ? (
            <button className="walk-act" data-act="examine" onClick={open}>
              🔦 {H.open[near]}
            </button>
          ) : (
            <p className="walk-tip">{ctrl.mouse ? H.keys : H.look}</p>
          )}
          {ctrl.stick}
        </>
      )}
      {ready && done && back && ctrl.stick}
      {ready && !held && done && !back && (
          <div className="walk-card done" data-done>
            <b>✅ {H.done}</b>
            <button className="btn btn-primary btn-block" data-act="walk-done" onClick={onClose}>
              {H.close}
            </button>
          </div>
      )}
      {say && !held && (
        <p className="walk-say" key={say.at}>
          {SHOUT_ICON[say.k]} {f(W.says, { name: say.name, text: W.shouts[say.k] })}
        </p>
      )}
      {spot && (
        <div className={`walk-card home-card ${key ? 'key' : ''}`} data-held={spot.id}>
          <b>
            {spot.emoji} {spot.label}
          </b>
          <p>{spot.text}</p>
          <button className={`btn ${key ? 'btn-primary' : 'btn-ghost'} btn-block`} data-act={key && !done ? 'take' : 'leave'} onClick={leave}>
            {key && !done ? `📸 ${H.keep}` : H.leave}
          </button>
        </div>
      )}
    </div>
  );
}
