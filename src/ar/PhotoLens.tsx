// Fotografía forense en la lente RA (fase 45C). La cámara trasera del móvil de fondo y, encima, la habitación del
// caso a tamaño real sobre tu suelo: los muebles, el cuerpo y los marcadores numerados, sin paredes (son las de tu
// casa) y con sus sombras. El móvil es la cámara de fotos: el giroscopio dice hacia dónde apunta y el plano de la
// esquina, dónde estás (tocas un punto y vas andando). Las fotos se juzgan igual que en el visor 3D y van a la
// misma tarea; la que hace este móvil lleva de fondo la imagen de su cámara.
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import type * as THREE from 'three';
import { FOCAL_MAX, FOCAL_MIN, type ScenePhoto, judgePhoto, photoId } from '../game/photo';
import { REAL_SIZE, roomLayout } from '../game/roomLayout';
import type { BloodSpec, DioramaSpec, TrajectorySpec } from '../game/types';
import { useT } from '../i18n';
import { sfx, useAudioPrefs } from '../lib/sfx';
import { useLocal } from '../lib/storage';
import { buzz } from '../ui/Kit';
import { buildRoom } from './diorama';
import type { Shot } from './DioramaView';
import { SceneCase } from './era';
import { updateFinder } from './finder';
import { EYE_CROUCH, EYE_STAND, WALK, cameraAt, nearestStand, roomHeading, roomPose, startSpot, walkHeading } from './lensPose';
import { type Basis, basisFromEuler, headingOf, screenAngle, smooth } from './orientation';
import { SceneSound, type Vec3, prefetchScene } from './sceneSound';
import { SceneViewer } from './sceneViewer';
import { loadScene } from './places';

/** Campo de visión vertical de la cámara del móvil en la pantalla (el mismo que la lente de búsqueda). */
const VIDEO_FOV = 62;
const DEG = Math.PI / 180;

export type LensFail = 'camera' | 'gyro' | 'webgl';

