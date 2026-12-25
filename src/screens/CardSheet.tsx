import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { buildCase } from '../game/caseBook';
import { caseReady, ensureCase, useCaseFiles } from '../lib/caseFiles';
import { DECOY_CARDS, caseCards } from '../game/cards';
import type { CaseRef } from '../game/types';
import { useT } from '../i18n';
import { navigate } from '../lib/router';
import { useLocal } from '../lib/storage';
import { Qr } from '../ui/Art';
import { Loading } from '../ui/Kit';

/** Dirección de la hoja de tarjetas de un caso (no depende de la sala: sirve para jugarlo otra vez). */
export function cardsUrl(ref: CaseRef): string {
  return `/cards?ref=${encodeURIComponent(JSON.stringify(ref))}`;
}

function readRef(search: string): CaseRef | null {
  try {
    const raw = new URLSearchParams(search).get('ref');
    const ref = raw ? (JSON.parse(raw) as CaseRef) : null;
    return ref && typeof ref.id === 'string' ? ref : null;
  } catch {
    return null;
  }
}

/** Código QR en negro sobre blanco, para que se lea bien impreso y en pantalla. */
function PrintQr({ value }: { value: string }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let alive = true;
    QRCode.toString(value, { type: 'svg', margin: 1, color: { dark: '#000000', light: '#ffffff' }, errorCorrectionLevel: 'M' })
      .then((x) => alive && setSvg(x))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [value]);
  return <div className="print-qr" dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** Hoja A4 con las tarjetas del caso, lista para imprimir (o para enseñarla en otra pantalla). */
export function CardSheet() {
  const { s, f } = useT();
  const { profile } = useLocal();
  const ref = useMemo(() => readRef(location.search), []);
  useCaseFiles();
  const ready = !ref || caseReady(ref, profile.lang);
  useEffect(() => {
    if (ref) ensureCase(ref, profile.lang).catch(() => {});
  }, [ref, profile.lang]);
  const c = ref && ready ? buildCase(ref, profile.lang) : undefined;
  const cards = useMemo(() => (c && ref ? caseCards(c, ref) : []), [c, ref]);
  const here = location.href;

  useEffect(() => {
    document.body.classList.add('printing-cards');
    return () => document.body.classList.remove('printing-cards');
  }, []);

  if (!ready) return <Loading />;
  if (!c || !ref)
    return (
      <div className="cards-page">
        <p className="notice">{s.errors.generic}</p>
        <button className="btn btn-ghost" onClick={() => navigate('/')}>
          {s.cards.back}
        </button>
      </div>
    );

  return (
    <div className="cards-page">
      <header className="cards-head no-print">
        <h1>
          🃏 {s.cards.sheetTitle} · {c.emoji} {c.title}
        </h1>
        <p>{f(s.cards.sheetIntro, { n: cards.length, d: DECOY_CARDS })}</p>
        <div className="cards-actions">
          <button className="btn btn-primary" data-act="print" onClick={() => window.print()}>
            🖨️ {s.cards.print}
          </button>
          <button className="btn btn-ghost" onClick={() => (history.length > 1 ? history.back() : navigate('/'))}>
            {s.cards.back}
          </button>
        </div>
        <div className="cards-elsewhere">
          <Qr value={here} size={96} />
          <p className="muted small">
            {s.cards.noPrinter}
            <br />
            <span>📱 {s.cards.openElsewhere}</span>
          </p>
        </div>
      </header>
      <div className="card-sheet">
        {cards.map((k) => (
          // Etiqueta de bolsa de pruebas (fase 36): precinto rojo, código, número y casillas de la cadena de custodia.
          <article key={k.n} className="print-card" data-card={k.n}>
            <div className="pc-strip" aria-hidden>
              {s.cards.bagStrip} · {s.cards.bagStrip}
            </div>
            <div className="pc-top">
              <span>MURDERCASE</span>
              <b>{f(s.cards.cardLabel, { n: k.n })}</b>
            </div>
            <PrintQr value={k.payload} />
            <div className="pc-n">{k.n}</div>
            <div className="pc-custody">
              <span>{s.cards.collectedBy}</span>
              <i />
              <span>{s.cards.timeLabel}</span>
              <i className="short" />
            </div>
            <div className="pc-foot">
              {s.cards.cardFoot}
              <br />
              <i>{c.title}</i>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
