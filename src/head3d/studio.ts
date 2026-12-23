// Fase 50C: el estudio de fotos. Un solo WebGL para todo: revela los retratos quietos uno a uno (y los guarda, para que
// la próxima vez salgan al instante) y mueve las caras vivas. Va en un fragmento aparte: lo pide client.ts.
import { faceOf, type Mood } from '../ui/face';
import { Head3D } from './head';
import { lookOf } from './look';
import { loadIndex } from './pack';
import { liveHead, livePose, moodPose, type Now } from './pose';
import { UNITS, type HeadSpec, type Pose } from './spec';
import { Stage, type Backdrop } from './stage';
import type { Shot, Who } from './client';

let stage: Stage | null = null;
let lost = 0;
function studio(): Stage {
  if (stage) return stage;
  if (lost > 2) throw new Error('webgl');
  const s = new Stage();
  s.renderer.domElement.addEventListener('webglcontextlost', () => {
    if (stage === s) stage = null;
    lost++;
  });
  return (stage = s);
}

/** Fondo de la reseña: los tonos del retrato dibujado. */
const TINTS = ['#2a3340', '#33302a', '#2c2a36', '#2b3430', '#36302f'];
export const tintOf = (fw: number) => TINTS[Math.floor(fw * 10) % TINTS.length];

interface Job {
  spec: HeadSpec;
  pose: Pose;
  kind: Backdrop;
  light: 1 | -1;
  tint: string;
  nerves: { flush: number; sweat: number };
  turn: number;
}

function jobOf(who: Who, o: { kind: Backdrop; mood?: Mood; spec?: HeadSpec }): Job {
  const f = faceOf(who);
  const spec = o.spec ?? lookOf(who);
  const mood = o.mood ?? 'calm';
  return {
    spec,
    pose: moodPose(f, mood),
    kind: o.kind,
    light: f.light,
    tint: tintOf(f.fw),
    nerves: { flush: mood === 'calm' ? 0 : 0.6, sweat: mood === 'nervous' ? 0.5 : 0 },
    // cada persona se coloca un poco a su manera delante de la cámara
    turn: o.kind === 'photo' ? f.light * 0.2 : ((who.avatar * 37) % 11) / 11 * 0.1 - 0.05,
  };
}

async function shoot(job: Job, w: number): Promise<Blob> {
  const head = await Head3D.build(job.spec, { pose: job.pose, layers: w < 300 ? 9 : 16 });
  try {
    head.setNerves(job.nerves.flush, job.nerves.sweat);
    const h = Math.round(w * 1.1);
    const k = w > 700 ? 1.5 : 2;
    const cv = studio().draw(head, { kind: job.kind, w: Math.round(w * k), h: Math.round(h * k), light: job.light, tint: job.tint, turn: job.turn });
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const g = out.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(cv, 0, 0, w, h);
    // viñeta y un poco de grano de foto
    const v = g.createRadialGradient(w / 2, h * 0.45, w * 0.42, w / 2, h * 0.45, w * 0.85);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, `rgba(0,0,0,${job.kind === 'id' ? 0.16 : 0.45})`);
    g.fillStyle = v;
    g.fillRect(0, 0, w, h);
    return await new Promise<Blob>((ok, no) => out.toBlob((b) => (b ? ok(b) : no(new Error('blob'))), 'image/webp', 0.9));
  } finally {
    head.dispose();
  }
}

// ---------- fotos guardadas ----------

/** El nombre del almacén cambia cuando cambia este código (la huella del fragmento) o los datos. */
async function album(): Promise<Cache | null> {
  if (import.meta.env.DEV || typeof caches === 'undefined') return null;
  try {
    const ix = await loadIndex();
    const name = `murdercase-mugs-${ix.v}-${import.meta.url.split('/').pop()!.replace(/\W/g, '')}`;
    for (const k of await caches.keys()) if (k.startsWith('murdercase-mugs-') && k !== name) void caches.delete(k);
    return await caches.open(name);
  } catch {
    return null;
  }
}
let albumP: Promise<Cache | null> | null = null;

let line: Promise<unknown> = Promise.resolve();
/** De una en una, dejando respirar a la pantalla entre foto y foto. */
function queue<T>(fn: () => Promise<T>): Promise<T> {
  const p = line.then(() => new Promise((r) => setTimeout(r, 8))).then(fn);
  line = p.catch(() => {});
  return p;
}

