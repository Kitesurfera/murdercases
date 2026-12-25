// El giro en el móvil (fase 49C). Con la tele puesta, una tarjeta de unos segundos que manda mirar la pantalla grande;
// sin tele, la escena entera a pantalla completa. También se puede volver a ver desde el tablón (⚡ en la nota).
import { Suspense, lazy, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { TWIST_TEXT } from '../game/twistText';
import type { FoundTwist } from '../game/twists';
import { twistMs } from '../lib/twistTime';
import type { ReportInput } from '../game/report';
import type { Case } from '../game/types';
import { useT } from '../i18n';
import { reducedMotion } from '../lib/motion';

// Los dibujos de los giros usan los de las herramientas: bajan aparte, cuando sale uno.
const TwistScene = lazy(() => import('./TwistScene').then((m) => ({ default: m.TwistScene })));

const CARD_MS = 5000;


function useSize() {
  const get = () => ({ w: window.innerWidth, h: window.innerHeight });
  const [z, setZ] = useState(get);
  useEffect(() => {
    const on = () => setZ(get());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return z;
}

export function TwistCard({ c, state, tw, tv, stay, onClose }: { c: Case; state: Pick<ReportInput, 'solved' | 'players'>; tw: FoundTwist; tv: boolean; stay?: boolean; onClose: () => void }) {
  const { lang, f } = useT();
  const T = TWIST_TEXT[lang];
  const { w, h } = useSize();
  const text = c.clues[tw.clue].text;
  useEffect(() => {
    if (stay) return;
    const t = setTimeout(onClose, tv ? CARD_MS : twistMs(text));
    return () => clearTimeout(t);
  }, [tw.clue, tv, stay]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [onClose]);
  // El lienzo de la escena: 1080 de ancho de pie (como poco 1500 de alto); tumbado, 1920×1080 o más.
  const tall = h > w;
  const sw = tall ? 1080 : 1920;
  const sh = Math.max(tall ? 1500 : 1080, Math.round((sw * h) / w));
  const k = Math.min(w / sw, h / sh);
  return createPortal(
    <button type="button" className={`gx-phone ${tv ? 'card' : 'full'}`} data-twist-card={tw.clue} data-tv={tv ? 1 : undefined} aria-label={`${T.title}. ${text} ${T.tap}`} onClick={onClose}>
      {tv ? (
        <span className="gx-mini" role="alert">
          <span className="gx-mini-bolt" aria-hidden>
            ⚡
          </span>
          <b>{T.title}</b>
          <span>
            {f(T.nth, { n: tw.n })} · {T.kinds[tw.kind]}
          </span>
          <em>📺 {T.onTv}</em>
        </span>
      ) : (
        <span className="gx-fit" style={{ width: sw * k, height: sh * k }}>
          <span className="gx-fit-in" style={{ width: sw, height: sh, transform: `scale(${k})` }}>
            <Suspense>
              <TwistScene c={c} state={state} tw={tw} w={sw} h={sh} still={!!stay || reducedMotion()} foot={<p className="gx-tap">{T.tap}</p>} />
            </Suspense>
          </span>
        </span>
      )}
    </button>,
    document.body,
  );
}
