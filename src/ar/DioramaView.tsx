// Visor de la maqueta. Desde la fase 37D se ve en un visor 3D propio (sceneViewer.ts): se gira con el dedo, se
// toca un marcador para acercarse a su prueba, se apaga la luz para buscar con la linterna o la luz UV y se mide
// con una cinta métrica. model-viewer sigue montado debajo, invisible, para la RA: AR Quick Look en el iPhone
// (USDZ generado al vuelo) y WebXR en Android. Si el móvil no puede con el visor propio, se ve model-viewer.
import '@google/model-viewer';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import type * as THREE from 'three';
import type { BloodSpec, DioramaSpec, TrajectorySpec } from '../game/types';
import { bloodLayout, convergence } from '../game/blood';
import { trajectoryLayout } from '../game/ballistics';
import { useT } from '../i18n';
import { REAL_SIZE } from '../game/roomLayout';
import { sfx, useAudioPrefs } from '../lib/sfx';
import { FOCAL_MAX, FOCAL_MIN, type PhotoVerdict, type ScenePhoto, judgePhoto, photoId } from '../game/photo';
import { useLocal } from '../lib/storage';
import { dioramaUrl } from './diorama';
import { SceneCase } from './era';
import { SceneSound, type Vec3, prefetchScene } from './sceneSound';
import { type LightMode, SceneViewer, type ViewSpec } from './sceneViewer';

/** La maqueta (50 cm) vista a un metro queda, a escala, a 8 m de la habitación: el oído se pone a menos de la mitad. */
const TABLE_EAR = 0.45;

type ModelViewerEl = HTMLElement & { activateAR(): Promise<void>; canActivateAR: boolean };

/** Una foto del carrete: lo que hizo la cámara, su imagen y lo que dice el instructor. */
export interface Shot {
  photo: ScenePhoto;
  image: string;
  verdict: PhotoVerdict;
}

const LIGHTS: [LightMode, string][] = [
  ['day', '💡'],
  ['torch', '🔦'],
  ['uv', '🟣'],
];

