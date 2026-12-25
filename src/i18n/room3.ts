// Botones de la sala en perspectiva (ui/Room3.tsx).
import type { Lang } from '../game/types';

export const ROOM3: Record<Lang, { top: string; front: string; turn: string }> = {
  es: { top: 'Desde arriba', front: 'De frente', turn: '⟲ Gira la sala' },
  en: { top: 'From above', front: 'From the side', turn: '⟲ Turn the room' },
  fr: { top: 'Vue de dessus', front: 'Vue de face', turn: '⟲ Tourne la pièce' },
  pt: { top: 'De cima', front: 'De frente', turn: '⟲ Roda a sala' },
  it: { top: 'Dall’alto', front: 'Di fronte', turn: '⟲ Gira la stanza' },
  de: { top: 'Von oben', front: 'Von vorn', turn: '⟲ Raum drehen' },
};
