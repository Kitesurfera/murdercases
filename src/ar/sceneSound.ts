// Sonido 3D de la habitación (fase 43): grabaciones de verdad (public/scene, CC0) colocadas donde dice el plan
// del caso (soundPlan.ts): la lluvia en la ventana, el gentío y los pasos al otro lado de la puerta, el tic-tac
// en el reloj de pared, la leña en la estufa. Cada fuente pasa por un PannerNode con HRTF y el oído va con la
// cámara: al girar la maqueta o al moverse por la escena a tamaño real, cada cosa suena desde su sitio.
//
// Bucles sin hueco: cada archivo empieza con una marca (ver tools/scene/build.py). Aquí se busca y el bucle se
// pone justo detrás, sea cual sea el relleno que deja el descodificador de MP3 de cada navegador.
import { SCENE_SAMPLES, type SceneSample } from '../lib/sceneSamples';
import { audio, audioPrefs, onAudioRebuild } from '../lib/sfx';
import { local } from '../lib/storage';
import { onSpeaking } from '../lib/voice';
import { setSceneAmbience } from '../lib/ambient';
import { type SceneSoundId, type SoundPlan, type SoundSource, type SoundSpot, planSounds } from './soundPlan';

export type Vec3 = [number, number, number];

/** Un bucle listo: el búfer y dónde empieza y acaba de verdad (en segundos del búfer). */
export interface Ready {
  buf: AudioBuffer;
  start: number;
  end: number;
  /** Golpes (tics, gotas, pasos), en segundos desde `start`. */
  hits: number[];
}

const VOLUME = 0.5;
/** Las grabaciones están a −20 LUFS (ambientes) o con el pico a −3 dB (golpes): esto las iguala. */
const LEVEL: Partial<Record<SceneSoundId, number>> = { clock: 9, drip: 6, steps: 6 };

const bytes = new Map<SceneSoundId, Promise<ArrayBuffer>>();
const ready = new WeakMap<BaseAudioContext, Map<SceneSoundId, Promise<Ready | null>>>();

const sample = (id: SceneSoundId): SceneSample | undefined => SCENE_SAMPLES.find((s) => s.id === id);

/** Descarga (y el service worker guarda) los archivos que hacen falta; sin red, lo que haya. */
export function prefetchScene(ids: SceneSoundId[]) {
  for (const id of ids) load(id);
}

function load(id: SceneSoundId): Promise<ArrayBuffer> | null {
  const s = sample(id);
  if (!s || typeof fetch === 'undefined') return null;
  let p = bytes.get(id);
  if (!p) {
    p = fetch(s.file).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))));
    // Si falla (sin red), se podrá volver a intentar
    p.catch(() => bytes.delete(id));
    bytes.set(id, p);
  }
  return p;
}

/**
 * Dónde empieza el bucle: la marca es lo primero que suena fuerte (lo de antes es el relleno del MP3, casi
 * silencio); se toma su pico y, detrás, `pre` segundos hasta el bucle.
 */
export function findLoop(data: Float32Array, rate: number, s: Pick<SceneSample, 'pre' | 'seconds'>): { start: number; end: number } {
  const lim = Math.min(data.length, Math.round(rate * 0.25));
  let first = -1;
  for (let i = 0; i < lim; i++)
    if (Math.abs(data[i]) > 0.15) {
      first = i;
      break;
    }
  let mark = 0;
  if (first >= 0) {
    mark = first;
    const to = Math.min(lim, first + Math.round(rate * 0.002));
    for (let i = first; i < to; i++) if (Math.abs(data[i]) > Math.abs(data[mark])) mark = i;
  } else mark = Math.round(rate * 0.025); // sin marca: el relleno habitual del MP3
  const start = mark / rate + s.pre;
  return { start, end: Math.min(data.length / rate, start + s.seconds) };
}

