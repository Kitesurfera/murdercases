// Fases 41A y 41B: lo que mueve la cara viva. Temporizadores (no un bucle por fotograma) que cambian variables CSS y
// clases del <svg> del retrato; la respiración y el balanceo son animaciones CSS. Solo mientras habla hay un bucle por
// fotograma: el de los labios, que lee la boca de la voz que suena (lib/lipsync). Los números, en faceMotion.ts.
import { useEffect, useRef, type RefObject } from 'react';
import type { Mouth } from '../lib/lipsync';
import { onSpeech } from '../lib/voice';
import {
  doubleBlink,
  mouthVars,
  nextBlink,
  nextGaze,
  nextSwallow,
  startleBeats,
  STARTLE_JUMP,
  tellBeats,
  tellEndBeats,
  tellSpeakBeats,
  type Beat,
  type LiveSpec,
  type Rnd,
} from './faceMotion';

function reducedMotion(): boolean {
  try {
    return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

type Frame = (cb: () => void) => () => void;
/** Un fotograma: requestAnimationFrame donde lo hay (y en las pruebas, un temporizador de 16 ms). */
const nextFrame: Frame = (cb) => {
  if (typeof requestAnimationFrame === 'function') {
    const id = requestAnimationFrame(() => cb());
    return () => cancelAnimationFrame(id);
  }
  const id = setTimeout(cb, 16);
  return () => clearTimeout(id);
};

/** Lo que mueve una cara: párpados, pupilas, tragar saliva, los gestos de un momento y los labios al hablar. */
export class FaceRig {
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private alive = true;
  /** Mientras dura un gesto, el bucle de miradas espera. */
  private holdUntil = 0;
  /** Lo que baja el párpado al mirar abajo (al acabar un parpadeo vuelve aquí). */
  private lidBase = 0;
  /** La boca de la voz que suena, mientras habla. */
  private mouth: (() => Mouth) | null = null;
  private cancelFrame: (() => void) | null = null;
  private last = { open: -1, mw: -1 };

  constructor(
    private el: SVGSVGElement,
    private nerves: () => number,
    private angry: () => boolean,
    private rnd: Rnd = Math.random,
    private frame: Frame = nextFrame,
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
    this.cancelFrame?.();
    this.cancelFrame = null;
  }

  get talking() {
    return this.mouth !== null;
  }

  /** Empieza a hablar (con la boca de su voz) o deja de hablar (null). */
  talk(mouth: (() => Mouth) | null) {
    if (!this.alive) return;
    this.mouth = mouth;
    this.el.classList.toggle('lf-talk', !!mouth);
    if (mouth && !this.cancelFrame) this.lips();
    if (!mouth) {
      this.cancelFrame?.();
      this.cancelFrame = null;
      this.setMouth(0, 0.5);
    }
  }

  /** Un gesto: sus pasos a su hora. */
  play(beats: Beat[]) {
    if (!this.alive || !beats.length) return;
    const release = beats.find((b) => b.gaze === null)?.at ?? Math.max(...beats.map((b) => b.at));
    this.holdUntil = Math.max(this.holdUntil, Date.now() + release + 600);
    for (const b of beats)
      this.later(b.at, () => {
        if (b.gaze) this.look(...b.gaze);
        if (b.gaze === null) this.look(0, 0, 0);
        if (b.blink) this.blink();
        if (b.swallow && !this.talking) this.swallow();
        if (b.press && !this.talking) this.flash('lf-press', b.press);
        if (b.flinch) this.flash('lf-flinch', b.flinch);
        if (b.brows) this.flash('lf-brow-up', b.brows);
      });
  }

  /** Los labios: cada fotograma, la boca de la voz en ese instante. */
  private lips = () => {
    this.cancelFrame = null;
    if (!this.alive || !this.mouth) return;
    const m = this.mouth();
    this.setMouth(m.open, m.wide);
    this.cancelFrame = this.frame(this.lips);
  };

  private setMouth(open: number, wide: number) {
    const v = mouthVars(open, wide);
    // Solo se toca el estilo si cambia (menos repintados).
    if (v.open !== this.last.open) this.set('--open', v.open);
    if (v.mw !== this.last.mw) this.set('--mw', v.mw);
    this.last = v;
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
    // Al hablar mira más a quien le escucha (salvo muy nervioso).
    const g = this.talking && this.nerves() < 75 && this.rnd() < 0.5 ? { gx: 0, gy: 0, lid: 0, hold: 900 + this.rnd() * 900 } : nextGaze(this.nerves(), this.rnd, this.angry());
    this.look(g.gx, g.gy, g.lid);
    this.later(g.hold, this.gazeLoop);
  };

  private swallow() {
    this.flash('lf-swallow', 750);
  }

  private swallowLoop = () => {
    if (Date.now() >= this.holdUntil && !this.talking) this.swallow();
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

  // Cuando suena su voz: los labios (41B) y, en los niveles fáciles, el gesto de la mentira (41A). Sin voz, el gesto
  // sale una vez al poco de abrir.
  const seed = live?.seed;
  const tells = !!live?.tells;
  useEffect(() => {
    if (!on || !seed) return;
    let told = false;
    const first = tells
      ? setTimeout(() => {
          if (!told && !rig.current?.talking) {
            told = true;
            rig.current?.play(tellBeats(Math.random() < 0.5 ? -1 : 1));
          }
        }, 1800)
      : undefined;
    const off = onSpeech((e) => {
      if (e.seed !== seed) return;
      const r = rig.current;
      const lying = !!spec.current?.tells;
      if (e.on) {
        r?.talk(e.mouth ?? null);
        if (lying) {
          told = true;
          r?.play(tellSpeakBeats(Math.random() < 0.5 ? -1 : 1));
        }
      } else {
        r?.talk(null);
        if (lying) r?.play(tellEndBeats());
      }
    });
    return () => {
      clearTimeout(first);
      off();
      rig.current?.talk(null);
    };
  }, [on, seed, tells]);
}
