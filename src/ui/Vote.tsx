// Votación en el móvil (Tele 3): el aviso con «Votar», la hoja para votar y el recuento. Secreta (lo normal):
// nadie ve los votos ajenos hasta abrir los sobres. En equipo (se elige en Ajustes): el recuento se ve en
// directo mientras se vota. Con tele, el resultado se ve allí en grande.
import { useEffect, useRef, useState } from 'react';
import { isTeamVote, voteTally, voters, votedCount } from '../game/vote';
import type { Case, RoomState, Vote } from '../game/types';
import { useT } from '../i18n';
import type { useRoom } from '../lib/api';
import { useLocal } from '../lib/storage';
import { PLAYER_COLORS } from './Art';
import { Sheet, feedback, toast } from './Kit';
import { Mugshot } from './Portrait';

type Act = ReturnType<typeof useRoom>['act'];

export function useVoteText(c: Case, v: Vote | undefined) {
  const { s, f } = useT();
  if (!v?.revealedAt) return '';
  const { leaders } = voteTally(c.suspects, v);
  if (!leaders.length) return s.vote.none;
  return leaders.length === 1 ? f(s.vote.result, { name: leaders[0].name }) : f(s.vote.tie, { names: leaders.map((x) => x.name).join(' · ') });
}

/** Aviso arriba en todos los móviles mientras hay una votación (abierta o con los sobres ya abiertos). */
export function VoteBanner({ c, state, act, now }: { c: Case; state: RoomState; act: Act; now: () => number }) {
  const { s, f } = useT();
  const { profile } = useLocal();
  const [open, setOpen] = useState(false);
  const v = state.vote;
  const result = useVoteText(c, v);
  // Al abrirse los sobres, un golpe de sello en cada móvil.
  const revealed = useRef(v?.revealedAt);
  useEffect(() => {
    if (v?.revealedAt && v.revealedAt !== revealed.current) feedback('stamp', [30, 40, 30]);
    revealed.current = v?.revealedAt;
  }, [v?.revealedAt]);
  if (!v || state.phase !== 'playing') return null;
  const mine = v.ballots[profile.playerId];
  const total = voters(state, now()).length;
  const team = isTeamVote(v);
  return (
    <>
      <div className={`vote-banner ${v.revealedAt ? 'revealed' : ''}`} data-vote={v.revealedAt ? 'revealed' : 'open'} data-mode={team ? 'team' : 'secret'} role="status">
        <span aria-hidden>{team ? '👥' : '🗳️'}</span>
        <span>{v.revealedAt ? <b>{result}</b> : f(team ? s.vote.teamBanner : s.vote.banner, { n: votedCount(v), m: Math.max(total, votedCount(v)) })}</span>
        <button className="btn btn-ghost btn-sm" data-act={v.revealedAt ? 'vote-result' : 'vote'} onClick={() => setOpen(true)}>
          {v.revealedAt ? s.vote.seeResult : mine ? s.vote.change : s.vote.vote}
        </button>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title={team ? `👥 ${s.vote.teamTitle}` : `🗳️ ${s.vote.title}`}>
        <VoteBody c={c} state={state} act={act} now={now} onDone={() => setOpen(false)} />
      </Sheet>
    </>
  );
}

