// La entrada a «Vuestra comisaría» (fase 88) desde Logros, y el aviso del resultado: qué objeto va a la vitrina.
import { Suspense, lazy, useState } from 'react';
import { PERKS, nextPerk } from '../game/station';
import type { Case } from '../game/types';
import { useT } from '../i18n';
import { STATION } from '../i18n/station';
import { hasGpu } from '../lib/gpu';
import { navigate, query, usePath } from '../lib/router';
import { emojiOf, lastVisit, markVisit, stationItems } from '../lib/station';
import { useLocal } from '../lib/storage';
import { Loading, feedback, toast } from './Kit';

const StationView = lazy(() => import('../ar/StationView'));

export function StationCard() {
  const { f, lang } = useT();
  const T = STATION[lang];
  const { badges } = useLocal();
  const go = query(usePath()).get('go') === 'station';
  const [flat, setFlat] = useState(() => !hasGpu());
  const [seen, setSeen] = useState(lastVisit);
  const [inside, setInside] = useState(() => go && !flat);
  const items = stationItems(badges, lang, seen);
  const n = items.length;
  const next = nextPerk(n);
  const from = [...PERKS].reverse().find((p) => p.at <= n)?.at ?? 0;
  const left = next ? next.at - n : 0;
  const last = [...items].sort((a, b) => b.first - a.first).slice(0, 7);
  const leave = () => {
    setInside(false);
    const now = Date.now();
    markVisit(now);
    setSeen(now);
    if (go) navigate('/?tab=achievements', true);
  };
  return (
    <section className="station-card-home" data-station-card={n}>
      {inside && (
        <Suspense fallback={<div className="walk"><Loading label={T.loading} /></div>}>
          <StationView
            seen={seen}
            onClose={leave}
            onFail={() => {
              setInside(false);
              setFlat(true);
              toast(T.no3d, 'bad');
            }}
          />
        </Suspense>
      )}
      <img src="/covers/comisaria.webp" alt="" width={960} height={420} decoding="async" />
      <div className="station-card-in">
        <h2>{T.title}</h2>
        <p>{n ? f(T.count, { n }) : T.empty}</p>
        {n > 0 && (
          <p className="station-last" aria-hidden>
            {last.map((x) => (
              <span key={x.id} className={x.fresh && seen ? 'new' : ''}>
                {x.emoji}
              </span>
            ))}
          </p>
        )}
        {next && (
          <div className="station-goal" data-goal={next.id}>
            <span>
              {next.icon} {f(left === 1 ? T.next1 : T.next, { n: left, what: T.perks[next.id] })}
            </span>
            <i style={{ ['--p' as string]: `${Math.round(((n - from) / (next.at - from)) * 100)}%` }} />
          </div>
        )}
        {flat ? (
          <p className="small muted">{T.no3d}</p>
        ) : (
          <button
            className="btn btn-primary"
            data-act="station"
            onClick={() => {
              feedback('unlock', 20);
              setInside(true);
            }}
          >
            🚪 {T.enter}
          </button>
        )}
      </div>
    </section>
  );
}

/** En el resultado, la primera vez que se resuelve un caso: el objeto que deja y, si toca, lo que llega al despacho. */
export function StationNews({ c, room }: { c: Case; room: string }) {
  const { f, lang } = useT();
  const T = STATION[lang];
  const { badges } = useLocal();
  const mine = badges.filter((b) => b.caseRef.id === c.id);
  if (mine.length !== 1 || mine[0].room !== room) return null;
  const n = new Set(badges.map((b) => b.caseRef.id)).size;
  const perk = PERKS.find((p) => p.at === n);
  return (
    <button className="station-news" data-act="to-station" onClick={() => navigate('/?tab=achievements&go=station')}>
      <span aria-hidden>{emojiOf(c.id, c)}</span>
      <span>
        <b>{f(T.news, { what: c.title })}</b>
        {perk && (
          <small>
            {perk.icon} {f(T.newsPerk, { what: T.perks[perk.id] })}
          </small>
        )}
      </span>
      <i aria-hidden>›</i>
    </button>
  );
}
