import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { rng } from '../game/rng';
import { useT } from '../i18n';
import { useAudioPrefs } from '../lib/sfx';
import { useLocal } from '../lib/storage';
import { buzz, feedback } from '../ui/Kit';
import { SceneCase } from './era';
import { angleTo, basisFromEuler, headingOf, project, screenAngle, smooth, type Basis, type Vec3 } from './orientation';
import type { LensScene } from './lensScene';
import { SceneSound, prefetchScene } from './sceneSound';
import { lensPlaces, soundPlan, type SoundSpot } from './soundPlan';

/** Altura del móvil sobre el suelo (la misma que en lensScene.ts, que se carga aparte con three.js). */
const EYE = 1.45;
const DEG = Math.PI / 180;

export interface LensItem {
  id: string;
  emoji: string;
  label: string;
  /** Solo se ve con la luz ultravioleta. */
  uv?: boolean;
  /** Altura en el dibujo de la escena (0 arriba, 100 abajo): lo de abajo queda en el suelo. */
  y?: number;
}

const BEAM = 12; // radio del haz de luz ultravioleta, en grados (coincide con el círculo dibujado)

/** Del marco de la lente (x este, y norte, z arriba) al del sonido (x derecha, y arriba, -z delante). */
const toAudio = ([x, y, z]: Vec3): Vec3 => [x, z, -y];

/**
 * Lente RA a pantalla completa: la cámara trasera de fondo y la escena a tamaño real a tu alrededor (360°):
 * el cuerpo tapado con la sábana y el cordón sobre tu suelo, y las pruebas a su distancia real (en el suelo, o a
 * la altura de un mueble o de una pared). Solo se ven dentro del haz de la linterna; se tocan para fotografiarlas.
 * Las del suelo son el objeto en 3D (fase 37C); las de los muebles y las paredes, un emoji.
 */
