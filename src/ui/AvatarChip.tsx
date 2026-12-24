// El avatar del jugador en redondo, junto a su nombre: sala, equipo, radio y tele (fase 51).
import { Suspense, lazy, useId, useState } from 'react';
import { avatarOf, avatarOfPlayer, lookOf } from '../game/dossier';
import type { Player } from '../game/types';
import { useT } from '../i18n';
import { useLocal } from '../lib/storage';
import { PLAYER_COLORS } from './Art';
import { faceOfAvatar } from './face';
import { Portrait } from './Portrait';

export function AvatarFace({ code, size, crop = '18 8 64 64' }: { code: string; size?: number; crop?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9-]/g, '');
  return (
    <svg viewBox={crop} width={size} height={size} aria-hidden preserveAspectRatio="xMidYMid slice">
      <Portrait f={faceOfAvatar(code)} uid={uid} kind="avatar" plain />
    </svg>
  );
}

/** Con el aro del color del jugador. El tamaño lo pone el CSS de cada sitio (`--av`). */
export function AvatarChip({ p, className = '' }: { p?: Player; className?: string }) {
  if (!p) return null;
  const code = avatarOfPlayer(p);
  return (
    <span className={`av-chip ${className}`} data-av={code} style={{ ['--pc' as string]: PLAYER_COLORS[p.color % PLAYER_COLORS.length] }}>
      <AvatarFace code={code} />
    </span>
  );
}

// El editor pesa (nombres de todo en seis idiomas y las miniaturas): se carga al abrirlo.
const Editor = lazy(() => import('./AvatarEditor'));

export function AvatarSheet({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave?: (code: string) => void }) {
  if (!open) return null;
  return (
    <Suspense fallback={null}>
      <Editor onClose={onClose} onSave={onSave} />
    </Suspense>
  );
}

/** Mi avatar con el lápiz: se toca y se abre el editor. `onSave` avisa a la sala cuando se cierra con cambios. */
export function MyAvatarButton({ onSave, label, color }: { onSave?: (code: string) => void; label?: boolean; color?: number }) {
  const { s } = useT();
  const { profile } = useLocal();
  const [open, setOpen] = useState(false);
  const code = avatarOf(lookOf(profile.look, profile.playerId));
  return (
    <>
      <button className={`av-mine ${label ? 'wide' : ''}`} data-act="avatar" onClick={() => setOpen(true)} type="button" aria-label={s.dossier.editAvatar}>
        <span className="av-chip" data-av={code} style={color === undefined ? undefined : { ['--pc' as string]: PLAYER_COLORS[color % PLAYER_COLORS.length] }}>
          <AvatarFace code={code} />
        </span>
        <i className="av-pen" aria-hidden>
          ✏️
        </i>
        {label && <span>{s.dossier.editAvatar}</span>}
      </button>
      <AvatarSheet open={open} onClose={() => setOpen(false)} onSave={onSave} />
    </>
  );
}
