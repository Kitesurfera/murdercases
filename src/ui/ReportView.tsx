// El final de la partida en el móvil y en el archivo: a la vista, solo las dos o tres pistas clave (la reconstrucción
// va debajo). Plegado, el informe entero (fase 42): un premio para cada uno, los giros, dónde se equivocó el equipo
// (con la prueba que dejaba libre al acusado y el señuelo) y la investigación paso a paso.
import { useMemo, useState } from 'react';
import { buildReport, type Beat, type PlayerAward, type ReportInput } from '../game/report';
import { TWIST_TEXT, callLine } from '../game/twistText';
import { STAMP_OF, foundTwists, type FoundTwist } from '../game/twists';
import { TwistCard } from './TwistCard';
import type { Case } from '../game/types';
import { useT } from '../i18n';
import { THEORY } from '../i18n/theory';
import { Mugshot, PLAYER_COLORS, RoleIcon, Stamp } from './Art';

export const AWARD_ICON: Record<PlayerAward['id'], string> = {
  key: '🗝️',
  closer: '⚖️',
  first: '🔓',
  workhorse: '🛠️',
  toughest: '🧗',
  clean: '🎯',
  nohints: '🧠',
  weaver: '🧵',
  finisher: '🏁',
  role: '🎖️',
  team: '🤝',
};

/** Título y explicación de un premio, en el idioma de ahora. */
export function useAwardText(c: Case) {
  const { s, f } = useT();
  return (a: PlayerAward): [string, string] => {
    if (a.id === 'role' && a.role) return s.report.roleAward[a.role];
    if (a.id === 'role') return s.report.award.team;
    const [t, d] = s.report.award[a.id];
    const task = a.task ? (c.tasks.find((x) => x.id === a.task)?.title ?? '') : '';
    return [t, f(d, { n: a.n ?? 0, task })];
  };
}

const BEAT_ICON: Record<Beat['kind'], string> = { solve: '✔', mistake: '✘', hint: '💡', pin: '🧵', vote: '🗳️', theory: '🎬', accuse: '⚖️' };

/** Cada momento de la partida contado en una frase («Ana resuelve “La caja negra”»). */
function useBeatText(c: Case, input: Pick<ReportInput, 'players'>) {
  const { s, f, lang } = useT();
  const pname = (id?: string) => input.players.find((p) => p.id === id)?.name ?? '?';
  const sname = (id?: string) => c.suspects.find((x) => x.id === id)?.name ?? '?';
  return (b: Beat) => {
    const name = pname(b.by);
    const task = c.tasks.find((x) => x.id === b.task)?.title ?? '';
    switch (b.kind) {
      case 'solve':
        return f(s.report.solve, { name, task });
      case 'mistake':
        return f(s.report.mistake, { name, task });
      case 'hint':
        return f(s.report.hint, { name, task });
      case 'pin':
        return b.suspect ? f(s.report.pin, { name, suspect: sname(b.suspect) }) : f(s.report.unpin, { name });
      case 'vote':
        return s.report.vote;
      case 'theory':
        return f(THEORY[lang].proven, { name });
      case 'accuse':
        return f(b.ok ? s.report.accuseOk : s.report.accuseKo, { name, suspect: sname(b.suspect) });
    }
  };
}

const minute = (ms: number) => Math.max(0, Math.floor(ms / 60_000));

