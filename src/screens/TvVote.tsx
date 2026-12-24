// Votación en la tele (Tele 3). Secreta: mientras está abierta, los sospechosos y un sobre por jugador
// (sellado cuando ha votado, sin decir a quién); al abrir los sobres, los votos van cayendo uno a uno bajo
// cada sospechoso y el narrador dice a quién señala el equipo. En equipo: cada voto cae en directo bajo su
// sospechoso según llega, y al terminar el narrador da el resultado.
import { useEffect, useRef } from 'react';
import { isTeamVote, voteTally, votedCount, voters } from '../game/vote';
import type { Case, RoomState, Vote } from '../game/types';
import { useT } from '../i18n';
import { NARRATOR } from '../lib/narration';
import { feedback } from '../ui/Kit';
import { speak, VOICE_STYLE } from '../lib/voice';
import { PLAYER_COLORS } from '../ui/Art';
import { AvatarChip } from '../ui/AvatarChip';
import { Mugshot } from '../ui/Portrait';

/** Cadencia de la revelación: un voto cada 0,7 s y luego el resultado. */
const STEP = 0.7;

export function TvVote({ c, state, v, now, voice }: { c: Case; state: RoomState; v: Vote; now: () => number; voice: boolean }) {
  const { s, f, lang } = useT();
  const revealed = !!v.revealedAt;
  const team = isTeamVote(v);
  const shown = revealed || team;
  const { rows, leaders } = voteTally(c.suspects, v);
  const total = Math.max(voters(state, now()).length, votedCount(v));
  // Orden en que caen los votos al abrir los sobres: por jugador, en el orden de la sala. En equipo ya
  // estaban a la vista: cada uno cayó al llegar.
  const order = state.players.filter((p) => v.ballots[p.id] !== undefined).map((p) => p.id);
  const delay = (id: string) => (team ? 0 : order.indexOf(id) * STEP);
  const resultAt = team ? 0.6 : order.length * STEP + 0.6;

  // Al abrirse los sobres (si ha sido ahora), sello y narrador.
  const said = useRef(false);
  useEffect(() => {
    if (!revealed || said.current || now() - v.revealedAt! > 15_000) return;
    said.current = true;
    const t = setTimeout(() => {
      feedback('stamp');
      const one = team ? s.vote.teamSpeech : s.vote.speech;
      if (voice) speak(leaders.length === 1 ? f(one, { name: leaders[0].name }) : team ? s.vote.teamSpeechTie : s.vote.speechTie, lang, NARRATOR, { ...VOICE_STYLE.verdict, interrupt: true });
    }, resultAt * 1000);
    return () => clearTimeout(t);
  }, [revealed]);

  return (
    <section
      className={`tv-vote ${revealed ? 'revealed' : 'open'} ${team ? 'team' : ''}`}
      data-tv-vote={revealed ? 'revealed' : 'open'}
      data-mode={team ? 'team' : 'secret'}
      aria-label={team ? s.vote.teamTitle : s.vote.title}
    >
      <header className="tv-vote-head">
        <span className="tv-cast-badge">{team ? `👥 ${s.vote.teamTitle}` : `🗳️ ${s.vote.title}`}</span>
        <h2>{f(s.vote.question, { victim: c.victim.name })}</h2>
        {!revealed && (
          <span className="tv-vote-count" data-count={votedCount(v)}>
            {votedCount(v)}/{total}
          </span>
        )}
      </header>
      <div className="tv-vote-suspects" style={{ ['--n' as any]: c.suspects.length }}>
        {rows.map((r) => {
          const lead = shown && leaders.includes(r.suspect);
          return (
            <div key={r.suspect.id} className={`tv-vote-col ${lead ? 'lead' : ''}`} data-suspect={r.suspect.id} data-votes={shown ? r.voters.length : undefined}>
              <Mugshot person={r.suspect} size={c.suspects.length > 4 ? 170 : 210} marked={state.marks[r.suspect.id]} />
              <b className="tv-vote-name">{r.suspect.name}</b>
              <div className="tv-vote-chips">
                {shown &&
                  r.voters.map((id) => {
                    const p = state.players.find((x) => x.id === id);
                    return (
                      <span key={id} className="tv-vote-chip" style={{ ['--pc' as any]: PLAYER_COLORS[p?.color ?? 0], animationDelay: `${delay(id)}s` }}>
                        {team ? '☝️' : '✉️'} {p?.name ?? '?'}
                      </span>
                    );
                  })}
              </div>
              {shown && (
                <span className="tv-vote-n" style={{ animationDelay: `${team ? 0 : resultAt - 0.3}s` }}>
                  {r.voters.length === 1 ? s.vote.one : f(s.vote.many, { n: r.voters.length })}
                </span>
              )}
            </div>
          );
        })}
      </div>
      {revealed ? (
        <p className="tv-vote-result" data-result style={{ animationDelay: `${resultAt}s` }}>
          {leaders.length === 1 ? f(s.vote.result, { name: leaders[0].name }) : leaders.length ? f(s.vote.tie, { names: leaders.map((x) => x.name).join(' · ') }) : s.vote.none}
        </p>
      ) : (
        <footer className="tv-vote-envelopes">
          <ul>
            {state.players.map((p) => {
              const sealed = v.ballots[p.id] !== undefined;
              const pick = team && sealed ? c.suspects.find((x) => x.id === v.ballots[p.id])?.name : undefined;
              return (
                <li key={p.id} className={sealed ? 'sealed' : ''} data-sealed={sealed ? 'yes' : 'no'} style={{ ['--pc' as any]: PLAYER_COLORS[p.color] }}>
                  <AvatarChip p={p} />
                  <span className="env" aria-hidden>
                    {sealed ? (team ? '☝️' : '✉️') : '…'}
                  </span>
                  <b>{p.name}</b>
                  <span className="muted">{pick ?? (sealed ? s.vote.sealed : s.vote.pending)}</span>
                </li>
              );
            })}
          </ul>
          <p className="muted">{team ? s.vote.teamTvHint : s.vote.tvHint}</p>
        </footer>
      )}
    </section>
  );
}