function prepare(a: AudioContext, id: SceneSoundId): Promise<Ready | null> {
  let m = ready.get(a);
  if (!m) ready.set(a, (m = new Map()));
  let p = m.get(id);
  if (p) return p;
  const s = sample(id);
  const b = load(id);
  if (!s || !b) return Promise.resolve(null);
  p = b
    .then(
      (bytes) =>
        new Promise<AudioBuffer>((res, rej) => {
          // Una copia (decodeAudioData se queda con el búfer) y con la forma de callback (Safari antiguo)
          const r = a.decodeAudioData(bytes.slice(0), res, rej) as Promise<AudioBuffer> | undefined;
          r?.catch?.(rej);
        }),
    )
    .then((buf) => ({ buf, ...findLoop(buf.getChannelData(0), buf.sampleRate, s), hits: s.hits ?? [] }))
    .catch(() => {
      m!.delete(id);
      return null;
    });
  m.set(id, p);
  return p;
}

const db = (x: number) => Math.pow(10, x / 20);

interface Live {
  src: SoundSource;
  stop: () => void;
}

/**
 * El sonido de una habitación mientras su visor está abierto. Las posiciones van en metros de la escena (también
 * en la maqueta de mesa: así suena como una habitación de verdad vista desde fuera).
 */
export class SceneSound {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private lim: DynamicsCompressorNode | null = null;
  private live: Live[] = [];
  private timers: ReturnType<typeof setTimeout>[] = [];
  private active = false;
  private duck = 1;
  private gen = 0;
  private offs: (() => void)[] = [];
  private clock: { t0: number; rate: number; r: Ready; base: number } | null = null;
  private last: Vec3 | null = null;
  private walked = 0;
  private lastStep = 0;
  private stepN = 0;
  private stepBuf: Ready | null = null;
  /** Los truenos (fase 44): cerca y lejos. */
  private storm: { near: Ready | null; far: Ready | null } = { near: null, far: null };
  private thunders = 0;

  constructor(
    readonly plan: SoundPlan,
    /** Punto de cada sitio, ya en metros de la escena (sin él, esa fuente no suena). */
    readonly spots: Partial<Record<SoundSpot, Vec3>>,
    /** Escena a tamaño real: al moverse dentro de la habitación se oyen los pasos propios. */
    readonly real: boolean,
    /** Límites de la habitación (x y z), para saber si la cámara está dentro. */
    readonly half: number,
    /** Sin ventana: lo que entraba por ella llega a través de la pared, más bajo y más apagado. */
    readonly blind = false,
  ) {
    this.offs.push(
      onAudioRebuild(() => {
        this.teardown();
        if (this.active) this.build();
      }),
      onSpeaking((on) => {
        this.duck = on ? 0.4 : 1;
        this.level(on ? 0.15 : 0.8);
      }),
    );
  }

  /** Los archivos de este plan (y los pasos, a tamaño real). */
  ids(): SceneSoundId[] {
    const ids = new Set(planSounds(this.plan));
    if (this.real) ids.add('steps');
    return [...ids];
  }

  /** Suena mientras el visor se ve en pantalla (y el sonido y el ambiente están activados). */
  setActive(on: boolean) {
    const want = on && enabled();
    if (want === this.active) return;
    this.active = want;
    setSceneAmbience(want);
    if (want) this.build();
    else this.fadeOut();
  }

  /** Vuelve a mirar las preferencias (sonido y ambiente). */
  refresh(visible: boolean) {
    this.setActive(false);
    this.setActive(visible);
  }

  private level(tc = 0.8) {
    const a = this.ctx;
    if (!a || !this.out) return;
    try {
      this.out.gain.setTargetAtTime(this.active ? VOLUME * this.duck : 0.0001, a.currentTime, tc);
    } catch {
      /* nada */
    }
  }

