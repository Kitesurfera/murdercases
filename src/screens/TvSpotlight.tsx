// «Lo nuevo en grande»: cada pista nueva ocupa la tele mientras el narrador la lee (la voz sale con ella) y
// luego vuela al tablón. Los hilos nuevos, las notas del equipo y la cronología desbloqueada salen en
// un aviso más pequeño arriba. Al abrir la tele a mitad de partida no se repite lo que ya había.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { boardClues, timelineUnlocked } from '../game/engine';
import { unread } from '../game/call';
import { clueHeadline } from '../game/headline';
import { TWIST_TEXT, callLine } from '../game/twistText';
import { foundTwists, type FoundTwist } from '../game/twists';
import type { Case, RoleId, RoomState } from '../game/types';
import { useT } from '../i18n';
import { PLAYER_COLORS, RoleIcon } from '../ui/Art';
import { clueMs, noteSize } from '../lib/tvLayout';
import { fitText, onFontsReady, type Stage } from '../lib/tvDevice';
import { audioPrefs, sfx } from '../lib/sfx';
import { NARRATOR, clueSpeech } from '../lib/speechLines';
import { SAY_AFTER, spokenMs } from '../lib/storyTime';
import { playScene } from '../lib/tvScenes';
import { speechMs } from '../lib/voice';
import { TWIST_AT, twistMs } from '../lib/twistTime';
import { TwistScene } from '../ui/TwistScene';
import { reducedMotion } from '../lib/motion';

interface ClueEv {
  id: string;
  text: string;
  name: string;
  color: string;
  role: RoleId;
  task: string;
  /** Si es un giro (fase 49), sale su escena en vez de la nota. */
  tw?: FoundTwist;
  /** Si llegó por una llamada (story.ts): quién llama. */
  call?: string;
}
interface BannerEv {
  id: string;
  icon: string;
  text: string;
  color?: string;
}

const FLY_MS = 700;
const BANNER_MS = 8000;
/** Con voz, una pista se queda como poco esto (ms). */
const CLUE_MIN = 5500;
/** Lo que se queda en pantalla: una pista, lo que se tarda en leerla; un giro, además su montaje. */
const holdMs = (e: ClueEv) => (e.tw ? twistMs(e.text) : clueMs(e.text));
const clip = (t: string, n = 70) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);

