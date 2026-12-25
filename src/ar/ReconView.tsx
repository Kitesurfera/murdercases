// Fase 46B: la reconstrucción en pantalla. Monta la habitación de la maqueta (con todo lo que se encontró), escribe
// el guion para lo que dure la historia y lo reproduce con la cámara del guion; encima, el fundido a negro y, según
// caen, el número y el nombre de cada prueba. Se carga aparte (React.lazy), como la maqueta.
import { useEffect, useRef, useState } from 'react';
import type { Case } from '../game/types';
import { buildRoom } from './diorama';
import { sceneInfo } from './era';
import { loadMocap } from './mocap';
import { type Look, TV_LIFT, reconScene, reconScript, stillAt } from './recon';
import { type ReconFrame, ReconPlayer, castOf, geoOfRoom } from './reconPlayer';
import { SceneViewer } from './sceneViewer';
import { loadScene } from './places';

/** A partir de cuánto retraso (s) salta en vez de correr, y cuánto corre para ponerse al día. */
const LOST = 2.5;
const HURRY = 1.35;

interface Props {
  c: Case;
  /** Lo que debe durar (s): lo que tarda el narrador en contar la historia. */
  duration?: number;
  /** Un instante fijo (s), si lo lleva otro; si no, se reproduce sola. */
  time?: number;
  /** Cuándo debería caer el golpe (s): cuando lo cuenta la voz. */
  strike?: number;
  /** Por dónde debería ir ahora mismo (s): lo dice quien lleva la voz (la tele, según el subtítulo). Si se queda un poco
   *  atrás, aprieta el paso; si es mucho (se ha saltado un subtítulo), salta. */
  follow?: () => number;
  paused?: boolean;
  /** Cuando ya se ve: lo que dura de verdad. */
  onReady?: (duration: number) => void;
  onEnd?: () => void;
  /** El rótulo de cada prueba al caer (en la tele, sí; en una miniatura, no). */
  labels?: boolean;
  /** Con subtítulos encima (la tele): lo que pasa sube en la imagen para que no lo tapen. */
  subtitles?: boolean;
  label: string;
  className?: string;
  /** La recreación del equipo (fase 65): lo que creen que pasó, en vez de lo que pasó. */
  look?: Look;
  /** Con `look`: parada en el instante que lo cuenta todo, o de principio a golpe (cada número nuevo, otra vez). */
  play?: number;
}

