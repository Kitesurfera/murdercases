import type { Block, Doc } from '../game/types';

function BlockView({ b }: { b: Block }) {
  switch (b.t) {
    case 'p':
      return <p>{b.text}</p>;
    case 'h':
      return <h4>{b.text}</h4>;
    case 'note':
      return <p className="doc-note">{b.text}</p>;
    case 'tip':
      return <p className="doc-tip">💡 {b.text}</p>;
    case 'list':
      return (
        <ul>
          {b.items.map((it, i) => (
            <li key={i}>{it}</li>
          ))}
        </ul>
      );
    case 'kv':
      return (
        <dl className="doc-kv">
          {b.rows.map(([k, v], i) => (
            <div key={i}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      );
    case 'table':
      return (
        <div className="doc-table-wrap">
          <table className="doc-table">
            <thead>
              <tr>
                {b.head.map((h, i) => (
                  <th key={i}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => (
                    <td key={j}>{c}</td>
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
            <div key={i}>
              <span className="t">{r.time}</span> <span>{r.text}</span>
            </div>
          ))}
        </div>
      );
    case 'chat':
      return (
        <div className="doc-chat">
          {b.msgs.map((m, i) => (
            <div key={i} className={`bubble ${m.out ? 'out' : 'in'}`}>
              <div className="from">
                {m.from} · {m.time}
              </div>
              <div>{m.text}</div>
            </div>
          ))}
        </div>
      );
  }
}

export function DocView({ doc }: { doc: Doc }) {
  return (
    <article className={`doc doc-${doc.style}`}>
      {doc.style === 'phone' && <div className="phone-notch" aria-hidden />}
      <header className="doc-title">{doc.title}</header>
      {doc.blocks.map((b, i) => (
        <BlockView key={i} b={b} />
      ))}
    </article>
  );
}
