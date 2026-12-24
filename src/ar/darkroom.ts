// El cuarto oscuro (fase 45B). Las fotos de la escena se guardan como datos de cámara (unos cientos de bytes): para
// verlas en el tablón y en la tele se vuelven a hacer aquí, en un visor fuera de la pantalla, con la misma cámara,
// la misma luz, el flash y la escala. Se revelan de una en una (una sala montada sirve para todas las fotos que
// esperan en ella) y se guardan por su id; las que hizo este móvil ya traen su imagen.
// Three.js y la sala se cargan solo al revelar: el tablón no los necesita hasta que hay fotos.
import type { BloodSpec, DioramaSpec, TrajectorySpec } from '../game/types';
import type { ScenePhoto } from '../game/photo';
import type { SceneInfo } from './era';

export interface DarkRoom {
  spec: DioramaSpec;
  blood?: BloodSpec;
  gun?: TrajectorySpec;
  info: SceneInfo;
}

interface Job {
  room: DarkRoom;
  photo: ScenePhoto;
  long: number;
}

const prints = new Map<string, string>();
const waiting = new Map<string, ((url: string) => void)[]>();
const queue: Job[] = [];
let busy = false;

/** La imagen que hizo este móvil al disparar: no hace falta revelarla. */
export function keepPrint(id: string, image: string) {
  prints.set(id, image);
}

export function printOf(id: string): string | undefined {
  return prints.get(id);
}

/** La foto revelada (JPEG en data URL); '' si no se pudo (sin WebGL). */
export function develop(room: DarkRoom, photo: ScenePhoto, long = 640): Promise<string> {
  const hit = prints.get(photo.id);
  if (hit) return Promise.resolve(hit);
  return new Promise((res) => {
    const w = waiting.get(photo.id);
    if (w) return void w.push(res);
    waiting.set(photo.id, [res]);
    queue.push({ room, photo, long });
    if (!busy) void run();
  });
}

const same = (a: DarkRoom, b: DarkRoom) => a.spec === b.spec && a.blood === b.blood && a.gun === b.gun && a.info === b.info;

async function run() {
  busy = true;
  try {
    while (queue.length) {
      const room = queue[0].room;
      const batch = queue.filter((j) => same(j.room, room));
      for (const j of batch) queue.splice(queue.indexOf(j), 1);
      let got = new Map<string, string>();
      try {
        got = await developAll(room, batch);
      } catch {
        // Sin WebGL se queda sin revelar: el tablón enseña el marco con el pie de foto.
      }
      for (const j of batch) {
        const url = got.get(j.photo.id) ?? '';
        if (url) prints.set(j.photo.id, url);
        for (const r of waiting.get(j.photo.id) ?? []) r(url);
        waiting.delete(j.photo.id);
      }
    }
  } finally {
    busy = false;
  }
}

async function developAll(room: DarkRoom, jobs: Job[]): Promise<Map<string, string>> {
  const [{ buildRoom }, { loadScene }, { SceneViewer }] = await Promise.all([import('./diorama'), import('./places'), import('./sceneViewer')]);
  const tex = await loadScene(room.info.place);
  const scene = buildRoom(room.spec, room.blood, room.gun, { ...room.info, tex });
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 2;
  const v = new SceneViewer(canvas, scene, { theta: 35, phi: 62, r: 6.5, minR: 0.6, maxR: 9, fov: 50 });
  const out = new Map<string, string>();
  try {
    for (const j of jobs) {
      out.set(j.photo.id, v.develop(j.photo, j.long));
      // Entre foto y foto, la página respira
      await new Promise((r) => setTimeout(r, 0));
    }
  } finally {
    v.dispose();
    // El contexto de WebGL se suelta ya (los navegadores solo dejan unos pocos a la vez)
    v.renderer.forceContextLoss();
  }
  return out;
}