export function TvSpotlight({ c, state, lite, stage, voice, hold }: { hold?: boolean; c: Case; state: RoomState; lite: boolean; stage: Stage; voice: boolean }) {
  const { s, f, lang } = useT();
  const board = boardClues(c, state);
  const player = (id?: string) => state.players.find((p) => p.id === id);
  const colorOf = (id?: string) => {
    const p = player(id);
    return p ? PLAYER_COLORS[p.color] : '#999';
  };

  const [clues, setClues] = useState<ClueEv[]>([]);
  const [banners, setBanners] = useState<BannerEv[]>([]);
  const [leaving, setLeaving] = useState(false);

  // Lo que ya estaba al abrir la tele no se anuncia.
  const seenClues = useRef<Set<string> | null>(null);
  const seenNotes = useRef<Set<string> | null>(null);
  const logAt = useRef<number | null>(null);
  const tlOpen = useRef<boolean | null>(null);

  useEffect(() => {
    const clueIds = board.map((b) => b.clue.id);
    const noteIds = (state.notes ?? []).map((n) => n.id);
    const lastAt = state.log.length ? state.log[state.log.length - 1].at : 0;
    const open = timelineUnlocked(c, state);
    if (seenClues.current === null) {
      seenClues.current = new Set(clueIds);
      seenNotes.current = new Set(noteIds);
      logAt.current = lastAt;
      tlOpen.current = open;
      return;
    }
    const newClues: ClueEv[] = [];
    const twists = new Map(foundTwists(c, state).map((t) => [t.clue, t]));
    for (const b of board) {
      if (seenClues.current.has(b.clue.id)) continue;
      seenClues.current.add(b.clue.id);
      newClues.push({ id: b.clue.id, text: b.clue.text, name: player(b.by)?.name ?? '?', color: colorOf(b.by), role: b.task.role, task: b.task.title, tw: twists.get(b.clue.id), call: b.call && callLine(c, b.call, TWIST_TEXT[lang]) });
    }
    // Si una tarea destapa varias pistas a la vez, el giro va primero.
    newClues.sort((a, b) => Number(!!b.tw) - Number(!!a.tw));
    const newBanners: BannerEv[] = [];
    for (const e of state.log) {
      if (e.at <= logAt.current!) continue;
      if (e.kind === 'pin' && e.suspect && e.clue) {
        const sus = c.suspects.find((x) => x.id === e.suspect);
        const clue = c.clues[e.clue];
        if (sus && clue) newBanners.push({ id: `pin-${e.at}-${e.clue}`, icon: '🧵', color: colorOf(e.by), text: f(s.tv.pinned, { name: player(e.by)?.name ?? '?', clue: clip(clueHeadline(clue), 70), suspect: sus.name }) });
      }
      // Campañas adaptativas: el capítulo se ajusta en directo.
      if (e.kind === 'level') newBanners.push({ id: `level-${e.at}`, icon: '⇅', text: e.dir === 1 ? s.level.tightToast : s.level.easeToast });
    }
    logAt.current = Math.max(logAt.current!, lastAt);
    for (const n of state.notes ?? []) {
      if (seenNotes.current!.has(n.id)) continue;
      seenNotes.current!.add(n.id);
      newBanners.push({ id: `note-${n.id}`, icon: '📝', color: colorOf(n.by), text: `${f(s.tv.teamNote, { name: player(n.by)?.name ?? '?' })}: ${clip(n.text, 110)}` });
    }
    if (open && !tlOpen.current) newBanners.push({ id: 'timeline', icon: '🕰️', text: s.tv.timelineOpen });
    tlOpen.current = open;
    if (newClues.length) setClues((q) => [...q, ...newClues]);
    if (newBanners.length) setBanners((q) => [...q, ...newBanners]);
  }, [state.rev]);

  // La pista de turno: se queda su tiempo y luego vuela al tablón.
  // (Mientras suena la llamada anónima, espera y empieza de nuevo después.)
  const cur = hold ? undefined : clues[0];
  // La barra de tiempo de la nota: lo que va a tardar la voz (o en leerse).
  const [bar, setBar] = useState(0);
  useEffect(() => {
    if (!cur) return;
    setLeaving(false);
    setBar(clueMs(cur.text));
    const lines = clueSpeech(cur.text, s);
    // La llamada anónima y el registro no están grabados: con voces realistas, no se leen (la voz del aparato desentona).
    const read = voice && !(unread(cur.id) && audioPrefs().realVoice);
    let t1: ReturnType<typeof setTimeout> | undefined;
    let alive = true;
    // La voz sale con la nota (en un giro, cuando sale su texto) y la nota no se va hasta que acaba.
    if (read && !cur.tw) void speechMs(lines, lang, NARRATOR).then((x) => alive && setBar(spokenMs(x.ms, CLUE_MIN)));
    const off = playScene(
      { ms: holdMs(cur), say: lines, after: cur.tw ? TWIST_AT.text + 250 : SAY_AFTER, gap: cur.tw ? 1300 : undefined, min: cur.tw ? TWIST_AT.stamp + 2500 : CLUE_MIN },
      { voice: read, lang, speak: { interrupt: 'narrator' } },
      () => {
        setLeaving(true);
        t1 = setTimeout(() => setClues((q) => q.slice(1)), lite ? 0 : FLY_MS);
      },
    );
    // El golpe de orquesta cae con el título; el tampón, con el sello.
    let t3: ReturnType<typeof setTimeout> | undefined;
    if (cur.tw) {
      sfx('twist');
      if (!lite) t3 = setTimeout(() => sfx('stamp'), TWIST_AT.stamp + 120);
    }
    return () => {
      alive = false;
      off();
      clearTimeout(t1);
      clearTimeout(t3);
    };
  }, [cur?.id, lite]);

  const spotRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const fit = () => spotRef.current && fitText(spotRef.current.querySelectorAll<HTMLElement>('.tv-spot-note p'), 32);
    fit();
    return onFontsReady(fit);
  }, [cur?.id]);

  const ban = banners[0];
  useEffect(() => {
    if (!ban) return;
    const t = setTimeout(() => setBanners((q) => q.slice(1)), BANNER_MS);
    return () => clearTimeout(t);
  }, [ban?.id]);

  return (
    <>
      {ban && (
        <div key={ban.id} className="tv-banner" role="status" style={{ ['--pc' as string]: ban.color ?? 'var(--tape)' }} data-banner={ban.id.split('-')[0]}>
          <span className="tv-banner-icon" aria-hidden>
            {ban.icon}
          </span>
          <span>{ban.text}</span>
        </div>
      )}
      {cur?.tw && (
        <div key={cur.id} className="tv-twist" role="alert" data-spot={cur.id}>
          <TwistScene c={c} state={state} tw={cur.tw} w={stage.w} h={stage.h} still={lite || reducedMotion()} leaving={leaving} />
        </div>
      )}
      {cur && !cur.tw && (
        <div className={`tv-spot ${leaving ? 'leaving' : ''}`} role="alert" data-spot={cur.id} ref={spotRef}>
          <div className={`tv-spot-note size-${noteSize(cur.text)}`} style={{ ['--pc' as string]: cur.color }}>
            <i className="pin" />
            <div className="tv-spot-head">{cur.call ? `☎️ ${TWIST_TEXT[lang].kinds.call}` : `📌 ${s.tv.newClue}`}</div>
            <p>{cur.text}</p>
            <div className="tv-spot-by">
              {cur.call ?? (
                <>
                  <RoleIcon role={cur.role} /> {f(s.play.foundBy, { name: cur.name, role: s.roles[cur.role] })} · «{cur.task}»
                </>
              )}
            </div>
            {!lite && <i className="tv-spot-timer" style={{ animationDuration: `${bar || clueMs(cur.text)}ms` }} />}
            {clues.length > 1 && <span className="tv-spot-more">+{clues.length - 1}</span>}
          </div>
        </div>
      )}
    </>
  );
}
