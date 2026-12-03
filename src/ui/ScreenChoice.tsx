// Un iPad (o una tableta) que entra en una sala puede ser la pantalla del tablón, para todo el equipo
// como una tele, o la pantalla de un jugador. Se pregunta una vez por sala y se recuerda en el aparato.
import { useEffect, useState, type ReactNode } from 'react';
import { useT } from '../i18n';
import { navigate } from '../lib/router';
import { isTablet } from '../lib/tvDevice';

export type ScreenUse = 'board' | 'player';
const key = (code: string) => `mc:screen:${code.toUpperCase()}`;

export function screenUse(code: string): ScreenUse | null {
  try {
    const v = localStorage.getItem(key(code));
    return v === 'board' || v === 'player' ? v : null;
  } catch {
    return null;
  }
}

export function setScreenUse(code: string, v: ScreenUse) {
  try {
    localStorage.setItem(key(code), v);
  } catch {
    /* sin almacenamiento: se volverá a preguntar */
  }
}

/** ¿Hay que preguntar? Solo en tabletas que aún no han elegido para esta sala. */
export function mustAskScreen(code: string): boolean {
  return isTablet() && !screenUse(code);
}

export function useDeviceName(): string {
  const { s } = useT();
  return /iPad|Macintosh/.test(navigator.userAgent) ? 'iPad' : s.screen.tablet;
}

export function ScreenChoice({ onPick, compact }: { onPick: (v: ScreenUse) => void; compact?: boolean }) {
  const { s, f } = useT();
  const device = useDeviceName();
  return (
    <section className={`screen-choice ${compact ? 'compact' : ''}`} aria-labelledby="screen-choice-title" data-screen-choice>
      <h2 id="screen-choice-title">{f(s.screen.title, { device })}</h2>
      <div className="screen-options">
        <button className="screen-opt board" data-screen="board" onClick={() => onPick('board')}>
          <span className="screen-ico" aria-hidden>
            📌
          </span>
          <b>{s.screen.boardTitle}</b>
          <span>{f(s.screen.boardText, { device })}</span>
        </button>
        <button className="screen-opt player" data-screen="player" onClick={() => onPick('player')}>
          <span className="screen-ico" aria-hidden>
            🙋
          </span>
          <b>{s.screen.playerTitle}</b>
          <span>{s.screen.playerText}</span>
        </button>
      </div>
      <p className="muted small center">{s.screen.later}</p>
    </section>
  );
}

/**
 * Al abrir /join/CODE o /room/CODE en una tableta que aún no ha elegido: primero la pregunta. «Tablón»
 * lleva a la pantalla compartida (/tv/CODE, sin cuenta ni nombre); «Jugador» sigue como en un móvil.
 * Se cambia desde el tablón («Usar como jugador») o desde la sala de espera («Usar este iPad como tablón»).
 */
export function ScreenGate({ code, shell, children }: { code: string; shell: (c: ReactNode) => ReactNode; children: ReactNode }) {
  const [ask, setAsk] = useState(() => mustAskScreen(code));
  // Si este iPad ya es el tablón de la sala, el enlace de la sala lo devuelve al tablón.
  const board = isTablet() && screenUse(code) === 'board';
  useEffect(() => {
    if (board) navigate(`/tv/${code}`, true);
  }, [board, code]);
  if (board) return null;
  if (!ask) return <>{children}</>;
  return (
    <>
      {shell(
        <ScreenChoice
          onPick={(v) => {
            setScreenUse(code, v);
            if (v === 'board') navigate(`/tv/${code}`, true);
            else setAsk(false);
          }}
        />,
      )}
    </>
  );
}
