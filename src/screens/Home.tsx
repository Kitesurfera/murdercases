import { useEffect, useMemo, useState } from 'react';
import { CATALOG_REFS, UPCOMING, buildCase } from '../game/catalog';
import { CAMPAIGNS, campaignOpen, chapterStatuses, seasonInfo, type CampaignDef, type ChapterStatus } from '../game/campaign';
import { LANGS, type Case, type CaseRef, type Difficulty, type Lang, type PollResponse } from '../game/types';
import { useT, formatDuration, campaignText, formatDay } from '../i18n';
import { today } from '../lib/today';
import { LANG_NAMES } from '../i18n/strings';
import { logout, showAuth, useServerHealth, useSession } from '../lib/account';
import { health, sendAction, useOnline } from '../lib/api';
import { navigate, query, usePath } from '../lib/router';
import { RANK_THRESHOLDS, local, rankIndex, useLocal, type BadgeEntry } from '../lib/storage';
import { Chapa, DiffPips, RoleIcon, Siren, Tape } from '../ui/Art';
import { Overlays, Sheet, askConfirm, feedback, toast } from '../ui/Kit';
import { audioState, isIOS, setAudioPrefs, useAudioPrefs } from '../lib/sfx';
import { hasVoiceFor, speak, speechSupported } from '../lib/voice';
import { NARRATOR } from '../lib/narration';
import { createLocalRoom, isLocalCode, loadLocalRoom } from '../lib/localRoom';
import { ensureCaseLang } from '../lib/caseDicts';
import { isTablet } from '../lib/tvDevice';
import { ScreenChoice, setScreenUse } from '../ui/ScreenChoice';

type Tab = 'cases' | 'achievements' | 'settings';

export function Home() {
  const path = usePath();
  const tab = (query(path).get('tab') as Tab) || 'cases';
  const { s } = useT();
  const setTab = (t: Tab) => navigate(t === 'cases' ? '/' : `/?tab=${t}`, true);

  return (
    <div className="app home">
      <header className="hero">
        <Siren />
        <h1 className="brand">{s.brand}</h1>
        <p className="tagline">{s.tagline}</p>
        <Tape text={s.brand.toUpperCase()} tilt={-2} />
      </header>
      <main className="page">
        <NoDbWarning />
        {tab === 'cases' && <CasesTab />}
        {tab === 'achievements' && <AchievementsTab />}
        {tab === 'settings' && <SettingsTab />}
      </main>
      <nav className="tabbar">
        {(['cases', 'achievements', 'settings'] as Tab[]).map((t) => (
          <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
            <span className="tab-ico">{t === 'cases' ? '📁' : t === 'achievements' ? '🎖️' : '⚙️'}</span>
            <span>{s.tabs[t]}</span>
          </button>
        ))}
      </nav>
      <Overlays />
    </div>
  );
}

/** En Vercel sin base de datos, cada recarga puede caer en otra instancia sin la partida: se avisa claramente. */
function NoDbWarning() {
  const { s } = useT();
  const h = useServerHealth();
  if (!h?.hosted || h.persistent) return null;
  return <p className="notice bad">⚠️ {s.auth.noDb}</p>;
}

function OfflineBanner() {
  const { s } = useT();
  if (useOnline()) return null;
  return <p className="notice offline-notice">📵 {s.offline.banner}</p>;
}

