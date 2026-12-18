// Fotografía forense (fase 45B): el criminalista documenta la escena con la cámara del visor 3D siguiendo el
// protocolo (por cada marcador, plano general, plano medio y detalle perpendicular con escala). El instructor
// juzga cada foto en el momento; las buenas van al expediente del equipo, al tablón y a la tele. Con todas las
// casillas hechas, la tarea se resuelve sola.
import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { keepPrint } from '../ar/darkroom';
import type { Shot } from '../ar/DioramaView';
import { sceneInfo } from '../ar/era';
import { arLensCapable, requestMotionPermission } from '../ar/orientation';
import type { LensFail } from '../ar/PhotoLens';
import { taskStatus } from '../game/engine';
import { photoChecklist, photoReport } from '../game/photo';
import { REAL_SIZE } from '../game/roomLayout';
import type { Case, PhotoTask, RoomState } from '../game/types';
import { useT } from '../i18n';
import type { useRoom } from '../lib/api';
import { Loading, feedback, toast } from '../ui/Kit';
import { PhotoWall, shotCaption } from '../ui/Polaroid';
const DioramaView = lazy(() => import('../ar/DioramaView'));
// La lente RA (fase 45C): la misma tarea, con la cámara del móvil y la habitación sobre tu suelo.
const PhotoLens = lazy(() => import('../ar/PhotoLens'));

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
  const canAr = useMemo(() => arLensCapable() || /[?&]ar=1/.test(location.search), []);
  const [lens, setLens] = useState(false);
  const openLens = async () => {
    // El permiso de movimiento tiene que pedirse dentro del propio toque.
    if ((await requestMotionPermission()) !== 'granted') return toast(s.play.arDenied, 'bad');
    setLens(true);
  };
  const lensFail = (why: LensFail) => {
    setLens(false);
    toast(why === 'camera' ? s.play.arDenied : why === 'gyro' ? s.play.arNoGyro : s.errors.generic, 'bad');
  };
  // Con el reportaje completo, la lente se cierra sola al poco (para ver el «9 de 9»).
  useEffect(() => {
    if (!lens || !solved) return;
    const t = setTimeout(() => setLens(false), 1800);
    return () => clearTimeout(t);
  }, [lens, solved]);

  /** Una foto buena va al expediente. Devuelve lo que pasó con ella (la lente lo enseña en su tarjeta; si no, un aviso). */
  const onPhoto = async (shot: Shot, quiet = false): Promise<string | null> => {
    if (!shot.verdict.ok || solved) return null;
    keepPrint(shot.photo.id, shot.image);
    const r = await act({ type: 'photo', taskId: task.id, photo: shot.photo });
    const say = (msg: string, tone?: 'good' | 'bad') => {
      if (!quiet) toast(msg, tone);
      return msg;
    };
    if (!r.ok) return say(s.errors[r.error ?? 'generic'] ?? s.errors.generic, 'bad');
    const after = photoChecklist(task.marks, r.state?.photos?.[task.id] ?? [], half);
    if (after.done) {
      feedback('success', [30, 40, 60]);
      return P.done;
    }
    if (filled(after) > done) return say(f(P.saved, { what: shotCaption({ ...shot.verdict, covers: task.marks.filter((n) => shot.verdict.covers.includes(n)) }, s, f) }), 'good');
    return say(P.repeat);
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
      {canAr && !solved && (
        <button type="button" className="btn btn-primary btn-block ar-btn" data-act="photo-lens" onClick={openLens}>
          📱 {P.lensBtn}
        </button>
      )}
      {lens && (
        <Suspense fallback={null}>
          <PhotoLens
            spec={task.room}
            blood={task.blood}
            gun={task.gun}
            badge={f(P.progress, { n: done, m: total })}
            onPhoto={(shot) => onPhoto(shot, true)}
            onClose={() => setLens(false)}
            onFail={lensFail}
          />
        </Suspense>
      )}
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
