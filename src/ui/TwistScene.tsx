// La escena de un giro (fase 49), la misma en la tele y en el móvil: apagón, el título cae con el golpe de música, las
// pruebas entran en la mesa, sale la cara de quien se trata y el sello cae al final. Se dibuja en un lienzo fijo
// (1920×1080 tumbado; 1080 de ancho de pie) y quien la usa lo escala.
import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { TWIST_TEXT, callLine } from '../game/twistText';
import { STAMP_OF, namesSuspect, type FoundTwist } from '../game/twists';
import { fitText, onFontsReady } from '../lib/tvDevice';
import { splitName } from '../lib/tvLayout';
import type { Case, RoomState } from '../game/types';
import { useT } from '../i18n';
import { RoleIcon } from './Art';
import { Mugshot } from './Portrait';
import { TWIST_AT } from '../lib/twistTime';
import { ART_H, ART_W, TwistArt } from './TwistArt';

/** Buenas noticias (azul) o malas (rojo) para la persona de la foto. */
const BLUE = new Set(['alibi']);

export function TwistScene({ c, state, tw, w, h, still, leaving, foot }: { c: Case; state: Pick<RoomState, 'solved' | 'players'>; tw: FoundTwist; w: number; h: number; still: boolean; leaving?: boolean; foot?: React.ReactNode }) {
  const { s, f, lang } = useT();
  const T = TWIST_TEXT[lang];
  const tall = h > w;
  const stamp = tw.stamp ?? STAMP_OF[tw.kind];
  const who = c.suspects.find((x) => x.id === tw.suspect)!;
  // Si la pista no lo nombra (unas iniciales, un oficio), se ve a la víctima que lo dejó escrito, no al sospechoso.
  const named = namesSuspect(c, tw.clue, tw.suspect);
  const face = named ? who : c.victim;
  const by = state.players.find((p) => p.id === tw.by)?.name;
  const text = c.clues[tw.clue].text;
  const len = text.length;
  const size = len <= 95 ? 'xl' : len <= 170 ? 'l' : len <= 250 ? 'm' : 's';
  // De pie, la prueba y la cara se reparten lo que deja el texto (un iPad es mucho más bajo que un móvil).
  const px = { xl: 62, l: 56, m: 50, s: 46 }[size];
  const band = Math.ceil(len / ((w - 132) / (px * 0.63))) * px * 1.2 + (foot ? 250 : 190);
  const room = h - 260 - band - 88;
  const mug = tall ? Math.round(Math.max(270, Math.min(420, room * 0.42))) : 500;
  const scale = tall ? Math.min((w - 60) / ART_W, 1, Math.max(0.5, (room - mug * 1.1) / ART_H)) : 1;
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const fit = () => root.current && fitText(root.current.querySelectorAll<HTMLElement>('.gx-text'), 30);
    fit();
    return onFontsReady(fit);
  }, [tw.clue, w, h, lang]);
  return (
    <div
      ref={root}
      className={`gx ${tall ? 'tall' : 'wide'} ${still ? 'still' : ''} ${leaving ? 'leaving' : ''} ink-${BLUE.has(stamp) ? 'blue' : 'red'}`}
      data-twist={tw.clue}
      data-kind={tw.kind}
      data-stamp={stamp}
      style={{ width: w, height: h, ['--mug' as string]: `${mug}px`, ['--title' as string]: `${Math.min(118, Math.floor((w - 80) / ((T.title.length + 3) * 0.475)))}px` } as CSSProperties}
    >
      <svg width={0} height={0} style={{ position: 'absolute' }} aria-hidden>
        <filter id="gx-ink">
          <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="3" seed="3" result="t" />
          <feDisplacementMap in="SourceGraphic" in2="t" scale="5" result="d" />
          <feTurbulence type="fractalNoise" baseFrequency="0.5" numOctaves="2" seed="8" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 2.3" result="holes" />
          <feComposite in="d" in2="holes" operator="in" />
        </filter>
      </svg>
      <div className="gx-lamp" />
      <header className="gx-head">
        <h2>
          <span aria-hidden>⚡</span> {T.title}
        </h2>
        <p>
          {f(T.nth, { n: tw.n })} · {T.kinds[tw.kind]}
        </p>
      </header>
      <div className="gx-stage">
        <div className="gx-art-box" style={{ width: ART_W * scale, height: ART_H * scale }}>
          <div className="gx-art" style={{ width: ART_W, height: ART_H, transform: scale === 1 ? undefined : `scale(${scale})` }}>
            <TwistArt c={c} state={state} tw={tw} still={still} />
          </div>
        </div>
        <div className="gx-who">
          <div className="gx-mug" style={{ ['--at' as string]: `${TWIST_AT.face}ms` }}>
            <Mugshot person={face} size={mug} label={face.name} mood={stamp === 'alibi' || !named ? 'calm' : 'nervous'} victim={!named} />
            <b>{splitName(face.name)[0]}</b>
          </div>
          <div className="gx-stamp" style={{ ['--at' as string]: `${TWIST_AT.stamp}ms`, fontSize: Math.min(tall ? mug * 0.25 : 124, (tall ? 950 : 1180) / Math.max(7, T.stamps[stamp].length * 0.92)) }}>
            <span>{T.stamps[stamp]}</span>
          </div>
        </div>
      </div>
      <div className={`gx-band ${size}`} style={{ ['--at' as string]: `${TWIST_AT.text}ms` }}>
        <p className="gx-text">{text}</p>
        <p className="gx-by">
          {tw.call ? (
            callLine(c, tw.call, T)
          ) : (
            <>
              <RoleIcon role={tw.task.role} /> {f(s.play.foundBy, { name: by ?? '?', role: s.roles[tw.task.role] })}
            </>
          )}
        </p>
        {foot}
      </div>
      <div className="gx-grain" />
      <div className="gx-flash" />
    </div>
  );
}
