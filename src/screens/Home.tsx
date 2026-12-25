import { Suspense, lazy, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { CATALOG_REFS, UPCOMING, buildCase } from '../game/caseBook';
import { cardCase, caseReady, ensureAllCases, ensureCase, useCaseFiles } from '../lib/caseFiles';
import { lengthOptions, EXPRESS_MIN, pickExpress, pickParams, settingOf } from '../game/gen';
import { CAMPAIGNS, CHAPTER_IDS, campaignOpen, chapterStatuses, seasonInfo, type CampaignDef, type ChapterStatus } from '../game/campaign';
import { LANGS, type Case, type CaseRef, type Difficulty, type GenParams, type Lang, type PollResponse } from '../game/types';
import { useT, formatDuration, campaignText, formatDay } from '../i18n';
import { lastReport } from '../lib/reports';
import { ReconCard } from '../ui/ReconCard';
import { ReportView } from '../ui/ReportView';
import { today } from '../lib/today';
import { prefetchRoom } from '.';
import { CoverStrip, CoverHero, CoverPrint } from '../ui/Cover';
import { useCoachText } from '../ui/Coach';
import { CATALOG, isHidden } from '../game/account';
import { LANG_NAMES, fmt, type Strings } from '../i18n/base';
import { levelOpts, logout, myAvatar, myDiplomas, showAuth, useChapterLevel, useLevelFor, useServerHealth, useSession } from '../lib/account';
import { scaleMinutes } from '../game/adapt';
import { health, sendAction, useOnline } from '../lib/api';
import { onFaultSent, sentFaults } from '../lib/faults';
import { FaultButton } from '../ui/Fault';
import { FAULT } from '../i18n/fault';
import { EXPRESS } from '../i18n/express';
import { navigate, query, usePath } from '../lib/router';
import { local, useLocal, type BadgeEntry } from '../lib/storage';
import { StationCard } from '../ui/Station';
import { DossierSummary } from '../ui/Dossier';
import { allRecords, caseBests } from '../game/dossier';
import { Chapa, DiffPips, RoleIcon, Siren, Tape } from '../ui/Art';
import { MyAvatarButton } from '../ui/AvatarChip';
import { Loading, Overlays, Sheet, askConfirm, feedback, toast } from '../ui/Kit';
import { audioState, isIOS, setAudioPrefs, useAudioPrefs } from '../lib/sfx';
import { hasVoiceFor, speak, voiceSupported } from '../lib/voice';
import { COMMON, findClip, genVoiceQuota, loadPack } from '../lib/voicePack';
import { NARRATOR } from '../lib/narration';
import { createLocalRoom, isLocalCode, loadLocalRoom } from '../lib/localRoom';
import { ensureCaseLang } from '../lib/caseDicts';
import { isPhone, isTablet, setTvDevice } from '../lib/tvDevice';
import { ScreenChoice, setScreenUse } from '../ui/ScreenChoice';
const AcademyTab = lazy(() => import('./Academy').then((m) => ({ default: m.AcademyTab })));

type Tab = 'cases' | 'campaigns' | 'academy' | 'achievements' | 'settings';
const TABS: Tab[] = ['cases', 'campaigns', 'academy', 'achievements', 'settings'];
const TAB_ICON: Record<Tab, string> = { cases: '📁', campaigns: '🗃️', academy: '🎓', achievements: '🎖️', settings: '⚙️' };

export function Home() {
  const path = usePath();
  const tab = (query(path).get('tab') as Tab) || 'cases';
  const { s } = useT();
  const { lang } = useT();
  // Con la portada ya en pantalla: la sala y los casos, en segundo plano (abrir una ficha o una sala es inmediato).
  useEffect(() => {
    const t = setTimeout(() => (prefetchRoom(), void ensureAllCases(lang)), 1500);
    return () => clearTimeout(t);
  }, [lang]);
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
        {tab === 'campaigns' && <CampaignsTab />}
        {tab === 'academy' && (
          <Suspense fallback={<Loading />}>
            <AcademyTab />
          </Suspense>
        )}
        {tab === 'achievements' && <AchievementsTab />}
        {tab === 'settings' && <SettingsTab />}
      </main>
      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t} className={tab === t ? 'active' : ''} data-tab={t} aria-current={tab === t ? 'page' : undefined} onClick={() => setTab(t)}>
            <span className="tab-ico">{TAB_ICON[t]}</span>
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
      const c = st && st.phase !== 'ended' ? cardCase(st.caseRef, lang) : undefined;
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
        const c = cardCase(st.caseRef, lang);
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
      {/* Portátil o tele que no se reconoce sola: puede hacer de tablón sin pasar por la cuenta. */}
      {!isPhone() && !isTablet() && (
        <button
          type="button"
          className="btn btn-link joinbox-tv"
          data-act="home-as-tv"
          onClick={() => {
            setTvDevice(true);
            navigate(code.length === 4 ? `/tv/${code}` : '/tv', true);
          }}
        >
          {s.auth.asTv}
        </button>
      )}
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
  const { s, f, lang } = useT();
  const { badges, assigned } = useLocal();
  const [filter, setFilter] = useState<Difficulty | 0>(0);
  const [open, setOpen] = useState<ListItem | null>(null);
  /** Generador abierto (con el nivel con el que empieza), o cerrado. */
  const [gen, setGen] = useState<Difficulty | null>(null);
  const mine = useMemo(() => assigned.filter((a) => a.from.id !== CATALOG && !isHidden(a)), [assigned]);
  const gone = useMemo(() => new Set(assigned.filter(isHidden).map((a) => a.ref.id)), [assigned]);

  const items: ListItem[] = useMemo(() => {
    const solvedIds = new Set(badges.map((b) => b.caseRef.id));
    const out: ListItem[] = [];
    for (const ref of CATALOG_REFS) {
      if (gone.has(ref.id)) continue;
      const c = cardCase(ref, lang);
      if (c) out.push({ ref, c, solved: solvedIds.has(ref.id), isNew: false });
    }
    // Los escritos a mano, de más fácil a más difícil (el tutorial, primero).
    out.sort((x, y) => x.c.difficulty - y.c.difficulty || x.c.minutes - y.c.minutes);
    for (const a of mine) {
      const c = cardCase(a.ref, lang);
      if (c) out.push({ ref: a.ref, c, from: a.from, solved: solvedIds.has(a.ref.id), isNew: !solvedIds.has(a.ref.id) });
    }
    return out;
  }, [badges, mine, gone, lang]);
  // La papelera: lo eliminado, lo último primero.
  const trash = useMemo(
    () =>
      assigned
        .filter(isHidden)
        .sort((x, y) => y.hidden! - x.hidden!)
        .map((a) => ({ ref: a.ref, c: cardCase(a.ref, lang) }))
        .filter((x): x is { ref: CaseRef; c: Case } => !!x.c),
    [assigned, lang],
  );

  // ?express=1: un exprés nuevo (el botón del final de otro). ?open=<id> abre la ficha de un caso; los capítulos de campaña se abren en su pestaña. ?gen=<nivel> abre el generador.
  const path = usePath();
  useEffect(() => {
    if (query(path).get('express')) {
      if (location.search.includes('express')) addGenerated(pickExpress(busySettings()), lang);
      return;
    }
    const g = Number(query(path).get('gen'));
    if (g >= 1 && g <= 4) {
      setGen(g as Difficulty);
      return navigate('/', true);
    }
    const id = query(path).get('open');
    if (!id) return;
    if (CHAPTER_IDS.has(id)) return navigate(`/?tab=campaigns&open=${id}`, true);
    const old = trash.find((i) => i.ref.id === id);
    // Desde el expediente también se abre uno que esté en la papelera.
    const it = items.find((i) => i.ref.id === id) ?? (old && { ...old, solved: true, isNew: false });
    if (it) setOpen(it);
    navigate('/', true);
  }, [path, items]);

  const filtered = items.filter((i) => !filter || i.c.difficulty === filter);
  // Los resueltos se archivan: salen de la lista y van al cajón de abajo (se pueden volver a jugar).
  const shown = filtered.filter((i) => !i.solved);
  const archived = filtered.filter((i) => i.solved);
  const upcoming = UPCOMING.filter((u) => !filter || u.difficulty === filter);

  return (
    <>
      <OfflineBanner />
      <ResumeBanner />
      {/* En pantallas anchas, unirse y el aviso de temporada van en la misma fila. */}
      <div className="cases-top">
        <JoinBox />
        <SeasonBanner />
      </div>
      <div className="chips" role="tablist">
        {([0, 1, 2, 3, 4] as const).map((d) => (
          <button key={d} role="tab" aria-selected={filter === d} className={`chip ${filter === d ? 'active' : ''}`} onClick={() => setFilter(d)}>
            {d === 0 ? s.cases.all : s.diff[d]}
          </button>
        ))}
      </div>

      <h2 className="section">{s.cases.available}</h2>
      <div className="folders">
        <button className="folder gen-card" data-act="generator" onClick={() => setGen(filter || 1)}>
          <div className="folder-tab">🎲 {s.gen.title}</div>
          <div className="folder-body">
            <div className="folder-emoji" aria-hidden>
              🎲
            </div>
            <div className="folder-main">
              <div className="folder-title">{s.cases.genTitle}</div>
              <div className="folder-sub">{s.cases.genSub}</div>
            </div>
          </div>
        </button>
        {filter < 2 && (
          <button className="folder gen-card express-card" data-act="express" onClick={() => addGenerated(pickExpress(busySettings()), lang)}>
            <div className="folder-tab">⚡ {f(s.cases.minutes, { n: EXPRESS_MIN })}</div>
            <div className="folder-body">
              <div className="folder-emoji" aria-hidden>
                ⚡
              </div>
              <div className="folder-main">
                <div className="folder-title">{EXPRESS[lang].title}</div>
                <div className="folder-sub">{EXPRESS[lang].sub}</div>
              </div>
            </div>
          </button>
        )}
        {shown.map((it) => (
          <div key={it.ref.id} className="folder-slot">
          <button className="folder" data-case={it.ref.id} onClick={() => setOpen(it)}>
            <div className="folder-tab">
              {s.cases.file} {it.ref.gen ? it.ref.id.slice(4, 9).toUpperCase() : fileNo(it.ref.id)}
            </div>
            <div className="folder-body">
              <CoverPrint id={it.ref.id} c={it.c} />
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
              {it.ref.gen?.express && <span className="tag tag-express">⚡ {EXPRESS[lang].tag}</span>}
              {it.c.tutorial && <span className="tag tag-tutorial">{s.cases.tutorial}</span>}
              {it.c.onlyLang && it.c.onlyLang !== lang && <span className="tag tag-lang">🇪🇸 {s.cases.onlyEs}</span>}
              {it.isNew && <span className="tag tag-new">{s.cases.new}</span>}
              {it.solved && <span className="tag tag-solved">✔ {s.cases.solved}</span>}
            </div>
          </button>
          <DeleteCase item={it} />
          </div>
        ))}
      </div>
      {!shown.length && archived.length > 0 && <p className="notice" data-all-solved>🏅 {s.cases.allSolved}</p>}
      {!mine.length && <p className="muted small">{s.cases.noGenerated}</p>}
      {archived.length > 0 && <CaseArchive items={archived} onOpen={setOpen} />}
      {trash.length > 0 && <CaseTrash items={trash} />}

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
      {gen !== null && <GenSheet start={gen} onClose={() => setGen(null)} />}
    </>
  );
}

