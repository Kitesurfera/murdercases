// Fase 76: a quien se acusó sin serlo. Su ficha con el sello «En libertad» y la prueba que le exculpa (o quién la tiene).
import type { Case, RoomState } from '../game/types';
import { clueHeadline } from '../game/headline';
import { alibiOf } from '../game/report';
import { useT } from '../i18n';
import { WRONG } from '../i18n/wrongx';
import { Mugshot } from './Portrait';

/** La prueba, contada: título y detalle (`full`: la pista entera; si no, su titular). */
export function useAlibi(c: Case, state: RoomState, suspect: string, full = false): { k: 'board' | 'kept' | 'missing'; title: string; text: string } | null {
  const { s, f, lang } = useT();
  const T = WRONG[lang];
  const a = alibiOf(c, state, suspect);
  if (!a) return null;
  if (a.k === 'board') return { k: a.k, title: T.board, text: full ? c.clues[a.clue].text : clueHeadline(c.clues[a.clue]) };
  if (a.k === 'kept') return { k: a.k, title: T.kept, text: f(T.keptBy, { name: state.players.find((p) => p.id === a.by)?.name ?? '?' }) };
  return { k: a.k, title: T.missing, text: a.role ? f(T.missingBy, { role: s.roles[a.role] }) : '' };
}

export function Freed({ c, state, suspect }: { c: Case; state: RoomState; suspect: string }) {
  const { lang } = useT();
  const T = WRONG[lang];
  const x = c.suspects.find((p) => p.id === suspect);
  const a = useAlibi(c, state, suspect, true);
  if (!x) return null;
  return (
    <section className="freed" data-freed={x.id} data-alibi={a?.k ?? 'none'}>
      <div className="freed-mug">
        <Mugshot person={x} label={x.name} size={96} mood="calm" />
        <b className="freed-stamp">{T.free}</b>
      </div>
      <div>
        <h3>{x.name}</h3>
        <p>{T.left}</p>
        {a && (
          <p className="freed-proof">
            <b>{a.title}</b>
            {a.text && <span>{a.text}</span>}
          </p>
        )}
      </div>
    </section>
  );
}
