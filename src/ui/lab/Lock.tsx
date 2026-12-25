// Fase 63: cada código se marca en su aparato: el móvil bloqueado, la caja fuerte, el maletín o el ordenador. Y cuando
// se acierta, se abre: el móvil enseña su pantalla, la caja gira la manivela y abre la puerta.
import { useState } from 'react';
import type { CodeTask } from '../../game/types';
import { useT } from '../../i18n';
import { LAB } from '../../i18n/lab';
import { useDraft } from '../../lib/draft';
import { feedback } from '../Kit';

export type LockSkin = 'phone' | 'safe' | 'dial' | 'case' | 'pc';
/** El aparato sale del dibujo de la tarea; en los casos antiguos, la caja es de disco. */
export const lockSkin = (icon: string | undefined, old = false): LockSkin =>
  icon === '📱' || !icon ? 'phone' : icon === '💼' ? 'case' : icon === '💻' || icon === '🧪' || icon === '🖥️' ? 'pc' : old ? 'dial' : 'safe';

export function CodeLock({ task, solved, onSubmit, old }: { task: Pick<CodeTask, 'lock' | 'prompt' | 'answer'> & { icon?: string }; solved: boolean; onSubmit: (a: string) => Promise<boolean>; old?: boolean }) {
  const { s, lang } = useT();
  const L = LAB[lang];
  const skin = lockSkin(task.icon, old);
  const len = task.answer.length;
  const [value, setValue] = useDraft('code', solved ? task.answer : '', !solved);
  const [shake, setShake] = useState(false);
  const [busy, setBusy] = useState(false);
  const press = (d: string) => {
    if (solved) return;
    feedback('tap', 8);
    setValue((v) => (v.length < len ? v + d : v));
  };
  const submit = async () => {
    if (value.length !== len || busy) return;
    setBusy(true);
    const ok = await onSubmit(value);
    setBusy(false);
    if (!ok) {
      setShake(true);
      setTimeout(() => setShake(false), 500);
      setValue('');
    }
  };
  // El último número marcado: hacia ahí apunta el disco
  const turned = skin === 'dial' ? [...value].reduce((a, d, i) => a + (i % 2 ? -1 : 1) * (360 + Number(d) * 36), 0) : 0;
  return (
    <div className={`lock ${solved ? 'open' : ''}`} data-skin={skin}>
      {task.prompt && <p className="lock-prompt">{task.prompt}</p>}
      <div className="lock-device">
        {/* Lo que hay dentro: se ve al abrirse */}
        {solved && (
          <div className="lock-inside" aria-hidden>
            {skin === 'phone' ? (
              <>
                <b>{task.lock.split('·')[0].trim()}</b>
                <div>{['💬', '📷', '🗺️', '✉️', '🎵', '📅', '🏦', '📞'].map((x) => <i key={x}>{x}</i>)}</div>
              </>
            ) : (
              <span>{skin === 'pc' ? '🗂️' : skin === 'case' ? '📄' : '📁'}</span>
            )}
          </div>
        )}
        <div className="lock-front">
          <div className="lock-label">{task.lock}</div>
          {skin === 'phone' && <div className="lock-hint">🔒 {L.pin}</div>}
          <div className={`lock-screen ${shake ? 'shake' : ''}`}>
            {Array.from({ length: len }, (_, i) => (
              <span key={i} className={value[i] ? 'in' : ''}>
                {value[i] ?? '·'}
              </span>
            ))}
            <i className="led" />
          </div>
          {skin === 'dial' && (
            <svg viewBox="0 0 200 200" className="safe-dial" aria-hidden>
              <circle cx="100" cy="100" r="96" fill="#1c1a17" stroke="#8a7a58" strokeWidth="3" />
              <g className="disc" style={{ transform: `rotate(${-turned}deg)`, transformOrigin: '100px 100px' }}>
                <circle cx="100" cy="100" r="84" fill="#26231e" />
                {Array.from({ length: 50 }, (_, i) => (
                  <line key={i} x1="100" x2="100" y1="18" y2={i % 5 ? 25 : 31} stroke="#e8dcb8" strokeWidth={i % 5 ? 1 : 2.2} transform={`rotate(${i * 7.2} 100 100)`} />
                ))}
                {Array.from({ length: 10 }, (_, i) => (
                  <text key={i} x="100" y="46" transform={`rotate(${i * 36} 100 100)`}>
                    {i}
                  </text>
                ))}
                <circle cx="100" cy="100" r="40" fill="#b08a48" />
                {Array.from({ length: 24 }, (_, i) => (
                  <line key={i} x1="100" x2="100" y1="61" y2="69" stroke="#4d3a18" strokeWidth="3" transform={`rotate(${i * 15} 100 100)`} />
                ))}
                <circle cx="100" cy="100" r="26" fill="#d4b06a" />
              </g>
              <path d="M100 14 L93 1 L107 1 Z" fill="#e0303f" />
            </svg>
          )}
          {!solved && (
            <div className="keypad">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button key={d} onClick={() => press(d)}>
                  {d}
                </button>
              ))}
              <button className="k-clear" onClick={() => setValue('')} aria-label={s.play.clear}>
                ⌫
              </button>
              <button onClick={() => press('0')}>0</button>
              <button className="k-ok" disabled={value.length !== len || busy} onClick={submit} aria-label={s.play.check}>
                ✔
              </button>
            </div>
          )}
          {(skin === 'safe' || skin === 'dial') && (
            <svg viewBox="0 0 120 120" className="safe-wheel" aria-hidden>
              {[0, 60, 120].map((a) => (
                <g key={a} transform={`rotate(${a} 60 60)`}>
                  <rect x="56" y="6" width="8" height="108" rx="4" fill="#aeb4bb" />
                  <circle cx="60" cy="9" r="8" fill="#d7dce1" />
                  <circle cx="60" cy="111" r="8" fill="#8d949c" />
                </g>
              ))}
              <circle cx="60" cy="60" r="17" fill="#c9ced4" stroke="#5b626a" strokeWidth="3" />
            </svg>
          )}
        </div>
      </div>
    </div>
  );
}
