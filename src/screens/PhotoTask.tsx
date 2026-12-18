// Fotografía forense (fase 45B): el criminalista documenta la escena con la cámara del visor 3D siguiendo el
// protocolo (por cada marcador, plano general, plano medio y detalle perpendicular con escala). El instructor
// juzga cada foto en el momento; las buenas van al expediente del equipo, al tablón y a la tele. Con todas las
// casillas hechas, la tarea se resuelve sola.
import { Suspense, lazy } from 'react';
import { keepPrint } from '../ar/darkroom';
import type { Shot } from '../ar/DioramaView';
import { sceneInfo } from '../ar/era';
import { taskStatus } from '../game/engine';
import { photoChecklist, photoReport } from '../game/photo';
import { REAL_SIZE } from '../game/roomLayout';
import type { Case, PhotoTask, RoomState } from '../game/types';
import { useT } from '../i18n';
import type { useRoom } from '../lib/api';
import { Loading, feedback, toast } from '../ui/Kit';
import { PhotoWall, shotCaption } from '../ui/Polaroid';
const DioramaView = lazy(() => import('../ar/DioramaView'));

type Act = ReturnType<typeof useRoom>['act'];

const filled = (k: { general: number[]; mid: number[]; detail: number[] }) => k.general.length + k.mid.length + k.detail.length;

export function PhotoExam({ task, c, state, act, solved }: { task: PhotoTask; c: Case; state: RoomState; act: Act; solved: boolean }) {
  const { s, f } = useT();
  const P = s.photo;
  const half = REAL_SIZE[task.room.kind] / 2;
  const photos = state.photos?.[task.id] ?? [];
  const list = photoChecklist(task.marks, photos, half);
  const total = task.marks.length * 3;
  const done = filled(list);
  const shots = photoReport(task.marks, photos, half);
  const info = sceneInfo(c, (t) => taskStatus(c, state, t) === 'solved');

  const onPhoto = async (shot: Shot) => {
    if (!shot.verdict.ok || solved) return;
    keepPrint(shot.photo.id, shot.image);
    const r = await act({ type: 'photo', taskId: task.id, photo: shot.photo });
    if (!r.ok) return toast(s.errors[r.error ?? 'generic'] ?? s.errors.generic, 'bad');
    const after = photoChecklist(task.marks, r.state?.photos?.[task.id] ?? [], half);
    if (after.done) feedback('success', [30, 40, 60]);
    else if (filled(after) > done) toast(f(P.saved, { what: shotCaption({ ...shot.verdict, covers: task.marks.filter((n) => shot.verdict.covers.includes(n)) }, s, f) }), 'good');
    else toast(P.repeat);
  };

  const tick = (on: boolean) => <span className={`pt-tick ${on ? 'on' : ''}`}>{on ? '✓' : '·'}</span>;
  return (
    <div className="photo-task">
      <p className="prompt">{task.prompt}</p>
      <details className="pt-rules paper" open={!photos.length && !solved}>
        <summary>📋 {P.rulesTitle}</summary>
        <ol>
          {P.rules.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ol>
      </details>
      <div className="pt-progress" data-progress={`${done}/${total}`}>
        <b>{f(P.progress, { n: done, m: total })}</b>
        <div className="progress">
          <i style={{ width: `${(done / total) * 100}%` }} />
        </div>
      </div>
      <table className="pt-check">
        <thead>
          <tr>
            <th>{P.marker}</th>
            <th>{s.cam.general}</th>
            <th>{s.cam.mid}</th>
            <th>{s.cam.detail}</th>
          </tr>
        </thead>
        <tbody>
          {task.marks.map((n) => (
            <tr key={n} data-mark={n}>
              <th>
                <span className="pt-tent">{n}</span>
              </th>
              <td>{tick(list.general.includes(n))}</td>
              <td>{tick(list.mid.includes(n))}</td>
              <td>{tick(list.detail.includes(n))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {solved ? <p className="notice good">✅ {P.done}</p> : <p className="muted small">📷 {P.start}</p>}
      <Suspense fallback={<Loading />}>
        <DioramaView
          spec={task.room}
          blood={task.blood}
          gun={task.gun}
          real
          arLabel={s.play.arRealBtn}
          alt={task.title}
          onPhoto={onPhoto}
          hot={!solved}
          badge={f(P.progress, { n: done, m: total })}
        />
      </Suspense>
      {shots.length > 0 && <PhotoWall set={{ task, room: { spec: task.room, blood: task.blood, gun: task.gun, info }, shots }} state={state} title={P.team} />}
    </div>
  );
}