export function ArLens({
  seed,
  items,
  found,
  uv = false,
  onUv,
  onFind,
  onClose,
  onFail,
}: {
  seed: number;
  items: LensItem[];
  found: string[];
  /** Luz ultravioleta encendida: aparecen los rastros de luminol. */
  uv?: boolean;
  onUv?: (on: boolean) => void;
  onFind: (id: string) => void;
  onClose: () => void;
  onFail: (reason: 'camera' | 'gyro') => void;
}) {
  const { s, f } = useT();
  const videoRef = useRef<HTMLVideoElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const basisRef = useRef<Basis | null>(null);
  const baseYaw = useRef<number | null>(null);
  const elRefs = useRef(new Map<string, HTMLButtonElement>());
  const arrowRefs = useRef(new Map<string, HTMLDivElement>());
  const signalRef = useRef<HTMLDivElement>(null);
  const foundRef = useRef(found);
  foundRef.current = found;
  const uvRef = useRef(uv);
  uvRef.current = uv;
  const [flash, setFlash] = useState(0);
  const [ready, setReady] = useState(false);
  const info = useContext(SceneCase);
  /** Pruebas que la escena 3D ya enseña como objeto en el suelo: sin emoji encima. */
  const [solid, setSolid] = useState<ReadonlySet<string>>(new Set());

  // Rumbo, distancia y altura de cada prueba, repartidas en círculo (semilla fija por tarea).
  // Lo que en el dibujo está abajo va al suelo, a entre 0,9 y 2,1 m; lo de arriba, a la altura de un mueble o de una pared.
  const anchors = useMemo(() => {
    const r = rng(seed ^ 0xa11ce);
    const n = items.length;
    const start = r.range(0, 359);
    return items.map((it, i) => {
      const yaw = start + (360 / n) * i + r.range(-18, 18);
      const floor = (it.y ?? 80) >= 62;
      const dist = floor ? 0.9 + r.next() * 1.2 : 1.5 + r.next() * 0.7;
      const h = floor ? 0.03 : Math.max(0.5, Math.min(1.8, 1.9 - (it.y ?? 40) * 0.019));
      return { ...it, yaw, dist, h, range: Math.hypot(dist, h - EYE) };
    });
  }, [items, seed]);
  const sceneRef = useRef<LensScene | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const soundRef = useRef<SceneSound | null>(null);
  const prefs = useAudioPrefs();
  const { profile } = useLocal();

  // Cámara trasera.
  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      .then((st) => {
        if (cancelled) return st.getTracks().forEach((t) => t.stop());
        stream = st;
        const v = videoRef.current!;
        v.srcObject = st;
        v.play().catch(() => {});
      })
      .catch(() => onFail('camera'));
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // Escena 3D a tamaño real (three.js va en un trozo aparte; sin WebGL, la lente sigue funcionando sin ella).
  useEffect(() => {
    let alive = true;
    let made: LensScene | null = null;
    import('./lensScene')
      .then(({ LensScene }) => {
        if (!alive || !canvasRef.current) return;
        made = new LensScene(canvasRef.current, seed, { victim: info.victim, bleed: info.bleed, era: info.era });
        sceneRef.current = made;
        if (baseYaw.current !== null) made.setBase(baseYaw.current);
        made.setItems(anchors);
        made.setFound(anchors, foundRef.current);
        setSolid(new Set(made.solid));
      })
      .catch(() => {});
    return () => {
      alive = false;
      sceneRef.current = null;
      setSolid(new Set());
      made?.dispose();
    };
  }, [seed, anchors, info]);
  useEffect(() => {
    sceneRef.current?.setFound(anchors, found);
  }, [found, anchors]);

  // Giroscopio.
  useEffect(() => {
    const onOri = (e: DeviceOrientationEvent) => {
      if (e.alpha === null || e.beta === null || e.gamma === null) return;
      const b = smooth(basisRef.current, basisFromEuler(e.alpha, e.beta, e.gamma, screenAngle()));
      basisRef.current = b;
      if (baseYaw.current === null) {
        baseYaw.current = headingOf(b);
        sceneRef.current?.setBase(baseYaw.current);
        setReady(true);
      }
    };
    window.addEventListener('deviceorientation', onOri);
    const t = setTimeout(() => baseYaw.current === null && onFail('gyro'), 2500);
    return () => {
      window.removeEventListener('deviceorientation', onOri);
      clearTimeout(t);
    };
  }, []);

  // Sonido 3D (fase 43): la habitación de la escena suena a tu alrededor (la lluvia en la ventana, a tu espalda; el
  // reloj y la estufa a un lado; el pasillo al otro) y, al girar el móvil, cada cosa se queda en su sitio.
  useEffect(() => {
    if (!ready || baseYaw.current === null) return;
    const room = info.room ?? { kind: 'room' as const, seed };
    const plan = soundPlan({ ambience: info.ambience, era: info.era, kind: room.kind, seed: room.seed, place: info.place });
    const spots: Partial<Record<SoundSpot, Vec3>> = {};
    for (const [k, p] of Object.entries(lensPlaces(room.seed))) {
      const y = (baseYaw.current + p.yaw) * DEG;
      spots[k as SoundSpot] = toAudio([Math.sin(y) * p.dist, Math.cos(y) * p.dist, p.h]);
    }
    const snd = new SceneSound(plan, spots, false, 0);
    soundRef.current = snd;
    (window as any).__sceneSound = snd; // para las pruebas
    prefetchScene(snd.ids());
    const update = () => snd.setActive(document.visibilityState === 'visible');
    update();
    document.addEventListener('visibilitychange', update);
    return () => {
      document.removeEventListener('visibilitychange', update);
      snd.dispose();
      if (soundRef.current === snd) soundRef.current = null;
      if ((window as any).__sceneSound === snd) (window as any).__sceneSound = null;
    };
  }, [ready, info, seed]);
  // Si cambian las preferencias de sonido, vuelve a mirar si debe sonar.
  useEffect(() => soundRef.current?.refresh(document.visibilityState === 'visible'), [prefs.ambient, profile.sound]);

  // Bucle de dibujo: posiciona las pruebas directamente en el DOM (sin re-render de React).
  useEffect(() => {
    let raf = 0;
    let lastBeep = '';
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const b = basisRef.current;
      const root = rootRef.current;
      if (!b || !root || baseYaw.current === null) return;
      const w = root.clientWidth;
      const h = root.clientHeight;
      sceneRef.current?.render(b, w, h, uvRef.current);
      // El oído va con el móvil: a la altura de los ojos, mirando hacia donde apunta la cámara.
      soundRef.current?.listen([0, EYE, 0], toAudio(b.f), toAudio(b.u));
      let nearest = 180;
      for (const a0 of anchors) {
        // La escena 3D aparta del cuerpo las pruebas del suelo que caían debajo: el punto que se toca va con ellas.
        const moved = sceneRef.current?.spot.get(a0.id);
        const a = moved ? { ...a0, ...moved, range: Math.hypot(moved.dist, a0.h - EYE) } : a0;
        const y = (baseYaw.current + a.yaw) * DEG;
        const d: Vec3 = [(Math.sin(y) * a.dist) / a.range, (Math.cos(y) * a.dist) / a.range, (a.h - EYE) / a.range];
        const p = project(d, b, w, h);
        // Más cerca, más grande (a 1,5 m, el tamaño normal).
        const near = Math.max(0.65, Math.min(1.25, 1.5 / a.range));
        const ang = angleTo(b, d);
        const isFound = foundRef.current.includes(a.id);
        // Sin luz ultravioleta, los rastros de luminol no se ven (ni cuentan para la señal).
        const hidden = !!a.uv && !uvRef.current && !isFound;
        if (!isFound && !hidden) nearest = Math.min(nearest, ang);
        const el = elRefs.current.get(a.id);
        if (el) {
          const glow = isFound ? 1 : hidden ? 0 : Math.max(0, Math.min(1, (BEAM - ang) / 8));
          el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -50%) scale(${(0.8 + glow * 0.4) * near})`;
          el.style.opacity = p.onScreen && !hidden ? String(isFound ? 0.9 : 0.04 + glow * 0.96) : '0';
          el.dataset.lit = glow > 0.5 ? '1' : '0';
          if (!isFound && glow > 0.5 && lastBeep !== a.id) {
            lastBeep = a.id;
            buzz(25);
          }
        }
        const arrow = arrowRefs.current.get(a.id);
        if (arrow) {
          const show = isFound && !p.onScreen;
          arrow.style.opacity = show ? '0.85' : '0';
          if (show) {
            const rx = w / 2 - 28;
            const ry = h / 2 - 28;
            const ax = w / 2 + Math.cos(p.edgeAngle) * rx;
            const ay = h / 2 + Math.sin(p.edgeAngle) * ry;
            arrow.style.transform = `translate3d(${ax}px, ${ay}px, 0) translate(-50%, -50%) rotate(${p.edgeAngle}rad)`;
          }
        }
      }
      if (signalRef.current) {
        const strength = Math.max(0, Math.min(1, 1 - (nearest - BEAM) / 120));
        signalRef.current.style.width = `${strength * 100}%`;
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [anchors]);

  const tap = (id: string) => {
    const el = elRefs.current.get(id);
    if (foundRef.current.includes(id) || el?.dataset.lit !== '1') return;
    setFlash((n) => n + 1);
    feedback('shutter', [40, 30, 60]);
    onFind(id);
  };

  return (
    <div className={`ar-lens ${uv ? 'uv-on' : ''}`} ref={rootRef} role="dialog" aria-label="AR">
      <video ref={videoRef} className="ar-video" playsInline muted autoPlay />
      <canvas ref={canvasRef} className="ar-3d" aria-hidden="true" />
      <div className="ar-uv" />
      <div className="ar-beam" />
      {anchors.map((a) => {
        const n = found.indexOf(a.id);
        return (
          <button
            key={a.id}
            data-item={a.id}
            ref={(el) => {
              if (el) elRefs.current.set(a.id, el);
            }}
            className={`ar-anchor ${n >= 0 ? 'found' : ''} ${a.uv ? 'uv-item' : ''} ${solid.has(a.id) ? 'solid' : ''}`}
            onClick={() => tap(a.id)}
            aria-label={n >= 0 ? a.label : '?'}
          >
            <span className="ar-emoji">{a.emoji}</span>
            {n >= 0 && <span className="ev-tent">{n + 1}</span>}
          </button>
        );
      })}
      {anchors.map((a) => (
        <div
          key={`arrow-${a.id}`}
          className="ar-arrow"
          ref={(el) => {
            if (el) arrowRefs.current.set(a.id, el);
          }}
        >
          ➤
        </div>
      ))}
      {flash > 0 && <div key={flash} className="camera-flash" />}
      <div className="ar-top">
        <span>
          🔦 {f(s.play.found, { n: found.length, m: items.length })}
        </span>
        {onUv && (
          <button type="button" className={`btn btn-ghost btn-sm uv-btn ${uv ? 'on' : ''}`} data-act="uv" aria-pressed={uv} onClick={() => onUv(!uv)}>
            🟣 {uv ? s.uv.off : s.uv.on}
          </button>
        )}
        <button className="icon-btn" onClick={onClose} aria-label={s.play.arClose}>
          ✕
        </button>
      </div>
      <div className="ar-bottom">
        <p>{ready ? s.play.arLensHint : s.play.arWaiting}</p>
        <div className="ar-signal">
          <span>{s.play.arSignal}</span>
          <div className="progress">
            <i ref={signalRef} />
          </div>
        </div>
      </div>
    </div>
  );
}