  private build() {
    const a = audio();
    if (!a) return;
    const gen = ++this.gen;
    this.ctx = a;
    const out = a.createGain();
    out.gain.value = 0.0001;
    // Un limitador a la salida: de cerca, el tic del reloj y los pasos no saturan
    const lim = a.createDynamicsCompressor();
    lim.threshold.value = -4;
    lim.knee.value = 0;
    lim.ratio.value = 20;
    lim.attack.value = 0.002;
    lim.release.value = 0.15;
    out.connect(lim).connect(a.destination);
    this.out = out;
    this.lim = lim;
    this.level(1.2);
    for (const s0 of this.plan.sources) {
      const src = this.blind && s0.at === 'window' ? { ...s0, gain: s0.gain - 5, muffle: Math.min(s0.muffle ?? 8000, 650) } : s0;
      const at = this.spots[src.at];
      if (!at) continue;
      prepare(a, src.id).then((r) => {
        if (!r || gen !== this.gen || !this.active) return;
        if (src.every) this.occasional(a, out, src, at, r, gen);
        else this.loop(a, out, src, at, r);
      });
    }
    if (this.real) prepare(a, 'steps').then((r) => gen === this.gen && (this.stepBuf = r));
    if (this.plan.storm) {
      prepare(a, 'thunder').then((r) => gen === this.gen && (this.storm.near = r));
      prepare(a, 'rumble').then((r) => gen === this.gen && (this.storm.far = r));
    }
  }

  /**
   * Un trueno, `delay` segundos después del relámpago (el sonido va a 343 m/s: cerca, un segundo; lejos, varios).
   * Llega por la ventana (o a través de la pared, más apagado). Devuelve si ha sonado.
   */
  thunder(delay: number, near: boolean): boolean {
    const a = this.ctx;
    const r = near ? this.storm.near : this.storm.far;
    const at = this.spots.window;
    if (!a || !r || !this.out || !this.active || !at) return false;
    const src: SoundSource = { id: near ? 'thunder' : 'rumble', at: 'window', gain: (near ? -1 : -3) - (this.blind ? 5 : 0), muffle: this.blind ? 500 : near ? 4000 : 1400 };
    const { head, g, panner } = this.chain(a, this.out, src, at, true);
    const s = a.createBufferSource();
    s.buffer = r.buf;
    // Cada trueno algo distinto: más grave o más agudo
    s.playbackRate.value = 0.88 + Math.random() * 0.2;
    s.connect(head);
    s.start(a.currentTime + Math.max(0, delay), r.start, r.end - r.start);
    s.onended = () => {
      s.disconnect();
      g.disconnect();
      panner?.disconnect();
    };
    this.thunders++;
    return true;
  }

  /** Cadena de una fuente: (filtro de lo que tapa) → volumen → posición 3D → salida. */
  private chain(a: AudioContext, out: AudioNode, src: SoundSource, at: Vec3, spatial: boolean) {
    const g = a.createGain();
    g.gain.value = db(src.gain + (LEVEL[src.id] ?? 0));
    let head: AudioNode = g;
    if (src.muffle) {
      const f = a.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = src.muffle;
      f.Q.value = 0.5;
      f.connect(g);
      head = f;
    }
    let panner: PannerNode | null = null;
    if (spatial) {
      panner = a.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = 1.6;
      panner.rolloffFactor = 0.6;
      panner.maxDistance = 60;
      setPos(panner, at, a.currentTime);
      g.connect(panner).connect(out);
    } else g.connect(out);
    return { head, g, panner };
  }

  private loop(a: AudioContext, out: AudioNode, src: SoundSource, at: Vec3, r: Ready) {
    const { head, g, panner } = this.chain(a, out, src, at, src.at !== 'room');
    const s = a.createBufferSource();
    s.buffer = r.buf;
    s.loop = true;
    s.loopStart = r.start;
    s.loopEnd = r.end;
    s.playbackRate.value = src.rate ?? 1;
    s.connect(head);
    const len = r.end - r.start;
    // Cada bucle empieza por un sitio distinto (y el reloj, justo antes de un tic)
    const off = src.id === 'clock' ? 0 : Math.random() * len;
    const t = a.currentTime + 0.05;
    s.start(t, r.start + off);
    if (src.id === 'clock') this.clock = { t0: t, rate: src.rate ?? 1, r, base: localSeconds() };
    this.live.push({
      src,
      stop: () => {
        try {
          s.stop();
        } catch {
          /* ya parada */
        }
        s.disconnect();
        g.disconnect();
        panner?.disconnect();
      },
    });
  }