/** Los escenarios de los casos generados que siguen pendientes: el nuevo, en otro sitio. */
function busySettings(): Set<string> {
  const { assigned, badges } = local.get();
  const solved = new Set(badges.map((b) => b.caseRef.id));
  return new Set(assigned.filter((a) => a.ref.gen && !isHidden(a) && !solved.has(a.ref.id)).map((a) => settingOf(a.ref.gen!)));
}

/** Guarda en la lista un caso recién generado y abre su ficha. */
function addGenerated(p: GenParams, lang: Lang) {
  const ref = { id: `gen-${p.seed.toString(36)}`, gen: p };
  local.addAssigned({ ref, from: { id: 'generator' }, createdAt: Date.now() });
  feedback('unlock');
  navigate(`/?open=${ref.id}`, true);
  return cardCase(ref, lang);
}

/** El generador: se elige el nivel y la duración, y sale un caso nuevo (de un escenario que no esté ya en la lista). */
function GenSheet({ start, onClose }: { start: Difficulty; onClose: () => void }) {
  const { s, f, lang } = useT();
  const [level, setLevel] = useState<Difficulty>(start);
  const [len, setLen] = useState(1);
  const opts = lengthOptions(level);
  const make = () => {
    onClose();
    const c = addGenerated(pickParams(level, opts[len], busySettings()), lang);
    toast(f(s.gen.made, { title: c?.title ?? '' }), 'good');
  };
  return (
    <Sheet open onClose={onClose} title={<>🎲 {s.gen.title}</>}>
      <div className="gen-sheet">
        <h3 className="gen-h">{s.gen.level}</h3>
        <div className="gen-levels" role="radiogroup" aria-label={s.gen.level}>
          {([1, 2, 3, 4] as const).map((d) => (
            <button key={d} role="radio" aria-checked={level === d} data-level={d} className={`gen-level ${level === d ? 'on' : ''}`} onClick={() => setLevel(d)}>
              <DiffPips level={d} label={s.diff[d]} />
              <span className="small">{s.gen.levels[d - 1]}</span>
            </button>
          ))}
        </div>
        <h3 className="gen-h">{s.gen.length}</h3>
        <div className="gen-lengths" role="radiogroup" aria-label={s.gen.length}>
          {opts.map((m, i) => (
            <button key={i} role="radio" aria-checked={len === i} data-len={m} className={`gen-len ${len === i ? 'on' : ''}`} onClick={() => setLen(i)}>
              <b>{s.gen.lengths[i]}</b>
              <span>⏱ {f(s.cases.minutes, { n: m })}</span>
            </button>
          ))}
        </div>
        <p className="muted small">{s.gen.lengthHint}</p>
        <button className="btn btn-primary btn-block" data-act="generate" onClick={make}>
          🎲 {s.gen.go}
        </button>
      </div>
    </Sheet>
  );
}

