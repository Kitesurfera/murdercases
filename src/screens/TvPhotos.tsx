// Las fotos de la escena en la tele (fase 45B): cada foto nueva del reportaje entra por un lado como una polaroid,
// se revela a la vista de todos y, al rato, se va. Al abrir la tele a mitad de partida no se repite lo que ya había.
import { useEffect, useRef, useState } from 'react';
import type { ReportShot } from '../game/photo';
import type { Case, RoomState } from '../game/types';
import { useT } from '../i18n';
import { Polaroid, photoSets, type PhotoSet } from '../ui/Polaroid';

const PHOTO_MS = 7000;
/** Lo que se espera, como mucho, a que se revele. */
const WAIT_MS = 6000;

export function TvPhotoSpot({ c, state, lite }: { c: Case; state: RoomState; lite: boolean }) {
  const { s } = useT();
  const seen = useRef<Set<string> | null>(null);
  const [queue, setQueue] = useState<{ set: PhotoSet; shot: ReportShot }[]>([]);

  useEffect(() => {
    const all = photoSets(c, state).flatMap((set) => set.shots.map((shot) => ({ set, shot })));
    if (seen.current === null) {
      seen.current = new Set(all.map((x) => x.shot.photo.id));
      return;
    }
    const fresh = all.filter((x) => !seen.current!.has(x.shot.photo.id));
    for (const x of fresh) seen.current.add(x.shot.photo.id);
    if (fresh.length) setQueue((q) => [...q, ...fresh]);
  }, [state.rev]);

  // Cada foto se queda su tiempo desde que está revelada (en una tele lenta, revelar tarda); si no llega, se va igual.
  const cur = queue[0];
  const [ready, setReady] = useState<string | null>(null);
  useEffect(() => {
    if (!cur) return;
    const id = cur.shot.photo.id;
    const t = setTimeout(() => setQueue((q) => q.slice(1)), ready === id ? PHOTO_MS : PHOTO_MS + WAIT_MS);
    return () => clearTimeout(t);
  }, [cur?.shot.photo.id, ready]);

  if (!cur) return null;
  return (
    <div key={cur.shot.photo.id} className={`tv-photo-spot ${lite ? 'lite' : ''}`} role="status" data-tv-photo={cur.shot.photo.id}>
      <div className="tv-photo-head">📷 {s.photo.tvNew}</div>
      <Polaroid room={cur.set.room} shot={cur.shot} state={state} size="xl" onReady={() => setReady(cur.shot.photo.id)} />
      {!lite && ready === cur.shot.photo.id && <i className="tv-spot-timer" style={{ animationDuration: `${PHOTO_MS}ms` }} />}
      {queue.length > 1 && <span className="tv-spot-more">+{queue.length - 1}</span>}
    </div>
  );
}