/** Si cerraste la app en mitad de una partida, un atajo para volver. */
function ResumeBanner() {
  const { s, lang } = useT();
  const { lastRoom, profile } = useLocal();
  const [info, setInfo] = useState<{ code: string; title: string; emoji: string } | null>(null);
  useEffect(() => {
    if (!lastRoom?.code || Date.now() - lastRoom.at > 8 * 3600_000) return;
    if (isLocalCode(lastRoom.code)) {
      const st = loadLocalRoom(lastRoom.code);
      const c = st && st.phase !== 'ended' ? buildCase(st.caseRef, lang) : undefined;
      if (st && c) setInfo({ code: st.code, title: c.title, emoji: c.emoji });
      else local.setLastRoom(null);
      return;
    }
    let alive = true;
    fetch(`/api/game?code=${lastRoom.code}`)
      .then((r) => r.json() as Promise<PollResponse>)
      .then((j) => {
        if (!alive) return;
        const st = j.state;
        if (!st || st.phase === 'ended' || !st.players.some((p) => p.id === profile.playerId)) {
          local.setLastRoom(null);
          return;
        }
        const c = buildCase(st.caseRef, lang);
        if (c) setInfo({ code: st.code, title: c.title, emoji: c.emoji });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [lastRoom?.code, lang, profile.playerId]);
  if (!info) return null;
  return (
    <div className="resume">
      <span className="big-emoji">{info.emoji}</span>
      <div className="resume-main">
        <div className="muted small">{s.join.resumeTitle}</div>
        <b>
          {info.title} · {info.code}
        </b>
      </div>
      <button className="btn btn-primary btn-sm" data-act="resume" onClick={() => navigate(`/room/${info.code}`)}>
        {s.join.resume}
      </button>
    </div>
  );
}

function JoinBox() {
  const { s } = useT();
  const [code, setCode] = useState('');
  const go = () => code.length === 4 && navigate(`/join/${code}`);
  return (
    <form
      className="joinbox"
      onSubmit={(e) => {
        e.preventDefault();
        go();
      }}
    >
      <label>{s.join.title}</label>
      <div className="row">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))}
          placeholder={s.join.code}
          inputMode="text"
          autoCapitalize="characters"
          autoComplete="off"
          aria-label={s.join.code}
          className="code-input"
        />
        <button className="btn btn-primary" disabled={code.length !== 4}>
          {s.join.go}
        </button>
      </div>
    </form>
  );
}

interface ListItem {
  ref: CaseRef;
  c: Case;
  from?: CaseRef;
  solved: boolean;
  isNew: boolean;
  /** Capítulo de la campaña (1…n) y su estado. */
  chapter?: number;
  status?: ChapterStatus;
  campaign?: CampaignDef;
}

