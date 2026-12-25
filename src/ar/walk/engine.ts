// Andar por la escena del crimen en primera persona (fase 59). Lleva el visor 3D de siempre (sceneViewer.ts) con la
// cámara a la altura de los ojos: los pies los mueve quien juega y no atraviesan muebles, paredes ni a la víctima.
// Lo que aún no se ha encontrado destella un instante cuando le da la linterna; al examinarlo, se coge, se gira en la
// mano y, al dejarlo, queda su marcador numerado. La tele usa lo mismo para seguir a quien anda (la cámara de pecho).
import * as THREE from 'three';
import { type Ground, type Pose, WALKER, between, free, inHand, look, offset, startPose, step } from '../../game/walk';
import { type LightMode, SceneViewer } from '../sceneViewer';
import type { WalkSet, WalkSpot } from './spots';

const smooth = (t: number) => t * t * (3 - 2 * t);
const GRAB_MS = 650;
/** Lo que tarda en abrirse un cajón o un armario (fase 87). */
const OPEN_MS = 900;

let glintTex: THREE.Texture | null = null;
function glint() {
  if (glintTex) return glintTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 60);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.12, 'rgba(255,244,214,.75)');
  grad.addColorStop(0.4, 'rgba(255,226,160,.14)');
  grad.addColorStop(1, 'rgba(255,220,150,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  // Las cuatro puntas del destello
  for (const [w, h] of [[122, 3], [3, 122]]) {
    const l = w > h ? g.createLinearGradient(3, 0, 125, 0) : g.createLinearGradient(0, 3, 0, 125);
    l.addColorStop(0, 'rgba(255,240,200,0)');
    l.addColorStop(0.5, 'rgba(255,255,255,.95)');
    l.addColorStop(1, 'rgba(255,240,200,0)');
    g.fillStyle = l;
    g.fillRect(64 - w / 2, 64 - h / 2, w, h);
  }
  return (glintTex = new THREE.CanvasTexture(c));
}

export interface Held {
  spot: WalkSpot;
  t0: number;
  /** Adónde se pone para abrir el mueble. */
  to?: { x: number; z: number };
  /** Cuándo se empezó a dejar (0: sigue en la mano). */
  back: number;
  from: Pose;
  /** Giro que le da el dedo. */
  yaw: number;
  tilt: number;
  vy: number;
  home: { pos: THREE.Vector3; q: THREE.Quaternion } | null;
}

export class Walk {
  readonly viewer: SceneViewer;
  readonly g: Ground;
  readonly spots: WalkSpot[];
  pose: Pose;
  /** Lo que marca el mando: hacia los lados y hacia delante (−1 a 1). */
  stick = { x: 0, y: 0 };
  held: Held | null = null;
  /** La prueba que se tiene delante, si hay alguna sin examinar. */
  near: WalkSpot | null = null;
  readonly found = new Set<string>();
  /** Con la última ayuda, los destellos se ven siempre y desde lejos. */
  reveal = false;
  private readonly glints = new Map<string, THREE.Sprite>();
  private last = 0;
  private walked = 0;
  private bob = 0;
  private shown = '';