export async function photo(key: string, who: Who, shot: Shot, w: number): Promise<Blob> {
  const box = await (albumP ??= album());
  const url = `/mug/${encodeURIComponent(key)}.webp`;
  try {
    const hit = await box?.match(url);
    if (hit) return await hit.blob();
  } catch {
    // sin almacén: se revela otra vez
  }
  const blob = await queue(() => shoot(jobOf(who, shot), w));
  void box?.put(url, new Response(blob, { headers: { 'content-type': 'image/webp' } })).catch(() => {});
  return blob;
}

// ---------- caras vivas ----------

export interface LiveOptions {
  kind: Backdrop;
  /** Lo que hace la cara ahora (lo lee en cada fotograma). */
  now(): Now;
  /** Nervios: respiración, balanceo, rubor y sudor. */
  look(): { breath: number; sway: number; sweat: number; flush: number };
  mood(): Mood;
}

/** Más de esto por fotograma (ms, media) y el aparato no puede: se queda la foto. */
const TOO_SLOW = 220;

/** Anima la cara en un lienzo. Devuelve cómo pararla. `ready`, al pintar el primer fotograma; `fail`, si no puede. */
export function live(cv: HTMLCanvasElement, who: Who, o: LiveOptions, ready: () => void, fail: () => void): () => void {
  let alive = true;
  let raf = 0;
  let head: Head3D | null = null;
  const f = faceOf(who);
  const job = jobOf(who, { kind: o.kind });
  const ctx = cv.getContext('2d')!;
  void (async () => {
    try {
      studio();
      const h = await queue(() => Head3D.build(job.spec, { live: true, layers: 6 }));
      if (!alive) return h.dispose();
      head = h;
      const pose: Pose = moodPose(f, o.mood());
      const nerves = { ...o.look() };
      let gx = 0, gy = 0, kick = 0, last = 0, cost = 0, n = 0, skip = 0;
      let slow = 1;
      let shown = false;
      const frame = (ms: number) => {
        if (!alive || !head) return;
        raf = requestAnimationFrame(frame);
        if (document.hidden) return;
        // 30 por segundo bastan; si el aparato va justo, menos
        if (ms - last < (skip ? 60 : 30)) return;
        const dt = Math.min(0.1, (ms - last) / 1000);
        last = ms;
        const t = ms / 1000;
        const now = o.now();
        const want = livePose(moodPose(f, o.mood()), now, t);
        const L = o.look();
        for (const u of UNITS) {
          const rate = u === 'blink' ? 34 : u === 'open' || u === 'pucker' || u === 'funnel' || u === 'stretch' || u === 'lips' ? 26 : 9;
          pose[u] = (pose[u] ?? 0) + ((want[u] ?? 0) - (pose[u] ?? 0)) * (1 - Math.exp(-rate * dt));
        }
        const eye = 1 - Math.exp(-28 * dt);
        gx += (now.gx - gx) * eye;
        gy += (now.gy - gy) * eye;
        kick += ((now.flinch ? 1 : 0) - kick) * (1 - Math.exp(-14 * dt));
        for (const k of ['breath', 'sway', 'sweat', 'flush'] as const) nerves[k] += (L[k] - nerves[k]) * (1 - Math.exp(-1.5 * dt));
        head.setPose(pose);
        const m = liveHead({ ...now, gx, gy }, t, L.breath, nerves.sway, kick);
        head.setGaze(gx * 0.24 - m.turn * 0.6, gy * 0.22 - m.nod * 0.6);
        head.setNerves(nerves.flush, nerves.sweat);
        head.group.position.set(0, m.y, m.z);
        const t0 = performance.now();
        try {
          const el = studio().draw(head, { kind: o.kind, w: Math.round(cv.width * slow), h: Math.round(cv.height * slow), light: job.light, tint: job.tint, turn: job.turn + m.turn, nod: m.nod, tilt: m.tilt });
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(el, 0, 0, cv.width, cv.height);
        } catch {
          stop();
          fail();
          return;
        }
        if (!shown) {
          shown = true;
          return ready();
        }
        if (n++ === 0) return;
        cost += (performance.now() - t0 - cost) / Math.min(n, 9);
        if (n > 12 && cost > 24 && slow > 0.45) {
          skip = 1;
          slow = Math.max(0.45, slow - 0.05);
          n = 0;
          cost = 0;
        }
        if (n > 10 && cost > TOO_SLOW) {
          stop();
          fail();
        }
      };
      raf = requestAnimationFrame(frame);
    } catch {
      if (alive) fail();
    }
  })();
  const stop = () => {
    alive = false;
    cancelAnimationFrame(raf);
    head?.dispose();
    head = null;
  };
  return stop;
}
