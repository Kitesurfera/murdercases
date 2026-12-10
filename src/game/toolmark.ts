// Marcas de herramienta (fase 34): quien entró forzó la puerta (o una ventana, o un cajón) con una herramienta de punta
// plana. En el marco quedó su huella, y el inspector saca un molde de silicona. Se compara así:
//  · Anchura: la punta deja una marca tan ancha como ella. Se mide con la pinza (calibre); las herramientas de otra
//    anchura quedan fuera.
//  · Muescas: el filo de cada herramienta tiene mellas propias (golpes, desgaste) que dejan una raya en la marca. Con
//    cada herramienta que queda se hace una marca de prueba en una placa de plomo y se pone debajo del molde: solo la
//    buena tiene las rayas en el mismo sitio.
// En automático la pinza se pega al borde, la app tacha las anchuras que no son y cuenta las rayas que casan; en manual
// se mide a ojo, hay herramientas que se quedan a un milímetro y una de la misma anchura que solo falla por una muesca.
// Todo es puro y determinista.
import type { Rng } from './rng.js';
import type { ToolKind, ToolRef, ToolmarkSpec } from './types.js';

/** Anchuras posibles de la punta (mm), por herramienta. */
export const TOOL_WIDTHS: Record<ToolKind, number[]> = {
  screwdriver: [6, 7, 8, 9, 10],
  chisel: [12, 13, 14, 16, 18],
  crowbar: [16, 18, 19, 20, 22],
};
export const TOOL_KINDS = Object.keys(TOOL_WIDTHS) as ToolKind[];

/** Dos rayas casan si caen a esta distancia como mucho (en % de la anchura). */
export const NICK_TOL = 3;

export const toolmarkAnswer = (d: ToolmarkSpec) => d.match;
export const toolmarkOptionIds = (d: ToolmarkSpec) => d.tools.map((t) => t.id);
export const markTool = (d: ToolmarkSpec) => d.tools.find((t) => t.id === d.match)!;
/** Anchura de la marca del marco (la de la herramienta buena). */
export const markWidth = (d: ToolmarkSpec) => markTool(d).width;

/** Si la medida de la pinza vale: a medio milímetro como mucho. */
export const widthOk = (d: ToolmarkSpec, mm: number) => Math.abs(mm - markWidth(d)) <= 0.5;

/** Cuántas muescas de la herramienta casan con las rayas de la marca, y cuántas hay en total (las dos listas). */
export function nickMatch(d: ToolmarkSpec, toolId: string): { hit: number; total: number } {
  const t = d.tools.find((x) => x.id === toolId);
  const mark = markTool(d);
  if (!t) return { hit: 0, total: mark.nicks.length };
  if (t.width !== mark.width) return { hit: 0, total: Math.max(t.nicks.length, mark.nicks.length) };
  const used = new Set<number>();
  let hit = 0;
  for (const n of mark.nicks) {
    const j = t.nicks.findIndex((x, i) => !used.has(i) && Math.abs(x - n) <= NICK_TOL);
    if (j >= 0) {
      used.add(j);
      hit++;
    }
  }
  return { hit, total: Math.max(t.nicks.length, mark.nicks.length) };
}

/** Si la herramienta encaja del todo con la marca (misma anchura y todas las rayas en su sitio). */
export const toolFits = (d: ToolmarkSpec, toolId: string) => {
  const m = nickMatch(d, toolId);
  return m.hit === m.total && d.tools.find((x) => x.id === toolId)?.width === markWidth(d);
};