  constructor(
    canvas: HTMLCanvasElement,
    room: THREE.Object3D,
    setup: () => WalkSet,
    found: readonly string[],
    /** La tele no destella ni examina por su cuenta: hace lo que hace el móvil. */
    readonly mirror = false,
  ) {
    const v = new SceneViewer(canvas, room, { theta: 0, phi: 62, r: 6.5, minR: 0.6, maxR: 9, fov: 60 });
    this.viewer = v;
    v.enterWalk(this.fov(canvas));
    v.setWhole(true);
    const { g, spots, start } = setup();
    this.g = g;
    this.spots = spots;
    this.pose = start ? { ...start } : startPose(g);
    for (const s of spots) {
      if (s.marker) s.marker.visible = false;
      const m = new THREE.SpriteMaterial({ map: glint(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, color: s.uv ? '#9fd8ff' : '#ffffff' });
      const sp = new THREE.Sprite(m);
      sp.position.copy(v.fromRoom([s.x, s.y + 0.05, s.z]));
      sp.userData.noShadow = true;
      v.scene.add(sp);
      this.glints.set(s.id, sp);
    }
    for (const id of found) this.mark(id);
    v.setLight('torch');
    this.apply();
  }

  private fov(c: HTMLCanvasElement) {
    // En vertical, más campo de arriba abajo para no andar mirando por una rendija
    return c.clientHeight > c.clientWidth ? 76 : 62;
  }

  /** Deja una prueba como encontrada: su marcador se queda en el suelo. */
  mark(id: string) {
    const s = this.spots.find((x) => x.id === id);
    if (!s) return;
    if (s.again) {
      s.quiet = true;
      this.viewer.invalidate();
      return;
    }
    this.found.add(id);
    if (s.marker) s.marker.visible = true;
    s.open?.(1);
    const g = this.glints.get(id);
    if (g) g.visible = false;
    this.viewer.invalidate();
  }

  setLight(m: LightMode) {
    this.viewer.setLight(m);
  }

  /** Arrastrar: mira alrededor o, con una prueba en la mano, la gira. */
  drag(dx: number, dy: number) {
    const h = this.held;
    if (h) {
      h.vy = dx * 0.012;
      h.yaw += dx * 0.012;
      h.tilt = Math.max(-1.2, Math.min(1.2, h.tilt + dy * 0.01));
      return;
    }
    const k = (this.viewer.camera.fov * Math.PI) / 180 / (this.viewer.renderer.domElement.clientHeight || 600);
    this.pose.yaw += dx * k;
    this.pose.pitch = Math.max(-WALKER.pitchMax, Math.min(WALKER.pitchMax, this.pose.pitch + dy * k));
  }

  /** Coge la prueba (o se agacha a mirarla, si no se puede coger). */
  examine(s: WalkSpot, now: number) {
    if (this.held) return;
    const o = s.object;
    this.held = { spot: s, t0: now, to: s.open || s.hung ? this.stand(s) : undefined, back: 0, from: { ...this.pose }, yaw: 0, tilt: 0, vy: 0, home: o ? { pos: o.position.clone(), q: o.quaternion.clone() } : null };
    this.stick = { x: 0, y: 0 };
  }

  /** Desde dónde se abre un mueble: de frente y con sitio para la puerta o el cajón. */
  private stand(s: WalkSpot): { x: number; z: number } {
    const p = this.pose;
    if (!s.front) return p;
    let best = { x: p.x, z: p.z };
    let bd = Infinity;
    // Con el móvil de pie se ve menos a lo ancho: hay que echarse atrás para que quepa
    const el = this.viewer.renderer.domElement;
    const near = s.hung ? Math.max(s.hung, (s.size * 0.56) / (Math.tan((this.fov(el) * Math.PI) / 360) * (el.clientWidth / (el.clientHeight || 1) || 1))) : 0;
    for (const d of s.hung ? [near, near + 0.2, near + 0.45, near + 0.7] : [1.15, 1, 0.85, 0.7])
      for (const side of [0, 0.25, -0.25, 0.5, -0.5]) {
        const x = s.x + s.front.x * d - s.front.z * side;
        const z = s.z + s.front.z * d + s.front.x * side;
        if (!free(this.g, x, z)) continue;
        const cost = Math.abs(side) + (s.hung ? d - near : 1.15 - d) * 1.4 + Math.hypot(x - p.x, z - p.z) * 0.15;
        if (cost < bd) [bd, best] = [cost, { x, z }];
      }
    return best;
  }

  /** Si ya se tiene en la mano (o se ha abierto del todo lo que lo guardaba). */
  inHand(now: number) {
    const h = this.held;
    return !!h && now - h.t0 >= (h.spot.open ? OPEN_MS * 0.8 : 0) + GRAB_MS;
  }

  /** Se la lleva: ya no vuelve al cajón. */
  take() {
    const o = this.held?.spot.object;
    if (!o) return;
    o.visible = false;
    o.userData.taken = true;
  }

  /** La deja donde estaba, con su marcador. */
  putBack(now: number) {
    if (!this.held || this.held.back) return;
    this.held.back = now;
    this.mark(this.held.spot.id);
  }

  /** Hacia dónde queda (rad, + a la izquierda) la prueba más cercana sin encontrar: las flechas de la última ayuda. */
  hintSide(): { side: number; dist: number; uv: boolean } | null {
    let best: { side: number; dist: number; uv: boolean } | null = null;
    for (const s of this.spots) {
      if (this.found.has(s.id)) continue;
      const o = offset(this.pose, s);
      if (!best || o.dist < best.dist) best = { side: o.side, dist: o.dist, uv: s.uv };
    }
    return best;
  }

  /** Un fotograma. Devuelve true si ha dibujado. */
  tick(now: number): boolean {
    const dt = Math.min(0.1, this.last ? (now - this.last) / 1000 : 0);
    this.last = now;
    const v = this.viewer;
    v.setFov(this.fov(v.renderer.domElement));
    const h = this.held;
    const p = this.pose;
    if (!h && !this.mirror) {
      const m = Math.hypot(this.stick.x, this.stick.y);
      if (m > 0.05) {
        const sp = (WALKER.speed * dt * Math.min(1, m)) / m;
        const c = Math.cos(p.yaw);
        const s = Math.sin(p.yaw);
        const dx = (this.stick.x * c - this.stick.y * s) * sp;
        const dz = (-this.stick.x * s - this.stick.y * c) * sp;
        const q = step(this.g, p.x, p.z, dx, dz);
        this.walked += Math.hypot(q.x - p.x, q.z - p.z);
        p.x = q.x;
        p.z = q.z;
      }
    }
    // El paso se nota en los hombros
    this.bob += (Math.min(1, Math.hypot(this.stick.x, this.stick.y)) - this.bob) * Math.min(1, dt * 6);
    const left = this.spots.filter((s) => !this.found.has(s.id));
    const mode = v.lightMode;
    this.near = h || this.mirror ? null : (inHand(p, left.filter((s) => (!s.uv || mode === 'uv') && (!s.within || s.within(p)))) as WalkSpot | null);
    if (h) this.hold(h, now, dt);
    this.apply();
    this.sparkle(now, left, mode);
    return v.frame(now);
  }

  private hold(h: Held, now: number, dt: number) {
    const s = h.spot;
    const wait = s.open ? OPEN_MS * 0.8 : 0;
    const t = h.back ? 1 - smooth(Math.min(1, (now - h.back) / GRAB_MS)) : smooth(Math.max(0, Math.min(1, (now - h.t0 - wait) / GRAB_MS)));
    const face = look(h.from.x, h.from.z, s);
    const o = s.object;
    const v = this.viewer;
    if (o && h.home) {
      // Se coge: viene a la mano, delante de los ojos
      if (s.open) {
        // Se pone delante, lo abre y mira dentro
        const k = h.back ? t : smooth(Math.min(1, (now - h.t0) / OPEN_MS));
        if (!h.back) s.open(k);
        const at = h.to ?? h.from;
        this.crouch = k * (s.crouch ?? 0);
        const l = look(at.x, at.z, s);
        const pitch = Math.atan2(s.y - WALKER.eye + (s.crouch ?? 0), Math.hypot(s.x - at.x, s.z - at.z) || 0.01);
        this.pose = between(h.from, { ...at, yaw: l.yaw, pitch: Math.max(-0.75, Math.min(0.1, pitch)) }, k);
      } else this.pose = between(h.from, { ...h.from, yaw: face.yaw, pitch: s.hold?.pitch ?? -0.42 }, t);
      this.apply();
      const dir = v.camera.getWorldDirection(new THREE.Vector3());
      const at = v.camera.position.clone().addScaledVector(dir, Math.max(0.36, s.size * 1.75) / v.unit);
      if (!h.vy) h.yaw += dt * 0.35;
      else {
        h.yaw += h.vy;
        h.vy *= Math.exp(-dt * 4);
        if (Math.abs(h.vy) < 1e-4) h.vy = 1e-9;
      }
      const parent = o.parent!;
      const goal = parent.worldToLocal(at);
      goal.y -= s.hold?.drop ?? s.size * 0.12;
      o.position.lerpVectors(h.home.pos, goal, t);
      o.position.y += Math.sin(t * Math.PI) * 0.12;
      // Tumbada en el suelo; en la mano, de cara
      const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler((s.hold?.tilt ?? 0.75) + h.tilt, s.open ? this.pose.yaw : face.yaw, 0, 'YXZ')).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), h.yaw));
      o.quaternion.slerpQuaternions(h.home.q, parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(turn), t);
      o.updateMatrixWorld(true);
    } else if (s.hung) {
      // Colgado en la pared: se acerca a mirarlo de frente
      const at = h.to ?? h.from;
      const l = look(at.x, at.z, s);
      // La ficha tapa la parte de abajo de la pantalla: se mira algo por debajo para que quede arriba
      this.pose = between(h.from, { ...at, yaw: l.yaw, pitch: l.pitch - 0.14 }, t);
    } else {
      // No se coge (una mancha, un rastro, algo fijo): se agacha a verla de cerca
      const d = 0.75;
      const l = Math.hypot(h.from.x - s.x, h.from.z - s.z) || 1;
      const to = { x: s.x + ((h.from.x - s.x) / l) * d, z: s.z + ((h.from.z - s.z) / l) * d };
      this.pose = between(h.from, { ...to, yaw: face.yaw, pitch: -0.78 }, t);
      this.crouch = t * 0.82;
    }
    v.invalidate();
    if (h.back && now - h.back >= GRAB_MS) {
      if (o && h.home) {
        o.position.copy(h.home.pos);
        o.quaternion.copy(h.home.q);
        o.updateMatrixWorld(true);
      }
      this.pose = { ...h.from };
      this.crouch = 0;
      this.held = null;
    }
  }
  private crouch = 0;

  private apply() {
    const p = this.pose;
    const ph = this.walked * 7.4;
    const y = WALKER.eye - this.crouch + Math.sin(ph) * 0.014 * this.bob;
    const sway = Math.cos(ph / 2) * 0.008 * this.bob;
    // Sin cambios no se vuelve a dibujar
    const key = `${p.x.toFixed(4)},${p.z.toFixed(4)},${p.yaw.toFixed(4)},${p.pitch.toFixed(4)},${y.toFixed(4)}`;
    if (key === this.shown) return;
    this.shown = key;
    const c = Math.cos(p.pitch);
    this.viewer.setPose([p.x + Math.cos(p.yaw) * sway, y, p.z - Math.sin(p.yaw) * sway], [-Math.sin(p.yaw) * c, Math.sin(p.pitch), -Math.cos(p.yaw) * c], [0, 1, 0]);
  }

  /** Para la tele: anda sola (con sus pasos) hasta donde diga el móvil. */
  follow(p: Pose) {
    if (this.held) {
      this.held.from = { ...p };
      return;
    }
    const d = Math.hypot(p.x - this.pose.x, p.z - this.pose.z);
    this.walked += d;
    this.stick = { x: 0, y: Math.min(1, d * 45) };
    this.pose = { ...p };
  }

  private sparkle(now: number, left: WalkSpot[], mode: LightMode) {
    const v = this.viewer;
    let moving = false;
    left.forEach((s, i) => {
      const g = this.glints.get(s.id)!;
      let a = 0;
      if (!this.held && !s.quiet && !(s.uv && mode !== 'uv' && !this.reveal)) {
        const d = Math.hypot(s.x - this.pose.x, s.z - this.pose.z);
        const lit = mode === 'day' ? 0.4 : v.lit(g.position);
        const tw = Math.max(0, Math.sin(now / 520 + i * 2.1)) ** 6;
        const reach = this.reveal ? 1 : Math.max(0, Math.min(1, (3.4 - d) / 1.2));
        a = (this.reveal ? 0.55 + 0.45 * tw : lit * (0.12 + 0.88 * tw)) * reach;
        // El tamaño, casi el mismo se esté donde se esté
        g.scale.setScalar(((0.07 + 0.045 * Math.min(3, d)) * (0.75 + 0.35 * tw)) / v.unit);
      }
      const m = g.material;
      if (Math.abs(m.opacity - a) > 0.01) {
        m.opacity = a;
        moving = true;
      }
      g.visible = a > 0.01;
    });
    if (moving) v.invalidate();
  }

  dispose() {
    // Si se sale con una prueba en la mano, vuelve a su sitio (el modelo se guarda para la próxima vez)
    const h = this.held;
    if (h?.home && h.spot.object) {
      h.spot.object.position.copy(h.home.pos);
      h.spot.object.quaternion.copy(h.home.q);
    }
    for (const g of this.glints.values()) {
      this.viewer.scene.remove(g);
      g.material.dispose();
    }
    for (const s of this.spots) if (s.marker) s.marker.visible = true;
    this.viewer.dispose();
  }
}
