import { useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { parseCard, type CaseCard } from '../game/cards';
import type { SearchItem } from '../game/types';
import { useT } from '../i18n';
import { buzz, feedback } from '../ui/Kit';
import { coverMapper, squareToQuad, type Pt } from './homography';
import { fovY, phoneIntrinsics, poseFromHomography, threeModelMatrix, unitHomography } from './pose';
import { createCard3D, type Card3D } from './card3d';

/** Tamaño (px) del cuadrado que se deforma con la homografía para cubrir el QR. */
const BOX = 200;
/** Tras perder la tarjeta de vista, la prueba sigue visible este tiempo (ms). */
const HOLD = 600;
/** Ancho máximo del fotograma que se analiza (más pequeño = más rápido). */
const SCAN_W = 640;

type Seen = { n: number; kind: 'evidence' | 'found' | 'decoy' | 'scene' | 'other' | 'uv-hidden'; item?: SearchItem };

/**
 * Cámara a pantalla completa que busca las tarjetas impresas. Al ver una, levanta encima la prueba en 3D
 * (o «aquí no hay nada») y la sigue mientras la tarjeta se mueve: con las esquinas del QR se calcula la pose
 * de la tarjeta y una cámara de three.js con la focal del móvil la dibuja en su sitio (pose.ts, card3d.ts).
 * Sin WebGL, la prueba se pega plana sobre la tarjeta con un matrix3d de CSS.
 * Con la luz ultravioleta, las tarjetas de rastros de luminol enseñan lo que a simple vista no se ve.
 */
export default function CardScanner({
  tag,
  cards,
  taskId,
  items,
  found,
  onFind,
  onClose,
  onFail,
  uv = false,
  onUv,
}: {
  tag: string;
  cards: CaseCard[];
  taskId: string;
  items: SearchItem[];
  found: string[];
  onFind: (id: string) => void;
  onClose: () => void;
  onFail: () => void;
  uv?: boolean;
  onUv?: (on: boolean) => void;
}) {
  const { s, f } = useT();
  const videoRef = useRef<HTMLVideoElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const glRef = useRef<HTMLCanvasElement>(null);
  const card3dRef = useRef<Card3D | null>(null);
  const [has3d, setHas3d] = useState(false);
  const foundRef = useRef(found);
  foundRef.current = found;
  const uvRef = useRef(uv);
  uvRef.current = uv;
  const [seen, setSeen] = useState<Seen | null>(null);
  const [flash, setFlash] = useState(0);
  const [banner, setBanner] = useState<string | null>(null);
  const byNumber = useMemo(() => new Map(cards.map((k) => [k.n, k])), [cards]);

  // Cámara trasera.
  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
      .then((st) => {
        if (cancelled) return st.getTracks().forEach((t) => t.stop());
        stream = st;
        const v = videoRef.current!;
        v.srcObject = st;
        v.play().catch(() => {});
      })
      .catch(() => onFail());
    if (!navigator.mediaDevices) onFail();
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // Escena 3D sobre la tarjeta (si hay WebGL).
  useEffect(() => {
    const canvas = glRef.current;
    const root = rootRef.current;
    if (!canvas || !root) return;
    const c3 = createCard3D(canvas);
    if (!c3) return;
    card3dRef.current = c3;
    setHas3d(true);
    const fit = () => c3.resize(root.clientWidth, root.clientHeight);
    fit();
    window.addEventListener('resize', fit);
    return () => {
      window.removeEventListener('resize', fit);
      card3dRef.current = null;
      c3.dispose();
    };
  }, []);

  // Bucle de lectura: analiza un fotograma reducido, busca el QR y coloca la prueba encima.
  useEffect(() => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    let timer = 0;
    let alive = true;
    let lastSeenAt = 0;
    let lastN = 0;
    const tick = () => {
      if (!alive) return;
      timer = window.setTimeout(tick, 70);
      const v = videoRef.current;
      const root = rootRef.current;
      const ov = overlayRef.current;
      if (!ctx || !v || !root || !ov || v.readyState < 2 || !v.videoWidth) return;
      const vw = v.videoWidth;
      const vh = v.videoHeight;
      const k = Math.min(1, SCAN_W / vw);
      canvas.width = Math.round(vw * k);
      canvas.height = Math.round(vh * k);
      ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const qr = jsQR(img.data, img.width, img.height, { inversionAttempts: 'attemptBoth' });
      const now = performance.now();
      const card = qr ? parseCard(qr.data) : null;
      if (!qr || !card) {
        if (now - lastSeenAt > HOLD) {
          ov.style.opacity = '0';
          card3dRef.current?.setPose(null, 60, 1);
          lastN = 0;
        }
        return;
      }
      lastSeenAt = now;
      const boxW = root.clientWidth;
      const boxH = root.clientHeight;
      const toScreen = coverMapper(vw, vh, boxW, boxH);
      const L = qr.location;
      const corner = (p: Pt) => toScreen({ x: p.x / k, y: p.y / k });
      const quad: [Pt, Pt, Pt, Pt] = [corner(L.topLeftCorner), corner(L.topRightCorner), corner(L.bottomRightCorner), corner(L.bottomLeftCorner)];
      const m = squareToQuad(BOX, quad);
      if (m) {
        ov.style.transform = m;
        ov.style.opacity = '1';
      }
      // Pose 3D de la tarjeta: la prueba se levanta sobre ella.
      const c3 = card3dRef.current;
      if (c3) {
        const H = unitHomography(quad);
        const K = phoneIntrinsics(vw, vh, Math.max(boxW / vw, boxH / vh), boxW, boxH);
        const pose = H && poseFromHomography(H, K);
        if (pose) {
          c3.setPose(threeModelMatrix(pose), fovY(K, boxH), boxW / boxH);
          root.dataset.pose = `${Math.round(pose.t[2] * 100) / 100}`;
        }
      }
      if (card.n === lastN && card.tag === tag) return;
      lastN = card.n;
      // Qué hay en esta tarjeta.
      const info = card.tag === tag ? byNumber.get(card.n) : undefined;
      let next: Seen;
      if (!info) next = { n: card.n, kind: 'other' };
      else if (!info.itemId) next = { n: card.n, kind: 'decoy' };
      else if (info.taskId !== taskId) next = { n: card.n, kind: 'scene' };
      else {
        const item = items.find((it) => it.id === info.itemId)!;
        if (foundRef.current.includes(item.id)) next = { n: card.n, kind: 'found', item };
        // Rastro de luminol: sin luz ultravioleta, la tarjeta parece vacía.
        else if (item.uv && !uvRef.current) next = { n: card.n, kind: 'uv-hidden', item };
        else {
          next = { n: card.n, kind: 'evidence', item };
          onFind(item.id);
          setFlash((x) => x + 1);
          setBanner(`📸 ${item.label}`);
          feedback('shutter', [40, 30, 60]);
        }
      }
      if (next.kind === 'decoy' || next.kind === 'other' || next.kind === 'scene' || next.kind === 'uv-hidden') buzz(20);
      setSeen(next);
    };
    tick();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [tag, byNumber, taskId, items, uv]);

  // Lo que se levanta sobre la tarjeta.
  useEffect(() => {
    if (!seen) return;
    const emoji = seen.kind === 'uv-hidden' ? '🔍' : seen.item ? seen.item.emoji : seen.kind === 'other' ? '❓' : '✖';
    card3dRef.current?.setContent(seen.kind, emoji, seen.n, uv && !!seen.item?.uv, seen.item?.label);
  }, [seen, uv, has3d]);

  // Con todas las pruebas, la cámara se cierra sola.
  const done = items.every((it) => found.includes(it.id));
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(onClose, 1600);
    return () => clearTimeout(t);
  }, [done]);

  const label =
    seen?.kind === 'decoy'
      ? s.cards.decoy
      : seen?.kind === 'other'
        ? s.cards.otherCase
        : seen?.kind === 'scene'
          ? s.cards.otherScene
          : seen?.kind === 'found'
            ? s.cards.already
            : seen?.kind === 'uv-hidden'
              ? `${s.uv.nothing}. ${s.uv.tryUv}`
              : seen?.item?.label;

  return (
    <div
      className={`ar-lens card-scanner ${uv ? 'uv-on' : ''} ${has3d ? 'has-3d' : ''}`}
      ref={rootRef}
      role="dialog"
      aria-label={s.cards.scan}
      data-seen={seen?.n ?? ''}
      data-kind={seen?.kind ?? ''}
      data-3d={has3d ? '1' : '0'}
    >
      <video ref={videoRef} className="ar-video card-video" playsInline muted autoPlay />
      <canvas ref={glRef} className="card-gl" aria-hidden />
      <div className="card-aim" aria-hidden />
      <div ref={overlayRef} className={`card-overlay kind-${seen?.kind ?? 'none'}`} style={{ width: BOX, height: BOX, opacity: 0 }} aria-hidden>
        <span className="card-ov-emoji">{seen?.kind === 'uv-hidden' ? '🔍' : seen?.item ? seen.item.emoji : seen?.kind === 'other' ? '❓' : '✖'}</span>
        <span className="card-ov-label">{label}</span>
      </div>
      {flash > 0 && <div key={flash} className="camera-flash" />}
      <div className="ar-top">
        <span data-count={found.length}>🃏 {f(s.play.found, { n: found.length, m: items.length })}</span>
        {onUv && (
          <button type="button" className={`btn btn-ghost btn-sm uv-btn ${uv ? 'on' : ''}`} data-act="uv" aria-pressed={uv} onClick={() => onUv(!uv)}>
            🟣 {uv ? s.uv.off : s.uv.on}
          </button>
        )}
        <button className="icon-btn" onClick={onClose} aria-label={s.cards.close}>
          ✕
        </button>
      </div>
      <div className="ar-bottom">
        {banner && seen?.kind === 'evidence' ? (
          <p className="card-banner" key={banner}>
            {banner}
          </p>
        ) : has3d && seen && label ? (
          <p className={`card-seen kind-${seen.kind}`} data-seen-label>
            {label}
          </p>
        ) : null}
        <p>{done ? `📸 ${s.play.allFound}` : s.cards.scanHint}</p>
      </div>
    </div>
  );
}
