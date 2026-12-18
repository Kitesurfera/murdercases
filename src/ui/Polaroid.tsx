// Las fotos de la escena en papel (fase 45B): cada foto buena del equipo se revela en el cuarto oscuro y sale como
// una polaroid, con su plano, su marcador y quién la hizo. La pared de fotos va en la tarea, en el tablón del móvil
// y en la tele.
import { useEffect, useState } from 'react';
import { develop, printOf, type DarkRoom } from '../ar/darkroom';
import { sceneInfo } from '../ar/era';
import { taskStatus } from '../game/engine';
import { photoReport, type ReportShot, type ScenePhoto } from '../game/photo';
import { REAL_SIZE } from '../game/roomLayout';
import type { Case, PhotoTask, RoomState } from '../game/types';
import { useT } from '../i18n';
import type { Strings } from '../i18n/strings';
import { Sheet } from './Kit';
import { PLAYER_COLORS } from './Art';

export interface PhotoSet {
  task: PhotoTask;
  room: DarkRoom;
  shots: ReportShot[];
}

/** Las fotos de cada tarea de fotografía de la partida, ya ordenadas como reportaje (solo las que tienen alguna). */
export function photoSets(c: Case, state: RoomState): PhotoSet[] {
  const tasks = c.tasks.filter((t): t is PhotoTask => t.kind === 'photo');
  if (!tasks.length || !state.photos) return [];
  const info = sceneInfo(c, (t) => taskStatus(c, state, t) === 'solved');
  return tasks
    .map((task) => ({
      task,
      room: { spec: task.room, blood: task.blood, gun: task.gun, info },
      shots: photoReport(task.marks, state.photos?.[task.id] ?? [], REAL_SIZE[task.room.kind] / 2),
    }))
    .filter((x) => x.shots.length);
}

export function shotCaption(r: Pick<ReportShot, 'kind' | 'n' | 'covers'>, s: Strings, f: (t: string, v: Record<string, string | number>) => string): string {
  return r.kind === 'general' ? `${s.cam.general} · ${f(s.photo.markers, { list: r.covers.join(', ') })}` : f(s.cam.ofMarker, { kind: s.cam[r.kind], n: r.n ?? '?' });
}

/** La foto revelada: undefined mientras se revela, '' si no se puede (sin WebGL). */
export function usePrint(room: DarkRoom, photo: ScenePhoto, long = 640): string | undefined {
  const [url, setUrl] = useState<string | undefined>(() => printOf(photo.id));
  useEffect(() => {
    const hit = printOf(photo.id);
    if (hit) return setUrl(hit);
    let alive = true;
    develop(room, photo, long).then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [photo.id]);
  return url;
}

export function Polaroid({
  room,
  shot,
  state,
  size = 'm',
  onOpen,
  onReady,
}: {
  room: DarkRoom;
  shot: ReportShot;
  state: RoomState;
  size?: 's' | 'm' | 'xl';
  onOpen?: () => void;
  /** Ya se ve (o no se podrá ver): la tele cuenta su tiempo desde aquí. */
  onReady?: () => void;
}) {
  const { s, f } = useT();
  const p = shot.photo;
  const url = usePrint(room, p, size === 'xl' ? 960 : 640);
  // El efecto de revelado solo si la foto llega con la polaroid ya puesta
  const [fresh] = useState(() => !printOf(p.id));
  useEffect(() => {
    if (url !== undefined) onReady?.();
  }, [url === undefined]);
  const who = state.players.find((x) => x.id === p.by);
  const caption = shotCaption(shot, s, f);
  const body = (
    <>
      <span className={`pz-img ${p.portrait ? 'tall' : ''}`}>
        {url ? <img src={url} alt={caption} className={fresh ? 'fresh' : ''} draggable={false} /> : <span className="pz-wait">{url === '' ? '📷' : s.photo.developing}</span>}
      </span>
      <span className="pz-cap">
        <b>{caption}</b>
        {who && <small>{f(s.photo.by, { name: who.name })}</small>}
      </span>
    </>
  );
  const props = {
    className: `polaroid pz-${size} ${p.portrait ? 'tall' : ''}`,
    'data-photo': p.id,
    'data-kind': shot.kind,
    'data-ready': url ? '1' : '0',
    style: { ['--pc' as string]: who ? PLAYER_COLORS[who.color] : '#999' },
  };
  return onOpen ? (
    <button type="button" {...props} onClick={onOpen} aria-label={caption}>
      {body}
    </button>
  ) : (
    <figure {...props}>{body}</figure>
  );
}

/** La pared de fotos: en fila, con la que se toque en grande. */
export function PhotoWall({ set, state, title }: { set: PhotoSet; state: RoomState; title?: string }) {
  const { s } = useT();
  const [open, setOpen] = useState<ReportShot | null>(null);
  return (
    <div className="photo-wall" data-photos={set.task.id}>
      {title && <h3 className="section">📷 {title}</h3>}
      <div className="pz-row">
        {set.shots.map((r) => (
          <Polaroid key={r.photo.id} room={set.room} shot={r} state={state} size="s" onOpen={() => setOpen(r)} />
        ))}
      </div>
      <Sheet open={!!open} onClose={() => setOpen(null)} title={`📷 ${s.photo.board}`}>
        {open && (
          <div className="pz-big">
            <Polaroid room={set.room} shot={open} state={state} size="xl" />
            <p className="muted small center">
              {open.photo.mm} mm{open.photo.flash ? ` · ⚡ ${s.cam.flash}` : ''}
              {open.photo.scale ? ` · 📐 ${s.cam.scale}` : ''}
            </p>
          </div>
        )}
      </Sheet>
    </div>
  );
}
