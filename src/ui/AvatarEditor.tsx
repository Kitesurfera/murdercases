// El editor del avatar (fase 51): la cara del jugador en grande, viva, y todos sus rasgos en miniaturas dibujadas con
// el mismo retrato que los personajes. Se guarda solo a cada toque (en la cuenta y, si hay sala abierta, en la sala).
import { memo, useDeferredValue, useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react';
import { AVATAR_TRAITS, decodeAvatar, encodeAvatar, randomAvatar, type Avatar, type AvatarTrait } from '../game/avatar';
import { avatarOf, lookOf, lookPerson } from '../game/dossier';
import { AVATAR_TABS, avatarText, type AvatarTab } from '../i18n/avatar';
import { useT } from '../i18n';
import { local, useLocal } from '../lib/storage';
import { CLOTH_COLOURS, HAIR_COLOURS, IRIS, LIP_COLOURS, faceOfAvatar, skinColour } from './face';
import { Sheet, feedback } from './Kit';
import { Mugshot, Portrait } from './Portrait';
import { ownColour } from './Wear';

const TRAITS: Record<AvatarTab, AvatarTrait[]> = {
  face: ['skin', 'body', 'shape', 'age', 'build'],
  eyes: ['iris', 'eyes', 'brow', 'browW'],
  mouth: ['lips', 'mouth', 'nose'],
  hair: ['hairC', 'hair'],
  beard: ['hairC', 'beard'],
  extras: ['glasses', 'jewel', 'mark'],
  clothes: ['wearC', 'wear'],
  hat: ['hatC', 'hat'],
  photo: ['pose', 'bg'],
};

/** La cara que ilustra cada pestaña se recorta del propio avatar; el encuadre de las miniaturas de cada rasgo, también. */
const CROP: Partial<Record<AvatarTrait, [box: string, w: number, h: number]>> = {
  body: ['8 6 84 92', 84, 92],
  build: ['0 34 100 76', 100, 76],
  shape: ['18 14 64 66', 64, 66],
  age: ['22 18 56 58', 56, 58],
  eyes: ['28 32 44 22', 44, 22],
  brow: ['28 28 44 22', 44, 22],
  browW: ['28 28 44 22', 44, 22],
  nose: ['36 38 28 24', 28, 24],
  mouth: ['34 50 32 20', 32, 20],
  hair: ['12 2 76 88', 76, 88],
  beard: ['24 36 52 48', 52, 48],
  glasses: ['24 30 52 26', 52, 26],
  jewel: ['22 34 56 34', 56, 34],
  mark: ['24 26 52 48', 52, 48],
  wear: ['4 58 92 52', 92, 52],
  hat: ['10 0 80 68', 80, 68],
  bg: ['0 0 100 110', 100, 110],
  pose: ['20 16 60 60', 60, 60],
};

/** Lo que se quita en la miniatura para que se vea el rasgo (las gafas tapan los ojos; el sombrero, el peinado). */
function clear(a: Avatar, k: AvatarTrait): Avatar {
  const b = { ...a };
  if (k === 'eyes' || k === 'brow' || k === 'browW' || k === 'mark') b.glasses = 'none';
  if (k === 'hair' || k === 'shape') b.hat = 'none';
  if (k === 'mouth' || k === 'brow' || k === 'eyes' || k === 'beard') b.pose = 'calm';
  if (k === 'mouth' && (a.beard === 'beard' || a.beard === 'longbeard')) b.beard = 'none';
  if (k !== 'bg' && k !== 'body') b.bg = 'plain';
  return b;
}

const Thumb = memo(function Thumb({ code, k }: { code: string; k: AvatarTrait }) {
  const uid = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const [box, w, h] = CROP[k]!;
  return (
    <svg viewBox={box} style={{ aspectRatio: `${w} / ${h}` }} aria-hidden>
      <Portrait f={faceOfAvatar(code)} uid={uid} kind="avatar" plain />
    </svg>
  );
});

/** Muestra de color: un mechón, un ojo, la piel, el pintalabios o la tela. */
function Swatch({ k, v }: { k: AvatarTrait; v: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const id = `${uid}s`;
  if (k === 'hairC') {
    const [base, dark, light] = HAIR_COLOURS[v as Avatar['hairC']];
    return (
      <svg viewBox="0 0 40 40" aria-hidden>
        <defs>
          <linearGradient id={id} x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor={light} />
            <stop offset="0.45" stopColor={base} />
            <stop offset="1" stopColor={dark} />
          </linearGradient>
        </defs>
        <rect width="40" height="40" fill={`url(#${id})`} />
        <path d="M6 -2 C2 14 14 22 8 44 M14 -2 C10 14 22 22 16 44 M30 -2 C26 14 38 22 32 44" stroke={dark} strokeWidth="1.4" fill="none" opacity="0.6" />
        <path d="M10 -2 C6 14 18 22 12 44 M22 -2 C18 14 30 22 24 44" stroke={light} strokeWidth="1.6" fill="none" opacity="0.75" />
      </svg>
    );
  }
  if (k === 'iris') {
    const [base, light] = IRIS[v as Avatar['iris']];
    return (
      <svg viewBox="0 0 40 40" aria-hidden>
        <defs>
          <radialGradient id={id} cy="0.62">
            <stop offset="0" stopColor={light} />
            <stop offset="0.7" stopColor={base} />
            <stop offset="1" stopColor="#0a0808" />
          </radialGradient>
        </defs>
        <rect width="40" height="40" fill="#e9e2d6" />
        <circle cx="20" cy="20" r="15.5" fill={`url(#${id})`} />
        <path d={Array.from({ length: 18 }, (_, i) => `M${20 + Math.cos(i * 0.349) * 7} ${20 + Math.sin(i * 0.349) * 7}L${20 + Math.cos(i * 0.349) * 13} ${20 + Math.sin(i * 0.349) * 13}`).join('')} stroke={light} strokeWidth="0.9" opacity="0.55" />
        <circle cx="20" cy="20" r="6.4" fill="#0b0909" />
        <circle cx="15" cy="14" r="3" fill="#fff" />
      </svg>
    );
  }
  if (k === 'lips') {
    const none = v === 'none';
    const c = none ? '#8d6a5f' : LIP_COLOURS[v as Exclude<Avatar['lips'], 'none'>];
    return (
      <svg viewBox="0 0 40 40" aria-hidden>
        <rect width="40" height="40" fill="#d9ab8d" />
        <path d="M6 20 C11 14 16 12 20 15.4 C24 12 29 14 34 20 C28 28 12 28 6 20 Z" fill={none ? '#c98f7c' : c} />
        <path d="M6 20 C12 21.6 17 19 20 20.4 C23 19 28 21.6 34 20" stroke="#2a0f0f" strokeWidth="1.1" fill="none" opacity="0.6" />
        {!none && <path d="M15 24.4 Q20 26 25 24.4" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" fill="none" opacity="0.5" />}
        {none && <path d="M8 33 L32 7" stroke="#7a1f28" strokeWidth="2" opacity="0.75" />}
      </svg>
    );
  }
  const c = k === 'skin' ? skinColour(v as Avatar['skin']) : CLOTH_COLOURS[v as Avatar['wearC']];
  return (
    <svg viewBox="0 0 40 40" aria-hidden>
      <defs>
        <radialGradient id={id} cx="0.32" cy="0.28" r="0.95">
          <stop offset="0" stopColor="#fff" stopOpacity="0.3" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.3" />
        </radialGradient>
      </defs>
      <rect width="40" height="40" fill={c} />
      {k !== 'skin' && <path d={Array.from({ length: 12 }, (_, i) => `M${i * 4 - 2} 0 l-4 40`).join('')} stroke="#000" strokeWidth="0.7" opacity="0.12" />}
      <rect width="40" height="40" fill={`url(#${id})`} />
    </svg>
  );
}

const COLOURS: AvatarTrait[] = ['skin', 'iris', 'lips', 'hairC', 'wearC', 'hatC'];

/** Iconos de las pestañas, a trazo. */
const ICON: Record<AvatarTab, string> = {
  face: 'M12 3a7 7 0 0 1 7 7c0 5-3.4 11-7 11S5 15 5 10a7 7 0 0 1 7-7Z M9 10h.01 M15 10h.01 M9.5 15.4q2.5 1.8 5 0',
  eyes: 'M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  mouth: 'M3 12c3-4 6-5 9-2.6C15 7 18 8 21 12c-4 6-14 6-18 0Z M3 12c4 1.4 6 0 9 .4 3-.4 5 1 9-.4',
  hair: 'M5 21c-2-6-2-18 7-18s9 12 7 18 M9 9c3 1 7 0 8-2 M5.6 14C8 12 9 10 9 7',
  beard: 'M4 9c0 8 3 12 8 12s8-4 8-12 M6 12c2 .6 3.6-.6 6-.6s4 1.2 6 .6 M9.5 15h5',
  extras: 'M2 11h2 M20 11h2 M4 11a4 4 0 1 0 8 0 4 4 0 1 0-8 0Z M12 11a4 4 0 1 0 8 0 4 4 0 1 0-8 0Z',
  clothes: 'M8 3 3 6l1.6 5L7 10v11h10V10l2.4 1L21 6l-5-3c-1 2-2.4 3-4 3S9 5 8 3Z',
  hat: 'M2 16c4 3 16 3 20 0 M6 16.8 7.4 7c1.6-2 3-1 4.6 0 1.6-1 3-2 4.6 0L18 16.8 M6.6 13q5.4 2 10.8 0',
  photo: 'M3 4h18v16H3Z M12 8a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z M6.5 20c.6-3.4 2.6-5 5.5-5s4.9 1.6 5.5 5',
};

export default function AvatarEditor({ onClose, onSave }: { onClose: () => void; onSave?: (code: string) => void }) {
  const { lang } = useT();
  const t = avatarText(lang);
  const { profile } = useLocal();
  const look = lookOf(profile.look, profile.playerId);
  const code = avatarOf(look);
  const a = useMemo(() => decodeAvatar(code), [code]);
  const shown = useDeferredValue(code);
  const [tab, setTab] = useState<AvatarTab>('face');
  const [past, setPast] = useState<string[]>([]);
  const first = useRef(code);
  const body = useRef<HTMLDivElement>(null);
  const last = useRef(code);
  last.current = code;
  const saved = useRef(code);

  const put = (next: string, undo = false) => {
    if (next === code) return;
    if (!undo) setPast((p) => [...p.slice(-39), code]);
    const d = decodeAvatar(next);
    local.setProfile({ look: { ...look, g: d.body, av: next } });
    feedback('tap', 8);
  };
  const set = (p: Partial<Avatar>) => put(encodeAvatar({ ...a, ...p }));
  // A la sala, si la hay, al cerrar: un solo aviso con el resultado.
  const save = useRef(onSave);
  save.current = onSave;
  const close = () => {
    if (saved.current !== last.current) save.current?.(last.current);
    saved.current = last.current;
    onClose();
  };
  useEffect(() => void body.current?.closest('.sheet-body')?.scrollTo({ top: 0 }), [tab]);

  const b = useMemo(() => decodeAvatar(shown), [shown]);
  const hide = (k: AvatarTrait) => (k === 'wearC' && ownColour(a.wear, a.body === 'f')) || (k === 'hatC' && a.hat === 'none');

  return (
    <Sheet open wide onClose={close} title={t.title}>
      <div className="av-edit" data-avatar={code} ref={body}>
        <div className="av-top">
          <div className="av-stage">
            <div className="av-photo" key={past.length}>
              <Mugshot person={lookPerson({ ...look, av: code }, '')} label={t.preview} size={300} live={{ nerves: 0 }} />
            </div>
            <div className="av-tools">
              <button className="btn btn-ghost" data-act="av-random" onClick={() => put(encodeAvatar(randomAvatar(Math.random, { body: a.body })))}>
                🎲 {t.random}
              </button>
              <button
                className="btn btn-ghost"
                data-act="av-undo"
                disabled={!past.length}
                onClick={() => {
                  put(past[past.length - 1], true);
                  setPast((p) => p.slice(0, -1));
                }}
              >
                ↶ {t.undo}
              </button>
              <button className="btn btn-ghost" data-act="av-reset" disabled={code === first.current} onClick={() => put(first.current)}>
                {t.reset}
              </button>
              <button className="btn btn-primary av-done" data-act="av-done" onClick={close}>
                ✓ {t.done}
              </button>
            </div>
          </div>
          <div className="av-tabs" role="tablist" aria-label={t.title}>
            {AVATAR_TABS.map((x) => (
              <button
                key={x}
                role="tab"
                id={`av-tab-${x}`}
                aria-selected={tab === x}
                aria-controls="av-panel"
                data-av-tab={x}
                onClick={(e) => {
                  setTab(x);
                  e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
                }}
              >
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path d={ICON[x]} />
                </svg>
                <span>{t.tabs[x]}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="av-panel" id="av-panel" role="tabpanel" aria-labelledby={`av-tab-${tab}`}>
          {TRAITS[tab]
            .filter((k) => !hide(k))
            .map((k) => {
              const colour = COLOURS.includes(k);
              return (
                <section key={k} data-trait={k}>
                  <h3>
                    {t.traits[k]} <span>{t.name(k, a[k])}</span>
                  </h3>
                  <div className={colour ? 'av-swatches' : `av-grid av-${k}`} role="group" aria-label={t.traits[k]} style={colour ? undefined : ({ '--ar': CROP[k]![1] / CROP[k]![2] } as CSSProperties)}>
                    {(AVATAR_TRAITS[k] as readonly string[]).map((v) => (
                      <button key={v} aria-pressed={a[k] === v} aria-label={t.name(k, v)} title={t.name(k, v)} data-v={v} onClick={() => set({ [k]: v })}>
                        {colour ? <Swatch k={k} v={v} /> : <Thumb k={k} code={encodeAvatar({ ...clear(b, k), [k]: v } as Avatar)} />}
                      </button>
                    ))}
                  </div>
                </section>
              );
            })}
          <p className="muted small av-note">{t.saved}</p>
        </div>
      </div>
    </Sheet>
  );
}
