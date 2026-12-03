// «Guardar el cartel» al terminar (Tele 3): crea el cartel del caso y deja compartirlo (en el iPhone,
// «Guardar imagen» lo lleva a Fotos) o descargarlo.
import { useEffect, useState } from 'react';
import type { Case, RoomState } from '../game/types';
import { useT } from '../i18n';
import { makePoster, posterName } from '../lib/poster';
import { Sheet, toast } from './Kit';

export function PosterButton({ c, state }: { c: Case; state: RoomState }) {
  const { s, lang } = useT();
  const [open, setOpen] = useState(false);
  const [poster, setPoster] = useState<{ url: string; file: File } | null>(null);
  useEffect(
    () => () => {
      if (poster) URL.revokeObjectURL(poster.url);
    },
    [poster],
  );
  const make = async () => {
    setOpen(true);
    if (poster) return;
    try {
      const blob = await makePoster({ c, state, s, lang });
      setPoster({ url: URL.createObjectURL(blob), file: new File([blob], posterName(c, state.code), { type: 'image/png' }) });
    } catch {
      setOpen(false);
      toast(s.poster.failed, 'bad');
    }
  };
  const canShare = !!poster && typeof navigator.canShare === 'function' && navigator.canShare({ files: [poster.file] });
  return (
    <>
      <button className="btn btn-ghost btn-block" data-act="poster" onClick={make}>
        🖼️ {s.poster.save}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={`🖼️ ${s.poster.title}`}>
        <div className="poster-sheet">
          {poster ? <img className="poster-img" src={poster.url} alt={`${s.poster.title}: ${c.title}`} data-poster-img /> : <p className="muted">{s.poster.making}</p>}
          {poster && (
            <div className="poster-actions">
              {canShare && (
                <button className="btn btn-primary" data-act="poster-share" onClick={() => navigator.share({ files: [poster.file], title: c.title }).catch(() => {})}>
                  📤 {s.poster.share}
                </button>
              )}
              <a className={`btn ${canShare ? 'btn-ghost' : 'btn-primary'}`} data-act="poster-download" href={poster.url} download={poster.file.name}>
                ⬇️ {s.poster.download}
              </a>
            </div>
          )}
          {canShare && <p className="muted small">{s.poster.hint}</p>}
        </div>
      </Sheet>
    </>
  );
}
