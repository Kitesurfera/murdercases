// Visor 3D propio de la maqueta y de la escena a tamaño real (fase 37D). Se gira con el dedo como antes, pero
// además se puede:
//  · tocar un marcador numerado para acercarse a su prueba;
//  · apagar la lámpara del techo y buscar con una linterna (un foco que sale de la mano, con sombras) o con luz
//    UV, que hace brillar el luminol donde alguien limpió;
//  · medir con una cinta métrica (la distancia real, también en la maqueta de mesa a escala).
// model-viewer sigue montado debajo, invisible, solo para abrir la RA (AR Quick Look o WebXR).
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Cine, type CineTier, nightEnv, softwareGL } from './cine';
import { Fall } from './fall';
import { Gloss } from './gloss';
import { isSmartTv } from '../lib/tvDevice';
import { luminol } from './luminol';
import { Dust, Shaft } from './dust';
import { type RainGlass, rainGlass } from './rainGlass';
import { scaleBar } from './scaleBar';
import { type PhotoScale, type ScenePhoto, type V3, frameFov } from '../game/photo';
import type { RoomSky, RoomSound } from './diorama';
import type { LightSpec, PlaceView } from './places/common';
import type { Vec3 } from './sceneSound';

/** Lo que alumbra como mucho la linterna sobre lo que se mira de cerca (con la imagen de cine). */
const NEAR_LUX = 8;

export type LightMode = 'day' | 'torch' | 'uv';

/** Cámara inicial, como el `camera-orbit` de model-viewer: ángulos en grados y distancias en metros. */
export interface ViewSpec {
  theta: number;
  phi: number;
  r: number;
  minR: number;
  maxR: number;
  fov: number;
  /** Adónde mira (si no, al centro de la escena). */
  target?: [number, number, number];
}

export interface Marker {
  n: number;
  /** Lo alto del marcador, en coordenadas del visor. */
  top: THREE.Vector3;
  /** Adónde acercarse: entre el marcador y su prueba, a ras de suelo. */
  focus: THREE.Vector3;
}

const DEG = Math.PI / 180;
/** Semiángulo del haz de la linterna, en grados. */
const BEAM = 11;
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

interface Glow {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  n: number;
}

/**
 * Si algo tapa de verdad: se ve (él y todo lo que lo contiene) y no es translúcido. La silueta del tirador, los
 * láseres, los hilos, los haces de los focos y el vidrio no esconden un marcador ni estorban en una foto.
 */
export function inTheWay(o: THREE.Object3D): boolean {
  const m = o as THREE.Mesh;
  if (!m.isMesh || o.userData.recon === 'aid') return false;
  const mat = Array.isArray(m.material) ? m.material[0] : m.material;
  if (mat.transparent && mat.opacity < 0.5) return false;
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible || p.userData.beam) return false;
  return true;
}

