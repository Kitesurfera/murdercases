// La voz y la imagen de la tele, a la vez: la pantalla lleva a la voz. Sale una escena, enseguida el narrador lee lo
// suyo y, hasta que no acaba, no viene la siguiente. Al pasar de escena (con el mando o porque se quita), se calla.
// Sin voz (apagada, sin permiso del navegador, o si falla), cada escena dura lo que se tarda en leerla.
import { useEffect, useRef, useState } from 'react';
import type { Lang } from '../game/types';
import { NARRATOR } from './speechLines';
import { SAY_AFTER, SAY_GAP, SAY_MIN } from './storyTime';
import { guessMs, say, voiceAwake, type Line, type SpeakOptions } from './voice';

export interface Scene {
  /** Lo que dura sin voz (ms). */
  ms: number;
  /** Lo que lee el narrador. */
  say?: string[];
  /** Lo que tarda en salir el texto (ms): la voz empieza entonces. */
  after?: number;
  /** El respiro tras la voz (ms). */
  gap?: number;
  /** Con voz, lo que dura como poco (ms). */
  min?: number | (() => number);
}

/** Si la voz no ha podido empezar en este tiempo (hay un sospechoso hablando, no llega la grabación…), se deja. */
const WAIT_MS = 10_000;

/** Pone una escena: la lee y avisa cuando toca pasar a otra. Devuelve cómo quitarla (y callarla). */
export function playScene(sc: Scene, o: { voice: boolean; lang: Lang; speak?: SpeakOptions }, onEnd: () => void): () => void {
  const t0 = performance.now();
  let timer: ReturnType<typeof setTimeout>;
  let line: Line | null = null;
  let alive = true;
  const past = () => performance.now() - t0;
  /** Acaba cuando la escena lleve `ms` en pantalla (o tras el respiro, si ya los lleva). */
  const endAt = (ms: number) => {
    clearTimeout(timer);
    timer = setTimeout(() => alive && ((alive = false), onEnd()), Math.max(0, ms - past()));
  };
  const gap = sc.gap ?? SAY_GAP;
  const lines = sc.say;
  if (!o.voice || !lines?.length || !voiceAwake()) endAt(sc.ms);
  else
    timer = setTimeout(() => {
      line = say(lines, o.lang, NARRATOR, o.speak);
      if (!line) return endAt(sc.ms);
      const guess = lines.reduce((a, t) => a + guessMs(t, o.lang, NARRATOR, o.speak), 0);
      const mine = line;
      // Nada se queda colgado: si no empieza, o si no acaba, se sigue.
      timer = setTimeout(() => mine.stop(), WAIT_MS);
      let from = 0;
      void mine.started.then((ok) => {
        if (!ok || !alive) return;
        from = performance.now();
        clearTimeout(timer);
        timer = setTimeout(() => mine.stop(), guess * 2.5 + 6000);
      });
      void mine.done.then((ok) => {
        if (!alive) return;
        // Una voz que «acaba» en nada no ha sonado (no hay voz del idioma): se deja tiempo para leer.
        const heard = ok && performance.now() - from > guess * 0.3;
        const min = typeof sc.min === 'function' ? sc.min() : (sc.min ?? SAY_MIN);
        endAt(Math.max(past() + gap, heard ? min : sc.ms));
      });
    }, sc.after ?? SAY_AFTER);
  return () => {
    alive = false;
    clearTimeout(timer);
    line?.stop();
  };
}

/** Una secuencia de escenas (la apertura, el desenlace). `next` pasa a la siguiente. */
export function useScenes(scenes: Scene[], o: { voice: boolean; lang: Lang; speak?: SpeakOptions }, onDone: () => void) {
  const [i, setI] = useState(0);
  const live = useRef({ scenes, o, onDone });
  live.current = { scenes, o, onDone };
  /** Cuándo salió la escena de ahora. */
  const at = useRef(performance.now());
  const shown = useRef(-1);
  if (shown.current !== i) {
    shown.current = i;
    at.current = performance.now();
  }
  useEffect(() => {
    const L = live.current;
    if (i >= L.scenes.length) return L.onDone();
    return playScene(L.scenes[i], L.o, () => setI(i + 1));
  }, [i]);
  // Mando: Atrás la salta entera; la flecha derecha pasa a la escena siguiente.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Backspace' || e.key === 'GoBack') live.current.onDone();
      else if (e.key === 'ArrowRight' || e.key === 'MediaFastForward') setI((n) => n + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return { i: Math.min(i, scenes.length - 1), at };
}
