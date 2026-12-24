// Fase 53: la autopsia en pantalla. El lienzo lo pinta autopsy.ts; aquí están los puntos tocables de cada zona (los
// mismos botones de siempre, colocados sobre la imagen), el escáner con sus capas y dar la vuelta al cuerpo. Se carga
// aparte (React.lazy); si el aparato no puede con ello, sale el dibujo de siempre.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BodyMark, BodyZone, Person } from '../game/types';
import { useT } from '../i18n';
import { faceOf } from '../ui/face';
import { Autopsy } from './autopsy';
import { loadBody, loadInside } from './autopsyData';

export interface AutopsyZone {
  id: BodyZone;
  label: string;
  seen?: boolean;
  marked?: boolean;
}
interface Props {
  victim: Person;
  marks?: BodyMark[];
  answer: BodyZone[];
  tag: string;
  zones?: AutopsyZone[];
  current?: BodyZone | null;
  onZone?: (z: BodyZone) => void;
  /** No se puede (sin WebGL o sin red): que salga el dibujo. */
  onFail: () => void;
  /** En la tele: sin botones, con la cámara dando vueltas despacio y visitando estas zonas. */
  tour?: BodyZone[];
  label: string;
}

/** Segundos en cada parada de la tele. */
const STOP = 7;

export default function AutopsyView({ victim, marks, answer, tag, zones = [], current = null, onZone, onFail, tour, label }: Props) {
  const { s } = useT();
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const view = useRef<Autopsy | null>(null);
  const [ready, setReady] = useState(false);
  const [scan, setScan] = useState(false);
  const [busy, setBusy] = useState(false);
  const [layer, setLayer] = useState(1.25);
  const [prone, setProne] = useState(false);
  const [near, setNear] = useState(false);
  const [veil, setVeil] = useState(false);
  const live = useRef({ zones, onFail, current });
  live.current = { zones, onFail, current };
  const tv = !!tour;
  const key = useMemo(() => JSON.stringify([victim.id, victim.avatar, marks, answer]), [victim, marks, answer]);

  useEffect(() => {
    let alive = true;
    let raf = 0;
    let a: Autopsy | null = null;
    let cleanup: (() => void) | null = null;
    setReady(false);
    setScan(false);
    setProne(false);
    (async () => {
      const pack = await loadBody();
      if (!alive || !canvas.current || !box.current) return;
      a = new Autopsy(canvas.current, pack, { face: faceOf(victim), marks: marks ?? [], answer, tag, lite: tv });
      view.current = a;
      const el = box.current;
      const fit = () => a?.resize(el.clientWidth, el.clientHeight);
      fit();
      const ro = new ResizeObserver(fit);
      ro.observe(el);
      a.renderer.domElement.addEventListener('webglcontextlost', () => alive && live.current.onFail());
      if (live.current.current) a.focus(live.current.current, true);
      setNear(!!live.current.current);
      setProne(a.prone);
      let every = 0;
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        // En la tele, unos 20 fotogramas por segundo: la cámara va muy despacio.
        if (tv && now - every < 48) return;
        every = now;
        if (!a?.frame(now)) return;
        const pins = layerRef.current;
        if (!pins) return;
        for (const p of a.pins(live.current.zones.map((z) => z.id))) {
          const b = pins.querySelector<HTMLElement>(`[data-pin="${p.zone}-${p.i}"]`);
          if (!b) continue;
          b.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
          b.classList.toggle('far', p.far);
        }
      };
      raf = requestAnimationFrame(loop);
      (window as unknown as { __autopsy?: Autopsy }).__autopsy = a;
      setReady(true);
      cleanup = () => ro.disconnect();
    })().catch(() => alive && live.current.onFail());
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      cleanup?.();
      if (a) {
        a.dispose();
        a.renderer.forceContextLoss();
        const w = window as unknown as { __autopsy?: Autopsy };
        if (w.__autopsy === a) delete w.__autopsy;
      }
      view.current = null;
    };
  }, [key, tv]);

  /** Un fundido corto para lo que cambia de golpe (dar la vuelta al cuerpo). */
  const blink = useCallback((f: () => void) => {
    setVeil(true);
    setTimeout(() => {
      f();
      setTimeout(() => setVeil(false), 90);
    }, 200);
  }, []);

  const look = useCallback(
    (z: BodyZone | null) => {
      const a = view.current;
      if (!a) return;
      const go = () => {
        a.focus(z);
        // Que se vean a la vez la zona y su hallazgo, que sale justo debajo.
        if (z) box.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        setProne(a.prone);
        setNear(!!z);
      };
      if (z && a.turns(z)) blink(go);
      else go();
    },
    [blink],
  );
  useEffect(() => {
    if (ready && current && view.current?.zone !== current) look(current);
  }, [current, ready, look]);

  const toggleScan = async (on = !scan) => {
    const a = view.current;
    if (!a || busy) return;
    if (on && !a.hasInside) {
      setBusy(true);
      try {
        const p = await loadInside();
        if (view.current !== a) return;
        a.setInside(p);
      } catch {
        return;
      } finally {
        setBusy(false);
      }
    }
    a.setScan(on);
    setScan(on);
  };

  // La tele: unas paradas y vuelta a empezar; en cada una, primero la piel y después el escáner.
  useEffect(() => {
    if (!ready || !tour) return;
    let i = 0;
    let on = true;
    const a = view.current as Autopsy;
    a.spin(1.6);
    if (!tour.length) return;
    let timer: ReturnType<typeof setTimeout>;
    const step = async () => {
      const n = i++ % (tour.length * 2 + 1);
      const z = n ? tour[Math.floor((n - 1) / 2)] : null;
      const deep = n > 0 && n % 2 === 0;
      if (deep && !a.hasInside) {
        try {
          a.setInside(await loadInside());
        } catch {
          // Sin el esqueleto, solo la piel.
        }
      }
      if (!on || view.current !== a) return;
      const inside = deep && a.hasInside && z !== 'pocket' && z !== 'hands';
      if (inside) a.setLayer(z === 'legs' || z === 'head' ? 1.7 : 1.15);
      const go = () => {
        a.setScan(inside);
        if (a.zone !== z) a.focus(z);
        a.spin(z ? 1.1 : 1.6);
        setScan(inside);
      };
      if (z && a.turns(z)) blink(go);
      else go();
      timer = setTimeout(step, STOP * 1000);
    };
    timer = setTimeout(step, 4500);
    return () => {
      on = false;
      clearTimeout(timer);
    };
  }, [ready, tour?.join(), blink]);

  // El dedo: uno gira (en horizontal; en vertical, la página baja), dos acercan y mueven.
  const touch = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);
  const down = (e: React.PointerEvent) => {
    touch.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touch.current.size === 1) moved.current = 0;
  };
  const move = (e: React.PointerEvent) => {
    const t = touch.current;
    const p = t.get(e.pointerId);
    const a = view.current;
    if (!p || !a) return;
    const [dx, dy] = [e.clientX - p.x, e.clientY - p.y];
    if (t.size === 1) {
      moved.current += Math.abs(dx) + Math.abs(dy);
      if (moved.current > 5) {
        if (!canvas.current?.hasPointerCapture(e.pointerId)) canvas.current?.setPointerCapture(e.pointerId);
        a.drag(dx, dy);
      }
    } else {
      const o = [...t].find(([id]) => id !== e.pointerId)?.[1];
      if (o) {
        const d0 = Math.hypot(p.x - o.x, p.y - o.y);
        const d1 = Math.hypot(e.clientX - o.x, e.clientY - o.y);
        a.zoom(d1 / Math.max(10, d0));
        a.pan(dx / 2, dy / 2);
      }
    }
    t.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const up = (e: React.PointerEvent) => touch.current.delete(e.pointerId);
  useEffect(() => {
    const el = canvas.current;
    if (!el || tv) return;
    // La rueda acerca solo cuando ya se está mirando de cerca; si no, la página baja como siempre.
    const wheel = (e: WheelEvent) => {
      const a = view.current;
      if (!a || (!a.zone && !e.ctrlKey)) return;
      e.preventDefault();
      a.zoom(Math.exp(-e.deltaY * 0.0014));
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [tv]);

  const names = [s.play.autopsySkin, s.play.autopsyOrgans, s.play.autopsyBones];
  return (
    <div className={`autopsy ${ready ? 'ready' : ''} ${scan ? 'scan' : ''} ${near ? 'near' : ''} ${tv ? 'tv' : ''}`} data-autopsy={ready ? 'ready' : 'loading'}>
      <div className="autopsy-stage" ref={box}>
        <canvas ref={canvas} role="img" aria-label={label} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
        {!ready && <span className="autopsy-wait" aria-hidden="true" />}
        <div className={`autopsy-veil ${veil ? 'on' : ''}`} aria-hidden="true" />
        {!tv && (
          <div className="autopsy-pins" ref={layerRef}>
            {zones.flatMap((z) =>
              Array.from({ length: ['arms', 'hands', 'legs'].includes(z.id) ? 2 : 1 }, (_, i) => (
                <span key={`${z.id}-${i}`} className="autopsy-pin" data-pin={`${z.id}-${i}`}>
                  <button
                    data-zone={z.id}
                    className={`zone ${z.seen ? 'seen' : ''} ${z.marked ? 'marked' : ''} ${current === z.id ? 'current' : ''}`}
                    onClick={() => {
                      onZone?.(z.id);
                      look(z.id);
                    }}
                    aria-label={z.label}
                  />
                </span>
              )),
            )}
          </div>
        )}
        {!tv && scan && (
          <div className="autopsy-layers">
            <input
              type="range"
              min={0}
              max={2}
              step={0.02}
              value={layer}
              aria-label={s.play.autopsyLayer}
              aria-valuetext={names[Math.round(layer)]}
              onChange={(e) => {
                setLayer(+e.target.value);
                view.current?.setLayer(+e.target.value);
              }}
            />
            <div>
              {names.map((n, i) => (
                <button
                  key={n}
                  className={Math.round(layer) === i ? 'on' : ''}
                  data-layer={i}
                  onClick={() => {
                    setLayer(i);
                    view.current?.setLayer(i);
                  }}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        )}
        {!tv && (
          <div className="autopsy-bar">
            <button className={`autopsy-btn ${scan ? 'on' : ''}`} data-act="scan" aria-pressed={scan} disabled={!ready || busy} onClick={() => toggleScan()}>
              <span aria-hidden="true">🩻</span> {busy ? '…' : s.play.autopsyScan}
            </button>
            <button
              className="autopsy-btn round"
              data-act="flip"
              aria-label={s.play.autopsyFlip}
              title={s.play.autopsyFlip}
              aria-pressed={prone}
              disabled={!ready}
              onClick={() =>
                blink(() => {
                  view.current?.flip();
                  setProne(!!view.current?.prone);
                })
              }
            >
              <span aria-hidden="true">🔄</span>
            </button>
          </div>
        )}
        {!tv && near && (
          <button className="autopsy-back" data-act="whole" onClick={() => look(null)}>
            ↩ {s.play.autopsyWhole}
          </button>
        )}
      </div>
      {!tv && zones.length > 0 && (
        <div className="autopsy-zones">
          {zones.map((z) => (
            <button
              key={z.id}
              data-chip={z.id}
              className={`${z.seen ? 'seen' : ''} ${z.marked ? 'marked' : ''} ${near && current === z.id ? 'current' : ''}`}
              aria-pressed={near && current === z.id}
              onClick={() => {
                onZone?.(z.id);
                look(z.id);
              }}
            >
              {z.label}
              {(z.marked || z.seen) && <i aria-hidden="true">{z.marked ? '🩸' : '✓'}</i>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