export class SceneViewer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  /** Metros reales por unidad del visor: unos 7 en la maqueta de mesa (1:7; el ascensor, 1:4), 1 a tamaño real. */
  readonly unit: number;
  readonly markers: Marker[] = [];
  /** Hacia dónde apunta la linterna, en coordenadas normalizadas de la pantalla (el centro, al principio). */
  readonly aim = new THREE.Vector2();
  private readonly k: number;
  private env: THREE.Texture;
  /** La imagen de cine (fase 58) y los suelos que reflejan; sin ellos, el dibujo directo de siempre. */
  private cine: Cine | null = null;
  private gloss: Gloss | null = null;
  private fall: Fall | null = null;
  private fallT = 0;
  private readonly lamp: THREE.SpotLight;
  private readonly torch: THREE.SpotLight;
  /** Fuerza de la linterna de quien anda (la puerta, de frente y clara, pide menos). */
  torchGain = 1;
  private readonly glows: Glow[] = [];
  private readonly box: THREE.Box3;
  private light: LightMode = 'day';
  private dirty = true;
  private w = 0;
  private h = 0;
  private fly: { t0: number; dur: number; p0: THREE.Vector3; t0v: THREE.Vector3; p1: THREE.Vector3; t1v: THREE.Vector3 } | null = null;
  private readonly ray = new THREE.Raycaster();
  private readonly v = new THREE.Vector3();
  /** Marcadores tapados por una pared o un mueble (se calcula cuando la cámara se para). */
  private hidden = new Set<number>();
  private still = 0;
  private checked = true;
  private start: { pos: THREE.Vector3; target: THREE.Vector3 };
  /** Lo que la habitación dejó para el sonido 3D (fase 43): el plan y los puntos de donde sale cada cosa. */
  readonly sound: RoomSound | null;
  private readonly room: THREE.Object3D;
  /** Agujas de los relojes de pared, y la estufa (sus llamas y la luz que da). */
  private readonly hands: { h: THREE.Object3D; m: THREE.Object3D; s: THREE.Object3D }[] = [];
  private stove: { mat: THREE.MeshStandardMaterial; light: THREE.PointLight } | null = null;
  /** La luz que entra por la ventana a la hora del crimen (sol, luna o claridad de día nublado; fase 44). */
  private sun: { light: THREE.SpotLight; base: number; kind: RoomSky['light']['kind']; color: string } | null = null;
  private sky: RoomSky | null = null;
  private sunFactor = 1;
  private envBase = 0.72;
  /** El cristal mojado (lluvia o ventisca) y la tormenta: relámpagos de vez en cuando (fase 44B). */
  private glass: { fx: RainGlass; mesh: THREE.Mesh; orig: THREE.Material | THREE.Material[] } | null = null;
  private glassT = 0;
  private storm: { next: number; t0: number; near: boolean; f: number; strikes: number } | null = null;
  /** Polvo en el aire: se ve en el haz de la linterna y en el rayo de la ventana, que así se ve entero (fase 44C). */
  private dust: Dust | null = null;
  private shaft: Shaft | null = null;
  private sunDir: THREE.Vector3 | null = null;
  private dustT = 0;
  /** Cae un rayo: el trueno se oye `delay` segundos después (lo toca el sonido de la escena). */
  onStrike: ((delay: number, near: boolean) => void) | null = null;
  private shownSec = -1;
  private nextFlicker = 0;
  /** La cámara de fotos (fase 45A): el flash va siempre en la escena, apagado (así no hay que recompilar nada). */
  private readonly flash: THREE.PointLight;
  private lens: { mm: number; portrait: boolean; fw: number; fh: number } | null = null;
  private baseFov: number;
  /** Dónde queda el centro de la imagen, de 0 (arriba) a 1 (abajo); 0,5 es lo normal. */
  private lift = 0.5;
  private scaleMesh: THREE.Mesh | null = null;
  private scaleAt: PhotoScale | null = null;
  private readonly inside: THREE.Object3D[] = [];
  /** El lugar propio del crimen (fase 52): sus luces, lo que lo rodea y lo que solo sale sin ello (la peana). */
  private place: PlaceView | null;
  private readonly around: THREE.Object3D[] = [];
  private readonly alone: THREE.Object3D[] = [];
  private readonly placeLights: { light: THREE.SpotLight | THREE.PointLight; power: number; around: boolean }[] = [];
  /** Bombillas y pantallas encendidas, y los haces de los focos: se apagan con la lámpara. */
  private readonly glowing: { mat: THREE.MeshStandardMaterial; on: number }[] = [];
  private readonly beams: THREE.Object3D[] = [];
  private whole = false;
  /** Medio ancho que tiene que caber en la imagen al abrir (0: la cámara no se ajusta). */
  private fit = 0;
  /** Fotogramas lentos seguidos: si el aparato no puede, menos resolución y después sin lo de alrededor. */
  private slow = { last: 0, n: 0, sum: 0, step: 0, seen: 0 };
  /** Lente RA (fase 45C): la cámara la llevan el móvil y el plano de la habitación, no el dedo. */
  private posed = false;
  /** Paseo en primera persona (fase 59): la linterna de mano, con el rebote de su luz en lo que toca. */
  private hand: { bounce: THREE.PointLight; d: number; at: number; env: number } | null = null;
  /** En la lente, lo que hay detrás del lienzo (la cámara del móvil): se pinta debajo al disparar. */
  backdrop: ((g: CanvasRenderingContext2D, rect: { x: number; y: number; w: number; h: number }, w: number, h: number) => void) | null = null;
  /** Se ve en pantalla: solo entonces se mueven las agujas y titila el fuego (cada cambio es un fotograma). */
  live = true;
  /** La hora del reloj de pared (segundos desde medianoche). El sonido la pone al ritmo de sus tics. */
  clockTime: () => number = () => {
    const d = new Date();
    return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
  };

  constructor(
    canvas: HTMLCanvasElement,
    readonly model: THREE.Object3D,
    view: ViewSpec,
  ) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer = renderer;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const pm = new THREE.PMREMGenerator(renderer);
    this.env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    this.scene.environment = this.env;

    this.scene.add(model);
    model.updateMatrixWorld(true);
    const room = model.getObjectByName('escena') ?? model;
    this.room = room;
    this.sound = (room.userData.sound as RoomSound | undefined) ?? null;
    this.k = room.getWorldScale(this.v).x;
    this.unit = 1 / this.k;
    const k = this.k;
    this.place = (room.userData.place as PlaceView | undefined) ?? null;
    // Con lugar propio, la escena es su cuadrado de siempre (sin lo que lo rodea).
    this.box = this.place ? new THREE.Box3(new THREE.Vector3(-1.8, 0, -1.8), new THREE.Vector3(1.8, 2.5, 1.8)).applyMatrix4(room.matrixWorld) : new THREE.Box3().setFromObject(model);
    const center = this.box.getCenter(new THREE.Vector3());
    const size = this.box.getSize(new THREE.Vector3());

    // Las paredes que la maqueta deja abiertas y el techo: solo se ven desde dentro (fase 45).
    model.traverse((o) => {
      if (o.userData.inside) {
        o.visible = true;
        this.inside.push(o);
      }
    });
    // Lo que rodea la escena (fase 52), y las bombillas y los haces de luz.
    model.traverse((o) => {
      if (o.userData.around) this.around.push(o);
      if (o.userData.alone) this.alone.push(o);
      if (o.userData.beam) this.beams.push(o);
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m?.userData?.glow && !this.glowing.some((x) => x.mat === m)) this.glowing.push({ mat: m as THREE.MeshStandardMaterial, on: (m as THREE.MeshStandardMaterial).emissiveIntensity });
    });
    // Sombras: solo lo opaco (las manchas y las sombras pintadas son planos transparentes).
    model.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      m.receiveShadow = true;
      m.castShadow = !m.userData.noShadow && mats.every((x) => !x.transparent && !x.userData.glow);
    });

    // La lámpara del techo: un foco ancho que baja del centro de la habitación.
    const floorY = room.localToWorld(new THREE.Vector3()).y;
    this.lamp = new THREE.SpotLight('#fff4e2', 0, 0, 62 * DEG, 0.85, 2);
    this.lamp.position.set(center.x, floorY + 2.6 * k, center.z);
    this.lamp.target.position.set(center.x, floorY, center.z);
    this.lamp.castShadow = true;
    this.lamp.shadow.mapSize.set(2048, 2048);
    this.lamp.shadow.bias = -0.0004;
    this.lamp.shadow.normalBias = 0.02 * k;
    this.lamp.shadow.radius = 3;
    this.lamp.shadow.camera.near = 0.1 * k;
    this.lamp.shadow.camera.far = 8 * k;
    if (this.place) this.buildLights(this.place);
    // La escena no se mueve: la sombra de la lámpara se calcula una vez (y al volver a encenderla).
    this.lamp.shadow.autoUpdate = false;
    this.scene.add(this.lamp, this.lamp.target);

    // La linterna, en la mano: la cámara la lleva y apunta adonde señala el dedo.
    this.torch = new THREE.SpotLight('#fff1d6', 0, 0, BEAM * 1.35 * DEG, 0.55, 2);
    this.torch.castShadow = true;
    this.torch.shadow.mapSize.set(1024, 1024);
    this.torch.shadow.bias = -0.0004;
    this.torch.shadow.normalBias = 0.02 * k;
    this.torch.shadow.camera.near = 0.05 * k;
    this.torch.shadow.camera.far = 20 * k;
    this.torch.visible = false;
    this.scene.add(this.torch, this.torch.target);

    // Marcadores y, si la científica ya las encontró, sus pruebas.
    const near = new Map<number, THREE.Vector3>();
    model.traverse((o) => {
      if (o.userData.tent === undefined) return;
      const b = new THREE.Box3().setFromObject(o);
      if (o.name === 'marcador') {
        const c = b.getCenter(new THREE.Vector3());
        this.markers.push({ n: o.userData.tent, top: new THREE.Vector3(c.x, b.max.y, c.z), focus: new THREE.Vector3(c.x, floorY, c.z) });
      } else near.set(o.userData.tent, b.getCenter(new THREE.Vector3()));
    });
    this.markers.sort((a, b) => a.n - b.n);
    for (const m of this.markers) {
      const o = near.get(m.n);
      if (o) m.focus.set((m.focus.x + o.x) / 2, floorY, (m.focus.z + o.z) / 2);
    }

    // El luminol donde alguien limpió: no va en el modelo de la RA, solo aquí.
    const traces = (room.userData.traces ?? []) as { x: number; z: number; n: number }[];
    for (const t of traces) {
      const mesh = luminol(t.n * 977 + 13, 0.6);
      mesh.rotation.x = -Math.PI / 2;
      mesh.scale.setScalar(k);
      mesh.position.copy(room.localToWorld(new THREE.Vector3(t.x, 0.014, t.z)));
      mesh.renderOrder = 2;
      this.scene.add(mesh);
      this.glows.push({ mesh, n: t.n });
    }

    // Relojes de pared y estufa (fase 43)
    model.traverse((o) => {
      if (o.userData.clock) {
        const h = o.getObjectByName('aguja-h');
        const m = o.getObjectByName('aguja-m');
        const sec = o.getObjectByName('aguja-s');
        if (h && m && sec) this.hands.push({ h, m, s: sec });
      }
      if (o.userData.stove && !this.stove) {
        const fire = o.getObjectByName('llamas') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | undefined;
        if (!fire) return;
        // Una luz cálida que sale del cristal: se nota sobre todo con la lámpara apagada.
        const light = new THREE.PointLight('#ff8a3a', 0, 3.2 * k, 2);
        fire.updateWorldMatrix(true, false);
        light.position.copy(fire.localToWorld(new THREE.Vector3(0, 0, 0.12)));
        this.scene.add(light);
        this.stove = { mat: fire.material, light };
      }
    });

    // La luz de fuera (fase 44): un foco lejano detrás de la ventana que solo pasa por el hueco de la pared, con
    // la sombra del marco, la cruceta y las cortinas en el suelo.
    this.sky = (room.userData.sky as RoomSky | undefined) ?? null;
    const rs = this.sky;
    const kind = rs?.light.kind ?? null;
    // Con tormenta hay foco aunque no entre luz: es por donde entra el relámpago.
    if (rs?.win && (kind || rs.rain)) {
      const L = rs.light;
      const n = new THREE.Vector3(...rs.win.n);
      const e = L.elev * DEG;
      const dir = n
        .clone()
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), L.az * DEG)
        .multiplyScalar(Math.cos(e))
        .add(new THREE.Vector3(0, -Math.sin(e), 0))
        .transformDirection(room.matrixWorld);
      const c = room.localToWorld(new THREE.Vector3(...rs.win.c));
      const D = 6 * k;
      const spread = (Math.hypot(rs.win.w, rs.win.h) / 2) * k;
      const sharp = kind !== 'diffuse';
      const light = new THREE.SpotLight(L.color, 0, 0, Math.atan((spread * (sharp ? 1.08 : 1.3)) / D), sharp ? 0.12 : 0.85, 0);
      light.position.copy(c).addScaledVector(dir, -D);
      light.target.position.copy(c).addScaledVector(dir, k);
      light.castShadow = true;
      light.shadow.mapSize.set(2048, 2048);
      light.shadow.bias = -0.0003;
      light.shadow.normalBias = 0.02 * k;
      light.shadow.radius = sharp ? 2 : 10;
      light.shadow.camera.near = D * 0.6;
      light.shadow.camera.far = D + 7 * k;
      light.shadow.autoUpdate = false;
      light.shadow.needsUpdate = true;
      this.scene.add(light, light.target);
      // Iluminancia sobre lo que toca (sin caída con la distancia: el sol y la luna están muy lejos).
      const base = (kind === 'sun' ? 22 : kind === 'moon' ? 5 : kind === 'diffuse' ? 3 : 0) * L.power;
      this.sun = { light, base, kind, color: L.color };
      this.sunDir = dir;
    }
    // El polvo: por toda la habitación, más abajo que arriba; sin luz que les dé, las motas no se ven.
    {
      const rb = this.place ? this.box.clone() : new THREE.Box3().setFromObject(room);
      const pad = 0.12 * k;
      rb.min.set(rb.min.x + pad, floorY + 0.05 * k, rb.min.z + pad);
      rb.max.set(rb.max.x - pad, Math.min(rb.max.y, floorY + 2.5 * k), rb.max.z - pad);
      let win: { c: THREE.Vector3; n: THREE.Vector3; u: THREE.Vector3; w: number; h: number } | null = null;
      if (rs?.win) {
        const n = new THREE.Vector3(...rs.win.n).transformDirection(room.matrixWorld);
        win = { c: room.localToWorld(new THREE.Vector3(...rs.win.c)), n, u: new THREE.Vector3(0, 1, 0).cross(n).normalize(), w: rs.win.w * k, h: rs.win.h * k };
      }
      const vol = (rb.max.x - rb.min.x) * (rb.max.y - rb.min.y) * (rb.max.z - rb.min.z);
      this.dust = new Dust(rb, k, win, Math.round(THREE.MathUtils.clamp(vol / (k * k * k), 4, 40) * 170), 7);
      this.dust.setPixels(7 * renderer.getPixelRatio());
      this.scene.add(this.dust.points);
      // La columna de luz, solo con sol o luna (o para el relámpago)
      if (win && this.sun && this.sunDir && this.sunDir.y < -0.05) {
        this.shaft = new Shaft(win, this.sunDir, floorY, this.sun.color);
        this.scene.add(this.shaft.mesh);
      }
    }
    // Lluvia en el cristal (y copos en la ventisca): el paisaje se ve a través de las gotas.
    if (rs && (rs.rain || rs.snow)) {
      const panes: THREE.Mesh[] = [];
      model.traverse((o) => {
        if (o.name === 'paisaje' && (o as THREE.Mesh).isMesh) panes.push(o as THREE.Mesh);
      });
      const pane = panes[0];
      const orig = pane?.material as THREE.MeshStandardMaterial | undefined;
      if (pane && orig?.map) {
        const p = (pane.geometry as THREE.PlaneGeometry).parameters;
        const fx = rainGlass(orig.map, orig.emissiveIntensity, p.width, p.height, rs.snow, Math.floor(Math.random() * 1e9));
        pane.material = fx.mat;
        this.glass = { fx, mesh: pane, orig };
      }
      if (rs.rain) this.storm = { next: performance.now() + 4000 + Math.random() * 5000, t0: -1e9, near: false, f: 0, strikes: 0 };
    }

    // El flash de la cámara de fotos: sin sombra (como uno en la zapata, casi en el eje del objetivo).
    this.flash = new THREE.PointLight('#fffaf2', 0, 0, 2);
    this.scene.add(this.flash);

    // Cámara y control con el dedo
    this.baseFov = view.fov;
    this.camera = new THREE.PerspectiveCamera(view.fov, 1, 0.05 * k, 60 * k);
    // Un lugar propio trae su punto de vista (salvo que la tarea mire a un sitio concreto).
    const pv = view.target ? null : this.place?.view;
    const spec0 = view;
    if (pv) {
      const r = pv.r * k * (Math.tan(20 * DEG) / Math.tan((view.fov / 2) * DEG));
      view = { ...view, theta: pv.theta, phi: pv.phi, r, maxR: r * 2.2 };
      this.fit = pv.fit * k;
    }
    if (pv) this.alonePose = { theta: spec0.theta, phi: spec0.phi, r: spec0.r, target: center.clone() };
    const target = view.target ? new THREE.Vector3(...view.target) : pv ? room.localToWorld(new THREE.Vector3(...pv.target)) : center;
    this.controls = new OrbitControls(this.camera, canvas);
    const c = this.controls;
    c.target.copy(target);
    c.enableDamping = true;
    c.dampingFactor = 0.12;
    c.minDistance = view.minR;
    c.maxDistance = view.maxR;
    c.maxPolarAngle = 88 * DEG;
    c.screenSpacePanning = false;
    c.zoomToCursor = true;
    c.addEventListener('change', () => {
      // Que el centro de giro no se salga de la escena
      const { min: lo, max: hi } = this.whole ? this.wide : this.box;
      c.target.set(THREE.MathUtils.clamp(c.target.x, lo.x, hi.x), THREE.MathUtils.clamp(c.target.y, lo.y, Math.max(lo.y, hi.y - size.y * 0.3)), THREE.MathUtils.clamp(c.target.z, lo.z, hi.z));
      this.invalidate();
    });
    this.orbit(view.theta, view.phi, view.r);
    this.start = { pos: this.camera.position.clone(), target: c.target.clone() };
    if (this.place) {
      const [x0, x1, , z0, z1] = this.place.bounds;
      this.wide = new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, 2.5, z1)).applyMatrix4(room.matrixWorld);
      this.setWhole(true);
      // Lluvia o nieve alrededor: va colgada de la habitación, en metros
      if (this.place.fall) {
        this.fall = new Fall(this.place.fall, this.place.bounds);
        room.add(this.fall.object);
      }
    }
    const tier = SceneViewer.look === 'auto' ? (softwareGL(renderer) ? 'off' : isSmartTv() ? 'lite' : 'full') : SceneViewer.look;
    this.setLook(tier);
    this.setLight('day');
  }
  private wide = new THREE.Box3();

  /** Con qué imagen se pinta: según el aparato, o la que se diga (las capturas). */
  static look: 'auto' | 'off' | CineTier = 'auto';

  private setLook(tier: 'off' | CineTier) {
    this.cine?.dispose();
    this.cine = null;
    this.gloss?.dispose();
    this.gloss = null;
    const r = this.renderer;
    // Sin texturas de coma flotante no hay luz que revelar
    if (tier !== 'off' && !r.extensions.has('EXT_color_buffer_float') && !r.extensions.has('EXT_color_buffer_half_float')) tier = 'off';
    this.env.dispose();
    if (tier === 'off') {
      const pm = new THREE.PMREMGenerator(r);
      this.env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
      pm.dispose();
    } else {
      this.env = nightEnv(r, !!this.sky?.day);
      this.cine = new Cine(r, this.k, tier);
      // Al sol, la cámara cierra el diafragma: la arena y el cielo no se queman
      if (this.sky?.day && this.place?.open) {
        this.cine.exposure = 0.74;
        this.cine.bloom = 0.35;
        this.cine.vignette = 0.18;
      }
      if (tier === 'full') {
        const g = new Gloss(this.room, this.k, this.place?.wet);
        if (g.any) this.gloss = g;
        else g.dispose();
      }
    }
    this.scene.environment = this.env;
    this.setLight(this.light);
  }

  /** Para las pruebas y la medida de fotogramas. */
  get look(): 'off' | CineTier {
    return !this.cine ? 'off' : this.cine.tier;
  }

  /** Pinta la escena en el lienzo. */
  private paint(cam: THREE.PerspectiveCamera, now: number) {
    if (!this.cine) return this.renderer.render(this.scene, cam);
    this.gloss?.render(this.renderer, this.scene, cam, now);
    this.renderer.shadowMap.autoUpdate = !this.gloss;
    this.cine.render(this.scene, cam);
    this.renderer.shadowMap.autoUpdate = true;
  }

  /** Las luces de un lugar propio: la principal hace de lámpara; las demás se suman a ella. */
  private buildLights(p: PlaceView) {
    const { k, room } = this;
    const at = (v: V3) => room.localToWorld(new THREE.Vector3(...v));
    const shadow = (l: THREE.SpotLight | THREE.PointLight, far: number) => {
      l.castShadow = true;
      l.shadow.bias = -0.0005;
      l.shadow.normalBias = 0.025 * k;
      l.shadow.camera.near = 0.08 * k;
      l.shadow.camera.far = far * k;
      l.shadow.autoUpdate = false;
      l.shadow.needsUpdate = true;
    };
    const L = p.lamp;
    this.lamp.color.set(L.color);
    this.lamp.position.copy(at(L.at));
    this.lamp.target.position.copy(at(L.to ?? [0, 0, 0]));
    this.lamp.angle = (L.angle ?? 45) * DEG;
    this.lamp.penumbra = L.pen ?? 0.7;
    this.lamp.shadow.camera.near = 0.4 * k;
    this.lamp.shadow.camera.far = 18 * k;
    const make = (s: LightSpec) => {
      const l = s.t === 'spot' ? new THREE.SpotLight(s.color, 0, 0, (s.angle ?? 40) * DEG, s.pen ?? 0.6, 2) : new THREE.PointLight(s.color, 0, (s.dist ?? 6) * k, 2);
      l.position.copy(at(s.at));
      if (l instanceof THREE.SpotLight) {
        l.target.position.copy(at(s.to ?? [0, 0, 0]));
        this.scene.add(l.target);
      }
      if (s.shadow) {
        l.shadow.mapSize.set(1024, 1024);
        shadow(l, 14);
      }
      this.scene.add(l);
      this.placeLights.push({ light: l, power: s.power, around: !!s.around });
    };
    p.lights.forEach(make);
  }

  /** Enseña el lugar entero o solo la habitación del crimen. */
  setWhole(on: boolean) {
    if (!this.place || on === this.whole) return;
    this.whole = on;
    for (const o of this.around) o.visible = on;
    for (const o of this.alone) o.visible = !on;
    if (this.fall) this.fall.object.visible = on;
    this.lamp.shadow.needsUpdate = true;
    this.lightPlace();
    this.invalidate();
  }

  /** Cómo se mira la habitación sola, sin lo que la rodea. */
  private alonePose: { theta: number; phi: number; r: number; target: THREE.Vector3 } | null = null;

  /** Al quitar lo que rodea la escena, la vista de partida (que encuadraba el lugar entero) pasa a la habitación sola. */
  private centerAlone() {
    const a = this.alonePose;
    if (!a || this.posed || this.lens) return;
    this.fit = 0;
    const moved = this.camera.position.distanceToSquared(this.start.pos) > 1e-8 || !!this.fly;
    const p = this.camera.position.clone();
    const t = this.controls.target.clone();
    this.controls.target.copy(a.target);
    this.orbit(a.theta, a.phi, a.r);
    this.start = { pos: this.camera.position.clone(), target: a.target.clone() };
    // Si alguien ya la ha movido, se queda donde la dejó
    if (moved) {
      this.camera.position.copy(p);
      this.controls.target.copy(t);
      this.controls.update();
    }
    this.invalidate();
  }

  /** Para las pruebas: si se ve lo que rodea la escena. */
  get wholePlace() {
    return this.whole;
  }

  private lightPlace() {
    const day = this.light === 'day';
    for (const p of this.placeLights) {
      p.light.visible = day && (this.whole || !p.around);
      p.light.intensity = p.power * this.k * this.k;
      if (p.light.castShadow) p.light.shadow.needsUpdate = true;
    }
    if (this.cine) {
      // A oscuras el ojo se acostumbra: algo más de exposición con la linterna y bastante más con la lámpara UV
      this.cine.lift = day ? 0.75 : 0.35;
      this.cine.gain = this.light === 'uv' ? 1.9 : this.light === 'torch' ? 1.2 : 1;
    }
    for (const g of this.glowing) g.mat.emissiveIntensity = day ? g.on * (this.cine ? 2 : 1) : 0.02;
    for (const b of this.beams) b.visible = day;
  }

  /**
   * Si los fotogramas salen lentos mientras se mueve, por pasos: menos resolución, fuera lo de alrededor y, al final,
   * una sola sombra y la imagen algo más blanda. Cuanto más lento va, antes lo nota (segundo y medio como mucho).
   */
  private watch(now: number, drawn: boolean) {
    const s = this.slow;
    if (!(this.place || this.cine) || !SceneViewer.adapt || s.step > 2) return;
    const dt = s.last ? now - s.last : 0;
    s.last = drawn ? now : 0;
    // Solo cuentan los fotogramas seguidos, y no los dos primeros: ahí se compilan los materiales
    if (!drawn || dt <= 0 || ++s.seen <= 2) return;
    s.n++;
    s.sum += dt;
    if (s.n < 24 && s.sum < 1500) return;
    const mean = s.sum / s.n;
    s.n = s.sum = 0;
    if (mean < (this.cine ? 45 : 60)) return;
    // Cada paso puede volver a compilar: los dos fotogramas siguientes tampoco cuentan
    s.seen = 0;
    // Lo primero que se quita son los reflejos y las sombras de contacto; después, el resto del revelado
    if (this.cine) return this.setLook(this.cine.tier === 'full' ? 'lite' : 'off');
    if (!this.place) return void (s.step = 3);
    if (s.step === 0) {
      s.step = 1;
      if (this.renderer.getPixelRatio() > 1.2) return this.sharp(1);
    }
    if (s.step === 1) {
      s.step = 2;
      if (this.whole) {
        this.setWhole(false);
        return this.centerAlone();
      }
    }
    s.step = 3;
    for (const p of this.placeLights) p.light.castShadow = false;
    this.sharp(0.75);
    this.invalidate();
  }
  private sharp(ratio: number) {
    this.renderer.setPixelRatio(ratio);
    this.w = 0;
  }
  /** Para las pruebas: cuántos pasos se ha aligerado. */
  get lightened() {
    return this.slow.step;
  }
  /** Las capturas y las pruebas lo apagan: con WebGL por software todo va lento. */
  static adapt = true;

  /** Coloca la cámara alrededor del punto al que mira (grados y metros, como model-viewer). */
  orbit(theta: number, phi: number, r: number) {
    const t = this.controls.target;
    const s = new THREE.Spherical(r, phi * DEG, theta * DEG);
    this.camera.position.setFromSpherical(s).add(t);
    this.camera.lookAt(t);
    this.fly = null;
    this.controls.update();
    this.invalidate();
  }

  setLight(mode: LightMode) {
    this.light = mode;
    const day = mode === 'day';
    const daylight = this.sky?.day ? (this.sky.rain || this.sky.snow ? 0.08 : 0.14) : 0;
    this.envBase = day ? 0.72 + daylight : 0.05 + daylight * 0.6;
    // E ≈ 3 lux a 2,4 m del techo; con la escala de la maqueta, la distancia encoge y la intensidad con ella.
    if (this.place && day) this.envBase = this.place.env + daylight * 0.5;
    // De cine: menos claridad que lo aplana todo; el resto lo hacen las lámparas
    if (this.cine) this.envBase *= day ? 0.85 : 1;
    // Andando por dentro hace falta algo más de claridad para no chocar con todo
    if (this.hand && !day) this.envBase = mode === 'uv' ? this.hand.env * 0.75 : this.hand.env;
    this.lamp.intensity = day ? (this.place?.lamp.power ?? 22) * this.k * this.k : 0;
    this.lamp.visible = day;
    if (day) this.lamp.shadow.needsUpdate = true;
    if (this.sun) {
      // Con la linterna o la luz UV las cortinas se entornan: el sol entra menos (la luna, igual).
      this.sunFactor = day ? 1 : this.sun.kind === 'moon' ? (mode === 'uv' ? 0.4 : 1) : mode === 'uv' ? 0.12 : 0.45;
      this.sun.light.shadow.needsUpdate = true;
    }
    if (this.place) this.lightPlace();
    this.applyFlash(this.storm?.f ?? 0);
    this.torch.visible = !day;
    if (this.hand) this.hand.bounce.visible = !day;
    this.torch.color.set(mode === 'uv' ? '#7646ff' : '#fff1d6');
    if (mode !== 'uv') for (const g of this.glows) g.mesh.material.opacity = 0;
    this.invalidate();
  }

  /** La luz de fuera más la del relámpago (`f`, 0–1): el foco de la ventana y la claridad de toda la sala. */
  private applyFlash(f: number) {
    // Sin ventana, el relámpago no se ve (solo se oye el trueno)
    this.scene.environmentIntensity = this.envBase + (this.sky?.win ? f * (this.light === 'day' ? 0.35 : 0.5) : 0);
    if (this.sun) {
      this.sun.light.intensity = this.sun.base * this.sunFactor + f * 28;
      this.sun.light.color.set(f > 0.02 ? '#dce6ff' : this.sun.color);
    }
  }

  /** Un rayo ahora (para las pruebas y la demostración); `near`: cerca (el trueno llega enseguida). */
  lightning(near = true) {
    if (!this.storm) return false;
    this.storm.next = 0;
    this.forceNear = near;
    this.invalidate();
    return true;
  }
  private forceNear: boolean | null = null;

  /** Para las pruebas: si hay cristal mojado y tormenta, cuántos rayos han caído y si se ve el polvo y el rayo de luz. */
  weather() {
    return {
      glass: !!this.glass,
      storm: !!this.storm,
      strikes: this.storm?.strikes ?? 0,
      flash: this.storm?.f ?? 0,
      sun: this.sun?.kind ?? null,
      dust: this.dust?.visible ?? false,
      shaft: this.shaft ? this.shaft.mesh.visible : null,
    };
  }

  get lightMode() {
    return this.light;
  }

  invalidate() {
    this.dirty = true;
    this.still = 0;
    this.checked = false;
  }

  /** Acércate a un marcador (y a su prueba) en un vuelo corto. */
  focus(n: number) {
    const m = this.markers.find((x) => x.n === n);
    if (!m) return;
    const c = this.controls;
    const az = Math.atan2(this.camera.position.x - c.target.x, this.camera.position.z - c.target.z);
    const r = Math.max(c.minDistance, 1.5 * this.k);
    const to = m.focus.clone();
    this.flyTo(new THREE.Vector3().setFromSpherical(new THREE.Spherical(r, 52 * DEG, az)).add(to), to);
  }

  /** Vuelve a la vista de toda la escena. */
  home() {
    this.flyTo(this.start.pos.clone(), this.start.target.clone());
  }

  private flyTo(p1: THREE.Vector3, t1v: THREE.Vector3) {
    const c = this.controls;
    this.fly = { t0: performance.now(), dur: 750, p0: this.camera.position.clone(), t0v: c.target.clone(), p1, t1v };
    c.enabled = false;
    this.aim.set(0, 0);
    this.invalidate();
  }

  /** Punto de la escena bajo el dedo (px relativos al lienzo), o nada. */
  pick(x: number, y: number): THREE.Vector3 | null {
    this.ray.setFromCamera(new THREE.Vector2((x / this.w) * 2 - 1, -(y / this.h) * 2 + 1), this.camera);
    const hit = this.ray.intersectObject(this.model, true).find((h) => inTheWay(h.object));
    return hit ? hit.point.clone() : null;
  }

  /** El marcador o la prueba que hay bajo el dedo: el más cercano en pantalla a menos de `px`. */
  markerAt(x: number, y: number, px = 30): number | null {
    let best: number | null = null;
    let bd = px;
    for (const m of this.markers) {
      const p = this.screen(m.top);
      if (!p.front || this.hidden.has(m.n) || this.lit(m.top) < 0.3) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bd) {
        bd = d;
        best = m.n;
      }
    }
    return best;
  }

  /** Posición en pantalla (px) de un punto de la escena; `front`: delante de la cámara. */
  screen(p: THREE.Vector3): { x: number; y: number; front: boolean } {
    const q = this.v.copy(p).project(this.camera);
    const x = ((q.x + 1) / 2) * this.w;
    const y = ((1 - q.y) / 2) * this.h;
    return { x, y, front: q.z > -1 && q.z < 1 && x > 0 && x < this.w && y > 0 && y < this.h };
  }

  /** Cuánto ilumina la linterna un punto (1 con la luz encendida). */
  lit(p: THREE.Vector3): number {
    if (this.light === 'day') return 1;
    const beam = this.v.copy(this.torch.target.position).sub(this.torch.position).normalize();
    const to = p.clone().sub(this.torch.position).normalize();
    const ang = Math.acos(THREE.MathUtils.clamp(beam.dot(to), -1, 1)) / DEG;
    if (this.hand) return THREE.MathUtils.clamp((27 - ang) / 12, 0, 1);
    return THREE.MathUtils.clamp((BEAM + 2 - ang) / 6, 0, 1);
  }

  isHidden(n: number) {
    return this.hidden.has(n);
  }

  /** Distancia real entre dos puntos del visor, en metros. */
  meters(a: THREE.Vector3, b: THREE.Vector3) {
    return a.distanceTo(b) * this.unit;
  }

  /** Punto de la escena (metros, coordenadas de la habitación) → metros del visor, para el sonido 3D. */
  meterPoint(p: Vec3): Vec3 {
    const w = this.room.localToWorld(new THREE.Vector3(...p)).sub(this.room.localToWorld(new THREE.Vector3()));
    return [w.x / this.k, w.y / this.k, w.z / this.k];
  }

  /** El oído: dónde está la cámara (en metros), hacia dónde mira y su arriba. */
  ear(): { pos: Vec3; fwd: Vec3; up: Vec3 } {
    const c = this.camera;
    const f = c.getWorldDirection(new THREE.Vector3());
    const u = new THREE.Vector3(0, 1, 0).applyQuaternion(c.quaternion);
    // La habitación: su centro, a ras de suelo, es el origen
    const o = this.room.localToWorld(new THREE.Vector3());
    const p = c.position.clone().sub(o).divideScalar(this.k);
    return { pos: [p.x, p.y, p.z], fwd: [f.x, f.y, f.z], up: [u.x, u.y, u.z] };
  }

  /** Agujas del reloj y llamas de la estufa: true si han cambiado. */
  private animate(now: number): boolean {
    if (!this.live) return false;
    let changed = false;
    if (this.hands.length) {
      const t = this.clockTime();
      const sec = Math.floor(t);
      if (sec !== this.shownSec) {
        this.shownSec = sec;
        for (const h of this.hands) {
          h.s.rotation.z = -(sec % 60) * 6 * DEG;
          h.m.rotation.z = -((sec / 60) % 60) * 6 * DEG;
          h.h.rotation.z = -((sec / 3600) % 12) * 30 * DEG;
        }
        changed = true;
      }
    }
    if (this.stove && now >= this.nextFlicker) {
      this.nextFlicker = now + 70 + Math.random() * 60;
      const f = 0.75 + 0.25 * Math.sin(now / 170) * Math.sin(now / 53) + Math.random() * 0.2;
      this.stove.mat.emissiveIntensity = 0.55 + 0.3 * f;
      this.stove.light.intensity = (this.light === 'day' ? 0.35 : 1.1) * f * this.k * this.k;
      changed = true;
    }
    // Tormenta: cada 15–37 s un relámpago (dos o tres destellos); el trueno, después.
    const st = this.storm;
    if (st) {
      if (now >= st.next) {
        st.t0 = now;
        st.near = this.forceNear ?? Math.random() < 0.35;
        this.forceNear = null;
        st.next = now + 15000 + Math.random() * 22000;
        st.strikes++;
        this.glass?.fx.strike(0.15 + Math.random() * 0.7, st.near || Math.random() < 0.35);
        this.onStrike?.(st.near ? 0.5 + Math.random() * 1.3 : 2.5 + Math.random() * 4.5, st.near);
      }
      const t = now - st.t0;
      const f = t >= 0 && t < 1000 ? flashAt(t) * (st.near ? 1 : 0.5) : 0;
      if (f !== st.f) {
        st.f = f;
        this.applyFlash(f);
        changed = true;
      }
    }
    // Las gotas resbalan (unas 30 veces por segundo; con el destello, en cada fotograma)
    if (this.glass && (now - this.glassT > 33 || (st?.f ?? 0) > 0)) {
      this.glassT = now;
      this.glass.fx.set(now / 1000, st?.f ?? 0);
      changed = true;
    }
    // La lluvia y la nieve de fuera, y las ondas de los charcos
    if ((this.fall?.object.visible || this.gloss?.rain) && now - this.fallT > 33) {
      this.fallT = now;
      this.fall?.set(now / 1000, 26 * this.renderer.getPixelRatio());
      changed = true;
    }
    // Las motas a la deriva: se mueven muy despacio, basta con unos 12 fotogramas por segundo
    if (this.dust?.visible && now - this.dustT > 80) {
      this.dustT = now;
      changed = true;
    }
    return changed;
  }

  /** Un fotograma: devuelve true si ha dibujado (entonces hay que recolocar lo que va encima). */
  frame(now: number): boolean {
    const canvas = this.renderer.domElement;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return false;
    if (w !== this.w || h !== this.h) {
      this.w = w;
      this.h = h;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.applyLens();
      this.camera.updateProjectionMatrix();
      this.fitView();
      this.dirty = true;
    }
    if (this.fly) {
      const f = this.fly;
      const t = Math.min(1, (now - f.t0) / f.dur);
      const e = ease(t);
      this.camera.position.lerpVectors(f.p0, f.p1, e);
      this.controls.target.lerpVectors(f.t0v, f.t1v, e);
      this.camera.lookAt(this.controls.target);
      if (t >= 1) {
        this.fly = null;
        this.controls.enabled = true;
        this.controls.update();
      }
      this.invalidate();
    } else if (!this.posed) this.controls.update();
    if (this.animate(now)) this.dirty = true;
    if (!this.dirty) {
      // Con la cámara quieta, mira qué marcadores tapa una pared o un mueble.
      this.watch(now, false);
      if (!this.checked && ++this.still > 8) {
        this.checked = true;
        this.occlusion();
        return true;
      }
      return false;
    }
    this.dirty = false;
    this.camera.updateMatrixWorld();
    if (this.light !== 'day') this.aimTorch();
    this.lightDust(now);
    this.paint(this.camera, now);
    this.watch(now, true);
    return true;
  }

  /** En pantallas estrechas, la cámara de entrada se aleja lo justo para que quepa el lugar entero. */
  private fitView() {
    if (!this.fit || this.posed || this.lens) return;
    const c = this.controls;
    // Solo mientras nadie la haya movido
    if (this.camera.position.distanceToSquared(this.start.pos) > 1e-8) return void (this.fit = 0);
    const half = Math.tan((this.baseFov * DEG) / 2) * this.camera.aspect;
    const dir = this.start.pos.clone().sub(this.start.target);
    this.r0 ??= dir.length();
    const r = Math.max(this.r0, this.fit / half);
    this.start.pos.copy(this.start.target).addScaledVector(dir.normalize(), r);
    c.maxDistance = Math.max(c.maxDistance, r * 1.3);
    this.camera.position.copy(this.start.pos);
    c.update();
  }
  private r0: number | null = null;

  /** Lo que ilumina el polvo ahora: la linterna (si está encendida) y el rayo de la ventana. */
  private lightDust(now: number) {
    if (!this.dust) return;
    const f = this.storm?.f ?? 0;
    const sun = this.sun;
    // Fuerza del rayo: sol pleno 1; luna, la mitad; la claridad de un día nublado casi no hace rayo.
    const beam = !sun || sun.base <= 0 ? 0 : (sun.kind === 'sun' ? 1 : sun.kind === 'moon' ? 0.5 : 0.15) * this.sunFactor;
    const color = f > 0.02 ? '#dce6ff' : (sun?.color ?? '#ffffff');
    const torch = this.light !== 'day';
    const uv = this.light === 'uv';
    this.dust.update(now / 1000, {
      torch: torch
        ? {
            pos: this.torch.position,
            dir: this.v.copy(this.torch.target.position).sub(this.torch.position).normalize(),
            inner: BEAM * 1.35 * 0.45,
            outer: BEAM * 1.35,
            on: uv ? 0.5 : 1,
            color: uv ? '#7646ff' : '#fff1d6',
          }
        : undefined,
      sun: this.sunDir ? { dir: this.sunDir, on: beam + f * 1.6, color } : undefined,
    });
    this.shaft?.set((sun?.kind === 'sun' ? 0.2 : 0.16) * beam + f * 0.25, color);
  }

  private aimTorch() {
    const cam = this.camera;
    if (this.hand) return this.aimHand(this.hand);
    const R = cam.position.distanceTo(this.controls.target);
    this.ray.setFromCamera(this.aim, cam);
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    // En la mano derecha, algo por debajo de los ojos: así las sombras se ven.
    this.torch.position.copy(cam.position).addScaledVector(right, 0.07 * R).addScaledVector(up, -0.06 * R);
    this.torch.target.position.copy(cam.position).addScaledVector(this.ray.ray.direction, R);
    this.torch.target.updateMatrixWorld();
    const uv = this.light === 'uv';
    this.torch.intensity = (uv ? 2.2 : 4.5) * R * R;
    for (const g of this.glows) g.mesh.material.opacity = uv ? 0.95 * this.lit(g.mesh.position) : 0;
  }

  /** La linterna de quien anda: haz ancho con el centro fuerte; de cerca se tapa un poco para no quemar lo que mira. */
  private aimHand(h: NonNullable<SceneViewer['hand']>) {
    const cam = this.camera;
    const k = this.k;
    this.ray.setFromCamera(this.aim, cam);
    const dir = this.ray.ray.direction.clone();
    const now = performance.now();
    if (now - h.at > 110) {
      h.at = now;
      this.ray.far = 7 * k;
      const hit = this.ray.intersectObject(this.model, true).find((x) => inTheWay(x.object));
      this.ray.far = Infinity;
      const d = (hit?.distance ?? 6 * k) / k;
      h.d += (Math.min(6, d) - h.d) * (h.d ? 0.45 : 1);
    }
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
    this.torch.position.copy(cam.position).addScaledVector(right, 0.16 * k);
    this.torch.position.y -= 0.2 * k;
    this.torch.target.position.copy(cam.position).addScaledVector(dir, Math.max(1.2, h.d) * k);
    this.torch.target.updateMatrixWorld();
    const uv = this.light === 'uv';
    const near = Math.min(1, (h.d / 1.1) ** 2);
    // Con la imagen de cine, de cerca se tapa más: si no, los papeles y los cajones salen en blanco
    const full = (13 + 9 * Math.max(1.1, h.d)) * near;
    const beam = this.cine && !uv ? Math.min(full, NEAR_LUX * Math.max(0.16, h.d * h.d)) : full;
    this.torch.intensity = beam * (uv ? 0.7 : 1) * this.torchGain * k * k;
    h.bounce.color.set(uv ? '#6a4cff' : '#ffe9c8');
    h.bounce.position.copy(cam.position).addScaledVector(dir, Math.max(0.2, h.d * 0.55) * k);
    h.bounce.intensity = 0.2 * Math.min(2.2, h.d) * k * k;
    for (const g of this.glows) g.mesh.material.opacity = uv ? 0.95 * this.lit(g.mesh.position) : 0;
  }

  /** Andar por la escena (fase 59): la cámara la llevan los pies de quien juega, con setPose. */
  enterWalk(fov: number, env = 0.16) {
    this.posed = true;
    this.controls.enabled = false;
    this.fly = null;
    this.baseFov = fov;
    this.torch.angle = 0.5;
    this.torch.penumbra = 0.85;
    const bounce = new THREE.PointLight('#ffe9c8', 0, 0, 2);
    this.scene.add(bounce);
    this.hand = { bounce, d: 0, at: 0, env };
    this.applyLens();
    this.setLight(this.light);
  }

  /** La imagen de una cámara de pecho: gran angular, grano y viñeta. */
  bodyCam() {
    if (!this.cine) return;
    this.cine.bulge = 0.2;
    this.cine.grain = 0.045;
    this.cine.vignette = 0.5;
  }

  /** El campo de visión vertical (al girar el móvil). */
  setFov(fov: number) {
    if (fov === this.baseFov) return;
    this.baseFov = fov;
    this.applyLens();
  }

  /** De metros de la habitación al visor. */
  fromRoom(p: V3): THREE.Vector3 {
    return this.room.localToWorld(new THREE.Vector3(...p));
  }

  private occlusion() {
    const cam = this.camera.position;
    const hidden = new Set<number>();
    for (const m of this.markers) {
      const dir = m.top.clone().sub(cam);
      const d = dir.length();
      this.ray.set(cam, dir.normalize());
      this.ray.far = d - 0.03 * this.k;
      const hit = this.ray.intersectObject(this.model, true).find((h) => {
        let o: THREE.Object3D | null = h.object;
        while (o && o.userData.tent === undefined) o = o.parent;
        return inTheWay(h.object) && !(o && o.userData.tent === m.n);
      });
      if (hit) hidden.add(m.n);
    }
    this.ray.far = Infinity;
    this.hidden = hidden;
  }

  // ——— Fotografía forense (fase 45A) ———

  /** Mira por el visor de la cámara (o deja de mirar): el encuadre es 3:2, vertical si la pantalla lo es. */
  setCamera(on: boolean, mm = 35) {
    this.lens = on ? { mm, portrait: false, fw: 0, fh: 0 } : null;
    this.applyLens();
  }

  /** La distancia focal (mm): el zoom del objetivo. */
  setFocal(mm: number) {
    if (!this.lens) return;
    this.lens.mm = mm;
    this.applyLens();
  }

  get cameraOn() {
    return !!this.lens;
  }

  /** El encuadre en el lienzo (px), centrado; nada si no se mira por la cámara. */
  frameRect(): { x: number; y: number; w: number; h: number } | null {
    const l = this.lens;
    if (!l || !this.w) return null;
    return { x: (this.w - l.fw) / 2, y: (this.h - l.fh) / 2, w: l.fw, h: l.fh };
  }

  private applyLens() {
    const l = this.lens;
    const cam = this.camera;
    if (!l && this.lift !== 0.5 && this.w && this.h) {
      // Lo mismo de ancho y de alto, pero con el centro más arriba: se pinta un encuadre más alto (k veces) y se
      // enseña su parte de abajo.
      const k = 2 * (1 - this.lift);
      cam.fov = (2 * Math.atan(k * Math.tan((this.baseFov * DEG) / 2))) / DEG;
      cam.aspect = this.w / (k * this.h);
      cam.setViewOffset(this.w, k * this.h, 0, (k - 1) * this.h, this.w, this.h);
    } else if (!l) {
      cam.clearViewOffset();
      cam.fov = this.baseFov;
    } else if (this.w && this.h) {
      // Lo más grande que quepa, con margen para los mandos de alrededor
      l.portrait = this.h > this.w * 1.05;
      const a = l.portrait ? 2 / 3 : 3 / 2;
      l.fh = Math.min(this.h * 0.8, (this.w * 0.9) / a);
      l.fw = l.fh * a;
      const fv = frameFov(l.mm, l.portrait).v * DEG;
      cam.fov = (2 * Math.atan((Math.tan(fv / 2) * this.h) / l.fh)) / DEG;
    }
    cam.updateProjectionMatrix();
    this.invalidate();
  }

  /** Lo que marca el visor: altura de la cámara, distancia a lo que hay en el centro e inclinación (m y grados). */
  lensInfo(): { mm: number; height: number; dist: number | null; tilt: number } {
    const cam = this.camera;
    const p = this.room.worldToLocal(cam.position.clone());
    const f = cam.getWorldDirection(new THREE.Vector3());
    return { mm: this.lens?.mm ?? 0, height: p.y, dist: this.centerDepth() * this.unit || null, tilt: Math.acos(THREE.MathUtils.clamp(-f.y, -1, 1)) / DEG };
  }

  /** Distancia (unidades del visor) a lo que hay en el centro del encuadre; 0 si no hay nada. */
  private centerDepth(): number {
    this.ray.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const hit = this.ray.intersectObject(this.model, true).find((h) => inTheWay(h.object));
    return hit ? hit.distance : 0;
  }

  /** Pon la escala en el suelo bajo el dedo, con los números hacia el fotógrafo. false si ahí no hay suelo. */
  placeScale(x: number, y: number): boolean {
    const hit = this.pick(x, y);
    if (!hit) return false;
    const p = this.room.worldToLocal(hit.clone());
    if (p.y > 0.04) return false;
    const c = this.room.worldToLocal(this.camera.position.clone());
    this.setScale({ x: p.x, z: p.z, rot: Math.atan2(c.x - p.x, c.z - p.z) });
    return true;
  }

  /** La escala en un sitio (metros de la habitación), o fuera. */
  setScale(at: PhotoScale | null) {
    this.scaleAt = at;
    if (!at) {
      if (this.scaleMesh) this.scaleMesh.visible = false;
      this.invalidate();
      return;
    }
    if (!this.scaleMesh) {
      this.scaleMesh = scaleBar();
      this.scene.add(this.scaleMesh);
    }
    const m = this.scaleMesh;
    m.visible = true;
    m.position.copy(this.room.localToWorld(new THREE.Vector3(at.x, 0.0125, at.z)));
    m.quaternion.copy(this.room.getWorldQuaternion(new THREE.Quaternion())).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), at.rot));
    m.scale.setScalar(this.k);
    this.invalidate();
  }

  get scale(): PhotoScale | null {
    return this.scaleAt;
  }

  /**
   * Lo que haría la foto ahora: la cámara y los marcadores en metros de la habitación. `fresh`: mira otra vez qué
   * tapa cada marcador (si no, vale lo último que se miró con la cámara quieta).
   */
  photoSpec(flash: boolean, fresh = true): Omit<ScenePhoto, 'id'> | null {
    const l = this.lens;
    if (!l) return null;
    const cam = this.camera;
    cam.updateMatrixWorld();
    if (fresh) this.occlusion();
    const room = this.room;
    const inv = room.getWorldQuaternion(new THREE.Quaternion()).invert();
    const v3 = (v: THREE.Vector3): V3 => [v.x, v.y, v.z];
    const fwd = cam.getWorldDirection(new THREE.Vector3()).applyQuaternion(inv);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion).applyQuaternion(inv);
    const near = this.centerDepth() * this.unit;
    return {
      pos: v3(room.worldToLocal(cam.position.clone())),
      fwd: v3(fwd),
      up: v3(up),
      mm: l.mm,
      portrait: l.portrait,
      flash,
      light: this.light,
      scale: this.scaleAt ? { ...this.scaleAt } : null,
      marks: this.markers.map((m) => {
        const f = room.worldToLocal(m.focus.clone());
        return { n: m.n, top: v3(room.worldToLocal(m.top.clone())), focus: [f.x, f.z] as [number, number], ...(this.hidden.has(m.n) ? { hid: true } : {}) };
      }),
      ...(near > 0 ? { near } : {}),
    };
  }

  /** Enciende el flash para este fotograma: tanta luz como pide lo que hay a esa distancia (flash automático). */
  private fire(on: boolean) {
    if (!on) {
      this.flash.intensity = 0;
      return;
    }
    const cam = this.camera;
    const d = Math.max(this.centerDepth() || cam.position.distanceTo(this.controls.target), 0.4 * this.k);
    const up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    this.flash.position.copy(cam.position).addScaledVector(up, 0.07 * this.k);
    // A oscuras, la exposición la hace el flash; con luz, solo rellena
    this.flash.intensity = (this.light === 'day' ? 2.4 : 5.5) * d * d;
  }

  /** Dibuja ya y recorta el encuadre del lienzo (JPEG); hay que llamarla justo después de dibujar. */
  private grab(rect: { x: number; y: number; w: number; h: number }, long: number, under = false): { image: string; lum: number } {
    const src = this.renderer.domElement;
    const s = src.width / (this.w || src.width);
    const a = rect.w / rect.h;
    const out = document.createElement('canvas');
    out.width = Math.round(a >= 1 ? long : long * a);
    out.height = Math.round(a >= 1 ? long / a : long);
    const g = out.getContext('2d')!;
    // En la lente, la imagen de la cámara del móvil debajo y la escena encima
    if (under && this.backdrop) this.backdrop(g, rect, out.width, out.height);
    g.drawImage(src, rect.x * s, rect.y * s, rect.w * s, rect.h * s, 0, 0, out.width, out.height);
    // El fotómetro: el brillo medio, en pequeño
    const m = document.createElement('canvas');
    m.width = 24;
    m.height = 16;
    const mg = m.getContext('2d', { willReadFrequently: true })!;
    mg.drawImage(out, 0, 0, 24, 16);
    const d = mg.getImageData(0, 0, 24, 16).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    return { image: out.toDataURL('image/jpeg', 0.86), lum: sum / (d.length / 4) / 255 };
  }

  /** Dispara: la foto (lo que vio la cámara) y su imagen. El destello se ve un instante en la pantalla. */
  shoot(flash: boolean, long = 960): { spec: Omit<ScenePhoto, 'id'>; image: string } | null {
    const rect = this.frameRect();
    const spec = this.photoSpec(flash);
    if (!rect || !spec) return null;
    this.camera.updateMatrixWorld();
    if (this.light !== 'day') this.aimTorch();
    this.fire(flash);
    this.lightDust(performance.now());
    this.paint(this.camera, performance.now());
    const { image, lum } = this.grab(rect, long, true);
    this.fire(false);
    this.invalidate();
    return { spec: { ...spec, lum }, image };
  }

  /**
   * Vuelve a hacer una foto guardada (para el tablón y la tele): la misma cámara, la misma luz, el flash y la
   * escala, en un lienzo de `long` px de lado largo. Después deja el visor como estaba.
   */
  develop(p: ScenePhoto, long = 640): string {
    const cam = this.camera;
    const room = this.room;
    const saved = { pos: cam.position.clone(), q: cam.quaternion.clone(), up: cam.up.clone(), fov: cam.fov, aspect: cam.aspect, target: this.controls.target.clone(), light: this.light, scale: this.scaleAt, aim: this.aim.clone(), w: this.w, h: this.h };
    const a = p.portrait ? 2 / 3 : 3 / 2;
    const W = Math.round(a >= 1 ? long : long * a);
    const H = Math.round(a >= 1 ? long / a : long);
    const q = room.getWorldQuaternion(new THREE.Quaternion());
    const pos = room.localToWorld(new THREE.Vector3(...p.pos));
    const fwd = new THREE.Vector3(...p.fwd).applyQuaternion(q);
    cam.position.copy(pos);
    cam.up.copy(new THREE.Vector3(...p.up).applyQuaternion(q));
    cam.lookAt(pos.clone().add(fwd));
    cam.fov = frameFov(p.mm, p.portrait).v;
    cam.aspect = a;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    this.renderer.setSize(W, H, false);
    this.w = W;
    this.h = H;
    this.controls.target.copy(pos).addScaledVector(fwd, Math.max(this.centerDepth(), 0.5 * this.k));
    if (p.light !== this.light) this.setLight(p.light);
    this.setScale(p.scale);
    this.aim.set(0, 0);
    if (this.light !== 'day') this.aimTorch();
    this.fire(p.flash);
    this.lightDust(performance.now());
    this.paint(cam, performance.now());
    const { image } = this.grab({ x: 0, y: 0, w: W, h: H }, long);
    // Como estaba
    this.fire(false);
    cam.position.copy(saved.pos);
    cam.quaternion.copy(saved.q);
    cam.up.copy(saved.up);
    cam.fov = saved.fov;
    cam.aspect = saved.aspect;
    cam.updateProjectionMatrix();
    this.controls.target.copy(saved.target);
    this.aim.copy(saved.aim);
    if (saved.light !== this.light) this.setLight(saved.light);
    this.setScale(saved.scale);
    // El lienzo vuelve a su tamaño en el siguiente fotograma
    this.w = 0;
    this.h = 0;
    this.invalidate();
    return image;
  }

  // ——— Lente RA (fase 45C) ———

  /**
   * Pasa a la lente: se quitan las paredes, el techo y lo que cuelga de ellas (la puerta, la ventana, los
   * cuadros), que en la lente son las de tu habitación de verdad; el suelo solo recoge las sombras y su borde
   * queda marcado en amarillo. Sin luz de fuera, polvo ni tormenta. La cámara va donde diga setPose().
   */
  enterLens() {
    if (this.cine) this.setLook('off');
    this.posed = true;
    this.controls.enabled = false;
    this.fly = null;
    // Solo la habitación: el lugar, sus luces y su encuadre no pintan nada en tu casa.
    this.setWhole(false);
    this.fit = 0;
    for (const p of this.placeLights) this.scene.remove(p.light);
    this.placeLights.length = 0;
    if (this.place) {
      const c = this.box.getCenter(new THREE.Vector3());
      const y = this.room.localToWorld(new THREE.Vector3()).y;
      this.lamp.color.set('#fff4e2');
      this.lamp.angle = 62 * DEG;
      this.lamp.penumbra = 0.85;
      this.lamp.position.set(c.x, y + 2.6 * this.k, c.z);
      this.lamp.target.position.set(c.x, y, c.z);
      this.lamp.shadow.camera.near = 0.1 * this.k;
      this.place = null;
    }
    const room = this.room;
    const half = new THREE.Box3().setFromObject(room.getObjectByName('suelo') ?? room).getSize(this.v).x / 2 / this.k;
    const inner = half - 0.1;
    const NAMES = new Set(['paredes', 'paredes-dentro', 'ventana', 'rastros', 'alrededor']);
    const local = (o: THREE.Object3D) => {
      const b = new THREE.Box3().setFromObject(o);
      return new THREE.Box3(room.worldToLocal(b.min.clone()), room.worldToLocal(b.max.clone()));
    };
    const off = (o: THREE.Object3D) =>
      o.traverse((x) => {
        x.layers.set(1);
        x.visible = false;
      });
    const sweep = (parent: THREE.Object3D, deep: boolean) => {
      for (const o of [...parent.children]) {
        if (NAMES.has(o.name)) {
          off(o);
          continue;
        }
        const b = local(o);
        if (b.isEmpty()) continue;
        const c = b.getCenter(new THREE.Vector3());
        // Pegado a una pared y separado del suelo (o alto y fino, como una puerta), fuera de la sala o en el techo
        const flat = b.max.y > 0.35 || b.max.y - b.min.y > 1.2;
        const wall = flat && (b.max.z < -inner + 0.22 || b.max.x < -inner + 0.22 || b.min.x > inner - 0.22 || b.min.z > inner - 0.22);
        const out = Math.abs(c.x) > half + 0.02 || Math.abs(c.z) > half + 0.02;
        if (wall || out || b.min.y > 2) off(o);
        else if (deep && (o.name === 'sangre' || o.name === 'balistica')) sweep(o, false);
      }
    };
    sweep(room, true);
    room.traverse((o) => o.name === 'rastros' && off(o));
    for (const o of this.inside) o.visible = false;
    // El suelo: solo las sombras de lo que hay encima (sobre el suelo de verdad)
    const floor = room.getObjectByName('suelo') as THREE.Mesh | undefined;
    if (floor) {
      for (const m of Array.isArray(floor.material) ? floor.material : [floor.material]) {
        for (const x of Object.values(m)) if (x instanceof THREE.Texture) x.dispose();
        m.dispose();
      }
      floor.material = new THREE.ShadowMaterial({ opacity: 0.42 });
      floor.receiveShadow = true;
      const edge = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(-half, 0.012, -half),
          new THREE.Vector3(half, 0.012, -half),
          new THREE.Vector3(half, 0.012, half),
          new THREE.Vector3(-half, 0.012, half),
        ]),
        new THREE.LineBasicMaterial({ color: '#f2c230', transparent: true, opacity: 0.7 }),
      );
      edge.name = 'borde';
      room.add(edge);
    }
    // Sin luz de fuera (no hay ventana), sin polvo ni relámpagos
    if (this.sun) {
      this.sun.light.visible = false;
      this.sun.base = 0;
    }
    this.sunDir = null;
    for (const fx of [this.dust, this.shaft]) {
      if (!fx) continue;
      this.scene.remove(fx instanceof Dust ? fx.points : fx.mesh);
      fx.dispose();
    }
    this.dust = null;
    this.shaft = null;
    this.storm = null;
    this.lamp.shadow.needsUpdate = true;
    this.setLight('day');
  }

  /** En la lente: la cámara en `pos` (metros de la habitación), mirando hacia `fwd`, con su arriba `up`. */
  setPose(pos: V3, fwd: V3, up: V3) {
    const room = this.room;
    const q = room.getWorldQuaternion(new THREE.Quaternion());
    const p = room.localToWorld(new THREE.Vector3(...pos));
    const cam = this.camera;
    cam.position.copy(p);
    cam.up.copy(new THREE.Vector3(...up).applyQuaternion(q));
    cam.lookAt(p.clone().add(new THREE.Vector3(...fwd).applyQuaternion(q)));
    cam.updateMatrixWorld();
    this.invalidate();
  }

  /**
   * Reconstrucción (fase 46B): la cámara la lleva el guion (con setPose) y los maniquíes se mueven, así que las
   * sombras de la lámpara y de la ventana se recalculan en cada fotograma. Con `lift` < 0,5, lo que mira la
   * cámara queda más arriba en la imagen (en la tele, por encima de los subtítulos).
   */
  enterRecon(fov = 42, lift = 0.5) {
    this.lift = Math.max(0.2, Math.min(0.5, lift));
    this.posed = true;
    this.controls.enabled = false;
    this.fly = null;
    this.baseFov = fov;
    this.lamp.shadow.autoUpdate = true;
    if (this.sun) this.sun.light.shadow.autoUpdate = true;
    // Las luces de alrededor no alumbran a los maniquíes: su sombra se queda hecha.
    for (const p of this.placeLights) if (p.light.castShadow && !p.around) p.light.shadow.autoUpdate = true;
    this.applyLens();
  }

  /** Los marcadores en metros de la habitación (su sitio en el suelo), para el plano de la lente. */
  markerSpots(): { n: number; x: number; z: number }[] {
    return this.markers.map((m) => {
      const p = this.room.worldToLocal(m.top.clone());
      return { n: m.n, x: p.x, z: p.z };
    });
  }

  dispose() {
    this.controls.dispose();
    this.cine?.dispose();
    this.gloss?.dispose();
    this.cine = null;
    this.gloss = null;
    this.scene.remove(this.model);
    for (const o of this.inside) o.visible = false;
    for (const o of this.around) o.visible = false;
    for (const o of this.alone) o.visible = true;
    for (const o of this.beams) o.visible = true;
    for (const g of this.glowing) g.mat.emissiveIntensity = g.on;
    // El modelo vuelve a tener su cristal de siempre (se puede volver a abrir o exportar)
    if (this.glass) {
      this.glass.mesh.material = this.glass.orig;
      this.glass.fx.dispose();
      this.glass = null;
    }
    for (const g of this.glows) {
      g.mesh.geometry.dispose();
      g.mesh.material.map?.dispose();
      g.mesh.material.dispose();
    }
    // Libera la memoria de la tarjeta gráfica (la geometría y las imágenes siguen en el modelo).
    this.model.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
        mat.dispose();
      }
    });
    this.dust?.dispose();
    this.shaft?.dispose();
    if (this.fall) {
      this.room.remove(this.fall.object);
      this.fall.dispose();
    }
    const edge = this.room.getObjectByName('borde') as THREE.LineLoop | undefined;
    if (edge) {
      edge.geometry.dispose();
      (edge.material as THREE.Material).dispose();
      this.room.remove(edge);
    }
    if (this.scaleMesh) {
      this.scaleMesh.geometry.dispose();
      (this.scaleMesh.material as THREE.Material).dispose();
    }
    this.env.dispose();
    this.renderer.dispose();
  }
}

/** Lo fuerte del relámpago a los `t` ms: tres destellos que se apagan enseguida. */
function flashAt(t: number): number {
  let f = 0;
  for (const [t0, a] of [
    [0, 1],
    [120, 0.75],
    [330, 0.5],
  ])
    if (t >= t0) f = Math.max(f, a * Math.exp(-(t - t0) / 45));
  return f < 0.01 ? 0 : f;
}