export function ReportView({ c, input }: { c: Case; input: ReportInput }) {
  const { s, f, lang } = useT();
  const r = useMemo(() => buildReport(c, input), [c, input]);
  // Los giros que vivió el equipo (fase 49), por capítulos; se pueden volver a ver.
  const T = TWIST_TEXT[lang];
  const twists = useMemo(() => foundTwists(c, input), [c, input]);
  const [again, setAgain] = useState<FoundTwist | null>(null);
  const awardText = useAwardText(c);
  const player = (id?: string) => input.players.find((p) => p.id === id);
  const pname = (id?: string) => player(id)?.name ?? '?';
  const pcolor = (id?: string) => {
    const p = player(id);
    return p ? PLAYER_COLORS[p.color % PLAYER_COLORS.length] : '#999';
  };
  const sname = (id?: string) => c.suspects.find((x) => x.id === id)?.name ?? '?';
  const clue = (id: string) => c.clues[id]?.text ?? '';
  const at = (t: number) => f(s.report.at, { t: minute(t) });
  const solved = !!input.result?.solved;

  const beatText = useBeatText(c, input);

  return (
    <section className="report" data-report={solved ? 'solved' : 'failed'}>
      <h3 className="report-title">🔑 {solved ? s.report.tvSolved : s.report.tvFailed}</h3>

      {r.top.length > 0 && (
        <ul className="rp-notes" data-top={r.top.length}>
          {r.top.map((k) => (
            <li key={k.clue} className={`rp-note ${k.by ? 'key' : 'miss'}`} data-clue={k.clue}>
              <p>{clue(k.clue)}</p>
              <span className="rp-note-by" style={{ ['--pc' as string]: pcolor(k.by) }}>
                {k.by ? f(s.report.foundBy, { name: pname(k.by), t: minute(k.t ?? 0) }) : s.report.unseen}
              </span>
            </li>
          ))}
        </ul>
      )}

      <details className="rp-more" data-more>
        <summary>📋 {s.report.title}</summary>
        <h4 className="report-sub">{s.report.awardsTitle}</h4>
        <ul className="rp-awards" data-awards={r.awards.length}>
          {r.awards.map((a) => {
            const [title, desc] = awardText(a);
            return (
              <li key={a.player} className="rp-award" data-award={a.id} style={{ ['--pc' as string]: pcolor(a.player) }}>
                <span className="rp-medal" aria-hidden>
                  {a.id === 'role' && a.role ? <RoleIcon role={a.role} /> : AWARD_ICON[a.id]}
                </span>
                <span className="rp-award-main">
                  <b className="rp-award-who">{pname(a.player)}</b>
                  <span className="rp-award-title">{title}</span>
                  <span className="rp-award-desc">{desc}</span>
                </span>
              </li>
            );
          })}
        </ul>

        {twists.length > 0 && (
          <>
            <h4 className="report-sub">⚡ {T.title}</h4>
            <ol className="rp-twists" data-twists={twists.length}>
              {twists.map((tw) => (
                <li key={tw.clue}>
                  <button className={`rp-twist ${STAMP_OF[tw.kind] === 'alibi' ? 'blue' : ''}`} data-act="twist" data-clue={tw.clue} onClick={() => setAgain(tw)}>
                    <b>{f(T.chapter, { n: tw.n })}</b>
                    <span>{clue(tw.clue)}</span>
                    <em>
                      {tw.call ? '' : `${T.kinds[tw.kind]} · `}
                      {f(s.report.foundBy, { name: tw.call ? callLine(c, tw.call, T) : pname(tw.by), t: minute(tw.at - (input.startedAt ?? 0)) })}
                    </em>
                    <i>{T.stamps[tw.stamp ?? STAMP_OF[tw.kind]]}</i>
                  </button>
                </li>
              ))}
            </ol>
            {again && <TwistCard c={c} state={input} tw={again} tv={false} stay onClose={() => setAgain(null)} />}
          </>
        )}

        {!solved && r.keyMissed.length > 0 && (
          <>
            <h4 className="report-sub">🕳️ {s.report.keyMissed}</h4>
            <ul className="rp-notes">
              {r.keyMissed.slice(0, 3).map((id) => (
                <li key={id} className="rp-note miss" data-clue={id}>
                  <p>{clue(id)}</p>
                </li>
              ))}
            </ul>
          </>
        )}

        <h4 className="report-sub">🧭 {s.report.wrongTitle}</h4>
        {r.wrong.length === 0 ? (
          <p className="rp-clean" data-clean>
            ✨ {s.report.clean}
          </p>
        ) : (
          r.wrong.map((w) => {
            const x = c.suspects.find((p) => p.id === w.suspect);
            return (
              <article key={w.suspect} className="rp-wrong" data-wrong={w.suspect} data-how={w.how}>
                <header className="rp-wrong-head">
                  {x && <Mugshot person={x} size={64} mood="calm" />}
                  <div>
                    <b>{f(w.how === 'accused' ? s.report.accused : s.report.voted, { name: sname(w.suspect) })}</b>
                    <span className="muted small">
                      {w.by ? `${pname(w.by)} · ` : ''}
                      {at(w.t)}
                    </span>
                  </div>
                  <Stamp color="blue">{s.finale.innocent}</Stamp>
                </header>
                {w.cleared.length > 0 && (
                  <ClueList title={`✔ ${s.report.cleared}`} kind="ok" ids={w.cleared} clue={clue} />
                )}
                {w.missed.length > 0 && <ClueList title={`🔍 ${s.report.missed}`} kind="miss" ids={w.missed} clue={clue} />}
                {w.fooledBy.length > 0 ? (
                  <ClueList title={`🎣 ${s.report.fooled}`} kind="decoy" ids={w.fooledBy.slice(0, 3)} clue={clue} />
                ) : (
                  <p className="muted small">{s.report.noClear}</p>
                )}
              </article>
            );
          })
        )}
        {r.dodged.length > 0 && (
          <ClueList title={`🛡️ ${s.report.dodged}`} kind="dodged" ids={r.dodged.slice(0, 3).map((d) => d.clue)} clue={clue} />
        )}

        {r.beats.length > 0 && (
          <details className="rp-steps">
            <summary>
              🎞️ {s.report.steps} · {f(s.report.showSteps, { n: r.beats.length })}
            </summary>
            <ol className="rp-beats">
              {r.beats.map((b, i) => (
                <li key={i} className={`rp-beat k-${b.kind}${b.key ? ' key' : ''}${b.kind === 'accuse' ? (b.ok ? ' ok' : ' ko') : ''}`} data-beat={b.kind}>
                  <time>{minute(b.t)}′</time>
                  <i className="rp-dot" style={{ ['--pc' as string]: pcolor(b.by) }} aria-hidden>
                    {BEAT_ICON[b.kind]}
                  </i>
                  <span>
                    {beatText(b)}
                    {b.key && <em className="rp-key-tag">★ {s.report.keyTag}</em>}
                  </span>
                </li>
              ))}
            </ol>
          </details>
        )}
      </details>
    </section>
  );
}

function ClueList({ title, kind, ids, clue }: { title: string; kind: string; ids: string[]; clue: (id: string) => string }) {
  return (
    <>
      <h5 className={`rp-list-title ${kind}`}>{title}</h5>
      <ul className="rp-notes">
        {ids.map((id) => (
          <li key={id} className={`rp-note ${kind}`} data-clue={id}>
            <p>{clue(id)}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