function VoteBody({ c, state, act, now, onDone }: { c: Case; state: RoomState; act: Act; now: () => number; onDone: () => void }) {
  const { s, f } = useT();
  const { profile } = useLocal();
  const v = state.vote!;
  const mine = v.ballots[profile.playerId];
  const send = async (a: Parameters<Act>[0]) => {
    const r = await act(a);
    if (!r.ok) toast(s.errors[r.error ?? 'generic'] ?? s.errors.generic, 'bad');
    return r.ok;
  };
  if (v.revealedAt)
    return (
      <div className="vote-body">
        <VoteTally c={c} state={state} v={v} />
        <button className="btn btn-link" data-act="vote-close" onClick={async () => (await send({ type: 'vote', op: 'close' })) && onDone()}>
          ✕ {s.vote.close}
        </button>
      </div>
    );
  const total = voters(state, now()).length;
  const team = isTeamVote(v);
  const waiting = voters(state, now()).filter((p) => v.ballots[p.id] === undefined);
  return (
    <div className="vote-body" data-mode={team ? 'team' : 'secret'}>
      <p className="vote-q">{f(s.vote.question, { victim: c.victim.name })}</p>
      <p className="muted small">{team ? s.vote.teamPick : s.vote.pick}</p>
      <div className="pick-suspects vote-pick">
        {c.suspects.map((x) => (
          <button
            key={x.id}
            className={`suspect ${mine === x.id ? 'picked' : ''}`}
            data-ballot={x.id}
            aria-pressed={mine === x.id}
            onClick={async () => {
              if (await send({ type: 'vote', op: 'cast', suspectId: x.id })) feedback('stamp', [25]);
            }}
          >
            <Mugshot person={x} label={x.name} size={70} marked={state.marks[x.id]} />
            <b>{x.name}</b>
          </button>
        ))}
      </div>
      {mine && (
        <p className="good small" data-mine={mine}>
          {team ? '☝️' : '✉️'} {f(s.vote.yours, { name: c.suspects.find((x) => x.id === mine)?.name ?? '?' })} · {team ? s.vote.teamCanChange : s.vote.canChange}
        </p>
      )}
      {team ? (
        <>
          {votedCount(v) > 0 && <VoteTally c={c} state={state} v={v} live />}
          {waiting.length > 0 && (
            <p className="muted small" data-waiting={waiting.length}>
              ⏳ {f(s.vote.waiting, { names: waiting.map((p) => p.name).join(', ') })}
            </p>
          )}
        </>
      ) : (
        <ul className="vote-envelopes">
          {state.players.map((p) => (
            <li key={p.id} className={v.ballots[p.id] !== undefined ? 'sealed' : ''} style={{ ['--pc' as any]: PLAYER_COLORS[p.color] }}>
              <span aria-hidden>{v.ballots[p.id] !== undefined ? '✉️' : '…'}</span> {p.name}
              <span className="sr-only"> · {v.ballots[p.id] !== undefined ? s.vote.sealed : s.vote.pending}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="vote-actions">
        {votedCount(v) > 0 && votedCount(v) < total && (
          <button className="btn btn-ghost btn-sm" data-act="vote-reveal" onClick={() => send({ type: 'vote', op: 'reveal' })}>
            {team ? `🏁 ${s.vote.finish}` : `📨 ${s.vote.reveal}`}
          </button>
        )}
        <button className="btn btn-link" data-act="vote-close" onClick={async () => (await send({ type: 'vote', op: 'close' })) && onDone()}>
          ✕ {s.vote.close}
        </button>
      </div>
    </div>
  );
}

/** Recuento: cada sospechoso con quién le votó; los más votados, marcados. `live`: en equipo, mientras se vota. */
export function VoteTally({ c, state, v, live }: { c: Case; state: RoomState; v: Vote; live?: boolean }) {
  const { s, f } = useT();
  const { rows, leaders, top } = voteTally(c.suspects, v);
  const result = useVoteText(c, v);
  const now = leaders.length === 1 ? f(s.vote.leading, { name: leaders[0].name }) : leaders.length ? f(s.vote.tie, { names: leaders.map((x) => x.name).join(' · ') }) : '';
  return (
    <div className={`vote-tally ${live ? 'live' : ''}`} data-tally={live ? 'live' : 'final'}>
      <p className="vote-result">{live ? now : result}</p>
      <ul>
        {rows.map((r) => (
          <li key={r.suspect.id} className={leaders.includes(r.suspect) ? 'lead' : ''} data-votes={r.voters.length}>
            <Mugshot person={r.suspect} label={r.suspect.name} size={52} />
            <div className="vote-row">
              <b>{r.suspect.name}</b>
              <div className="vote-bar">
                <i style={{ width: `${top ? (r.voters.length / Math.max(top, 1)) * 100 : 0}%` }} />
              </div>
              <span className="vote-who">
                {r.voters.map((id) => {
                  const p = state.players.find((x) => x.id === id);
                  return (
                    <em key={id} style={{ ['--pc' as any]: PLAYER_COLORS[p?.color ?? 0] }}>
                      {p?.name ?? '?'}
                    </em>
                  );
                })}
              </span>
            </div>
            <span className="vote-n">{r.voters.length === 1 ? s.vote.one : f(s.vote.many, { n: r.voters.length })}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** En la pestaña Acusar: abrir la votación, o lo que señaló (con «Usar en la acusación» para el inspector). */
export function VotePanel({ c, state, act, isInspector, onUse }: { c: Case; state: RoomState; act: Act; isInspector: boolean; onUse: (id: string) => void }) {
  const { s, f } = useT();
  const { profile } = useLocal();
  const team = profile.voteMode === 'team';
  const v = state.vote;
  if (v && !v.revealedAt) return null; // El aviso de arriba ya lleva a votar.
  if (v?.revealedAt) {
    const { leaders } = voteTally(c.suspects, v);
    return (
      <div className="vote-panel" data-vote-panel="revealed">
        <p>
          🗳️ {leaders.length === 1 ? f(s.vote.teamSays, { name: leaders[0].name }) : leaders.length ? f(s.vote.tie, { names: leaders.map((x) => x.name).join(' · ') }) : s.vote.none}
        </p>
        {isInspector && leaders.length === 1 && (
          <button className="btn btn-ghost btn-sm" data-act="vote-use" onClick={() => onUse(leaders[0].id)}>
            ☝️ {s.vote.useIt}
          </button>
        )}
      </div>
    );
  }
  return (
    <div className="vote-panel" data-vote-panel="none" data-mode={team ? 'team' : 'secret'}>
      <p className="muted small">
        {team ? s.vote.teamIntro : s.vote.intro} <span className="vote-mode-hint">{s.vote.modeHint}</span>
      </p>
      <button
        className="btn btn-ghost btn-block"
        data-act="vote-open"
        onClick={async () => {
          const r = await act(team ? { type: 'vote', op: 'open', mode: 'team' } : { type: 'vote', op: 'open' });
          if (!r.ok) toast(s.errors[r.error ?? 'generic'] ?? s.errors.generic, 'bad');
        }}
      >
        {team ? `👥 ${s.vote.teamOpen}` : `🗳️ ${s.vote.open}`}
      </button>
    </div>
  );
}
