// Herramienta «Notas»: botón flotante en todas las pantallas (menos la tele) que abre un bloc.
// Fuera de una sala, un bloc general. Dentro, «Mías» (solo en este móvil) y «Equipo» (lo ve toda la sala).
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { NOTE_MAX_CHARS, type Action, type ActionResponse, type Player, type RoomState } from '../game/types';
import { useT } from '../i18n';
import { fabPos, markNotesSeen, notesSeen, saveFabPos, useMyNotes } from '../lib/notes';
import { useLocal } from '../lib/storage';
import { PLAYER_COLORS } from './Art';
import { Sheet, feedback, toast } from './Kit';

export interface NotesRoom {
  code: string;
  state: RoomState;
  me?: Player;
  act: (a: Action) => Promise<ActionResponse>;
}

/** Altura por defecto: por encima de la barra de pestañas y de los botones fijos de abajo. */
const DEFAULT_BOTTOM = 92;

export function NotesFab({ room }: { room?: NotesRoom }) {
  const { s, f } = useT();
  const { profile } = useLocal();
  const [open, setOpen] = useState(false);
  const notes = room?.state.notes ?? [];
  const canTeam = !!room?.me;
  const [seen, setSeen] = useState(() => (room ? notesSeen(room.code) : 0));
  useEffect(() => setSeen(room ? notesSeen(room.code) : 0), [room?.code]);
  const unread = canTeam ? notes.filter((n) => n.by !== profile.playerId && n.at > seen).length : 0;
  const [tab, setTab] = useState<'mine' | 'team'>('mine');

  // Avisar (una vez por nota) cuando alguien comparte algo con el equipo.
  const lastCount = useRef(notes.length);
  useEffect(() => {
    if (notes.length > lastCount.current && notes.at(-1)?.by !== profile.playerId && !open) feedback('clue', 30);
    lastCount.current = notes.length;
  }, [notes.length]);

  // Con el bloc del equipo abierto, todo lo que llega queda leído.
  useEffect(() => {
    if (!open || tab !== 'team' || !room || !notes.length) return;
    const last = notes.at(-1)!.at;
    if (last > seen) {
      markNotesSeen(room.code, last);
      setSeen(last);
    }
  }, [open, tab, notes.length, room?.code]);

  // Hueco al final de la página para que el botón nunca tape lo último.
  useEffect(() => {
    document.body.classList.add('with-notes-fab');
    return () => document.body.classList.remove('with-notes-fab');
  }, []);

  // Arrastrar el botón arriba o abajo para que no tape nada.
  const [bottom, setBottom] = useState(() => fabPos() ?? DEFAULT_BOTTOM);
  const drag = useRef<{ y0: number; b0: number; moved: boolean } | null>(null);
  const clamp = (b: number) => Math.max(12, Math.min(window.innerHeight - 140, b));
  const onDown = (e: RPointerEvent<HTMLButtonElement>) => {
    drag.current = { y0: e.clientY, b0: bottom, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: RPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    const dy = d.y0 - e.clientY;
    if (!d.moved && Math.abs(dy) < 8) return;
    d.moved = true;
    setBottom(clamp(d.b0 + dy));
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.moved) {
      saveFabPos(bottom);
      return;
    }
    setTab(unread > 0 ? 'team' : tab);
    setOpen(true);
  };

  const label = unread > 0 ? `${s.notes.fab} · ${f(s.notes.newCount, { n: unread })}` : s.notes.fab;
  return (
    <>
      <button
        type="button"
        className={`notes-fab ${drag.current?.moved ? 'dragging' : ''}`}
        style={{ bottom: `calc(${bottom}px + env(safe-area-inset-bottom))` }}
        aria-label={label}
        aria-haspopup="dialog"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => (drag.current = null)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span aria-hidden>📝</span>
        <span className="notes-fab-label">{s.notes.fab}</span>
        {unread > 0 && (
          <span className="notes-badge" aria-hidden>
            {unread}
          </span>
        )}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={<>📝 {s.notes.fab}</>}>
        {canTeam && (
          <div className="seg notes-seg" role="tablist">
            <button role="tab" aria-selected={tab === 'mine'} className={tab === 'mine' ? 'active' : ''} onClick={() => setTab('mine')}>
              ✍️ {s.notes.mine}
            </button>
            <button role="tab" aria-selected={tab === 'team'} className={tab === 'team' ? 'active' : ''} onClick={() => setTab('team')}>
              👥 {s.notes.team}
              {notes.length > 0 && ` (${notes.length})`}
            </button>
          </div>
        )}
        {canTeam && tab === 'team' ? <TeamNotes room={room!} /> : <MyNotes scope={room?.code ?? 'general'} inRoom={!!room} />}
      </Sheet>
    </>
  );
}