/** Pregunta y, si dice que sí, manda el caso a la papelera. */
async function removeCase(ref: CaseRef, title: string, s: Strings, f: ReturnType<typeof useT>['f']) {
  if (!(await askConfirm(f(s.cases.discardAsk, { title }), { danger: true, ok: s.cases.del }))) return false;
  local.hideCase(ref);
  toast(s.cases.discarded);
  return true;
}

/** La papelera de cada expediente de la lista. */
function DeleteCase({ item }: { item: ListItem }) {
  const { s, f } = useT();
  return (
    <button className="folder-del" data-del={item.ref.id} aria-label={`${s.cases.discard}: ${item.c.title}`} title={s.cases.discard} onClick={() => removeCase(item.ref, item.c.title, s, f)}>
      🗑️
    </button>
  );
}

/** Los casos eliminados, plegados, para recuperarlos. */
function CaseTrash({ items }: { items: { ref: CaseRef; c: Case }[] }) {
  const { s, f } = useT();
  return (
    <details className="archive trash" data-trash={items.length}>
      <summary>
        <span className="archive-ico" aria-hidden>
          🗑️
        </span>
        <span>{f(s.cases.trash, { n: items.length })}</span>
      </summary>
      <p className="muted small">{s.cases.trashHint}</p>
      <ul className="archive-list">
        {items.map(({ ref, c }) => (
          <li key={ref.id} className="archive-row" data-trashed={ref.id}>
            <span className="ar-emoji" aria-hidden>
              {c.emoji}
            </span>
            <span className="ar-main">
              <b>{c.title}</b>
              <span className="small">
                {s.diff[c.difficulty]} · ⏱ {f(s.cases.minutes, { n: c.minutes })}
              </span>
            </span>
            <button
              className="btn trash-back"
              data-restore={ref.id}
              aria-label={`${s.cases.restore}: ${c.title}`}
              onClick={() => {
                local.restoreCase(ref.id);
                toast(f(s.cases.restored, { title: c.title }), 'good');
              }}
            >
              ↩ {s.cases.restore}
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** El archivo: un cajón plegado con los casos resueltos, como fichas, con las estrellas de la mejor partida. */
function CaseArchive({ items, onOpen }: { items: ListItem[]; onOpen: (it: ListItem) => void }) {
  const { s, f } = useT();
  const { badges } = useLocal();
  const best = (id: string) => badges.filter((b) => b.caseRef.id === id).reduce((m, b) => Math.max(m, b.stars), 0);
  return (
    <details className="archive" data-archive={items.length}>
      <summary>
        <span className="archive-ico" aria-hidden>
          🗄️
        </span>
        <span>{f(s.cases.archive, { n: items.length })}</span>
      </summary>
      <p className="muted small">{s.cases.archiveHint}</p>
      <ul className="archive-list">
        {items.map((it) => {
          const stars = best(it.ref.id);
          return (
            <li key={it.ref.id}>
              <button className="archive-row" data-case={it.ref.id} onClick={() => onOpen(it)}>
                <span className="ar-emoji" aria-hidden>
                  {it.c.emoji}
                </span>
                <span className="ar-main">
                  <b>{it.c.title}</b>
                  <span className="small">
                    {s.diff[it.c.difficulty]} · ⏱ {f(s.cases.minutes, { n: it.c.minutes })}
                  </span>
                </span>
                <span className="ar-stars" aria-label={`${stars}/3 ★`}>
                  {'★'.repeat(stars)}
                  {'☆'.repeat(Math.max(0, 3 - stars))}
                </span>
                <span className="ar-stamp" aria-hidden>
                  ✔
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </details>
  );
}

/** Campañas: primero las especiales que están en temporada, luego las normales y al final las especiales cerradas. */
function useCampaigns() {
  const { lang } = useT();
  const { badges } = useLocal();
  const dayKey = today().toDateString();
  return useMemo(() => {
    const day = today();
    const solvedIds = new Set(badges.map((b) => b.caseRef.id));
    const rank = (d: CampaignDef) => (d.season ? (campaignOpen(d, day) ? 0 : 2) : 1);
    return [...CAMPAIGNS]
      .sort((a, b) => rank(a) - rank(b))
      .map((def) => {
        const st = chapterStatuses(def, solvedIds);
        const items: ListItem[] = def.chapters.map((id, i) => ({
          ref: { id },
          c: cardCase({ id }, lang)!,
          solved: st[i] === 'solved',
          isNew: false,
          chapter: i + 1,
          status: st[i],
          campaign: def,
        }));
        return { def, items: items.filter((it) => it.c) };
      });
  }, [badges, lang, dayKey]);
}

/** Color de cada campaña (lomo de la caja, chapa de los capítulos) y la tinta que se lee encima. */
const CAMPAIGN_COLOR: Record<string, string> = {
  belenista: '#d9b33a',
  cupido: '#e0628f',
  compana: '#9a86c9',
  relojero: '#c39a5c',
  europa: '#4aa391',
  barcelona: '#e05a4a',
};
const campColor = (def: CampaignDef) => ({ ['--camp' as string]: CAMPAIGN_COLOR[def.id] ?? '#c39a5c' }) as CSSProperties;

/** En «Casos», una sola línea para la campaña especial que esté en temporada: lleva a la pestaña de campañas. */
function SeasonBanner() {
  const { s, f, lang } = useT();
  const day = today();
  const def = CAMPAIGNS.find((d) => d.season && campaignOpen(d, day));
  if (!def) return null;
  const info = seasonInfo(def.season!, day);
  const until = info.days === 0 ? s.campaign.lastDay : f(s.campaign.until, { date: formatDay(info.date, lang) });
  return (
    <button className="season-banner" data-act="season-banner" data-campaign={def.id} style={campColor(def)} onClick={() => navigate('/?tab=campaigns')}>
      <span className="sb-emoji" aria-hidden>
        {def.emoji}
      </span>
      <span className="sb-main">
        <b>{campaignText(s, def.id).name}</b>
        <span className="small">{f(s.campaign.seasonNow, { until })}</span>
      </span>
      <span className="sb-go" aria-hidden>
        ›
      </span>
    </button>
  );
}

function CampaignsTab() {
  const { s, f } = useT();
  const campaigns = useCampaigns();
  // Las campañas terminadas se archivan al final, plegadas.
  const done = (x: (typeof campaigns)[number]) => x.items.length > 0 && x.items.every((it) => it.solved);
  const active = campaigns.filter((x) => !done(x));
  const closed = campaigns.filter(done);
  const [open, setOpen] = useState<ListItem | null>(null);
  const path = usePath();
  useEffect(() => {
    const id = query(path).get('open');
    if (!id) return;
    const it = campaigns.flatMap((x) => x.items).find((i) => i.ref.id === id);
    if (it) setOpen(it);
    navigate('/?tab=campaigns', true);
  }, [path, campaigns]);
  return (
    <>
      <OfflineBanner />
      <p className="campaigns-intro">{s.campaign.intro}</p>
      <div className="campaign-grid">
        {active.map(({ def, items }) => (
          <CampaignCard key={def.id} def={def} chapters={items} onOpen={setOpen} />
        ))}
      </div>
      {closed.length > 0 && (
        <details className="archive" data-archive={closed.length}>
          <summary>
            <span className="archive-ico" aria-hidden>
              🗄️
            </span>
            <span>{f(s.campaign.archived, { n: closed.length })}</span>
          </summary>
          <div className="campaign-grid">
            {closed.map(({ def, items }) => (
              <CampaignCard key={def.id} def={def} chapters={items} onOpen={setOpen} />
            ))}
          </div>
        </details>
      )}
      <CaseSheet item={open} onClose={() => setOpen(null)} />
    </>
  );
}

/** Una campaña como una caja de pruebas: portada, la línea de capítulos (cada uno abre el siguiente) y un botón
 *  para jugar el que toca. La lista de capítulos y el expediente del villano, plegados.
 *  Las especiales solo se juegan en su temporada: fuera de ella se ven cerradas, con la cuenta atrás. */
function CampaignCard({ def, chapters, onOpen }: { def: CampaignDef; chapters: ListItem[]; onOpen: (it: ListItem) => void }) {
  const { s, f } = useT();
  const txt = campaignText(s, def.id);
  const done = chapters.filter((c) => c.solved).length;
  const m = chapters.length;
  const season = def.season ? seasonInfo(def.season, today()) : null;
  const closed = !!season && !season.open;
  const next = chapters.find((c) => c.status === 'open');
  // Campañas adaptativas: el nivel y el tiempo a los que lo jugarías tú (⇅ si no es el escrito).
  const levelFor = useLevelFor();
  const lvlText = (c: Case) => {
    const l = levelFor(c);
    return `${s.diff[l]}${l !== c.difficulty ? ' ⇅' : ''}`;
  };
  const meta = (c: Case) => `${lvlText(c)} · ⏱ ${f(s.cases.minutes, { n: scaleMinutes(c.minutes, levelFor(c) - c.difficulty) })}`;
  const label = (it: ListItem) =>
    `${f(s.campaign.chapter, { n: it.chapter! })}: ${it.c.title} · ${it.solved ? s.cases.solved : it.status === 'locked' ? f(s.campaign.locked, { n: it.chapter! - 1 }) : lvlText(it.c)}`;
  return (
    <section
      className={`campaign ${def.season ? 'special' : ''} ${closed ? 'closed' : ''}`}
      style={campColor(def)}
      data-campaign={def.id}
      data-season={season ? (season.open ? 'open' : 'closed') : undefined}
    >
      <div className="campaign-top shot">
        <CoverStrip id={(next ?? chapters[closed ? 0 : m - 1])?.ref.id ?? ''} />
        <span className="campaign-cover" aria-hidden>
          {def.emoji}
        </span>
        <div className="campaign-head">
          <span className="campaign-kicker">{def.season ? s.campaign.special : s.campaign.title}</span>
          <h2>{txt.name}</h2>
          {season && <SeasonLine info={season} />}
        </div>
      </div>
      <p className="campaign-pitch">{txt.pitch}</p>
      {!closed && (
        <div className="chapter-track" style={{ ['--p' as string]: m > 1 ? Math.min(done, m - 1) / (m - 1) : 1 } as CSSProperties}>
          <ol>
            {chapters.map((it) => (
              <li key={it.ref.id}>
                <button
                  className={`track-node ${it.status}${it === next ? ' next' : ''}`}
                  data-node={it.chapter}
                  disabled={it.status === 'locked'}
                  aria-label={label(it)}
                  title={label(it)}
                  onClick={() => onOpen(it)}
                >
                  {it.solved ? '✔' : it.chapter}
                </button>
              </li>
            ))}
          </ol>
          <span className="sr-only">{f(s.campaign.progress, { n: done, m })}</span>
        </div>
      )}
      {!closed && next && (
        <button className="btn btn-primary btn-block campaign-next" data-act="campaign-next" data-case={next.ref.id} onClick={() => onOpen(next)}>
          <span className="cn-kicker">
            {done ? '▶' : '🚨'} {f(s.campaign.play, { n: next.chapter! })}
          </span>
          <span className="cn-title">
            {next.c.emoji} {next.c.title}
          </span>
          <span className="cn-meta" data-level={levelFor(next.c)}>
            {meta(next.c)}
          </span>
        </button>
      )}
      {!closed && !next && done === m && <p className="campaign-done">🏅 {txt.done}</p>}
      {(!closed || done > 0) && (
        <details className="dossier">
          <summary>
            📂 {s.campaign.chaptersAndDossier} · {done}/{m}
          </summary>
          {!closed && (
            <ol className="chapters">
              {chapters.map((it) => {
                const locked = it.status === 'locked';
                return (
                  <li key={it.ref.id}>
                    <button className={`chapter ${it.status}`} data-chapter={it.chapter} data-case={it.ref.id} disabled={locked} onClick={() => onOpen(it)}>
                      <span className="chapter-n">{it.chapter}</span>
                      {locked ? (
                        <span className="chapter-emoji" aria-hidden>
                          🔒
                        </span>
                      ) : (
                        <CoverPrint id={it.ref.id} c={it.c} clip={false} />
                      )}
                      <span className="chapter-main">
                        <b>{it.c.title}</b>
                        <span className="small">
                          {locked ? f(s.campaign.locked, { n: it.chapter! - 1 }) : meta(it.c)}
                        </span>
                      </span>
                      {it.solved && <span className="tag tag-solved">✔</span>}
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
          <p className="dossier-h">
            {def.emoji} {txt.dossier}
          </p>
          <p className="muted small">{s.campaign.dossierHint}</p>
          <ol className="dossier-list">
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
  const { profile, records, badges, assigned } = useLocal();
  const best = useMemo(() => (item ? caseBests(allRecords(records, badges)).find((b) => b.caseRef.id === item.ref.id && b.solves > 0) : undefined), [item, records, badges]);
  const [name, setName] = useState(profile.name);
  const [busy, setBusy] = useState(false);
  // En un iPad, «Abrir sala» pregunta antes si el iPad será el tablón para todos o un jugador más.
  const [askScreen, setAskScreen] = useState(false);
  useEffect(() => setName(local.get().profile.name), [item]);
  const online = useOnline();
  // El caso entero se carga al abrir su ficha: con él llega el texto de presentación (y se puede jugar en este móvil).
  const files = useCaseFiles();
  const ready = !!item && caseReady(item.ref, lang);
  useEffect(() => {
    if (item) ensureCase(item.ref, lang).catch(() => {});
  }, [item, lang]);
  const myLevel = useChapterLevel(item?.c);
  // Informe de la última partida de este caso en este dispositivo (fase 42).
  const saved = useMemo(() => (item ? lastReport(item.ref) : undefined), [item]);
  const savedCase = useMemo(() => (saved && caseReady(saved.input.caseRef, lang) ? buildCase(saved.input.caseRef, lang) : undefined), [saved, lang, files]);
  if (!item) return null;
  const c = (ready && buildCase(item.ref, lang)) || item.c;
  // Capítulo de campaña adaptado a tu rango (en la sala se ajusta a la media del equipo).
  const lvl = myLevel ?? c.difficulty;
  const seasonClosed = !!item.campaign && !campaignOpen(item.campaign, today());
  const fromTitle = item.from ? cardCase(item.from, lang)?.title : undefined;

  const solo = async () => {
    const n = name.trim();
    if (n) local.setProfile({ name: n });
    try {
      await ensureCase(item.ref, lang);
    } catch {
      return toast(s.errors.network, 'bad');
    }
    const code = createLocalRoom(item.ref, n || s.offline.defaultName, { ...levelOpts(), ...myDiplomas(), ...myAvatar() });
    navigate(`/room/${code}`);
  };
  const discard = async () => {
    if (await removeCase(item.ref, c.title, s, f)) onClose();
  };
  const create = async (tv: boolean) => {
    const n = name.trim();
    if (!tv && !n) {
      toast(s.join.yourName, 'bad');
      return;
    }
    if (n) local.setProfile({ name: n });
    setBusy(true);
    // La tele no juega: solo manda si el capítulo va «como está escrito».
    const lv = levelOpts();
    const r = await sendAction(undefined, { type: 'create', caseRef: item.ref, name: n, tv, ...(tv ? (lv.fixed ? { fixed: true } : {}) : { ...lv, ...myDiplomas(), ...myAvatar() }) });
    setBusy(false);
    if (!r.ok || !r.state) return toast(s.errors[r.error ?? 'generic'] ?? s.errors.generic, 'bad');
    setScreenUse(r.state.code, tv ? 'board' : 'player');
    navigate(tv ? `/tv/${r.state.code}` : `/room/${r.state.code}`);
  };

  return (
    <Sheet open onClose={onClose} title={<>{c.emoji} {c.title}</>}>
      <div className="case-sheet">
        <CoverHero id={item.ref.id} c={c}>
          <div className="folder-meta big" data-level={lvl}>
            <DiffPips level={lvl} label={s.diff[lvl]} />
            <span>⏱ {f(s.cases.minutes, { n: scaleMinutes(c.minutes, lvl - c.difficulty) })}</span>
            <span>👥 {s.cases.players}</span>
          </div>
        </CoverHero>
        {lvl !== c.difficulty && <p className="level-line moved">⇅ {f(s.level.forYou, { lvl: s.diff[c.difficulty] })}</p>}
        {item.campaign && (
          <p className="campaign-line">
            {item.campaign.emoji} {campaignText(s, item.campaign.id).name} · {f(s.campaign.chapterOf, { n: item.chapter!, m: item.campaign.chapters.length })}
          </p>
        )}
        <p className="place">📍 {c.place}</p>
        {item.ref.gen?.express && <p className="express-line">⚡ {EXPRESS[lang].about}</p>}
        {best && (
          <p className="case-best" data-case-best>
            🏆 {s.dossier.yourBest}: {best.bestTimeMs !== undefined && `⏱ ${formatDuration(best.bestTimeMs)}`}
            {best.bestScore !== undefined && ` · ${best.bestScore.toLocaleString(lang)}`} · {'★'.repeat(best.bestStars)}
            {'☆'.repeat(3 - best.bestStars)}
          </p>
        )}
        {saved && savedCase && (
          <details className="case-report" data-case-report>
            <summary>
              📋 {s.report.archive} <span className="muted small">· {formatDay(new Date(saved.at), lang)}</span>
            </summary>
            <ReportView c={savedCase} input={saved.input} />
            <ReconCard c={savedCase} />
          </details>
        )}
        {c.onlyLang && c.onlyLang !== lang && <p className="muted small">🇪🇸 {s.cases.onlyEs}</p>}
        {fromTitle && <p className="muted small">↳ {f(s.cases.fromCase, { title: fromTitle })}</p>}
        <div className="paper intro">
          {ready ? c.intro.map((p, i) => <p key={i}>{p}</p>) : <Loading />}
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
        {!item.campaign && !isHidden(assigned.find((a) => a.ref.id === item.ref.id) ?? {}) && (
          <button className="btn btn-ghost btn-block btn-discard" data-act="discard" onClick={discard}>
            🗑️ {s.cases.discard}
          </button>
        )}
      </div>
    </Sheet>
  );
}

function AchievementsTab() {
  const { s, lang } = useT();
  const { badges } = useLocal();
  const [open, setOpen] = useState<BadgeEntry | null>(null);

  return (
    <>
      <StationCard />
      <DossierSummary />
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
            const c = cardCase(b.caseRef, lang);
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
  const c = cardCase(badge.caseRef, lang);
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
  const speech = voiceSupported();
  // La prueba de voz usa la grabación del narrador si la hay.
  useEffect(() => {
    if (prefs.voice && prefs.realVoice) loadPack(lang, COMMON, true);
  }, [lang, prefs.voice, prefs.realVoice]);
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
      <section>
        <h3>{s.settings.music}</h3>
        <div className="seg">
          <button className={prefs.music ? 'active' : ''} data-act="music-on" onClick={() => setAudioPrefs({ music: true })}>
            🎷 {s.settings.on}
          </button>
          <button className={!prefs.music ? 'active' : ''} data-act="music-off" onClick={() => setAudioPrefs({ music: false })}>
            {s.settings.off}
          </button>
        </div>
        <p className="muted small">{s.settings.musicHint}</p>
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
          <h3>{s.settings.realVoice}</h3>
          <div className="seg">
            <button className={prefs.realVoice ? 'active' : ''} data-act="real-voice-on" onClick={() => setAudioPrefs({ realVoice: true })}>
              🎧 {s.settings.on}
            </button>
            <button className={!prefs.realVoice ? 'active' : ''} data-act="real-voice-off" onClick={() => setAudioPrefs({ realVoice: false })}>
              {s.settings.off}
            </button>
          </div>
          <p className="muted small">{s.settings.realVoiceHint}</p>
          {prefs.realVoice && lang === 'es' && <GenVoiceQuota s={s} />}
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
              const recorded = prefs.realVoice && !!findClip(NARRATOR.seed, s.settings.voiceSample);
              setVoiceTest(recorded || hasVoiceFor(lang) ? null : s.settings.noVoices);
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
  const t = useCoachText();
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
      <section className="set-name">
        <h3>{s.settings.name}</h3>
        <MyAvatarButton label />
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
      <section data-setting="guide">
        <h3>{t.setTitle}</h3>
        <div className="seg">
          {([undefined, 'on', 'off'] as const).map((g) => (
            <button key={g ?? 'auto'} className={profile.guide === g ? 'active' : ''} data-act={`guide-${g ?? 'auto'}`} aria-pressed={profile.guide === g} onClick={() => local.setProfile({ guide: g })}>
              {g === 'on' ? t.setOn : g === 'off' ? t.setOff : t.setAuto}
            </button>
          ))}
        </div>
        <p className="muted small">{t.setHint}</p>
      </section>
      <section data-setting="campaign-level">
        <h3>{s.level.title}</h3>
        <div className="seg">
          <button className={profile.campaignLevel !== 'written' ? 'active' : ''} data-act="level-adaptive" aria-pressed={profile.campaignLevel !== 'written'} onClick={() => local.setProfile({ campaignLevel: 'adaptive' })}>
            ⇅ {s.level.adaptive}
          </button>
          <button className={profile.campaignLevel === 'written' ? 'active' : ''} data-act="level-written" aria-pressed={profile.campaignLevel === 'written'} onClick={() => local.setProfile({ campaignLevel: 'written' })}>
            📕 {s.level.written}
          </button>
        </div>
        <p className="muted small">{s.level.hint}</p>
      </section>
      <FaultSettings />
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
      <section data-credits>
        <h3>{s.settings.credits}</h3>
        <p className="muted small">
          {s.settings.creditsBody}{' '}
          <a href="https://lifesciencedb.jp/bp3d/" target="_blank" rel="noreferrer">
            BodyParts3D
          </a>{' '}
          ·{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
            CC BY 4.0
          </a>
        </p>
      </section>
      <p className="muted small center">
        {s.brand} · {s.settings.about}
      </p>
    </div>
  );
}

/** Fase 84: avisar de un fallo, y los avisos mandados desde este móvil. */
function FaultSettings() {
  const t = FAULT[useT().lang];
  const [sent, setSent] = useState(sentFaults);
  useEffect(() => onFaultSent(() => setSent(sentFaults())), []);
  return (
    <section data-setting="faults">
      <h3>⚑ {t.title}</h3>
      <p className="muted small">{t.setHint}</p>
      <FaultButton />
      {sent.length > 0 && (
        <details className="fault-mine">
          <summary>
            {t.mine}: {sent.length}
          </summary>
          <p className="fault-codes">{sent.join(' · ')}</p>
          <button className="btn btn-ghost btn-sm" onClick={() => navigator.clipboard?.writeText(sent.join(' ')).then(() => toast(t.copied, 'good'), () => {})}>
            {t.copy}
          </button>
        </details>
      )}
    </section>
  );
}

/** Fase 40: cuánto queda de las voces de Azure de los casos generados este mes (unos 7.000 caracteres por caso). */
function GenVoiceQuota({ s }: { s: Strings }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    genVoiceQuota().then((q) => alive && q && setLeft(Math.max(0, Math.floor((q.cap - q.used) / 8000))));
    return () => {
      alive = false;
    };
  }, []);
  if (left === null) return null;
  return (
    <p className="muted small" data-test="gen-voice-quota">
      {fmt(s.settings.genVoiceQuota, { n: left })}
    </p>
  );
}