/** Comprobaciones para los casos escritos y el generador. */
export function toolmarkErrors(d: ToolmarkSpec): string[] {
  const errs: string[] = [];
  if (!['door', 'window', 'drawer'].includes(d.place)) errs.push(`sitio ${d.place} desconocido`);
  if (d.tools.length < 2) errs.push('hacen falta al menos dos herramientas');
  if (new Set(d.tools.map((t) => t.id)).size !== d.tools.length) errs.push('herramientas repetidas');
  for (const t of d.tools) {
    if (!TOOL_WIDTHS[t.tool]) errs.push(`${t.id}: herramienta ${t.tool} desconocida`);
    else if (!TOOL_WIDTHS[t.tool].includes(t.width)) errs.push(`${t.id}: anchura ${t.width} mm imposible para ${t.tool}`);
    if (t.nicks.length < 2 || t.nicks.length > 5) errs.push(`${t.id}: entre dos y cinco muescas`);
    if (t.nicks.some((n) => n < 6 || n > 94)) errs.push(`${t.id}: muesca fuera del filo`);
    const sorted = [...t.nicks].sort((a, b) => a - b);
    if (sorted.some((n, i) => i > 0 && n - sorted[i - 1] < 10)) errs.push(`${t.id}: muescas demasiado juntas`);
  }
  if (!d.tools.some((t) => t.id === d.match)) errs.push(`la herramienta ${d.match} no está entre las requisadas`);
  if (errs.length) return errs;
  const fits = d.tools.filter((t) => toolFits(d, t.id)).map((t) => t.id);
  if (fits.length !== 1 || fits[0] !== d.match) errs.push(`encaja(n) ${fits.join(', ') || 'ninguna'} en vez de solo ${d.match}`);
  // Una de la misma anchura que no encaja tiene que fallar de verdad (al menos una raya fuera de su sitio).
  return errs;
}

// ---------------------------------------------------------------- Generar

/** Muescas de un filo: de dos a cuatro, separadas al menos 14 puntos. */
function nicksFor(r: Rng, n: number): number[] {
  for (;;) {
    const out = Array.from({ length: n }, () => r.range(8, 92)).sort((a, b) => a - b);
    if (out.every((x, i) => i === 0 || x - out[i - 1] >= 14)) return out;
  }
}

/**
 * Las herramientas requisadas (una por sospechoso, `ids`) y la marca del marco, hecha con la de `match`. Siempre hay otra
 * de la misma anchura (así las muescas deciden); en manual, esa solo falla por una muesca y alguna se queda a 1 mm.
 */
export function toolmarkSpecFor(r: Rng, p: { ids: string[]; match: string; calc: 'auto' | 'manual'; seed: number }): ToolmarkSpec {
  const manual = p.calc === 'manual';
  const place = r.pick(['door', 'window', 'drawer'] as const);
  const kind = r.pick(TOOL_KINDS);
  const width = r.pick(TOOL_WIDTHS[kind]);
  const nicks = nicksFor(r, manual ? r.range(3, 4) : r.range(2, 3));
  const innocents = r.shuffle(p.ids.filter((id) => id !== p.match));
  const tools: Record<string, ToolRef> = { [p.match]: { id: p.match, tool: kind, width, nicks } };
  innocents.forEach((id, i) => {
    if (i === 0) {
      // Misma anchura (y misma clase de herramienta), otras muescas: en manual, casi iguales (falla una sola).
      let other: number[];
      do {
        if (manual) {
          const k = r.int(nicks.length);
          const moved = nicks.map((n, j) => (j === k ? Math.max(8, Math.min(92, n + r.pick([-1, 1]) * r.range(12, 22))) : n));
          other = [...moved].sort((a, b) => a - b);
        } else other = nicksFor(r, r.range(2, 3));
      } while (!other.every((x, j) => j === 0 || x - other[j - 1] >= 10) || other.some((x) => x < 8 || x > 92) || sameNicks(other, nicks));
      tools[id] = { id, tool: kind, width, nicks: other };
      return;
    }
    // Otra anchura: en automático, a 2 mm o más; en manual puede quedarse a 1 mm.
    const gap = manual ? 1 : 2;
    const opts: [ToolKind, number][] = [];
    for (const k of TOOL_KINDS) for (const w of TOOL_WIDTHS[k]) if (Math.abs(w - width) >= gap) opts.push([k, w]);
    const near = manual && i === 1 ? opts.filter(([, w]) => Math.abs(w - width) === 1) : [];
    const [k, w] = r.pick(near.length ? near : opts);
    tools[id] = { id, tool: k, width: w, nicks: nicksFor(r, r.range(2, 4)) };
  });
  return { seed: p.seed, place, tools: p.ids.map((id) => tools[id]), match: p.match, calc: p.calc };
}

/** Si dos filos tienen las muescas en el mismo sitio (a la tolerancia de la comparación). */
function sameNicks(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((x, i) => Math.abs(x - b[i]) <= NICK_TOL);
}
