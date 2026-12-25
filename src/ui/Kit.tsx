import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useT } from '../i18n';
import { sfx, type Sfx, isIOS } from '../lib/sfx';
import { local } from '../lib/storage';

/** Algo que va en la cabecera de todas las hojas (a distancia: el walkie-talkie, para hablar desde cualquier tarea). */
export const SheetExtra = createContext<ReactNode>(null);

export function Sheet({ open, onClose, children, title, wide }: { open: boolean; onClose: () => void; children: ReactNode; title?: ReactNode; wide?: boolean }) {
  const extra = useContext(SheetExtra);
  const name = useId();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className={`sheet ${wide ? 'wide' : ''}`} role="dialog" aria-modal aria-labelledby={title ? name : undefined} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <div className="sheet-title" id={name}>{title}</div>
          {extra}
          <CloseButton onClick={onClose} />
        </div>
        <div className="sheet-body" tabIndex={0}>
          {children}
        </div>
      </div>
    </div>
  );
}

type ToastItem = { id: number; text: string; kind: 'info' | 'good' | 'bad' };
let toastId = 0;
const toastListeners = new Set<(t: ToastItem) => void>();

export function toast(text: string, kind: ToastItem['kind'] = 'info') {
  const t = { id: ++toastId, text, kind };
  toastListeners.forEach((l) => l(t));
}

export function Toasts() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => {
    const l = (t: ToastItem) => {
      // Un aviso igual, u otro fallo, sustituye al anterior: apilados tapaban la herramienta en los móviles pequeños.
      setItems((xs) => [...xs.filter((x) => x.text !== t.text && !(t.kind === 'bad' && x.kind === 'bad')).slice(-1), t]);
      setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== t.id)), 3200);
    };
    toastListeners.add(l);
    return () => {
      toastListeners.delete(l);
    };
  }, []);
  return (
    <div className="toasts" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`toast toast-${t.kind}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

function CloseButton({ onClick }: { onClick: () => void }) {
  const { s } = useT();
  return (
    <button className="icon-btn" onClick={onClick} aria-label={s.play.close} data-act="close">
      ✕
    </button>
  );
}

// ---------- Confirmación con la estética del juego (en vez de confirm() nativo) ----------

type Ask = { id: number; text: string; danger?: boolean; ok?: string; resolve: (v: boolean) => void };
let askId = 0;
const askListeners = new Set<(a: Ask) => void>();

export function askConfirm(text: string, opts: { danger?: boolean; ok?: string } = {}): Promise<boolean> {
  return new Promise((resolve) => {
    if (!askListeners.size) return resolve(window.confirm(text));
    const a = { id: ++askId, text, resolve, ...opts };
    askListeners.forEach((l) => l(a));
  });
}

function ConfirmHost() {
  const { s } = useT();
  const [ask, setAsk] = useState<Ask | null>(null);
  const okRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const l = (a: Ask) => setAsk(a);
    askListeners.add(l);
    return () => {
      askListeners.delete(l);
    };
  }, []);
  useEffect(() => {
    if (ask) okRef.current?.focus();
  }, [ask]);
  if (!ask) return null;
  const done = (v: boolean) => {
    ask.resolve(v);
    setAsk(null);
  };
  return (
    <div className="confirm-backdrop" onClick={() => done(false)}>
      <div className="confirm paper" role="alertdialog" aria-modal aria-label={ask.text} onClick={(e) => e.stopPropagation()}>
        <p>{ask.text}</p>
        <div className="row">
          <button className="btn btn-ghost confirm-cancel" data-act="confirm-cancel" onClick={() => done(false)}>
            {s.common.cancel}
          </button>
          <button ref={okRef} className={`btn ${ask.danger ? 'btn-danger' : 'btn-primary'}`} style={{ flex: 1 }} data-act="confirm-ok" onClick={() => done(true)}>
            {ask.ok ?? s.common.ok}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Avisos + confirmaciones: se monta una vez por pantalla. */
export function Overlays() {
  return (
    <>
      <Toasts />
      <ConfirmHost />
    </>
  );
}

/** Respuesta física y sonora: vibra donde se puede (Android) y suena (también en iPhone). */
export function feedback(kind: Sfx, pattern?: number | number[]) {
  sfx(kind);
  if (pattern !== undefined) buzz(pattern);
}

export function buzz(pattern: number | number[]) {
  if (!local.get().profile.vibrate) return;
  try {
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
      return;
    }
  } catch {
    /* sin vibración */
  }
  if (isIOS) haptic(Array.isArray(pattern) ? Math.min(3, Math.ceil(pattern.length / 2)) : 1);
}

/**
 * iPhone: Safari no tiene navigator.vibrate, pero un interruptor HTML (<input type=checkbox switch>, Safari 17.4+)
 * da un toque del motor háptico al cambiar. Se crea uno invisible, se pulsa y se quita. Funciona mejor dentro
 * de un gesto del jugador; en los iOS que ya no lo permiten, simplemente no hace nada.
 */
function haptic(times: number) {
  for (let i = 0; i < times; i++) {
    setTimeout(() => {
      try {
        const label = document.createElement('label');
        label.ariaHidden = 'true';
        label.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none';
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.setAttribute('switch', '');
        label.appendChild(input);
        document.body.appendChild(label);
        label.click();
        label.remove();
      } catch {
        /* nada */
      }
    }, i * 120);
  }
}

export function Loading({ label }: { label?: string }) {
  return (
    <div className="loading">
      <div className="loading-dot" />
      <span>{label ?? '…'}</span>
    </div>
  );
}
