// Expediente del detective (fase 18), en Logros: la ficha con el retrato del jugador, el rango por experiencia,
// y el expediente entero en una hoja (especialidades, roles, distinciones, récords, casos que se escaparon y la
// ficha para compartir).
import { useEffect, useMemo, useState } from "react";
import { LOOK_OUTFITS, type Look } from "../game/account";
import { CHAPTER_IDS } from "../game/campaign";
import { CATALOG_REFS, buildCase } from "../game/catalog";
import {
  AWARD_IDS,
  buildDossier,
  lookOf,
  lookPerson,
  type Dossier,
} from "../game/dossier";
import { formatDuration, useT } from "../i18n";
import { cardName, makeDossierCard } from "../lib/dossierCard";
import { navigate } from "../lib/router";
import { local, useLocal } from "../lib/storage";
import { DiffPips, Mugshot, RoleIcon } from "./Art";
import { Sheet, toast } from "./Kit";
import { WarrantCard } from "./Official";
import { DiplomaHall } from "./Diploma";

export function useDossier(): {
  d: Dossier;
  look: Look;
  name: string;
  playerId: string;
} {
  const { badges, records, profile, diplomas } = useLocal();
  const d = useMemo(() => buildDossier(records, badges, diplomas), [records, badges, diplomas]);
  return {
    d,
    look: lookOf(profile.look, profile.playerId),
    name: profile.name,
    playerId: profile.playerId,
  };
}

/** Lo de arriba de Logros: retrato, rango, experiencia y los números de siempre. */
export function DossierSummary() {
  const { s, f, lang } = useT();
  const { d, look, name, playerId } = useDossier();
  const [open, setOpen] = useState(false);
  const next = d.rank.next;
  return (
    <>
      <div className="rank-card dossier-card" data-dossier>
        <WarrantCard
          id={playerId}
          name={name}
          rank={s.ach.ranks[d.rank.index]}
          rankIndex={d.rank.index}
          photo={<Mugshot person={lookPerson(look, name)} size={84} />}
        />
        <div className="dossier-xp" data-xp={d.xp}>
          {f(s.dossier.xp, { n: d.xp.toLocaleString(lang) })}
        </div>
        <div className="progress">
          <i style={{ width: `${Math.round(d.rank.progress * 100)}%` }} />
        </div>
        <div className="muted small">
          {next !== undefined
            ? f(s.ach.nextRank, {
                rank: s.ach.ranks[d.rank.index + 1],
                n: (next - d.xp).toLocaleString(lang),
              })
            : s.dossier.topRank}
        </div>
        <div className="rank-stats">
          <div>
            <b>{d.solved}</b>
            <span>{s.ach.solved}</span>
          </div>
          <div>
            <b>{d.stars}</b>
            <span>{s.ach.stars}</span>
          </div>
          <div>
            <b>{d.streak.current}</b>
            <span>{s.dossier.streak}</span>
          </div>
          <div data-diplomas={d.diplomas.length}>
            <b>{d.diplomas.length}</b>
            <span>{s.academy.hall.stat}</span>
          </div>
        </div>
        <button
          className="btn btn-primary btn-block"
          data-act="dossier"
          onClick={() => setOpen(true)}
        >
          🗂️ {s.dossier.open}
        </button>
      </div>
      <DossierSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function PortraitEditor({ look }: { look: Look }) {
  const { s } = useT();
  const set = (p: Partial<Look>) =>
    local.setProfile({ look: { ...look, ...p } });
  return (
    <div
      className="look-edit"
      data-look={`${look.seed}-${look.g}-${look.outfit}`}
    >
      <div className="look-row">
        <button
          className="btn btn-ghost"
          data-act="look-face"
          onClick={() => set({ seed: (look.seed * 7919 + 104729) % 100000 })}
        >
          🎲 {s.dossier.otherFace}
        </button>
        <div className="seg" role="group" aria-label={s.dossier.portrait}>
          <button
            className={look.g === "f" ? "active" : ""}
            aria-pressed={look.g === "f"}
            aria-label={s.dossier.female}
            data-act="look-f"
            onClick={() => set({ g: "f" })}
          >
            ♀
          </button>
          <button
            className={look.g === "m" ? "active" : ""}
            aria-pressed={look.g === "m"}
            aria-label={s.dossier.male}
            data-act="look-m"
            onClick={() => set({ g: "m" })}
          >
            ♂
          </button>
        </div>
      </div>
      <div
        className="chips look-outfits"
        role="group"
        aria-label={s.dossier.outfitLabel}
      >
        {LOOK_OUTFITS.map((o) => (
          <button
            key={o}
            className={`chip ${look.outfit === o ? "active" : ""}`}
            aria-pressed={look.outfit === o}
            data-outfit={o}
            onClick={() => set({ outfit: o })}
          >
            {s.dossier.outfits[o]}
          </button>
        ))}
      </div>
    </div>
  );
}

function ShareCard({
  d,
  look,
  name,
}: {
  d: Dossier;
  look: Look;
  name: string;
}) {
  const { s, lang } = useT();
  const [busy, setBusy] = useState(false);
  const [card, setCard] = useState<{ url: string; file: File } | null>(null);
  useEffect(() => () => void (card && URL.revokeObjectURL(card.url)), [card]);
  // Si cambia el retrato o el expediente, la ficha hecha ya no vale.
  useEffect(() => setCard(null), [look.seed, look.g, look.outfit, d.xp, name]);
  const make = async () => {
    setBusy(true);
    try {
      const blob = await makeDossierCard({ dossier: d, look, name, s, lang });
      setCard({
        url: URL.createObjectURL(blob),
        file: new File([blob], cardName(name), { type: "image/png" }),
      });
    } catch {
      toast(s.dossier.failed, "bad");
    }
    setBusy(false);
  };
  const canShare =
    !!card &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [card.file] });
  if (!card)
    return (
      <button
        className="btn btn-primary btn-block"
        data-act="dossier-card"
        disabled={busy}
        onClick={make}
      >
        {busy ? s.dossier.making : `🪪 ${s.dossier.share}`}
      </button>
    );
  return (
    <div className="poster-sheet">
      <img
        className="poster-img"
        src={card.url}
        alt={`${s.dossier.cardTitle}: ${name}`}
        data-card-img
      />
      <div className="poster-actions">
        {canShare && (
          <button
            className="btn btn-primary"
            onClick={() =>
              navigator
                .share({ files: [card.file], title: s.dossier.cardTitle })
                .catch(() => {})
            }
          >
            📤 {s.poster.share}
          </button>
        )}
        <a
          className={`btn ${canShare ? "btn-ghost" : "btn-primary"}`}
          data-act="card-download"
          href={card.url}
          download={card.file.name}
        >
          ⬇️ {s.poster.download}
        </a>
      </div>
      {canShare && <p className="muted small">{s.poster.hint}</p>}
    </div>
  );
}

