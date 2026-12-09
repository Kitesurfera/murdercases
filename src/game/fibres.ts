// Pelos y fibras (fase 33): en un forcejeo, quien ataca deja restos en la ropa de la víctima. El criminalista pasa
// cinta adhesiva por la prenda y mira al microscopio lo que se ha quedado pegado:
//  · Pelo humano: médula fina, partida o ausente. Pelo de animal: médula ancha, como una escalera. Fibra textil: grosor
//    uniforme, sin escamas ni raíz.
//  · La raíz cuenta la historia: un pelo arrancado a tirones trae la raíz estirada con tejido (la vaina); uno que se cae
//    solo tiene el bulbo seco, redondo. El pelo arrancado en el forcejeo es el del agresor.
//  · La propia víctima siempre suelta pelos y fibras de su ropa: hay que descartarlos con su muestra de referencia.
// En automático la app etiqueta cada resto; en manual hay que distinguirlos (y en Leyenda hay un pelo humano ajeno que
// se cayó solo, de otra persona: la trampa). Todo es puro y determinista.
import type { Rng } from './rng.js';
import type { FabricId, FibreSpec, FibreTrace, HairColour } from './types.js';

export const HAIR_COLOURS: HairColour[] = ['brown', 'blond', 'red', 'black', 'grey'];
export const FABRICS: FabricId[] = ['wool', 'cotton', 'silk', 'poly'];

/** Color de dibujo de cada pelo y de cada tejido. */
export const HAIR_INK: Record<HairColour, string> = { brown: '#6b4226', blond: '#d2ac5c', red: '#b4532b', black: '#231d1a', grey: '#a9a6a0' };
export const FABRIC_INK: Record<FabricId, string> = { wool: '#8a2f43', cotton: '#3f5f93', silk: '#cdbb8e', poly: '#2f6a52' };

export const fibreAnswer = (d: FibreSpec) => `h-${d.hair}`;
export const fibreOptionIds = () => HAIR_COLOURS.map((c) => `h-${c}`);

/** El pelo arrancado en el forcejeo. */
export const pulledTrace = (d: FibreSpec) => d.traces.find((t) => t.kind === 'human' && t.root === 'pulled');

/** Comprobaciones para los casos escritos y el generador. */
export function fibreErrors(d: FibreSpec): string[] {
  const errs: string[] = [];
  if (!HAIR_COLOURS.includes(d.hair) || !HAIR_COLOURS.includes(d.victimHair)) errs.push('color de pelo desconocido');
  if (!FABRICS.includes(d.fabric)) errs.push(`tejido ${d.fabric} desconocido`);
  if (new Set(d.traces.map((t) => t.id)).size !== d.traces.length) errs.push('restos repetidos');
  const pulled = d.traces.filter((t) => t.kind === 'human' && t.root === 'pulled');
  if (pulled.length !== 1) errs.push(`hay ${pulled.length} pelos arrancados (debe haber uno)`);
  else if (pulled[0].colour !== d.hair || pulled[0].from !== 'culprit') errs.push('el pelo arrancado no es el del culpable');
  for (const t of d.traces) {
    if (t.x < 0 || t.x > 100 || t.y < 0 || t.y > 100) errs.push(`${t.id} fuera de la cinta`);
    if (t.kind === 'fibre' && (t.fabric !== d.fabric || t.root || t.colour)) errs.push(`${t.id}: la fibra no es de la ropa de la víctima`);
    if (t.kind !== 'fibre' && (!t.colour || !t.root)) errs.push(`${t.id}: pelo sin color o sin raíz`);
    if (t.kind === 'animal' && (!t.animal || t.root !== 'shed')) errs.push(`${t.id}: pelo de animal mal descrito`);
    if (t.kind === 'animal' && t.colour === d.hair) errs.push(`${t.id}: el pelo de animal tiene el color del bueno (no despista)`);
    if (t.from === 'victim' && t.kind !== 'fibre' && (t.kind !== 'human' || t.colour !== d.victimHair || t.root !== 'shed')) errs.push(`${t.id}: pelo de la víctima mal descrito`);
    if (t.from === 'other' && (t.kind !== 'human' || t.root !== 'shed' || t.colour === d.hair)) errs.push(`${t.id}: la trampa no despista`);
  }
  if (!d.traces.some((t) => t.from === 'victim' && t.kind === 'human')) errs.push('falta algún pelo de la víctima');
  if (!d.traces.some((t) => t.kind === 'fibre')) errs.push('falta alguna fibra');
  // Si el agresor y la víctima tienen el mismo color, solo la raíz distingue: sigue habiendo un único arrancado.
  return errs;
}

// ---------------------------------------------------------------- Generar

/**
 * Lo que levanta la cinta: el pelo arrancado del culpable (`hair`), pelos caídos de la víctima, uno de animal (de otro
 * color, para que equivocarse se note) y fibras de su ropa. Con `trap`, un pelo humano ajeno caído de otro color.
 */
export function fibreSpecFor(r: Rng, p: { hair: HairColour; victimHair: HairColour; calc: 'auto' | 'manual'; trap: boolean; seed: number }): FibreSpec {
  const manual = p.calc === 'manual';
  const fabric = r.pick(FABRICS);
  const others = r.shuffle(HAIR_COLOURS.filter((c) => c !== p.hair && c !== p.victimHair));
  const animalColour = others[0] ?? r.pick(HAIR_COLOURS.filter((c) => c !== p.hair));
  const trapColour = others[1] ?? others[0];
  const raw: Omit<FibreTrace, 'id' | 'x' | 'y' | 'angle'>[] = [
    { kind: 'human', colour: p.hair, root: 'pulled', from: 'culprit' },
    { kind: 'human', colour: p.victimHair, root: 'shed', from: 'victim' },
    ...(manual ? [{ kind: 'human' as const, colour: p.victimHair, root: 'shed' as const, from: 'victim' as const }] : []),
    { kind: 'animal', colour: animalColour, root: 'shed', animal: r.pick(['cat', 'dog'] as const), from: 'pet' },
    { kind: 'fibre', fabric, from: 'victim' },
    ...(manual ? [{ kind: 'fibre' as const, fabric, from: 'victim' as const }] : []),
    ...(p.trap && trapColour ? [{ kind: 'human' as const, colour: trapColour, root: 'shed' as const, from: 'other' as const }] : []),
  ];
  // Casillas de la cinta (4 × 2) con un poco de juego, para que los restos no se monten.
  const cells = r.shuffle(Array.from({ length: 8 }, (_, i) => i));
  const traces = r.shuffle(raw).map((t, i): FibreTrace => {
    const c = cells[i];
    return {
      ...t,
      id: `r${i + 1}`,
      x: 14 + (c % 4) * 24 + r.range(-4, 4),
      y: 28 + Math.floor(c / 4) * 44 + r.range(-6, 6),
      angle: r.range(-50, 50),
    };
  });
  return { seed: p.seed, traces, hair: p.hair, victimHair: p.victimHair, fabric, calc: p.calc };
}
