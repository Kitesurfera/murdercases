// La foto de portada de un caso (fase 82): el lugar del crimen, sacado del 3D del juego por tools/covers/shoot.mjs. No
// enseña víctima, pruebas ni la placa con el número. Un caso sin foto (o sin conexión) se queda con su icono.
import { useState } from 'react';
import { placeOf } from '../game/places';
import type { Case } from '../game/types';

type Pic = Pick<Case, 'emoji'> & Partial<Pick<Case, 'id' | 'setting' | 'tasks'>>;

export function coverUrl(id: string, c: Pic, small = false): string | null {
  let name = id;
  if (id.startsWith('gen-')) {
    const p = c.setting && c.tasks ? placeOf({ id, setting: c.setting, tasks: c.tasks }) : undefined;
    if (!p) return null;
    name = `gen-${p.id}-${p.v}`;
  }
  return `/covers/${name}${small ? '-s' : ''}.webp`;
}

/** Copia en papel sujeta con un clip: la lista de casos y los capítulos. */
export function CoverPrint({ id, c, clip = true }: { id: string; c: Pic; clip?: boolean }) {
  const [bad, setBad] = useState(false);
  const url = coverUrl(id, c, true);
  if (!url || bad) return <div className="folder-emoji">{c.emoji}</div>;
  return (
    <div className={`cov-print${clip ? ' clip' : ''}`} aria-hidden>
      <img src={url} alt="" width={360} height={225} loading="lazy" decoding="async" onError={() => setBad(true)} />
      <span className="cov-emoji">{c.emoji}</span>
    </div>
  );
}

/** Foto grande con los bordes oscuros: arriba en la ficha y en la sala de espera, y de fondo en la tele. */
export function CoverHero({ id, c, className = '', children }: { id: string; c: Pic; className?: string; children?: React.ReactNode }) {
  const [bad, setBad] = useState(false);
  const url = coverUrl(id, c);
  if (!url || bad) return <>{children}</>;
  return (
    <div className={`cov-hero ${className}`}>
      <img src={url} alt="" width={960} height={600} decoding="async" onError={() => setBad(true)} />
      {children && <div className="cov-in">{children}</div>}
    </div>
  );
}

/** Tira de fondo en la cabecera de una campaña: el lugar del capítulo que toca. */
export function CoverStrip({ id }: { id: string }) {
  const [bad, setBad] = useState('');
  if (!id || bad === id) return null;
  return <img className="cov-strip" src={`/covers/${id}.webp`} alt="" aria-hidden width={960} height={600} loading="lazy" decoding="async" onError={() => setBad(id)} />;
}