export default function ReconView({ c, duration, strike, time, follow, paused, onReady, onEnd, labels = true, subtitles, label, className, look, play = 0 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [drop, setDrop] = useState<ReconFrame['drop']>();
  const live = useRef({ c, time, follow, paused, onReady, onEnd, look, play });
  live.current = { c, time, follow, paused, onReady, onEnd, look, play };
  // El mismo caso aunque llegue como otro objeto (la tele lo vuelve a montar con cada consulta de la sala).
  const caseKey = `${c.id}|${c.title}|${c.solution.suspectId}|${c.solution.story.length}`;

  useEffect(() => {
    let alive = true;
    let stop: (() => void) | null = null;
    setReady(false);
    setDrop(undefined);
    (async () => {
      const c = live.current.c;
      const sc = reconScene(c);
      const canvas = canvasRef.current;
      if (!sc || !canvas) return setFailed(true);
      const info = sceneInfo(c, () => true);
      // Sin los movimientos reales (no han llegado), salen los maniquíes sencillos.
      const [tex, mocap] = await Promise.all([loadScene(info.place), loadMocap()]);
      if (!alive) return;
      const room = buildRoom(sc.room, sc.blood, sc.gun, { ...info, tex });
      const geo = geoOfRoom(room, sc);
      let mine = live.current.look;
      let script = reconScript(c, geo, { duration, strike, look: mine });
      let v: SceneViewer;
      try {
        v = new SceneViewer(canvas, room, { theta: 35, phi: 62, r: 6.5, minR: 0.6, maxR: 9, fov: 42 });
      } catch {
        return setFailed(true);
      }
      v.enterRecon(42, subtitles ? TV_LIFT : 0.5);
      // En la recreación, el atacante es una sombra cualquiera: su cuerpo no cuenta nada, y la estatura es la que ponga el equipo.
      const cast = () => (mine ? { ...castOf(c), culprit: { female: false, height: mine.height ?? 1.74 } } : castOf(c));
      let player = new ReconPlayer(room, script, cast(), mocap, geo);
      let turn = 0;
      let clock = 0;
      v.clockTime = () => clock;
      let forced: number | null = null;
      let elapsed = 0;
      // Para las pruebas: el guion, el reproductor y saltar a un instante.
      (window as any).__recon = { player, script, viewer: v, seek: (x: number | null) => (forced = x), at: () => elapsed };
      let raf = 0;
      let last = -1;
      let ended = false;
      let shown = -1;
      let shownAt = -1;
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        const L = live.current;
        const real = last < 0 ? 0 : (now - last) / 1000;
        const dt = Math.min(0.1, real);
        last = now;
        // Otra pieza puesta: la misma habitación con otro guion.
        if (L.look && L.look !== mine) {
          mine = L.look;
          player.dispose();
          script = reconScript(c, geo, { duration, strike, look: mine });
          player = new ReconPlayer(room, script, cast(), mocap, geo);
          (window as any).__recon = { player, script, viewer: v, seek: (x: number | null) => (forced = x), at: () => elapsed };
          shownAt = -1;
        }
        if (mine && L.play !== turn) {
          turn = L.play;
          elapsed = Math.max(0, script.beats.find((b) => b.k === 'enter')!.t - 1.2);
          ended = false;
        }
        const until = mine ? script.fade.black + 0.2 : script.duration;
        const goal = L.follow?.();
        if (goal !== undefined) {
          const lag = goal - elapsed;
          if (Math.abs(lag) > LOST) elapsed = goal;
          else if (lag > 0) elapsed += Math.min(lag, Math.max(dt, real) * HURRY);
        } else if (!L.paused) elapsed += dt;
        const t = Math.max(0, Math.min(until, forced ?? L.time ?? (mine && (!L.play || ended) ? stillAt(script, mine) : elapsed)));
        // En pausa (en la tele, detrás del título), nada se pinta después del primer fotograma, ni siquiera la
        // lluvia o el reloj: con WebGL por software, esos fotogramas se acumulan y la tele se atasca al seguir.
        if (L.paused && t === shownAt) return;
        // Parada (al final), no se vuelve a pintar lo mismo: ni gasta ni se le acumula trabajo a la GPU.
        if (t !== shownAt) {
          shownAt = t;
          const f = player.update(t);
          v.setPose(f.cam.pos, f.cam.fwd, f.cam.up);
          if (f.clock !== undefined) clock = f.clock;
          if (veilRef.current) veilRef.current.style.opacity = f.fade.toFixed(3);
          const n = f.drop?.n ?? -1;
          if (n !== shown) {
            shown = n;
            setDrop(f.drop);
          }
        }
        v.frame(now);
        if (t >= until && !ended && (!mine || L.play)) {
          ended = true;
          L.onEnd?.();
        }
      };
      raf = requestAnimationFrame(loop);
      setReady(true);
      live.current.onReady?.(script.duration);
      stop = () => {
        cancelAnimationFrame(raf);
        player.dispose();
        v.dispose();
        v.renderer.forceContextLoss();
        if ((window as any).__recon?.player === player) delete (window as any).__recon;
      };
      if (!alive) stop();
    })().catch(() => alive && setFailed(true));
    return () => {
      alive = false;
      stop?.();
    };
  }, [caseKey, duration, strike]);

  if (failed) return null;
  return (
    <div className={`recon ${ready ? 'ready' : ''} ${className ?? ''}`} data-recon={ready ? 'ready' : 'loading'}>
      <canvas ref={canvasRef} className="recon-canvas" role="img" aria-label={label} />
      <div ref={veilRef} className="recon-veil" aria-hidden="true" />
      {labels && drop && (
        <div key={drop.n} className="recon-drop" aria-hidden="true">
          <span className="recon-n">{drop.n}</span>
          {drop.emoji && <span className="recon-e">{drop.emoji}</span>}
          {drop.label && <span className="recon-l">{drop.label}</span>}
        </div>
      )}
    </div>
  );
}
