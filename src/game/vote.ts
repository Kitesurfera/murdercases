// Votación antes de acusar (Tele 3), sin React para poder probarla: quién puede votar, el recuento y lo que
// el servidor deja ver de los votos antes de revelarlos (en la secreta; en la de equipo se ve todo en directo).
import type { Person, RoomState, Vote } from './types.js';

/** Vota quien está en la sala y ha dado señales hace poco (un móvil apagado no bloquea la votación). */
export const VOTER_STALE_MS = 90_000;
/** Tras revelarla, la tele enseña el resultado un minuto; en los móviles sigue hasta que se cierre. */
export const VOTE_SHOW_MS = 60_000;

export const voters = (s: RoomState, now: number) => s.players.filter((p) => now - p.seenAt < VOTER_STALE_MS || (s.vote && s.vote.ballots[p.id] !== undefined));

export const votedCount = (v: Vote) => Object.keys(v.ballots).length;

/** ¿Han votado todos los que pueden votar? Entonces se revela sola. */
export const allVoted = (s: RoomState, v: Vote, now: number) => {
  const who = voters(s, now);
  return who.length > 0 && who.every((p) => v.ballots[p.id] !== undefined);
};

export interface TallyRow {
  suspect: Person;
  voters: string[];
}

/** Recuento de una votación revelada: un renglón por sospechoso (en el orden del caso) con quién le votó. */
export function voteTally(suspects: Person[], v: Vote): { rows: TallyRow[]; leaders: Person[]; top: number } {
  const rows = suspects.map((suspect) => ({ suspect, voters: Object.keys(v.ballots).filter((p) => v.ballots[p] === suspect.id) }));
  const top = Math.max(0, ...rows.map((r) => r.voters.length));
  const leaders = top > 0 ? rows.filter((r) => r.voters.length === top).map((r) => r.suspect) : [];
  return { rows, leaders, top };
}

/** ¿Votación en equipo (votos a la vista en directo)? Si no, es secreta. */
export const isTeamVote = (v: Vote | undefined) => v?.mode === 'team';

/** Lo que ve cada móvil: en la secreta, antes de revelar, los votos ajenos solo dicen «ha votado». */
export function redactVote(s: RoomState, viewer?: string): RoomState {
  const v = s.vote;
  if (!v || v.revealedAt || isTeamVote(v)) return s;
  const ballots: Record<string, string> = {};
  for (const [p, sus] of Object.entries(v.ballots)) ballots[p] = p === viewer ? sus : '';
  return { ...s, vote: { ...v, ballots } };
}

/** La tele enseña la votación mientras está abierta y un minuto después de revelarla. */
export const voteOnTv = (s: RoomState, now: number) => !!s.vote && s.phase === 'playing' && (!s.vote.revealedAt || now - s.vote.revealedAt < VOTE_SHOW_MS);
