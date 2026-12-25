// Una línea de la radio del equipo (en el móvil y en la cinta de la tele).
import { HOME_UI } from '../i18n/home';
import { findTask } from '../game/engine';
import type { Case, LogEntry, RoomState } from '../game/types';
import { langOf } from '../i18n';
import type { Strings } from '../i18n/base';
import { DUO } from '../i18n/duo';
import { FORM } from '../i18n/form';
import { THEORY } from '../i18n/theory';

export function radioLine(e: LogEntry, c: Case, state: RoomState, s: Strings): string {
  const name = state.players.find((p) => p.id === e.by)?.name ?? '?';
  const fmt = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
  const task = e.task ? findTask(c, e.task) : undefined;
  switch (e.kind) {
    case 'join':
      return fmt(s.radio.join, { name });
    case 'leave':
      return fmt(s.radio.leave, { name });
    case 'start':
      return s.radio.start;
    case 'solve':
      return fmt(s.radio.solve, { name, role: task ? s.roles[task.role] : '', task: task?.title ?? '' });
    case 'hint':
      return fmt(s.radio.hint, { name, task: task?.title ?? '' });
    case 'mistake':
      return fmt(s.radio.mistake, { name, task: task?.title ?? '' });
    case 'accuse':
      return e.ok ? fmt(s.radio.accuseOk, { name }) : fmt(s.radio.accuseFail, { name });
    case 'end':
      return s.radio.end;
    case 'role':
      return fmt(s.radio.role, { name, role: e.role ? s.roles[e.role] : '' });
    case 'pin': {
      const suspect = e.suspect ? c.suspects.find((x) => x.id === e.suspect)?.name : undefined;
      return suspect ? fmt(s.radio.pin, { name, suspect }) : fmt(s.radio.unpin, { name });
    }
    case 'cast':
      // A distancia, un interrogatorio se emite al equipo (no a la tele).
      if (state.remote && task?.kind === 'interview') return fmt(s.remote.liveOn, { name, suspect: c.suspects.find((x) => x.id === task.suspectId)?.name ?? '' });
      return fmt(s.radio.cast, { name, task: task?.title ?? '' });
    case 'vote':
      return fmt(e.team ? s.radio.voteTeam : s.radio.vote, { name });
    case 'reveal':
      return e.team ? s.radio.revealTeam : s.radio.reveal;
    case 'theory':
      return `🎬 ${fmt(e.ok ? THEORY[langOf(s)].proven : THEORY[langOf(s)].failed, { name })}`;
    case 'warrant':
      return `⚖️ ${fmt(e.ok ? HOME_UI[langOf(s)].radioYes : HOME_UI[langOf(s)].radioNo, { x: c.suspects.find((x) => x.id === e.suspect)?.name ?? '' })}`;
    case 'form':
      return `📋 ${fmt(e.ok ? FORM[langOf(s)].radioFew : FORM[langOf(s)].radioMany, { name })}`;
    case 'duo': {
      const T = DUO[langOf(s)];
      const other = state.players.find((p) => p.id === e.with)?.name;
      return `📖 ${fmt(e.ok ? (other ? T.radioWith : T.radioAlone) : T.radioFail, { name, with: other ?? '', task: task?.title ?? '' })}`;
    }
    case 'level':
      return `⇅ ${e.dir === 1 ? s.level.tightRadio : s.level.easeRadio}`;
    case 'assist':
      return `🧮 ${fmt(s.level.assistRadio, { name, task: task?.title ?? '' })}`;
  }
}
