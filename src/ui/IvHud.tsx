// Lo que se ve por encima de la sala de interrogatorios (IvRoom): rótulos, medidor de nervios y la prueba en la mesa.
import { useEffect, useState } from 'react';
import { era } from '../ar/era';
import { useT } from '../i18n';
import { DESK } from '../i18n/desk';

/** Fecha y hora sobreimpresas en la imagen de la cámara de la sala, al segundo. */
function CamClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const p = (v: number) => String(v).padStart(2, '0');
  return (
    <span className="iv-cam-clock" aria-hidden>
      {p(now.getDate())}/{p(now.getMonth() + 1)} {p(now.getHours())}:{p(now.getMinutes())}:{p(now.getSeconds())}
    </span>
  );
}

/** Los rótulos de la sala: la grabación (si ya las había), quién declara y el medidor de nervios. */
export function IvHud({ caseId, name, nerves }: { caseId: string; name: string; nerves?: number }) {
  const { s } = useT();
  return (
    <>
      {era(caseId) !== 'old' && (
        <span className="ivr-rec" aria-hidden>
          <i className="rec-dot" /> REC <CamClock />
        </span>
      )}
      <div className="ivr-who">
        <b>{name}</b>
        {nerves !== undefined && (
          <div className="ivr-nerves">
            <span>{s.play.nerves}</span>
            <div className="nerves-bar">
              <i style={{ width: `${nerves}%`, background: nerves >= 75 ? 'var(--red)' : nerves >= 45 ? 'var(--tape)' : 'var(--green)' }} />
            </div>
          </div>
        )}
      </div>
    </>
  );
}

/** La prueba, de golpe encima de la mesa. */
export function IvCard({ text }: { text: string }) {
  const { lang } = useT();
  return (
    <div className="ivr-card">
      <p>📌 {text}</p>
      <b>{DESK[lang].caught}</b>
    </div>
  );
}
