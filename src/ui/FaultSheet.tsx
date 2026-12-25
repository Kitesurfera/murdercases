import { useState } from 'react';
import { FAULT_KINDS, FAULT_TEXT_MAX, type FaultWhere } from '../game/fault';
import { FAULT } from '../i18n/fault';
import { useLang } from '../i18n';
import { buildFault, sendFault } from '../lib/faults';
import { Sheet, toast } from './Kit';

const ICON = { stuck: '🧊', read: '🔍', text: '✏️', sound: '🔇', lost: '❓', other: '💬' } as const;

export default function FaultSheet({ onClose }: { onClose: () => void }) {
  const t = FAULT[useLang()];
  const [kind, setKind] = useState<(typeof FAULT_KINDS)[number] | null>(null);
  const [where, setWhere] = useState<FaultWhere>('phone');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const inRoom = /^\/(room|join)\//.test(location.pathname);
  const send = async () => {
    setBusy(true);
    const code = await sendFault(buildFault(kind!, where, text));
    toast(code ? `${t.thanks} (${t.code} ${code.split('-')[0]})` : t.later, 'good');
    onClose();
  };
  return (
    <div className="fault-layer">
      <Sheet open onClose={onClose} title={<>⚑ {t.title}</>}>
        <h3 className="fault-q">{t.what}</h3>
        <div className="fault-kinds">
          {FAULT_KINDS.map((k) => (
            <button key={k} data-fault={k} className={kind === k ? 'active' : ''} aria-pressed={kind === k} onClick={() => setKind(k)}>
              <span aria-hidden>{ICON[k]}</span> {t.kinds[k]}
            </button>
          ))}
        </div>
        {inRoom && (
          <>
            <h3 className="fault-q">{t.where}</h3>
            <div className="seg">
              {(['phone', 'tv'] as const).map((w) => (
                <button key={w} className={where === w ? 'active' : ''} aria-pressed={where === w} onClick={() => setWhere(w)}>
                  {w === 'tv' ? '📺' : '📱'} {t[w]}
                </button>
              ))}
            </div>
          </>
        )}
        <textarea className="fault-text" rows={2} maxLength={FAULT_TEXT_MAX} value={text} onChange={(e) => setText(e.target.value)} placeholder={t.more} aria-label={t.more} />
        <p className="muted small">{t.sent}</p>
        <button className="btn btn-primary btn-block btn-big" data-act="fault-send" disabled={!kind || busy} onClick={send}>
          {t.send}
        </button>
      </Sheet>
    </div>
  );
}