/** Clip de alambre que sujeta la foto a la hoja del expediente. */
function PaperClip() {
  return (
    <svg
      className="paperclip"
      viewBox="0 0 24 64"
      width={22}
      height={58}
      aria-hidden
    >
      <path
        d="M8 54 V12 a6 6 0 0 1 12 0 V50 a9 9 0 0 1 -18 0 V18"
        fill="none"
        stroke="#9aa3ad"
        strokeWidth={2.4}
        strokeLinecap="round"
      />
      <path
        d="M8 54 V12 a6 6 0 0 1 12 0 V50 a9 9 0 0 1 -18 0 V18"
        fill="none"
        stroke="#eef2f6"
        strokeWidth={0.8}
        strokeLinecap="round"
        opacity={0.8}
        transform="translate(-0.6 -0.4)"
      />
    </svg>
  );
}

const pct = (x: number) => `${Math.round(x * 100)} %`;

export function DossierSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { s, f, lang } = useT();
  const { d, look, name } = useDossier();
  const { assigned } = useLocal();
  const [allCases, setAllCases] = useState(false);
  if (!open) return null;
  const canOpen = (id: string) =>
    CATALOG_REFS.some((r) => r.id === id) ||
    CHAPTER_IDS.has(id) ||
    assigned.some((a) => a.ref.id === id);
  const cases = allCases ? d.cases : d.cases.slice(0, 8);
  const legacy = d.records.some((r) => r.legacy);
  return (
    <Sheet open onClose={onClose} title={`🗂️ ${s.dossier.title}`}>
      <div className="dossier" data-dossier-sheet>
        <div className="dossier-top">
          <div className="clipped-photo">
            <Mugshot person={lookPerson(look, name)} size={150} />
            <PaperClip />
          </div>
          <div className="dossier-id">
            {name && <div className="dossier-name big">{name}</div>}
            <div className="rank-name">{s.ach.ranks[d.rank.index]}</div>
            <div className="dossier-xp">
              {f(s.dossier.xp, { n: d.xp.toLocaleString(lang) })}
            </div>
            <div className="progress">
              <i style={{ width: `${Math.round(d.rank.progress * 100)}%` }} />
            </div>
            <div className="muted small">
              {d.rank.next !== undefined
                ? f(s.ach.nextRank, {
                    rank: s.ach.ranks[d.rank.index + 1],
                    n: (d.rank.next - d.xp).toLocaleString(lang),
                  })
                : s.dossier.topRank}
            </div>
          </div>
        </div>
        <PortraitEditor look={look} />

        <dl className="dossier-nums">
          {(
            [
              [s.dossier.played, d.played],
              [s.dossier.solved, d.solved],
              [s.dossier.stars, d.stars],
              [
                s.dossier.best,
                d.bestScore ? d.bestScore.toLocaleString(lang) : "—",
              ],
              [s.dossier.duty, formatDuration(d.dutyMs)],
              [
                s.dossier.streak,
                `${d.streak.current} · ${s.dossier.bestStreak.toLowerCase()} ${d.streak.best}`,
              ],
            ] as [string, string | number][]
          ).map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>

        <h3 className="section">{s.dossier.specialties}</h3>
        <div className="specs">
          {d.specialties.map((sp) => (
            <div
              key={sp.id}
              className={`spec tier-${sp.tier}`}
              data-spec={sp.id}
              data-count={sp.count}
            >
              <span className="spec-icon" aria-hidden>
                {sp.icon}
              </span>
              <div className="spec-body">
                <b>
                  {s.dossier.spec[sp.id][0]}{" "}
                  {sp.tier > 0 && (
                    <span className="spec-tier">
                      {s.dossier.tiers[sp.tier]}
                    </span>
                  )}
                </b>
                <span className="muted small">{s.dossier.spec[sp.id][1]}</span>
                {sp.next !== undefined ? (
                  <>
                    <div className="progress thin">
                      <i
                        style={{
                          width: `${Math.min(100, (sp.count / sp.next) * 100)}%`,
                        }}
                      />
                    </div>
                    <span className="muted small">
                      {f(s.dossier.specNext, {
                        n: sp.count,
                        m: sp.next,
                        tier: s.dossier.tiers[sp.tier + 1],
                      })}
                    </span>
                  </>
                ) : (
                  <span className="muted small">
                    {f(s.dossier.specMax, { n: sp.count })}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        <h3 className="section">{s.dossier.byRole}</h3>
        <table className="role-table">
          <thead>
            <tr>
              <th />
              <th>{s.dossier.games}</th>
              <th>{s.dossier.tasks}</th>
              <th>{s.dossier.accuracy}</th>
            </tr>
          </thead>
          <tbody>
            {d.roles.map((r) => (
              <tr
                key={r.role}
                className={r.role === d.favourite ? "fav" : ""}
                data-role-row={r.role}
                data-games={r.games}
              >
                <th scope="row">
                  <RoleIcon role={r.role} /> {s.roles[r.role]}
                  {r.role === d.favourite && (
                    <span title={s.dossier.favourite}> ★</span>
                  )}
                </th>
                <td>{r.games}</td>
                <td>{r.tasks}</td>
                <td>{r.accuracy !== undefined ? pct(r.accuracy) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <DiplomaHall
          diplomas={d.diplomas}
          name={name}
          onGo={() => {
            onClose();
            navigate("/?tab=academy");
          }}
        />

        <h3 className="section">{s.dossier.awards}</h3>
        <div className="award-chips">
          {AWARD_IDS.map((a) => (
            <span
              key={a}
              className={`award-chip ${d.awards[a] ? "" : "none"}`}
              data-award={a}
              title={s.result.award[a][1]}
            >
              {s.result.award[a][0]} <b>×{d.awards[a]}</b>
            </span>
          ))}
        </div>

        <h3 className="section">{s.dossier.records}</h3>
        {d.cases.length === 0 ? (
          <p className="muted">{s.dossier.noRecords}</p>
        ) : (
          <ul className="case-records">
            {cases.map((b) => {
              const c = buildCase(b.caseRef, lang);
              return (
                <li key={b.caseRef.id} data-record={b.caseRef.id}>
                  <span className="cr-title">
                    {c?.emoji ?? "📁"} {c?.title ?? "?"}
                  </span>
                  <DiffPips level={b.difficulty} label={s.diff[b.difficulty]} />
                  <span className="cr-best">
                    {b.bestTimeMs !== undefined
                      ? `⏱ ${formatDuration(b.bestTimeMs)}`
                      : "—"}
                    {b.bestScore !== undefined &&
                      ` · ${b.bestScore.toLocaleString(lang)}`}
                    {b.solves > 0 &&
                      ` · ${"★".repeat(b.bestStars)}${"☆".repeat(3 - b.bestStars)}`}
                  </span>
                  <span className="muted small">
                    {f(s.dossier.plays, { n: b.plays, m: b.solves })}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {d.cases.length > 8 && !allCases && (
          <button
            className="btn btn-ghost btn-block"
            onClick={() => setAllCases(true)}
          >
            {f(s.dossier.more, { n: d.cases.length })}
          </button>
        )}

        {d.missed.length > 0 && (
          <>
            <h3 className="section">{s.dossier.missed}</h3>
            <p className="muted small">{s.dossier.missedHint}</p>
            <ul className="case-records missed">
              {d.missed.slice(0, 10).map((r) => {
                const c = buildCase(r.caseRef, lang);
                return (
                  <li key={r.caseRef.id} data-missed={r.caseRef.id}>
                    <span className="cr-title">
                      {c?.emoji ?? "📁"} {c?.title ?? "?"}
                    </span>
                    <DiffPips
                      level={r.difficulty}
                      label={s.diff[r.difficulty]}
                    />
                    {canOpen(r.caseRef.id) && (
                      <button
                        className="btn btn-ghost btn-retry"
                        data-act="retry"
                        onClick={() => {
                          onClose();
                          navigate(
                            `/?open=${encodeURIComponent(r.caseRef.id)}`,
                          );
                        }}
                      >
                        ↻ {s.dossier.retry}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {legacy && <p className="muted small">ℹ️ {s.dossier.legacy}</p>}
        <ShareCard d={d} look={look} name={name} />
      </div>
    </Sheet>
  );
}
