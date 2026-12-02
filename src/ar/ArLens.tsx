import { useEffect, useMemo, useRef, useState } from 'react';
import { rng } from '../game/rng';
import { useT } from '../i18n';
import { buzz, feedback } from '../ui/Kit';
import { angleTo, basisFromEuler, dirFrom, headingOf, project, screenAngle, smooth, type Basis } from './orientation';

export interface LensItem {
  id: string;
  emoji: string;
  label: string;
  /** Solo se ve con la luz ultravioleta. */
  uv?: boolean;
}

const BEAM = 12; // radio del haz de luz ultravioleta, en grados (coincide con el círculo dibujado)

/**
 * Lente RA a pantalla completa: la cámara trasera de fondo y las pruebas repartidas a tu alrededor (360°).
 * Solo brillan dentro del haz central; se tocan para fotografiarlas.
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

  // Rumbo y elevación de cada prueba, repartidas en círculo (semilla fija por tarea).
  const anchors = useMemo(() => {
    const r = rng(seed ^ 0xa11ce);
    const n = items.length;
    const start = r.range(0, 359);
    return items.map((it, i) => ({
      ...it,
      yaw: start + (360 / n) * i + r.range(-18, 18),
      pitch: r.range(-38, 8),
    }));
  }, [items, seed]);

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

  // Giroscopio.
  useEffect(() => {
    const onOri = (e: DeviceOrientationEvent) => {
      if (e.alpha === null || e.beta === null || e.gamma === null) return;
      const b = smooth(basisRef.current, basisFromEuler(e.alpha, e.beta, e.gamma, screenAngle()));
      basisRef.current = b;
      if (baseYaw.current === null) {
        baseYaw.current = headingOf(b);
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
      let nearest = 180;
      for (const a of anchors) {
        const d = dirFrom(baseYaw.current + a.yaw, a.pitch);
        const p = project(d, b, w, h);
        const ang = angleTo(b, d);
        const isFound = foundRef.current.includes(a.id);
        // Sin luz ultravioleta, los rastros de luminol no se ven (ni cuentan para la señal).
        const hidden = !!a.uv && !uvRef.current && !isFound;
        if (!isFound && !hidden) nearest = Math.min(nearest, ang);
        const el = elRefs.current.get(a.id);
        if (el) {
          const glow = isFound ? 1 : hidden ? 0 : Math.max(0, Math.min(1, (BEAM - ang) / 8));
          el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -50%) scale(${0.8 + glow * 0.4})`;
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
            className={`ar-anchor ${n >= 0 ? 'found' : ''} ${a.uv ? 'uv-item' : ''}`}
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