function CasesTab() {
  const { s, lang } = useT();
  const { badges, assigned } = useLocal();
  const [filter, setFilter] = useState<Difficulty | 0>(0);
  const [open, setOpen] = useState<ListItem | null>(null);

  const items: ListItem[] = useMemo(() => {
    const solvedIds = new Set(badges.map((b) => b.caseRef.id));
    const out: ListItem[] = [];
    for (const ref of CATALOG_REFS) {
      const c = buildCase(ref, lang);
      if (c) out.push({ ref, c, solved: solvedIds.has(ref.id), isNew: false });
    }
    // Los escritos a mano, de más fácil a más difícil (el tutorial, primero).
    out.sort((x, y) => x.c.difficulty - y.c.difficulty || x.c.minutes - y.c.minutes);
    for (const a of assigned) {
      const c = buildCase(a.ref, lang);
      if (c) out.push({ ref: a.ref, c, from: a.from, solved: solvedIds.has(a.ref.id), isNew: !solvedIds.has(a.ref.id) });
    }
    return out;
  }, [badges, assigned, lang]);
  // Campañas: primero las especiales que están en temporada, luego las normales y al final las especiales cerradas.
  const day = today();
  const dayKey = day.toDateString();
  const campaigns = useMemo(() => {
    const solvedIds = new Set(badges.map((b) => b.caseRef.id));
    const rank = (d: CampaignDef) => (d.season ? (campaignOpen(d, day) ? 0 : 2) : 1);
    return [...CAMPAIGNS]
      .sort((a, b) => rank(a) - rank(b))
      .map((def) => {
        const st = chapterStatuses(def, solvedIds);
        const items: ListItem[] = def.chapters.map((id, i) => ({
          ref: { id },
          c: buildCase({ id }, lang)!,
          solved: st[i] === 'solved',
          isNew: false,
          chapter: i + 1,
          status: st[i],
          campaign: def,
        }));
        return { def, items: items.filter((it) => it.c) };
      });
  }, [badges, lang, dayKey]);
  const chapters = useMemo(() => campaigns.flatMap((x) => x.items), [campaigns]);

  const path = usePath();
  useEffect(() => {
    const id = query(path).get('open');
    if (!id) return;
    const it = items.find((i) => i.ref.id === id) ?? chapters.find((i) => i.ref.id === id);
    if (it) setOpen(it);
    navigate('/', true);
  }, [path, items, chapters]);

  const shown = items.filter((i) => !filter || i.c.difficulty === filter);
  const upcoming = UPCOMING.filter((u) => !filter || u.difficulty === filter);

  return (
    <>
      <OfflineBanner />
      <ResumeBanner />
      <JoinBox />
      {campaigns.map(({ def, items }) => (
        <CampaignBlock key={def.id} def={def} chapters={items} onOpen={setOpen} />
      ))}
      <div className="chips" role="tablist">
        {([0, 1, 2, 3, 4] as const).map((d) => (
          <button key={d} role="tab" aria-selected={filter === d} className={`chip ${filter === d ? 'active' : ''}`} onClick={() => setFilter(d)}>
            {d === 0 ? s.cases.all : s.diff[d]}
          </button>
        ))}
      </div>

      <h2 className="section">{s.cases.available}</h2>
      <div className="folders">
        {shown.map((it) => (
          <button key={it.ref.id} className="folder" onClick={() => setOpen(it)}>
            <div className="folder-tab">
              {s.cases.file} {it.ref.gen ? it.ref.id.slice(4, 9).toUpperCase() : fileNo(it.ref.id)}
            </div>
            <div className="folder-body">
              <div className="folder-emoji">{it.c.emoji}</div>
              <div className="folder-main">
                <div className="folder-title">{it.c.title}</div>
                <div className="folder-sub">{it.c.tagline}</div>
                <div className="folder-meta">
                  <DiffPips level={it.c.difficulty} label={s.diff[it.c.difficulty]} />
                  <span>⏱ {s.cases.minutes.replace('{n}', String(it.c.minutes))}</span>
                  <span>👥 2–6</span>
                </div>
              </div>
            </div>
            <div className="folder-tags">
              {it.c.tutorial && <span className="tag tag-tutorial">{s.cases.tutorial}</span>}
              {it.c.onlyLang && it.c.onlyLang !== lang && <span className="tag tag-lang">🇪🇸 {s.cases.onlyEs}</span>}
              {it.isNew && <span className="tag tag-new">{s.cases.new}</span>}
              {it.solved && <span className="tag tag-solved">✔ {s.cases.solved}</span>}
            </div>
          </button>
        ))}
      </div>
      {!assigned.length && <p className="muted small">{s.cases.noGenerated}</p>}

      {upcoming.length > 0 && <h2 className="section">{s.cases.upcoming}</h2>}
      {upcoming.length > 0 && <div className="folders">
        {upcoming.map((u) => (
          <div key={u.id} className="folder locked" aria-disabled>
            <div className="folder-tab">🔒 {s.cases.comingSoon}</div>
            <div className="folder-body">
              <div className="folder-emoji">{u.emoji}</div>
              <div className="folder-main">
                <div className="folder-title">{u.title[lang]}</div>
                <div className="folder-sub">{u.tagline[lang]}</div>
                <div className="folder-meta">
                  <DiffPips level={u.difficulty} label={s.diff[u.difficulty]} />
                  <span>⏱ {s.cases.minutes.replace('{n}', String(u.minutes))}</span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>}
      <CaseSheet item={open} onClose={() => setOpen(null)} />
    </>
  );
}

/** Una campaña: capítulos en orden (cada uno abre el siguiente) y el expediente del villano, que crece con cada uno.
 *  Las especiales solo se juegan en su temporada: fuera de ella se ven cerradas, con la cuenta atrás. */
function CampaignBlock({ def, chapters, onOpen }: { def: CampaignDef; chapters: ListItem[]; onOpen: (it: ListItem) => void }) {
  const { s, f } = useT();
  const txt = campaignText(s, def.id);
  const done = chapters.filter((c) => c.solved).length;
  const m = chapters.length;
  const season = def.season ? seasonInfo(def.season, today()) : null;
  const closed = !!season && !season.open;
  return (
    <section className={`campaign ${def.season ? 'special' : ''} ${closed ? 'closed' : ''}`} data-campaign={def.id} data-season={season ? (season.open ? 'open' : 'closed') : undefined}>
      <div className="campaign-head">
        <span className="campaign-kicker">
          {def.emoji} {def.season ? s.campaign.special : s.campaign.title}
        </span>
        <h2>{txt.name}</h2>
        <p>{txt.pitch}</p>
        {season && <SeasonLine info={season} />}
        {(!closed || done > 0) && (
          <div className="campaign-progress">
            <div className="progress">
              <i style={{ width: `${(done / m) * 100}%` }} />
            </div>
            <span>{f(s.campaign.progress, { n: done, m })}</span>
          </div>
        )}
      </div>
      {!closed && (
        <ol className="chapters">
          {chapters.map((it) => {
            const locked = it.status === 'locked';
            return (
              <li key={it.ref.id}>
                <button className={`chapter ${it.status}`} data-chapter={it.chapter} data-case={it.ref.id} disabled={locked} onClick={() => onOpen(it)}>
                  <span className="chapter-n">{it.chapter}</span>
                  <span className="chapter-emoji" aria-hidden>
                    {locked ? '🔒' : it.c.emoji}
                  </span>
                  <span className="chapter-main">
                    <b>{it.c.title}</b>
                    <span className="small">
                      {locked ? f(s.campaign.locked, { n: it.chapter! - 1 }) : `${s.diff[it.c.difficulty]} · ⏱ ${f(s.cases.minutes, { n: it.c.minutes })}`}
                    </span>
                  </span>
                  {it.solved && <span className="tag tag-solved">✔</span>}
                </button>
              </li>
            );
          })}
        </ol>
      )}
      {(!closed || done > 0) && (
        <details className="dossier">
          <summary>
            {def.emoji} {txt.dossier} · {done}/{m}
          </summary>
          <p className="muted small">{s.campaign.dossierHint}</p>
          <ol>
            {chapters.map((it) => (
              <li key={it.ref.id} className={it.solved ? '' : 'muted'}>
                {it.solved ? it.c.campaign!.dossier : `❔ ${s.campaign.unknown}`}
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}

/** «Solo hasta el 7 de enero» / «Vuelve el 1 de diciembre · Faltan 12 días». */
function SeasonLine({ info }: { info: ReturnType<typeof seasonInfo> }) {
  const { s, f, lang } = useT();
  const date = formatDay(info.date, lang);
  return (
    <p className={`season-line ${info.open ? 'open' : 'closed'}`} data-season-line>
      {info.open ? (info.days === 0 ? `⏳ ${s.campaign.lastDay}` : `⏳ ${f(s.campaign.until, { date })}`) : `🔒 ${f(s.campaign.back, { date })} · ${info.days === 1 ? s.campaign.inDay : f(s.campaign.inDays, { n: info.days })}`}
    </p>
  );
}

/** Logros: la medalla de cada campaña (o el progreso hacia ella). */
function CampaignMedal({ def }: { def: CampaignDef }) {
  const { s, f } = useT();
  const { badges } = useLocal();
  const solvedIds = new Set(badges.map((b) => b.caseRef.id));
  const st = chapterStatuses(def, solvedIds);
  const done = st.filter((x) => x === 'solved').length;
  const all = done === st.length;
  const txt = campaignText(s, def.id);
  return (
    <div className={`campaign-medal ${all ? 'won' : ''}`} data-medal={all ? 'won' : 'pending'} data-medal-campaign={def.id}>
      <span className="medal-icon" aria-hidden>
        {all ? '🏅' : def.emoji}
      </span>
      <div>
        <b>{all ? `${s.campaign.medal} · ${txt.name}` : txt.name}</b>
        <div className="small">{all ? txt.done : f(s.campaign.progress, { n: done, m: st.length })}</div>
      </div>
    </div>
  );
}

/** Número de expediente fijo para cada caso escrito a mano (el tutorial conserva el suyo). */
function fileNo(id: string) {
  if (id === 'ascensor-7') return '4127';
  let h = 7;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 9000;
  return String(1000 + h);
}

function CaseSheet({ item, onClose }: { item: ListItem | null; onClose: () => void }) {
  const { s, f, lang } = useT();
  const { profile } = useLocal();
  const [name, setName] = useState(profile.name);
  const [busy, setBusy] = useState(false);
  // En un iPad, «Abrir sala» pregunta antes si el iPad será el tablón para todos o un jugador más.
  const [askScreen, setAskScreen] = useState(false);
  useEffect(() => setName(local.get().profile.name), [item]);
  const online = useOnline();
  if (!item) return null;
  const c = item.c;
  const seasonClosed = !!item.campaign && !campaignOpen(item.campaign, today());
  const fromTitle = item.from ? buildCase(item.from, lang)?.title : undefined;

  const solo = () => {
    const n = name.trim();
    if (n) local.setProfile({ name: n });
    const code = createLocalRoom(item.ref, n || s.offline.defaultName);
    navigate(`/room/${code}`);
  };
  const create = async (tv: boolean) => {
    const n = name.trim();
    if (!tv && !n) {
      toast(s.join.yourName, 'bad');
      return;
    }
    if (n) local.setProfile({ name: n });
    setBusy(true);
    const r = await sendAction(undefined, { type: 'create', caseRef: item.ref, name: n, tv });
    setBusy(false);
    if (!r.ok || !r.state) return toast(s.errors[r.error ?? 'generic'] ?? s.errors.generic, 'bad');
    setScreenUse(r.state.code, tv ? 'board' : 'player');
    navigate(tv ? `/tv/${r.state.code}` : `/room/${r.state.code}`);
  };

  return (
    <Sheet open onClose={onClose} title={<>{c.emoji} {c.title}</>}>
      <div className="case-sheet">
        <div className="folder-meta big">
          <DiffPips level={c.difficulty} label={s.diff[c.difficulty]} />
          <span>⏱ {f(s.cases.minutes, { n: c.minutes })}</span>
          <span>👥 {s.cases.players}</span>
        </div>
        {item.campaign && (
          <p className="campaign-line">
            {item.campaign.emoji} {campaignText(s, item.campaign.id).name} · {f(s.campaign.chapterOf, { n: item.chapter!, m: item.campaign.chapters.length })}
          </p>
        )}
        <p className="place">📍 {c.place}</p>
        {c.onlyLang && c.onlyLang !== lang && <p className="muted small">🇪🇸 {s.cases.onlyEs}</p>}
        {fromTitle && <p className="muted small">↳ {f(s.cases.fromCase, { title: fromTitle })}</p>}
        <div className="paper intro">
          {c.intro.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        {seasonClosed ? (
          <p className="notice" data-season-closed>
            🔒 {f(s.campaign.closed, { date: formatDay(seasonInfo(item.campaign!.season!, today()).date, lang) })}
          </p>
        ) : item.status === 'locked' ? (
          <p className="notice" data-locked>
            🔒 {f(s.campaign.locked, { n: item.chapter! - 1 })}
          </p>
        ) : (
          <>
        <label className="field">
          <span>{s.join.yourName}</span>
          <input value={name} onChange={(e) => setName(e.target.value.slice(0, 20))} placeholder="Sam Spade" maxLength={20} />
        </label>
        {!online && <p className="notice">📵 {s.offline.needNet}</p>}
        {askScreen ? (
          <ScreenChoice compact onPick={(v) => create(v === 'board')} />
        ) : (
          <button className="btn btn-primary btn-block" disabled={busy || !online} onClick={() => (isTablet() ? setAskScreen(true) : create(false))}>
            {busy ? s.cases.creating : `🚨 ${s.cases.openRoom}`}
          </button>
        )}
        {!askScreen && (
          <>
            <button className="btn btn-ghost btn-block" disabled={busy || !online} onClick={() => create(true)}>
              📺 {s.cases.openTv}
            </button>
            <p className="muted small">{s.cases.tvExplain}</p>
          </>
        )}
        <button className="btn btn-ghost btn-block" data-act="solo" disabled={busy} onClick={solo}>
          📱 {s.offline.solo}
        </button>
        <p className="muted small">{s.offline.soloHint}</p>
          </>
        )}
      </div>
    </Sheet>
  );
}

function AchievementsTab() {
  const { s, f, lang } = useT();
  const { badges } = useLocal();
  const [open, setOpen] = useState<BadgeEntry | null>(null);
  const solved = badges.length;
  const stars = badges.reduce((a, b) => a + b.stars, 0);
  const best = badges.reduce((a, b) => Math.max(a, b.score ?? 0), 0);
  const r = rankIndex(solved);
  const next = RANK_THRESHOLDS[r + 1];

  return (
    <>
      <div className="rank-card">
        <div className="rank-label">{s.ach.rank}</div>
        <div className="rank-name">{s.ach.ranks[r]}</div>
        <div className="rank-stats">
          <div>
            <b>{solved}</b>
            <span>{s.ach.solved}</span>
          </div>
          <div>
            <b>{stars}</b>
            <span>{s.ach.stars}</span>
          </div>
          {best > 0 && (
            <div>
              <b>{best.toLocaleString()}</b>
              <span>{s.ach.bestScore}</span>
            </div>
          )}
        </div>
        {next !== undefined && (
          <>
            <div className="progress">
              <i style={{ width: `${Math.min(100, (solved / next) * 100)}%` }} />
            </div>
            <div className="muted small">{f(s.ach.nextRank, { rank: s.ach.ranks[r + 1], n: next })}</div>
          </>
        )}
      </div>
      {CAMPAIGNS.map((def) => (
        <CampaignMedal key={def.id} def={def} />
      ))}
      {badges.length === 0 ? (
        <div className="empty">
          <Chapa level={1} emoji="❔" title="?" stars={0} serial="----" size={120} />
          <p>{s.ach.empty}</p>
        </div>
      ) : (
        <div className="badges">
          {badges.map((b) => {
            const c = buildCase(b.caseRef, lang);
            return (
              <button key={`${b.room}-${b.caseRef.id}`} className="badge-btn" onClick={() => setOpen(b)}>
                <Chapa level={b.difficulty} emoji={c?.emoji ?? '⭐'} title={c?.title ?? '?'} stars={b.stars} serial={b.room} size={124} />
                <span className="badge-title">{c?.title}</span>
              </button>
            );
          })}
        </div>
      )}
      <BadgeSheet badge={open} onClose={() => setOpen(null)} />
    </>
  );
}

function BadgeSheet({ badge, onClose }: { badge: BadgeEntry | null; onClose: () => void }) {
  const { s, f, lang } = useT();
  if (!badge) return null;
  const c = buildCase(badge.caseRef, lang);
  const date = new Intl.DateTimeFormat(lang, { dateStyle: 'long' }).format(badge.solvedAt);
  return (
    <Sheet open onClose={onClose} title={c?.title}>
      <div className="badge-detail">
        <Chapa level={badge.difficulty} emoji={c?.emoji ?? '⭐'} title={c?.title ?? '?'} stars={badge.stars} serial={badge.room} size={200} shine />
        <p>{f(s.ach.solvedOn, { date })}</p>
        <dl className="stats">
          <div>
            <dt>{s.ach.time}</dt>
            <dd>{formatDuration(badge.timeMs)}</dd>
          </div>
          <div>
            <dt>{s.ach.hints}</dt>
            <dd>{badge.hints}</dd>
          </div>
          {badge.score !== undefined && (
            <div>
              <dt>{s.ach.score}</dt>
              <dd>{badge.score.toLocaleString()}</dd>
            </div>
          )}
          <div>
            <dt>{s.ach.roles}</dt>
            <dd>
              {badge.roles.map((r) => (
                <span key={r} title={s.roles[r]}>
                  <RoleIcon role={r} />
                </span>
              ))}
            </dd>
          </div>
          <div>
            <dt>{s.ach.team}</dt>
            <dd>{badge.team.join(', ')}</dd>
          </div>
        </dl>
      </div>
    </Sheet>
  );
}

function AccountSection() {
  const { s, f } = useT();
  const session = useSession();
  return (
    <section className="account-box">
      <h3>{s.auth.account}</h3>
      {session.token ? (
        <>
          <p>
            🪪 <b data-act="account-name">{f(s.auth.signedAs, { name: session.user ?? '' })}</b>
          </p>
          <p className="muted small">{s.auth.synced}</p>
          <button
            className="btn btn-ghost"
            data-act="logout"
            onClick={async () => {
              if (await askConfirm(s.auth.logoutConfirm, { ok: s.auth.logout })) await logout();
            }}
          >
            {s.auth.logout}
          </button>
        </>
      ) : (
        <>
          <p className="muted small">{s.auth.guestNow}</p>
          <button className="btn btn-primary" data-act="to-auth" onClick={showAuth}>
            🪪 {s.auth.createOrLogin}
          </button>
        </>
      )}
    </section>
  );
}

function AudioSettings() {
  const { s, lang } = useT();
  const prefs = useAudioPrefs();
  const [test, setTest] = useState<'ok' | 'blocked' | null>(null);
  const [voiceTest, setVoiceTest] = useState<string | null>(null);
  const speech = speechSupported();
  return (
    <>
      <section>
        <h3>{s.settings.ambient}</h3>
        <div className="seg">
          <button className={prefs.ambient ? 'active' : ''} onClick={() => setAudioPrefs({ ambient: true })}>
            🌧️ {s.settings.on}
          </button>
          <button className={!prefs.ambient ? 'active' : ''} onClick={() => setAudioPrefs({ ambient: false })}>
            {s.settings.off}
          </button>
        </div>
        <p className="muted small">{s.settings.ambientHint}</p>
      </section>
      {isIOS && (
        <section>
          <h3>{s.settings.ignoreMute}</h3>
          <div className="seg">
            <button className={prefs.ignoreMute ? 'active' : ''} onClick={() => setAudioPrefs({ ignoreMute: true })}>
              🔔 {s.settings.ignoreMuteOn}
            </button>
            <button className={!prefs.ignoreMute ? 'active' : ''} onClick={() => setAudioPrefs({ ignoreMute: false })}>
              🔕 {s.settings.ignoreMuteOff}
            </button>
          </div>
          <p className="muted small">{s.settings.ignoreMuteHint}</p>
        </section>
      )}
      {speech && (
        <section>
          <h3>{s.settings.voice}</h3>
          <div className="seg">
            <button className={prefs.voice ? 'active' : ''} data-act="voice-on" onClick={() => setAudioPrefs({ voice: true })}>
              🗣️ {s.settings.on}
            </button>
            <button className={!prefs.voice ? 'active' : ''} data-act="voice-off" onClick={() => setAudioPrefs({ voice: false })}>
              {s.settings.off}
            </button>
          </div>
          <p className="muted small">
            {s.settings.voiceHint}
            {isIOS && ` ${s.settings.voiceIos}`}
          </p>
        </section>
      )}
      {speech && prefs.voice && (
        <section>
          <h3>{s.settings.narrator}</h3>
          <div className="seg">
            <button className={prefs.narrator ? 'active' : ''} data-act="narrator-on" onClick={() => setAudioPrefs({ narrator: true })}>
              🎙️ {s.settings.on}
            </button>
            <button className={!prefs.narrator ? 'active' : ''} data-act="narrator-off" onClick={() => setAudioPrefs({ narrator: false })}>
              {s.settings.off}
            </button>
          </div>
          <p className="muted small">{s.settings.narratorHint}</p>
        </section>
      )}
      <section>
        {speech && (
          <button
            className="btn btn-ghost"
            data-act="test-voice"
            onClick={() => {
              speak(s.settings.voiceSample, lang, NARRATOR, { interrupt: true, force: true });
              setVoiceTest(hasVoiceFor(lang) ? null : s.settings.noVoices);
            }}
          >
            🗣️ {s.settings.testVoice}
          </button>
        )}
        {voiceTest && (
          <p className="muted small" role="status">
            {voiceTest}
          </p>
        )}
        <button
          className="btn btn-ghost"
          data-act="test-sound"
          onClick={() => {
            feedback('unlock', [40, 40, 40]);
            setTimeout(() => setTest(audioState() === 'running' ? 'ok' : 'blocked'), 500);
          }}
        >
          🔊 {s.settings.testSound}
        </button>
        {test && <p className="muted small" role="status">{test === 'ok' ? s.settings.testOk : s.settings.testBlocked}</p>}
      </section>
    </>
  );
}

function SettingsTab() {
  const { s } = useT();
  const { profile } = useLocal();
  const session = useSession();
  const [storage, setStorage] = useState<string | null>(null);
  useEffect(() => {
    health().then(setStorage);
  }, []);
  return (
    <div className="settings">
      <AccountSection />
      <section>
        <h3>{s.settings.language}</h3>
        <div className="seg">
          {LANGS.map((l: Lang) => (
            <button key={l} className={profile.lang === l ? 'active' : ''} onClick={() => ensureCaseLang(l).then(() => local.setProfile({ lang: l }))}>
              {LANG_NAMES[l]}
            </button>
          ))}
        </div>
      </section>
      <section>
        <h3>{s.settings.name}</h3>
        <input
          defaultValue={profile.name}
          maxLength={20}
          onBlur={(e) => local.setProfile({ name: e.target.value.trim().slice(0, 20) })}
          placeholder="Sam Spade"
        />
      </section>
      <section>
        <h3>{s.settings.vibration}</h3>
        <div className="seg">
          <button className={profile.vibrate ? 'active' : ''} onClick={() => local.setProfile({ vibrate: true })}>
            {s.settings.on}
          </button>
          <button className={!profile.vibrate ? 'active' : ''} onClick={() => local.setProfile({ vibrate: false })}>
            {s.settings.off}
          </button>
        </div>
      </section>
      <section>
        <h3>{s.settings.sound}</h3>
        <div className="seg">
          <button className={profile.sound ? 'active' : ''} onClick={() => local.setProfile({ sound: true })}>
            🔊 {s.settings.on}
          </button>
          <button className={!profile.sound ? 'active' : ''} onClick={() => local.setProfile({ sound: false })}>
            🔇 {s.settings.off}
          </button>
        </div>
      </section>
      {profile.sound && <AudioSettings />}
      <section data-setting="vote-mode">
        <h3>{s.settings.voteMode}</h3>
        <div className="seg">
          <button className={profile.voteMode !== 'team' ? 'active' : ''} data-act="vote-mode-secret" aria-pressed={profile.voteMode !== 'team'} onClick={() => local.setProfile({ voteMode: 'secret' })}>
            ✉️ {s.settings.voteSecret}
          </button>
          <button className={profile.voteMode === 'team' ? 'active' : ''} data-act="vote-mode-team" aria-pressed={profile.voteMode === 'team'} onClick={() => local.setProfile({ voteMode: 'team' })}>
            👥 {s.settings.voteTeam}
          </button>
        </div>
        <p className="muted small">{s.settings.voteModeHint}</p>
      </section>
      <section>
        <h3>{s.settings.server}</h3>
        <p className="muted">
          {storage === 'redis' ? `🟢 ${s.settings.storageRedis}` : storage === 'memory' ? `🟡 ${s.settings.storageMemory}` : '…'}
        </p>
      </section>
      {!session.token && (
        <section>
          <button
            className="btn btn-danger"
            onClick={async () => {
              if (await askConfirm(s.settings.resetConfirm, { danger: true, ok: s.settings.reset })) local.reset();
            }}
          >
            {s.settings.reset}
          </button>
        </section>
      )}
      <p className="muted small center">
        {s.brand} · {s.settings.about}
      </p>
    </div>
  );
}
