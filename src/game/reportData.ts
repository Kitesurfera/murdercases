// Qué pistas señalan al culpable, cuáles dejan libre a cada inocente y cuáles despistan (fase 42).
import { CASE_REPORTS } from './cases/report.js';
import type { Case, CaseReportData } from './types.js';

/** Datos de pistas del caso: los generados los traen; los escritos, de la tabla. Solo ids que existen. */
export function reportData(c: Case): CaseReportData {
  const raw = c.report ?? CASE_REPORTS[c.id] ?? { key: [], clears: {} };
  const ok = (id: string) => id in c.clues;
  const sus = new Set(c.suspects.map((x) => x.id));
  const clears: Record<string, string[]> = {};
  for (const [sid, ids] of Object.entries(raw.clears)) if (sus.has(sid) && sid !== c.solution.suspectId) clears[sid] = ids.filter(ok);
  const decoys: Record<string, string> = {};
  for (const [cid, sid] of Object.entries(raw.decoys ?? {})) if (ok(cid) && sus.has(sid) && sid !== c.solution.suspectId) decoys[cid] = sid;
  // La llamada anónima (call.ts) libra a alguien más.
  if (c.call && ok('c-x-call')) clears[c.call.suspect] = [...(clears[c.call.suspect] ?? []), 'c-x-call'];
  return { key: raw.key.filter(ok), clears, decoys };
}
