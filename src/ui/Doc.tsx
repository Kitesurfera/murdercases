import type { ReactNode } from 'react';
import { sentences } from '../game/keyline';
import type { Block, Doc } from '../game/types';

/** El rotulador (fase 60): cada frase, fila o mensaje se puede subrayar. */
export interface Marker {
  /** Cómo está un trozo: subrayado, borrándose (no era), tachado (ya se sabe que no es) o limpio. */
  state: (id: string) => 'hit' | 'miss' | 'out' | undefined;
  onMark: (id: string) => void;
  label: string;
  done: boolean;
}

/** Una frase subrayable, dentro de su párrafo. */
function Mark({ id, m, children }: { id: string; m: Marker; children: ReactNode }) {
  const st = m.state(id);
  const off = m.done || st === 'hit' || st === 'out';
  return (
    <span
      className={`mk ${st ?? ''}`}
      data-unit={id}
      role={off ? undefined : 'button'}
      tabIndex={off ? undefined : 0}
      onClick={() => !off && m.onMark(id)}
      onKeyDown={(e) => {
        if (off || (e.key !== 'Enter' && e.key !== ' ')) return;
        e.preventDefault();
        m.onMark(id);
      }}
    >
      {children}
    </span>
  );
}
/** El botón que cubre una fila entera (de una tabla, un registro o un chat) sin romper su estructura. */
function Hit({ id, m, text }: { id: string; m: Marker; text: string }) {
  const st = m.state(id);
  if (m.done || st === 'hit' || st === 'out') return null;
  return <button type="button" className="mk-hit" data-unit={id} aria-label={`${m.label}: ${text}`} onClick={() => m.onMark(id)} />;
}
const rowClass = (m: Marker | undefined, id: string) => (m ? `mk-row ${m.state(id) ?? ''}` : undefined);

function Text({ text, i, m }: { text: string; i: number; m?: Marker }) {
  if (!m) return <>{text}</>;
  return (
    <>
      {sentences(text).map((x, j) => (
        <span key={j}>
          <Mark id={`${i}.${j}`} m={m}>
            {x}
          </Mark>{' '}
        </span>
      ))}
    </>
  );
}

function BlockView({ b, i: n, m }: { b: Block; i: number; m?: Marker }) {
  switch (b.t) {
    case 'p':
      return (
        <p>
          <Text text={b.text} i={n} m={m} />
        </p>
      );
    case 'h':
      return <h4>{b.text}</h4>;
    case 'note':
      return (
        <p className="doc-note">
          <Text text={b.text} i={n} m={m} />
        </p>
      );
    case 'tip':
      return <p className="doc-tip">💡 {b.text}</p>;
    case 'list':
      return (
        <ul>
          {b.items.map((it, i) => (
            <li key={i} className={rowClass(m, `${n}.${i}`)}>
              <span className="mk-in">{it}</span>
              {m && <Hit id={`${n}.${i}`} m={m} text={it} />}
            </li>
          ))}
        </ul>
      );
    case 'kv':
      return (
        <dl className="doc-kv">
          {b.rows.map(([k, v], i) => (
            <div key={i} className={rowClass(m, `${n}.${i}`)}>
              <dt>{k}</dt>
              <dd>
                <span className="mk-in">{v}</span>
                {m && <Hit id={`${n}.${i}`} m={m} text={`${k}: ${v}`} />}
              </dd>
            </div>
          ))}
        </dl>
      );
    case 'table':
      return (
        <div className="doc-table-wrap">
          {/* Con muchas columnas, en un móvil cada fila pasa a ser una ficha (data-h: el nombre de la columna). */}
          <table className={`doc-table ${b.head.length > 4 ? 'many' : ''}`}>
            <thead>
              <tr>
                {b.head.map((h, i) => (
                  <th key={i}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r, i) => (
                <tr key={i} className={rowClass(m, `${n}.${i}`)}>
                  {r.map((c, j) => (
                    <td key={j} data-h={b.head[j]}>
                      <span className="mk-in">{c}</span>
                      {m && j === 0 && <Hit id={`${n}.${i}`} m={m} text={r.join(' · ')} />}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'log':
      return (
        <div className="doc-log">
          {b.rows.map((r, i) => (
            <div key={i} className={rowClass(m, `${n}.${i}`)}>
              <span className="t">{r.time}</span> <span className="mk-in">{r.text}</span>
              {m && <Hit id={`${n}.${i}`} m={m} text={`${r.time} ${r.text}`} />}
            </div>
          ))}
        </div>
      );
    case 'chat':
      return (
        <div className="doc-chat">
          {b.msgs.map((x, i) => (
            <div key={i} className={`bubble ${x.out ? 'out' : 'in'} ${rowClass(m, `${n}.${i}`) ?? ''}`}>
              <div className="from">
                {x.from} · {x.time}
              </div>
              <div>
                <span className="mk-in">{x.text}</span>
              </div>
              {m && <Hit id={`${n}.${i}`} m={m} text={`${x.from}: ${x.text}`} />}
            </div>
          ))}
        </div>
      );
  }
}

export function DocView({ doc, marker }: { doc: Doc; marker?: Marker }) {
  return (
    <article className={`doc doc-${doc.style} ${marker && !marker.done ? 'marking' : ''}`}>
      {doc.style === 'phone' && <div className="phone-notch" aria-hidden />}
      <header className="doc-title">{doc.title}</header>
      {doc.blocks.map((b, i) => (
        <BlockView key={i} b={b} i={i} m={marker} />
      ))}
    </article>
  );
}
