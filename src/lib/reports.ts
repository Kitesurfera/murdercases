// Informes de las últimas partidas (fase 42), guardados en este dispositivo para verlos desde el archivo de casos.
// Se guarda lo justo para volver a construir el informe (el caso se rehace con su referencia, en el idioma de ahora).
// Vive en su propia clave: no viaja a la cuenta (es un recuerdo, no progreso) y, si falla el almacenamiento, no pasa nada.
import type { ReportInput } from '../game/report';
import type { CaseRef, RoomState } from '../game/types';

const KEY = 'murdercase:reports:v1';
/** Informes que se guardan como mucho (los más recientes). */
export const MAX_REPORTS = 24;

export interface SavedReport {
  at: number;
  input: ReportInput;
}

/** Lo que se guarda de una sala terminada: sin chat, notas, audio ni nada que no use el informe. */
export function slimRoom(s: RoomState): ReportInput {
  return {
    code: s.code,
    caseRef: s.caseRef,
    players: s.players.map(({ id, name, color, roles, joinedAt, seenAt }) => ({ id, name, color, roles, joinedAt, seenAt })),
    solved: s.solved,
    accusations: s.accusations,
    log: s.log.filter((e) => e.kind === 'mistake' || e.kind === 'hint' || e.kind === 'assist' || e.kind === 'pin' || e.kind === 'reveal' || e.kind === 'theory'),
    ...(s.startedAt !== undefined ? { startedAt: s.startedAt } : {}),
    ...(s.endedAt !== undefined ? { endedAt: s.endedAt } : {}),
    ...(s.result ? { result: s.result } : {}),
    ...(s.pins ? { pins: s.pins } : {}),
    ...(s.vote ? { vote: s.vote } : {}),
  };
}

export function loadReports(): SavedReport[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(raw) ? raw.filter((r) => r && typeof r.at === 'number' && r.input?.caseRef?.id) : [];
  } catch {
    return [];
  }
}

/** Guarda el informe de una sala terminada (una vez por sala; si ya estaba, lo sustituye). */
export function saveReport(s: RoomState): void {
  try {
    const rest = loadReports().filter((r) => !(r.input.code === s.code && r.input.caseRef.id === s.caseRef.id));
    const next = [{ at: s.endedAt ?? Date.now(), input: slimRoom(s) }, ...rest].sort((a, b) => b.at - a.at).slice(0, MAX_REPORTS);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* sin almacenamiento: el informe solo se ve al terminar */
  }
}

/** El último informe guardado de un caso (por su id). */
export function lastReport(ref: CaseRef): SavedReport | undefined {
  return loadReports().find((r) => r.input.caseRef.id === ref.id);
}
