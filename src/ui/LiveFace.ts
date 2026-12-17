// Fase 41A: lo que mueve la cara viva. Temporizadores (no un bucle por fotograma) que cambian variables CSS y
// clases del <svg> del retrato; la respiración y el balanceo son animaciones CSS. Los números, en faceMotion.ts.
import { useEffect, useRef, type RefObject } from 'react';
import { onSpeech } from '../lib/voice';
import { doubleBlink, nextBlink, nextGaze, nextSwallow, startleBeats, STARTLE_JUMP, tellBeats, type Beat, type LiveSpec, type Rnd } from './faceMotion';

function reducedMotion(): boolean {
  try {
    return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/** Lo que mueve una cara: párpados, pupilas, tragar saliva y los gestos de un momento. */
export class FaceRig {
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private alive = true;
  /** Mientras dura un gesto, el bucle de miradas espera. */
  private holdUntil = 0;
  /** Lo que baja el párpado al mirar abajo (al acabar un parpadeo vuelve aquí). */
  private lidBase = 0;

  constructor(
    private el: SVGSVGElement,
    private nerves: () => number,
    private angry: () => boolean,
    private rnd: Rnd = Math.random,
  ) {}

  start() {
    this.look(0, 0, 0);
    this.later(nextBlink(this.nerves(), this.rnd), this.blinkLoop);
    this.later(400 + this.rnd() * 900, this.gazeLoop);
    this.later(nextSwallow(this.nerves(), this.rnd) * (0.3 + this.rnd() * 0.4), this.swallowLoop);
  }

  stop() {
    this.alive = false;
    this.timers.forEach(clearTimeout);
    this.timers.clear();
  }

  /** Un gesto: sus pasos a su hora. */
  play(beats: Beat[]) {
    if (!this.alive) return;
    const release = beats.find((b) => b.gaze === null)?.at ?? Math.max(...beats.map((b) => b.at));
    this.holdUntil = Math.max(this.holdUntil, Date.now() + release + 600);
    for (const b of beats)
      this.later(b.at, () => {
        if (b.gaze) this.look(...b.gaze);
        if (b.gaze === null) this.look(0, 0, 0);
        if (b.blink) this.blink();
        if (b.swallow) this.swallow();
        if (b.press) this.flash('lf-press', b.press);
        if (b.flinch) this.flash('lf-flinch', b.flinch);
        if (b.brows) this.flash('lf-brow-up', b.brows);
      });
  }

  private later(ms: number, fn: () => void) {
    const id = setTimeout(() => {
      this.timers.delete(id);
      if (this.alive) fn();
    }, ms);
    this.timers.add(id);
  }

  private set(k: string, v: number) {
    this.el.style.setProperty(k, String(v));
  }

  private look(gx: number, gy: number, lid: number) {
    this.set('--gx', gx);
    this.set('--gy', gy);
    this.lidBase = lid;
    this.set('--lid', lid);
  }

  /** Pone una clase un rato; si ya estaba, la animación vuelve a empezar. */
  private flash(name: string, ms: number) {
    const c = this.el.classList;
    if (c.contains(name)) {
      c.remove(name);
      void this.el.getBoundingClientRect();
    }
    c.add(name);
    this.later(ms, () => c.remove(name));
  }

  private blink = () => {
    this.set('--lid', 1);
    this.later(120, () => this.set('--lid', this.lidBase));
  };

  private blinkLoop = () => {
    this.blink();
    if (doubleBlink(this.nerves(), this.rnd)) this.later(260, this.blink);
    this.later(nextBlink(this.nerves(), this.rnd), this.blinkLoop);
  };

  private gazeLoop = () => {
    const wait = this.holdUntil - Date.now();
    if (wait > 0) return this.later(wait + 50, this.gazeLoop);
    const g = nextGaze(this.nerves(), this.rnd, this.angry());
    this.look(g.gx, g.gy, g.lid);
    this.later(g.hold, this.gazeLoop);
  };

  private swallow() {
    this.flash('lf-swallow', 750);
  }

  private swallowLoop = () => {
    if (Date.now() >= this.holdUntil) this.swallow();
    this.later(nextSwallow(this.nerves(), this.rnd), this.swallowLoop);
  };
}

/**
 * La cara viva de un retrato. Sin `live`, no hace nada. Con «menos movimiento» en el sistema, la cara se queda quieta
 * (pero suda y se ruboriza igual: eso va en variables CSS que pone el retrato).
 */
export function useLiveFace(ref: RefObject<SVGSVGElement | null>, live: LiveSpec | undefined, angry: boolean) {
  const spec = useRef(live);
  spec.current = live;
  const angryRef = useRef(angry);
  angryRef.current = angry;
  const rig = useRef<FaceRig | null>(null);
  const on = !!live;
  useEffect(() => {
    const el = ref.current;
    if (!on || !el || reducedMotion()) return;
    const r = new FaceRig(
      el,
      () => spec.current?.nerves ?? 0,
      () => angryRef.current,
    );
    rig.current = r;
    r.start();
    return () => {
      r.stop();
      rig.current = null;
    };
  }, [on]);

  // Respingo: los nervios suben de golpe (una pregunta que le aprieta).
  const nerves = live?.nerves;
  const prev = useRef(nerves);
  useEffect(() => {
    const p = prev.current;
    prev.current = nerves;
    if (nerves !== undefined && p !== undefined && nerves - p >= STARTLE_JUMP) rig.current?.play(startleBeats(Math.random() < 0.5 ? -1 : 1, nerves - p));
  }, [nerves]);

  // El gesto de la mentira (niveles fáciles): cada vez que suena su voz y, sin voz, una vez al poco de abrir.
  const tells = !!live?.tells;
  const seed = live?.seed;
  useEffect(() => {
    if (!tells) return;
    let told = false;
    const tell = () => {
      told = true;
      rig.current?.play(tellBeats(Math.random() < 0.5 ? -1 : 1));
    };
    const first = setTimeout(() => {
      if (!told) tell();
    }, 1800);
    const off = onSpeech((e) => {
      if (e.on && seed && e.seed === seed && spec.current?.tells) tell();
    });
    return () => {
      clearTimeout(first);
      off();
    };
  }, [tells, seed]);

  // Mientras habla (para los labios de la fase 41B y para que mire más a la cámara).
  useEffect(() => {
    const el = ref.current;
    if (!on || !seed || !el) return;
    return onSpeech((e) => {
      if (e.seed === seed) el.classList.toggle('lf-talk', e.on);
    });
  }, [on, seed]);
}