  /** Alguien pasa por el pasillo: el paseo entero, de un lado de la puerta al otro. */
  private occasional(a: AudioContext, out: AudioNode, src: SoundSource, at: Vec3, r: Ready, gen: number) {
    const [lo, hi] = src.every!;
    const once = () => {
      if (gen !== this.gen || !this.active) return;
      if (document.visibilityState === 'visible') {
        const { head, g, panner } = this.chain(a, out, src, at, true);
        const s = a.createBufferSource();
        s.buffer = r.buf;
        s.connect(head);
        const t = a.currentTime + 0.05;
        const dur = r.end - r.start;
        // Se acerca y se aleja: el volumen sube y baja, y los pasos cruzan por delante de la puerta.
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(db(src.gain + (LEVEL[src.id] ?? 0)), t + dur * 0.45);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        if (panner) {
          const dir = Math.random() < 0.5 ? -1 : 1;
          const along: Vec3 = Math.abs(at[0]) > Math.abs(at[2]) ? [0, 0, 1] : [1, 0, 0];
          const from: Vec3 = [at[0] - along[0] * 2 * dir, at[1], at[2] - along[2] * 2 * dir];
          const to: Vec3 = [at[0] + along[0] * 2 * dir, at[1], at[2] + along[2] * 2 * dir];
          setPos(panner, from, t);
          rampPos(panner, to, t + dur);
        }
        s.start(t, r.start, dur);
        s.onended = () => {
          s.disconnect();
          g.disconnect();
          panner?.disconnect();
        };
      }
      this.timers.push(setTimeout(once, (lo + Math.random() * (hi - lo)) * 1000));
    };
    this.timers.push(setTimeout(once, (lo * 0.3 + Math.random() * lo * 0.5) * 1000));
  }

  /** El oído va con la cámara (metros de la escena, hacia dónde mira y su arriba). */
  listen(pos: Vec3, fwd: Vec3, up: Vec3) {
    const a = this.ctx;
    if (!a || !this.active) return;
    const L = a.listener;
    const t = a.currentTime;
    if (L.positionX) {
      L.positionX.setTargetAtTime(pos[0], t, 0.03);
      L.positionY.setTargetAtTime(pos[1], t, 0.03);
      L.positionZ.setTargetAtTime(pos[2], t, 0.03);
      L.forwardX.setTargetAtTime(fwd[0], t, 0.03);
      L.forwardY.setTargetAtTime(fwd[1], t, 0.03);
      L.forwardZ.setTargetAtTime(fwd[2], t, 0.03);
      L.upX.setTargetAtTime(up[0], t, 0.03);
      L.upY.setTargetAtTime(up[1], t, 0.03);
      L.upZ.setTargetAtTime(up[2], t, 0.03);
    } else {
      (L as any).setPosition?.(...pos);
      (L as any).setOrientation?.(...fwd, ...up);
    }
    this.walk(pos);
  }

  /** A tamaño real, dentro de la habitación: un paso cada 70 cm que se mueve la cámara. */
  private walk(pos: Vec3) {
    const prev = this.last;
    this.last = pos;
    if (!this.real || !prev || !this.stepBuf) return;
    const inside = Math.abs(pos[0]) < this.half && Math.abs(pos[2]) < this.half && pos[1] < 2.3;
    if (!inside) {
      this.walked = 0;
      return;
    }
    this.walked += Math.hypot(pos[0] - prev[0], pos[2] - prev[2]);
    const now = performance.now();
    if (this.walked < 0.7 || now - this.lastStep < 380) return;
    this.walked = 0;
    this.lastStep = now;
    this.step();
  }