function MyNotes({ scope, inRoom }: { scope: string; inRoom: boolean }) {
  const { s } = useT();
  const [text, setText] = useMyNotes(scope);
  return (
    <div className="my-notes">
      <textarea
        className="notes-paper"
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, 5000))}
        placeholder={s.notes.minePlaceholder}
        aria-label={s.notes.mine}
        spellCheck={false}
      />
      <p className="muted small">🔒 {inRoom ? s.notes.mineHintRoom : s.notes.mineHint}</p>
    </div>
  );
}

function TeamNotes({ room }: { room: NotesRoom }) {
  const { s, lang } = useT();
  const { profile } = useLocal();
  const notes = room.state.notes ?? [];
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    list.current?.lastElementChild?.scrollIntoView({ block: 'nearest' });
  }, [notes.length]);

  const send = async () => {
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true);
    const r = await room.act({ type: 'note', text: t });
    setBusy(false);
    if (!r.ok) return toast(s.errors[r.error ?? 'generic'] ?? s.errors.generic, 'bad');
    setText('');
    feedback('stamp', 20);
  };
  const remove = async (id: string) => {
    const r = await room.act({ type: 'unnote', id });
    if (!r.ok) toast(s.errors[r.error ?? 'generic'] ?? s.errors.generic, 'bad');
  };
  const clock = (at: number) => new Date(at).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="team-notes-wrap">
      {notes.length === 0 ? (
        <p className="muted center team-empty">{s.notes.teamEmpty}</p>
      ) : (
        <ul className="team-notes" ref={list}>
          {notes.map((n) => {
            const p = room.state.players.find((x) => x.id === n.by);
            const mine = n.by === profile.playerId;
            return (
              <li key={n.id} className={mine ? 'mine' : ''} style={{ ['--pc' as string]: PLAYER_COLORS[(p?.color ?? 0) % PLAYER_COLORS.length] }}>
                <div className="tn-head">
                  <b>{mine ? s.notes.you : (p?.name ?? '—')}</b>
                  <time>{clock(n.at)}</time>
                  {mine && (
                    <button className="tn-del" aria-label={s.notes.delete} onClick={() => remove(n.id)}>
                      ✕
                    </button>
                  )}
                </div>
                <p>{n.text}</p>
              </li>
            );
          })}
        </ul>
      )}
      <form
        className="team-note-form"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <textarea
          value={text}
          rows={2}
          maxLength={NOTE_MAX_CHARS}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          placeholder={s.notes.teamPlaceholder}
          aria-label={s.notes.teamPlaceholder}
        />
        <button className="btn btn-primary" disabled={!text.trim() || busy}>
          📌 {s.notes.add}
        </button>
      </form>
    </div>
  );
}

/** Notas del equipo en la pantalla compartida (solo lectura, las últimas). */
export function TeamNotesBoard({ state, limit = 8 }: { state: RoomState; limit?: number }) {
  const { s } = useT();
  const notes = (state.notes ?? []).slice(-limit);
  if (!notes.length) return null;
  return (
    <>
      <h2 className="section">📝 {s.notes.fab}</h2>
      <ul className="team-notes tv-notes">
        {notes.map((n) => {
          const p = state.players.find((x) => x.id === n.by);
          return (
            <li key={n.id} style={{ ['--pc' as string]: PLAYER_COLORS[(p?.color ?? 0) % PLAYER_COLORS.length] }}>
              <div className="tn-head">
                <b>{p?.name ?? '—'}</b>
              </div>
              <p>{n.text}</p>
            </li>
          );
        })}
      </ul>
    </>
  );
}