export default function PhotoLens({
  spec,
  blood,
  gun,
  badge,
  onPhoto,
  onClose,
  onFail,
}: {
  spec: DioramaSpec;
  blood?: BloodSpec;
  gun?: TrajectorySpec;
  /** Lo que lleva hecho la tarea. */
  badge?: string;
  /** Cada foto; si es buena, la tarea dice qué ha pasado con ella («al expediente», «ya estaba»…). */
  onPhoto: (shot: Shot) => Promise<string | null> | void;
  onClose: () => void;
  onFail: (why: LensFail) => void;
}) {
  const { s, f, lang } = useT();
  const P = s.photo;
  const info = useContext(SceneCase);
  const half = REAL_SIZE[spec.kind] / 2;
  const L = useMemo(() => roomLayout(spec), [spec]);
  const start = useMemo(() => startSpot(L), [L]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const finderRef = useRef<HTMLDivElement>(null);
  const meRef = useRef<SVGGElement>(null);
  const viewerRef = useRef<SceneViewer | null>(null);
  const basisRef = useRef<Basis | null>(null);
  /** El rumbo de la lente que en la habitación es «hacia el fondo»: se fija al abrir, mirando al centro. */
  const baseRef = useRef<number | null>(null);
  const posRef = useRef({ x: start.x, z: start.z, y: EYE_STAND });
  const goalRef = useRef<{ x: number; z: number } | null>(null);
  /** Donde está la cámara (con lo que se asoma uno al mirar al suelo). */
  const camRef = useRef<[number, number, number]>([start.x, EYE_STAND, start.z]);
  const zoomRef = useRef(1);
  const readAt = useRef({ at: 0 });
  const soundRef = useRef<SceneSound | null>(null);
  const [scene, setScene] = useState<THREE.Group | null>(null);
  const [ready, setReady] = useState(false);
  const [mm, setMm] = useState(28);
  const mmRef = useRef(mm);
  mmRef.current = mm;
  const [flash, setFlash] = useState(false);
  const flashRef = useRef(flash);
  flashRef.current = flash;
  const [crouch, setCrouch] = useState(false);
  const crouchRef = useRef(crouch);
  crouchRef.current = crouch;
  const [scaling, setScaling] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [moved, setMoved] = useState(false);
  const [goal, setGoal] = useState<{ x: number; z: number } | null>(null);
  const [last, setLast] = useState<Shot | null>(null);
  /** Lo que dijo la tarea de la última foto (va en la misma tarjeta). */
  const [filed, setFiled] = useState<{ id: string; msg: string } | null>(null);
  const [blink, setBlink] = useState(0);
  const [marks, setMarks] = useState<{ n: number; x: number; z: number }[]>([]);
  const prefs = useAudioPrefs();
  const { profile } = useLocal();
  const failRef = useRef(onFail);
  failRef.current = onFail;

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
      .catch(() => failRef.current('camera'));
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // La habitación (la misma que el visor 3D y el cuarto oscuro: así las fotos se revelan igual en la tele).
  useEffect(() => {
    let alive = true;
    setScene(null);
    loadScene(info.place)
      .then((tex) => alive && setScene(buildRoom(spec, blood, gun, { ...info, tex })))
      .catch(() => alive && failRef.current('webgl'));
    return () => {
      alive = false;
    };
  }, [spec, blood, gun, info]);

  // El visor en modo lente: sin paredes, con la cámara del móvil detrás.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!scene || !canvas) return;
    let v: SceneViewer;
    try {
      v = new SceneViewer(canvas, scene, { theta: 0, phi: 60, r: 3, minR: 0.5, maxR: 9, fov: VIDEO_FOV });
    } catch {
      failRef.current('webgl');
      return;
    }
    v.enterLens();
    v.setCamera(true, mmRef.current);
    // Debajo de la foto, lo que veía la cámara del móvil en ese encuadre (con el zoom digital que lleve).
    v.backdrop = (g, rect, w, h) => {
      const vid = videoRef.current;
      if (!vid || !vid.videoWidth) {
        g.fillStyle = '#26282b';
        g.fillRect(0, 0, w, h);
        return;
      }
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      const k = Math.max(cw / vid.videoWidth, ch / vid.videoHeight) * zoomRef.current;
      const ox = (cw - vid.videoWidth * k) / 2;
      const oy = (ch - vid.videoHeight * k) / 2;
      g.save();
      // El flash aclara lo de cerca (y quema un poco el centro)
      if (flashRef.current) g.filter = 'brightness(1.28) contrast(1.06)';
      g.drawImage(vid, (rect.x - ox) / k, (rect.y - oy) / k, rect.w / k, rect.h / k, 0, 0, w, h);
      g.restore();
    };
    viewerRef.current = v;
    (window as any).__viewer = v; // para las pruebas
    setMarks(v.markerSpots());
    // Sonido 3D (fase 43): la habitación suena a tu alrededor; el oído va con el móvil.
    let snd: SceneSound | null = null;
    if (v.sound) {
      const spots: Partial<Record<keyof typeof v.sound.spots, Vec3>> = {};
      for (const [k, p] of Object.entries(v.sound.spots)) if (p) spots[k as keyof typeof spots] = v.meterPoint(p);
      snd = new SceneSound(v.sound.plan, spots, true, half, !!v.sound.blind);
      prefetchScene(snd.ids());
      v.clockTime = () => snd!.clockSeconds();
      soundRef.current = snd;
      (window as any).__sceneSound = snd;
    }
    const update = () => snd?.setActive(document.visibilityState === 'visible');
    update();
    document.addEventListener('visibilitychange', update);
    return () => {
      document.removeEventListener('visibilitychange', update);
      snd?.dispose();
      if (soundRef.current === snd) soundRef.current = null;
      if ((window as any).__sceneSound === snd) (window as any).__sceneSound = null;
      v.dispose();
      v.renderer.forceContextLoss();
      viewerRef.current = null;
      if ((window as any).__viewer === v) (window as any).__viewer = null;
    };
  }, [scene, half]);
  useEffect(() => soundRef.current?.refresh(document.visibilityState === 'visible'), [prefs.ambient, profile.sound]);
  useEffect(() => viewerRef.current?.setFocal(mm), [mm]);

  // Giroscopio: al llegar el primer dato, lo que tienes delante es el centro de la habitación.
  useEffect(() => {
    const onOri = (e: DeviceOrientationEvent) => {
      if (e.alpha === null || e.beta === null || e.gamma === null) return;
      const b = smooth(basisRef.current, basisFromEuler(e.alpha, e.beta, e.gamma, screenAngle()));
      basisRef.current = b;
      if (baseRef.current === null) {
        baseRef.current = headingOf(b) - roomHeading(-start.x, -start.z);
        setReady(true);
      }
    };
    window.addEventListener('deviceorientation', onOri);
    const t = setTimeout(() => baseRef.current === null && failRef.current('gyro'), 2500);
    return () => {
      window.removeEventListener('deviceorientation', onOri);
      clearTimeout(t);
    };
  }, [start]);

  // Para las pruebas: dónde está el fotógrafo y cómo casa la lente con la habitación.
  useEffect(() => {
    (window as any).__photoLens = {
      pos: () => ({ ...posRef.current }),
      cam: () => [...camRef.current],
      base: () => baseRef.current,
      walking: () => !!goalRef.current,
    };
    return () => {
      (window as any).__photoLens = null;
    };
  }, []);

  // Bucle: andar, colocar la cámara, dibujar y poner al día el visor, el plano y el oído.
  useEffect(() => {
    let raf = 0;
    let t0 = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, Math.max(0, (now - t0) / 1000));
      t0 = now;
      const v = viewerRef.current;
      const b = basisRef.current;
      const base = baseRef.current;
      if (!v || !b || base === null) return;
      const p = posRef.current;
      const g = goalRef.current;
      if (g) {
        const dx = g.x - p.x;
        const dz = g.z - p.z;
        const d = Math.hypot(dx, dz);
        const step = WALK * dt;
        if (d <= step) {
          p.x = g.x;
          p.z = g.z;
          goalRef.current = null;
          setGoal(null);
        } else {
          p.x += (dx / d) * step;
          p.z += (dz / d) * step;
        }
      }
      p.y += ((crouchRef.current ? EYE_CROUCH : EYE_STAND) - p.y) * Math.min(1, dt * 6);
      // Al andar, la cámara se mece un poco con los pasos
      const bob = goalRef.current ? Math.sin(now / 150) * 0.012 : 0;
      const { fwd, up } = roomPose(b, base);
      const at = cameraAt(p, p.y + bob, fwd, up);
      camRef.current = at;
      v.setPose(at, fwd, up);
      if (!v.frame(now)) return;
      updateFinder(finderRef.current, v, half, flashRef.current, { s, f, lang }, readAt.current);
      // Zoom digital de la imagen de la cámara: lo mismo que la escena (nunca menos que la imagen entera).
      const z = Math.max(1, Math.tan((VIDEO_FOV / 2) * DEG) / Math.tan((v.camera.fov / 2) * DEG));
      if (Math.abs(z - zoomRef.current) > 0.002 && videoRef.current) {
        zoomRef.current = z;
        videoRef.current.style.transform = `scale(${z.toFixed(3)})`;
      }
      meRef.current?.setAttribute('transform', `translate(${p.x.toFixed(3)} ${p.z.toFixed(3)}) rotate(${walkHeading(fwd, up).toFixed(1)})`);
      const e = v.ear();
      soundRef.current?.listen(e.pos, e.fwd, e.up);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [half, s, f, lang]);

  useEffect(() => {
    if (!note) return;
    const id = window.setTimeout(() => setNote(null), 2400);
    return () => window.clearTimeout(id);
  }, [note]);
  useEffect(() => {
    if (!last) return;
    const id = window.setTimeout(() => setLast(null), 4500);
    return () => window.clearTimeout(id);
  }, [last]);

  /** Toca el plano: vas andando hasta ahí (o al sitio libre más cercano). */
  function walkTo(e: React.MouseEvent<SVGSVGElement>) {
    const svg = e.currentTarget;
    const m = svg.getScreenCTM();
    if (!m) return;
    const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const spot = nearestStand(L, q.x, q.y);
    if (!spot) {
      setNote(P.lensBlocked);
      buzz(40);
      return;
    }
    goalRef.current = spot;
    setGoal(spot);
    setMoved(true);
  }

  // Un toque en la escena con la escala en la mano: se deja en el suelo.
  const down = useRef<{ x: number; y: number } | null>(null);
  function onUp(e: React.PointerEvent<HTMLCanvasElement>) {
    const d = down.current;
    down.current = null;
    const v = viewerRef.current;
    if (!d || !v || !scaling || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12) return;
    const r = e.currentTarget.getBoundingClientRect();
    if (v.placeScale(e.clientX - r.left, e.clientY - r.top)) setScaling(false);
    else setNote(s.cam.scaleBad);
  }

  function shoot() {
    const v = viewerRef.current;
    if (!v || !ready) return;
    const r = v.shoot(flash);
    if (!r) return;
    const photo: ScenePhoto = { ...r.spec, id: photoId() };
    const shot: Shot = { photo, image: r.image, verdict: judgePhoto(photo, half) };
    sfx('shutter');
    buzz(30);
    setBlink((b) => b + 1);
    setLast(shot);
    setFiled(null);
    void Promise.resolve(onPhoto(shot)).then((msg) => msg && setFiled({ id: photo.id, msg }));
    (window as any).__lastShot = shot; // para las pruebas
  }

  const what = (sh: Shot) =>
    sh.verdict.n === null ? '' : sh.verdict.kind === 'general' ? `${s.cam.general} · ${f(s.cam.covers, { list: sh.verdict.covers.join(', ') })}` : f(s.cam.ofMarker, { kind: s.cam[sh.verdict.kind], n: sh.verdict.n });
  const hint = note ?? (!ready ? s.play.arWaiting : scaling ? s.cam.scaleHint : !moved ? P.lensMove : null);
  const pad = 0.16;
  const box = `${-half - pad} ${-half - pad} ${2 * half + 2 * pad} ${2 * half + 2 * pad}`;

  return (
    <div className="ar-lens photo-lens" role="dialog" aria-label={s.cam.camera} data-ready={ready ? '1' : '0'}>
      <video ref={videoRef} className="ar-video" playsInline muted autoPlay />
      <canvas
        ref={canvasRef}
        className="ar-3d pl-canvas"
        aria-hidden="true"
        onPointerDown={(e) => (down.current = { x: e.clientX, y: e.clientY })}
        onPointerUp={onUp}
      />
      <div ref={finderRef} className="dv-finder" aria-hidden="true">
        <i className="dv-thirds" />
        <i className="dv-cross" />
        <span className="dv-kind" />
        <span className="dv-read" />
      </div>
      {blink > 0 && <div key={blink} className="dv-blink" aria-hidden="true" />}
      <div className="ar-top pl-top">
        {badge ? (
          <span key={badge} className="pl-goal" data-goal>
            📋 {badge}
          </span>
        ) : (
          <span />
        )}
        <button type="button" className="icon-btn" data-act="lens-close" onClick={onClose} aria-label={s.play.arClose}>
          ✕
        </button>
      </div>
      <svg className="pl-map" viewBox={box} role="img" aria-label={P.map} data-act="map" onClick={walkTo}>
        <rect className="pl-floor" x={-half} y={-half} width={2 * half} height={2 * half} />
        <path className="pl-wall" d={`M${half} ${-half} L${-half} ${-half} L${-half} ${half}${spec.kind === 'elevator' ? ` M${half} ${-half} L${half} ${half}` : ''}`} />
        {L.props.map((p, i) => (
          <rect key={i} className="pl-prop" x={p.rect[0]} y={p.rect[2]} width={p.rect[1] - p.rect[0]} height={p.rect[3] - p.rect[2]} rx={0.04} />
        ))}
        <line className="pl-body" x1={L.head.x} y1={L.head.z} x2={L.feet.x} y2={L.feet.z} />
        {marks.map((m) => (
          <g key={m.n} className="pl-tent" data-tent={m.n} transform={`translate(${m.x.toFixed(3)} ${m.z.toFixed(3)})`}>
            <rect x={-0.13} y={-0.13} width={0.26} height={0.26} rx={0.03} />
            <text>{m.n}</text>
          </g>
        ))}
        {goal && <circle className="pl-dest" cx={goal.x} cy={goal.z} r={0.14} />}
        <g ref={meRef} className="pl-me" transform={`translate(${start.x} ${start.z})`}>
          <path className="pl-cone" d="M0 0 L-0.42 -0.72 A0.83 0.83 0 0 1 0.42 -0.72 Z" />
          <circle r={0.12} />
        </g>
      </svg>
      {last && (
        <div className="dv-verdict pl-verdict" data-ok={last.verdict.ok ? '1' : '0'} role="status">
          <img src={last.image} alt="" />
          <span>
            <strong>{last.verdict.ok ? `✓ ${s.cam.ok}` : `✗ ${s.cam.bad}`}</strong>
            {/* Buena: lo que dijo la tarea («al expediente: …» ya nombra el plano); hasta entonces, qué plano es */}
            {filed?.id === last.photo.id ? (
              <small className="pl-filed">📁 {filed.msg}</small>
            ) : (
              <small>{last.verdict.ok ? what(last) : s.cam.problems[last.verdict.problems[0]]}</small>
            )}
          </span>
        </div>
      )}
      {hint && (
        <p className="dv-hint pl-hint">
          {hint}
          {scaling && !note && viewerRef.current?.scale && (
            <button
              type="button"
              className="dv-link"
              data-act="scale-off"
              onClick={() => {
                viewerRef.current?.setScale(null);
                setScaling(false);
              }}
            >
              {s.cam.scaleOff}
            </button>
          )}
        </p>
      )}
      <div className="dv-cam pl-cam" role="group" aria-label={s.cam.camera}>
        <label className="dv-zoom">
          <span>{mm} mm</span>
          <input type="range" min={FOCAL_MIN} max={FOCAL_MAX} step={1} value={mm} aria-label={s.cam.zoom} onChange={(e) => setMm(Number(e.target.value))} />
        </label>
        <button type="button" className="dv-btn" data-act="flash" aria-pressed={flash} aria-label={s.cam.flash} title={s.cam.flash} onClick={() => setFlash((x) => !x)}>
          ⚡
        </button>
        <button type="button" className="dv-btn" data-act="scale" aria-pressed={scaling} aria-label={s.cam.scale} title={s.cam.scale} onClick={() => setScaling((x) => !x)}>
          📐
        </button>
        <button type="button" className="dv-btn" data-act="crouch" aria-pressed={crouch} aria-label={crouch ? P.stand : P.crouch} title={crouch ? P.stand : P.crouch} onClick={() => setCrouch((x) => !x)}>
          {crouch ? '🧍' : '🧎'}
        </button>
        <button type="button" className="dv-shutter" data-act="shutter" aria-label={s.cam.shutter} title={s.cam.shutter} disabled={!ready} onClick={shoot} />
      </div>
    </div>
  );
}