/** `real`: la escena a tamaño real (1:1) para entrar caminando; si no, la maqueta para la mesa. */
export default function DioramaView({
  spec,
  arLabel,
  alt,
  real = false,
  blood,
  gun,
  onPhoto,
  hot = false,
  badge,
}: {
  spec: DioramaSpec;
  arLabel: string;
  alt: string;
  real?: boolean;
  blood?: BloodSpec;
  gun?: TrajectorySpec;
  /** Cada foto que se hace con la cámara (fase 45): la tarea de fotografía la recoge. */
  onPhoto?: (shot: Shot) => void;
  /** La tarea pide fotos: el botón de la cámara se hace notar. */
  hot?: boolean;
  /** Lo que lleva hecho la tarea (se ve con la cámara en la mano). */
  badge?: string;
}) {
  const { s, f, lang } = useT();
  const [made, setMade] = useState<{ url: string; scene: THREE.Group } | null>(null);
  const info = useContext(SceneCase);
  // Sin WebGL para el visor propio, se queda model-viewer a la vista, como antes.
  const [fallback, setFallback] = useState(false);
  const [canAR, setCanAR] = useState(false);
  const [light, setLight] = useState<LightMode>('day');
  const [tape, setTape] = useState(false);
  const [pts, setPts] = useState<THREE.Vector3[]>([]);
  const [sel, setSel] = useState<number | null>(null);
  const [big, setBig] = useState(false);
  const [markers, setMarkers] = useState<number[]>([]);
  // La cámara de fotos (fase 45A): solo a tamaño real, que es donde se puede entrar con ella.
  const [cam, setCam] = useState(false);
  const [mm, setMm] = useState(35);
  const [flash, setFlash] = useState(false);
  const [scaling, setScaling] = useState(false);
  const [roll, setRoll] = useState<Shot[]>([]);
  const [shown, setShown] = useState<string | null>(null);
  const [last, setLast] = useState<Shot | null>(null);
  const [blink, setBlink] = useState(0);
  const [scaleBad, setScaleBad] = useState(false);
  const finderRef = useRef<HTMLDivElement>(null);
  const readAt = useRef(0);
  const flashRef = useRef(flash);
  flashRef.current = flash;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mvRef = useRef<ModelViewerEl | null>(null);
  const viewerRef = useRef<SceneViewer | null>(null);
  const tentEls = useRef(new Map<number, HTMLButtonElement>());
  const tapeEl = useRef<SVGSVGElement>(null);
  const ptsRef = useRef<THREE.Vector3[]>([]);
  ptsRef.current = pts;
  const soundRef = useRef<SceneSound | null>(null);
  /** El visor se ve en pantalla (al menos un cuarto) y la pestaña está delante. */
  const seen = useRef(false);
  const prefs = useAudioPrefs();
  const { profile } = useLocal();

  useEffect(() => {
    let alive = true;
    let url: string | null = null;
    setMade(null);
    setSel(null);
    setPts([]);
    dioramaUrl(spec, real, blood, gun, info).then(({ url: u, scene }) => {
      url = u;
      if (!alive) return URL.revokeObjectURL(u);
      setMade({ url: u, scene });
      (window as any)[gun ? '__gunRoom' : blood ? '__bloodRoom' : real ? '__room' : '__diorama'] = scene; // para las pruebas (exportación USDZ)
    });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [spec, real, blood, gun, info]);
  // Con manchas de sangre, la cámara mira a la zona de convergencia; con balística, al tirador.
  const target = blood ? convergence(bloodLayout(spec, blood).stains) : gun ? trajectoryLayout(spec, gun).shooter : null;
  const view: ViewSpec = useMemo(
    () =>
      real
        ? target
          ? { theta: 30, phi: 68, r: 3.6, minR: 0.6, maxR: 9, fov: 50, target: [target.x, 0.7, target.z] }
          : // El ascensor tiene tres paredes: se mira desde la puerta.
            { theta: spec.kind === 'elevator' ? 0 : 35, phi: 62, r: spec.kind === 'elevator' ? 5 : 6.5, minR: 0.6, maxR: 9, fov: 50 }
        : { theta: 30, phi: 58, r: 1.2, minR: 0.12, maxR: 1.6, fov: 40 },
    [real, target?.x, target?.z, spec.kind],
  );

  // El visor propio: se crea cuando la escena está lista y se dibuja solo cuando algo cambia.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!made || !canvas || fallback) return;
    let v: SceneViewer;
    try {
      v = new SceneViewer(canvas, made.scene, view);
    } catch {
      setFallback(true);
      return;
    }
    viewerRef.current = v;
    (window as any).__viewer = v; // para las pruebas
    setMarkers(v.markers.map((m) => m.n));
    setLight('day');
    setCam(false);
    setScaling(false);
    // Sonido 3D (fase 43): cada cosa suena desde su sitio; el oído va con la cámara.
    let snd: SceneSound | null = null;
    if (v.sound) {
      const spots: Partial<Record<keyof typeof v.sound.spots, Vec3>> = {};
      for (const [k, p] of Object.entries(v.sound.spots)) if (p) spots[k as keyof typeof spots] = v.meterPoint(p);
      snd = new SceneSound(v.sound.plan, spots, real, REAL_SIZE[spec.kind] / 2, !!v.sound.blind);
      prefetchScene(snd.ids());
      v.clockTime = () => snd!.clockSeconds();
      // Tormenta (fase 44): tras el relámpago, el trueno
      v.onStrike = (delay, near) => snd!.thunder(delay, near);
      soundRef.current = snd;
      (window as any).__sceneSound = snd; // para las pruebas
    }
    const hear = () => {
      if (!snd) return;
      const e = v.ear();
      // En la maqueta la cámara está, en metros de la habitación, muy lejos: el oído se acerca (como quien se
      // asoma a la puerta) y conserva la dirección, para que se oiga a qué lado queda cada cosa.
      const pos = real ? e.pos : (e.pos.map((x) => x * TABLE_EAR) as Vec3);
      snd.listen(pos, e.fwd, e.up);
    };
    const show = (on: boolean) => {
      seen.current = on;
      v.live = on;
      snd?.setActive(on);
      hear();
    };
    let inView = false;
    const update = () => show(inView && document.visibilityState === 'visible');
    const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(([e]) => ((inView = e.isIntersecting), update()), { threshold: 0.25 }) : null;
    if (io) io.observe(canvas);
    else ((inView = true), update());
    document.addEventListener('visibilitychange', update);
    let raf = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (v.frame(now)) {
        place(v);
        hear();
      }
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      io?.disconnect();
      document.removeEventListener('visibilitychange', update);
      snd?.dispose();
      if (soundRef.current === snd) soundRef.current = null;
      if ((window as any).__sceneSound === snd) (window as any).__sceneSound = null;
      v.dispose();
      viewerRef.current = null;
      if ((window as any).__viewer === v) (window as any).__viewer = null;
    };
  }, [made, fallback, view]);
  // Si cambian las preferencias de sonido, vuelve a mirar si debe sonar.
  useEffect(() => soundRef.current?.refresh(seen.current), [prefs.ambient, profile.sound]);

  /** Recoloca lo que va encima del lienzo: los marcadores que se pueden tocar y la cinta métrica. */
  function place(v: SceneViewer) {
    placeFinder(v);
    for (const m of v.markers) {
      const el = tentEls.current.get(m.n);
      if (!el) continue;
      const p = v.screen(m.top);
      const a = p.front && !v.isHidden(m.n) ? v.lit(m.top) : 0;
      el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
      el.style.opacity = String(a);
      el.style.visibility = a > 0.05 ? 'visible' : 'hidden';
    }
    const svg = tapeEl.current;
    if (!svg) return;
    const [a, b] = ptsRef.current.map((q) => v.screen(q));
    const dots = svg.querySelectorAll('circle');
    const line = svg.querySelector('line');
    [a, b].forEach((p, i) => {
      const c = dots[i];
      if (!c) return;
      c.setAttribute('visibility', p?.front ? 'visible' : 'hidden');
      if (p) {
        c.setAttribute('cx', p.x.toFixed(1));
        c.setAttribute('cy', p.y.toFixed(1));
      }
    });
    if (line && a && b) {
      line.setAttribute('x1', a.x.toFixed(1));
      line.setAttribute('y1', a.y.toFixed(1));
      line.setAttribute('x2', b.x.toFixed(1));
      line.setAttribute('y2', b.y.toFixed(1));
      const label = svg.parentElement?.querySelector<HTMLElement>('.dv-tape-label');
      if (label) label.style.transform = `translate(${((a.x + b.x) / 2).toFixed(1)}px, ${((a.y + b.y) / 2).toFixed(1)}px)`;
    }
  }

  /** El visor de la cámara: el encuadre encima del lienzo, la altura, la distancia, la inclinación y el plano. */
  function placeFinder(v: SceneViewer) {
    const el = finderRef.current;
    const rect = v.frameRect();
    if (!el || !rect) return;
    const c = v.renderer.domElement;
    el.style.transform = `translate(${(c.offsetLeft + rect.x).toFixed(1)}px, ${(c.offsetTop + rect.y).toFixed(1)}px)`;
    el.style.width = `${rect.w.toFixed(1)}px`;
    el.style.height = `${rect.h.toFixed(1)}px`;
    // Las lecturas cuestan un rayo por la escena: unas pocas veces por segundo basta.
    const now = performance.now();
    if (now - readAt.current < 160) return;
    readAt.current = now;
    const info = v.lensInfo();
    const m1 = (x: number) => new Intl.NumberFormat(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(x);
    const parts = [`${info.mm} mm`, f(s.cam.height, { m: `${m1(info.height)} m` })];
    if (info.dist !== null) parts.push(f(s.cam.dist, { m: `${m1(info.dist)} m` }));
    parts.push(f(s.cam.tilt, { d: Math.round(info.tilt) }));
    const read = el.querySelector<HTMLElement>('.dv-read');
    if (read) read.textContent = parts.join(' · ');
    const spec0 = v.photoSpec(flashRef.current, false);
    const kind = el.querySelector<HTMLElement>('.dv-kind');
    if (kind && spec0) {
      const j = judgePhoto({ ...spec0, id: 'live' }, REAL_SIZE[spec.kind] / 2);
      kind.textContent = j.n === null ? '—' : j.kind === 'general' ? s.cam.general : f(s.cam.ofMarker, { kind: s.cam[j.kind], n: j.n });
      kind.dataset.kind = j.kind;
      // Perpendicular: la burbuja del nivel se pone verde
      el.dataset.level = info.tilt <= 15 ? '1' : '0';
    }
  }

  useEffect(() => {
    viewerRef.current?.setLight(light);
  }, [light]);
  useEffect(() => {
    const v = viewerRef.current;
    if (!v) return;
    if (cam !== v.cameraOn) v.setCamera(cam, mm);
    else v.setFocal(mm);
  }, [cam, mm, made]);
  useEffect(() => {
    if (!scaleBad) return;
    const id = window.setTimeout(() => setScaleBad(false), 2200);
    return () => window.clearTimeout(id);
  }, [scaleBad]);
  useEffect(() => {
    if (!last) return;
    const id = window.setTimeout(() => setLast(null), 4500);
    return () => window.clearTimeout(id);
  }, [last]);
  useEffect(() => {
    const v = viewerRef.current;
    if (v) {
      v.invalidate();
      // En la página, el dedo en vertical desplaza la página (como en model-viewer); a pantalla completa, todo gira.
      v.renderer.domElement.style.touchAction = big ? 'none' : 'pan-y';
    }
    if (!big) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setBig(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [big, made]);
  useEffect(() => viewerRef.current?.invalidate(), [pts, markers]);

  // ¿Hay RA en este móvil? model-viewer lo sabe cuando ha cargado el modelo.
  useEffect(() => {
    setCanAR(false);
    if (!made) return;
    let n = 0;
    const id = window.setInterval(() => {
      const mv = mvRef.current;
      if (mv?.canActivateAR) setCanAR(true);
      if (mv?.canActivateAR || ++n > 20) window.clearInterval(id);
    }, 500);
    return () => window.clearInterval(id);
  }, [made]);

  // Un toque (no un giro): la cinta mide; si no, abre el marcador que haya debajo.
  const down = useRef<{ x: number; y: number; t: number } | null>(null);
  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    // La hora del propio evento: si un fotograma tarda en dibujarse, el toque sigue siendo un toque.
    down.current = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    aimAt(e);
  }
  function aimAt(e: React.PointerEvent<HTMLCanvasElement>) {
    const v = viewerRef.current;
    if (!v || v.lightMode === 'day') return;
    const r = e.currentTarget.getBoundingClientRect();
    v.aim.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    v.invalidate();
  }
  function onPointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    const d = down.current;
    down.current = null;
    const v = viewerRef.current;
    if (!d || !v || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || e.timeStamp - d.t > 600) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    if (cam) {
      if (scaling) {
        if (v.placeScale(x, y)) setScaling(false);
        else setScaleBad(true);
      }
      return;
    }
    if (tape) {
      const p = v.pick(x, y);
      if (p) setPts((old) => (old.length >= 2 ? [p] : [...old, p]));
      return;
    }
    const n = v.markerAt(x, y);
    if (n !== null) openMarker(n);
  }
  function openMarker(n: number) {
    setSel(n);
    viewerRef.current?.focus(n);
  }

  function toggleCamera() {
    const on = !cam;
    setCam(on);
    setScaling(false);
    setTape(false);
    setPts([]);
    setSel(null);
    // Por el visor se mira mejor a pantalla completa
    if (on) setBig(true);
  }

  /** Dispara: la foto va al carrete con lo que dice el instructor (y a la tarea, si la hay). */
  function shoot() {
    const v = viewerRef.current;
    if (!v) return;
    const r = v.shoot(flash);
    if (!r) return;
    const photo: ScenePhoto = { ...r.spec, id: photoId() };
    const shot: Shot = { photo, image: r.image, verdict: judgePhoto(photo, REAL_SIZE[spec.kind] / 2) };
    sfx('shutter');
    setBlink((b) => b + 1);
    setRoll((old) => [...old, shot].slice(-24));
    setLast(shot);
    onPhoto?.(shot);
    (window as any).__lastShot = shot; // para las pruebas
  }

  /** Lo que dice el instructor de una foto, en una línea. */
  function verdictLine(v: PhotoVerdict) {
    const what = v.n === null ? '' : v.kind === 'general' ? `${s.cam.general} · ${f(s.cam.covers, { list: v.covers.join(', ') })}` : f(s.cam.ofMarker, { kind: s.cam[v.kind], n: v.n });
    return what;
  }

  const v = viewerRef.current;
  const dist = v && pts.length === 2 ? v.meters(pts[0], pts[1]) : null;
  const fmt = (m: number) => (m < 1 ? `${new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(m * 100)} cm` : `${new Intl.NumberFormat(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(m)} m`);
  const item = sel !== null ? info.evidence?.[sel - 1] : undefined;
  const own = !fallback;
  const key = gun ? 'balistica' : blood ? 'sangre' : real ? 'real' : 'mesa';
  const shownShot = shown ? roll.find((r) => r.photo.id === shown) : undefined;

  return (
    <div className="diorama">
      <div className={`diorama-stage ${big ? 'big' : ''} ${tape ? 'taping' : ''} ${cam ? 'shooting' : ''}`} data-light={light}>
        {made && own && (
          <>
            <canvas
              ref={canvasRef}
              key={key}
              className={`diorama-viewer dv-canvas ${real ? 'diorama-real' : ''}`}
              data-viewer={key}
              data-light={light}
              aria-label={alt}
              role="img"
              onPointerDown={onPointerDown}
              onPointerMove={aimAt}
              onPointerUp={onPointerUp}
            />
            {markers.map((n) => (
              <button
                key={n}
                type="button"
                className={`dv-tent ${sel === n ? 'on' : ''}`}
                data-tent={n}
                aria-label={f(s.dv.marker, { n })}
                ref={(el) => {
                  if (el) tentEls.current.set(n, el);
                  else tentEls.current.delete(n);
                }}
                onClick={() => openMarker(n)}
              >
                <span>{n}</span>
              </button>
            ))}
            <svg ref={tapeEl} className="dv-tape" aria-hidden="true">
              {pts.length === 2 && <line />}
              {pts.map((_, i) => (
                <circle key={i} r="5" />
              ))}
            </svg>
            {dist !== null && (
              <span className="dv-tape-label" data-tape-m={dist.toFixed(3)}>
                {fmt(dist)}
              </span>
            )}
            <div className="dv-tools" role="toolbar" aria-label={s.dv.tools}>
              <div className="dv-seg" role="group">
                {LIGHTS.map(([m, icon]) => (
                  <button key={m} type="button" data-light={m} aria-pressed={light === m} aria-label={s.dv[m]} title={s.dv[m]} onClick={() => setLight(m)}>
                    {icon}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="dv-btn"
                data-act="tape"
                aria-pressed={tape}
                hidden={cam}
                aria-label={s.dv.tape}
                title={s.dv.tape}
                onClick={() => {
                  setTape((t) => !t);
                  setPts([]);
                  setSel(null);
                }}
              >
                📏
              </button>
              {real && (
                <button type="button" className={`dv-btn ${hot && !cam ? 'hot' : ''}`} data-act="camera" aria-pressed={cam} aria-label={s.cam.camera} title={s.cam.camera} onClick={toggleCamera}>
                  📷
                </button>
              )}
            </div>
            {cam && (
              <>
                {badge && (
                  <span className="dv-goal" data-goal>
                    📋 {badge}
                  </span>
                )}
                <div ref={finderRef} className="dv-finder" aria-hidden="true">
                  <i className="dv-thirds" />
                  <i className="dv-cross" />
                  <span className="dv-kind" />
                  <span className="dv-read" />
                </div>
                {blink > 0 && <div key={blink} className="dv-blink" aria-hidden="true" />}
                <div className="dv-cam" role="group" aria-label={s.cam.camera}>
                  <label className="dv-zoom">
                    <span>{mm} mm</span>
                    <input type="range" min={FOCAL_MIN} max={FOCAL_MAX} step={1} value={mm} aria-label={s.cam.zoom} onChange={(e) => setMm(Number(e.target.value))} />
                  </label>
                  <button type="button" className="dv-btn" data-act="flash" aria-pressed={flash} aria-label={s.cam.flash} title={s.cam.flash} onClick={() => setFlash((x) => !x)}>
                    ⚡
                  </button>
                  <button
                    type="button"
                    className="dv-btn"
                    data-act="scale"
                    aria-pressed={scaling}
                    aria-label={s.cam.scale}
                    title={s.cam.scale}
                    onClick={() => setScaling((x) => !x)}
                  >
                    📐
                  </button>
                  <button type="button" className="dv-shutter" data-act="shutter" aria-label={s.cam.shutter} title={s.cam.shutter} onClick={shoot} />
                </div>
                {(scaling || scaleBad) && (
                  <p className="dv-hint dv-cam-hint">
                    {scaleBad ? s.cam.scaleBad : s.cam.scaleHint}
                    {scaling && viewerRef.current?.scale && (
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
                {roll.length > 0 && (
                  <div className="dv-roll" role="list" aria-label={s.cam.roll}>
                    {roll.map((r, i) => (
                      <button key={r.photo.id} type="button" role="listitem" data-ok={r.verdict.ok ? '1' : '0'} aria-label={f(s.cam.photo, { n: i + 1 })} onClick={() => setShown(r.photo.id)}>
                        <img src={r.image} alt="" />
                      </button>
                    ))}
                  </div>
                )}
                {last && !shownShot && (
                  <button type="button" className="dv-verdict" data-ok={last.verdict.ok ? '1' : '0'} role="status" onClick={() => setShown(last.photo.id)}>
                    <img src={last.image} alt="" />
                    <span>
                      <strong>{last.verdict.ok ? `✓ ${s.cam.ok}` : `✗ ${s.cam.bad}`}</strong>
                      <small>{last.verdict.ok ? verdictLine(last.verdict) : s.cam.problems[last.verdict.problems[0]]}</small>
                    </span>
                  </button>
                )}
              </>
            )}
            {shownShot && (
              <div className="dv-photo" role="dialog" aria-label={f(s.cam.photo, { n: roll.indexOf(shownShot) + 1 })} data-ok={shownShot.verdict.ok ? '1' : '0'}>
                <img src={shownShot.image} alt={verdictLine(shownShot.verdict)} />
                <div className="dv-photo-body">
                  <strong>{shownShot.verdict.ok ? `✓ ${s.cam.ok}` : `✗ ${s.cam.bad}`}</strong>
                  <span>{verdictLine(shownShot.verdict) || s.cam.problems.empty}</span>
                  {shownShot.verdict.problems.length > 0 && (
                    <ul>
                      {shownShot.verdict.problems.map((p) => (
                        <li key={p}>{s.cam.problems[p]}</li>
                      ))}
                    </ul>
                  )}
                  <span className="muted small">
                    {shownShot.photo.mm} mm{shownShot.photo.flash ? ' · ⚡' : ''}
                    {shownShot.photo.scale ? ' · 📐' : ''}
                  </span>
                </div>
                <button type="button" className="dv-btn" data-act="close-photo" aria-label={s.dv.close} onClick={() => setShown(null)}>
                  ✕
                </button>
              </div>
            )}
            <button type="button" className="dv-btn dv-expand" data-act="expand" aria-pressed={big} aria-label={big ? s.dv.shrink : s.dv.expand} title={big ? s.dv.shrink : s.dv.expand} onClick={() => setBig((b) => !b)}>
              {big ? '✕' : '⛶'}
            </button>
            {tape && pts.length < 2 && <p className="dv-hint">{s.dv.tapeHint}</p>}
            {sel !== null && (
              <div className="dv-card" data-tent={sel} role="dialog" aria-label={f(s.dv.marker, { n: sel })}>
                <b className="dv-card-n">{sel}</b>
                <div className="dv-card-body">
                  {item ? (
                    <>
                      <strong>
                        {item.emoji} {item.label}
                      </strong>
                      {item.uv && <span className="muted small">{s.dv.uvTrace}</span>}
                    </>
                  ) : (
                    <>
                      <strong>{f(s.dv.marker, { n: sel })}</strong>
                      <span className="muted small">{s.dv.pending}</span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  className="dv-btn"
                  data-act="close-card"
                  aria-label={s.dv.close}
                  onClick={() => {
                    setSel(null);
                    viewerRef.current?.home();
                  }}
                >
                  ✕
                </button>
              </div>
            )}
            {canAR && sel === null && !cam && (
              <button type="button" className="btn btn-primary ar-diorama-btn" data-act="ar-diorama" onClick={() => mvRef.current?.activateAR()}>
                📱 {arLabel}
              </button>
            )}
          </>
        )}
        {made && (
          <model-viewer
            ref={mvRef as any}
            key={key}
            src={made.url}
            alt={alt}
            ar
            ar-modes="webxr scene-viewer quick-look"
            ar-placement="floor"
            ar-scale={real ? 'fixed' : 'auto'}
            loading="eager"
            shadow-intensity="1"
            exposure="1.15"
            {...(own
              ? { 'interaction-prompt': 'none', tabIndex: -1 }
              : {
                  'camera-controls': true,
                  'touch-action': 'pan-y',
                  'interaction-prompt': 'auto',
                  ...(real
                    ? {
                        'camera-orbit': `${view.theta}deg ${view.phi}deg ${view.r}m`,
                        ...(view.target ? { 'camera-target': `${view.target[0].toFixed(2)}m ${view.target[1]}m ${view.target[2].toFixed(2)}m` } : {}),
                        'min-camera-orbit': 'auto auto 1.5m',
                        'max-camera-orbit': 'auto 88deg 9m',
                        'field-of-view': '50deg',
                      }
                    : { 'camera-orbit': '30deg 58deg 1.2m', 'min-camera-orbit': 'auto auto 0.45m', 'max-camera-orbit': 'auto 88deg 1.6m' }),
                })}
            class={own ? 'mv-ar-host' : `diorama-viewer ${real ? 'diorama-real' : ''}`}
            data-scale={real ? 'real' : 'mesa'}
            data-blood={blood ? '1' : undefined}
            data-gun={gun ? '1' : undefined}
          >
            {own ? (
              <span slot="ar-button" />
            ) : (
              <button slot="ar-button" className="btn btn-primary ar-diorama-btn" data-act="ar-diorama">
                📱 {arLabel}
              </button>
            )}
          </model-viewer>
        )}
        {!made && <div className="diorama-viewer diorama-loading">…</div>}
      </div>
    </div>
  );
}