  /** Un paso propio (sin posición: son tus pies). */
  step() {
    const a = this.ctx;
    const r = this.stepBuf;
    if (!a || !r || !this.out || !this.active) return;
    const hits = r.hits.filter((h) => r.start + h + 0.3 < r.end);
    if (!hits.length) return;
    const h = hits[this.stepN++ % hits.length];
    const s = a.createBufferSource();
    s.buffer = r.buf;
    const g = a.createGain();
    const t = a.currentTime + 0.01;
    g.gain.setValueAtTime(db(-13 + (LEVEL.steps ?? 0)), t);
    g.gain.setTargetAtTime(0.0001, t + 0.22, 0.04);
    s.playbackRate.value = 0.94 + Math.random() * 0.12;
    s.connect(g).connect(this.out);
    s.start(t, r.start + Math.max(0, h - 0.01), 0.35);
    s.onended = () => {
      s.disconnect();
      g.disconnect();
    };
  }

  /**
   * La hora del reloj de pared, en segundos desde medianoche: avanza un segundo con cada tic que suena (y, sin
   * sonido, con la hora de verdad). El visor mueve las agujas con esto.
   */
  clockSeconds(): number {
    const c = this.clock;
    const a = this.ctx;
    if (!c || !a || !this.active || !c.r.hits.length) return localSeconds();
    const len = c.r.end - c.r.start;
    const lat = (a as any).outputLatency ?? a.baseLatency ?? 0;
    const e = Math.max(0, (a.currentTime - lat - c.t0) * c.rate);
    const laps = Math.floor(e / len);
    const inLap = e - laps * len;
    const n = laps * c.r.hits.length + c.r.hits.filter((h) => h <= inLap).length;
    return c.base + n;
  }

  private fadeOut() {
    const a = this.ctx;
    const out = this.out;
    const lim = this.lim;
    const old = this.live;
    const timers = this.timers;
    this.gen++;
    this.live = [];
    this.timers = [];
    this.clock = null;
    this.out = null;
    this.lim = null;
    for (const t of timers) clearTimeout(t);
    if (!a || !out) return;
    try {
      out.gain.setTargetAtTime(0.0001, a.currentTime, 0.35);
    } catch {
      /* nada */
    }
    setTimeout(() => {
      for (const l of old) l.stop();
      out.disconnect();
      lim?.disconnect();
    }, 1500);
  }

  private teardown() {
    this.gen++;
    for (const t of this.timers) clearTimeout(t);
    for (const l of this.live) {
      try {
        l.stop();
      } catch {
        /* el contexto ya no existe */
      }
    }
    this.live = [];
    this.timers = [];
    this.clock = null;
    this.out = null;
    this.lim = null;
    this.ctx = null;
    this.stepBuf = null;
    this.storm = { near: null, far: null };
  }

  dispose() {
    if (this.active) setSceneAmbience(false);
    this.active = false;
    this.fadeOut();
    for (const off of this.offs) off();
    this.offs = [];
  }

  /** Para las pruebas automáticas. */
  debug() {
    return {
      active: this.active,
      playing: this.live.map((l) => `${l.src.id}@${l.src.at}`),
      clock: !!this.clock,
      steps: !!this.stepBuf,
      stepsTaken: this.stepN,
      storm: !!(this.storm.near && this.storm.far),
      thunders: this.thunders,
    };
  }
}

function enabled() {
  return audioPrefs().ambient && local.get().profile.sound;
}

function localSeconds() {
  const d = new Date();
  return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
}

function setPos(p: PannerNode, [x, y, z]: Vec3, t: number) {
  if (p.positionX) {
    p.positionX.setValueAtTime(x, t);
    p.positionY.setValueAtTime(y, t);
    p.positionZ.setValueAtTime(z, t);
  } else (p as any).setPosition?.(x, y, z);
}

function rampPos(p: PannerNode, [x, y, z]: Vec3, t: number) {
  if (!p.positionX) return;
  p.positionX.linearRampToValueAtTime(x, t);
  p.positionY.linearRampToValueAtTime(y, t);
  p.positionZ.linearRampToValueAtTime(z, t);
}
