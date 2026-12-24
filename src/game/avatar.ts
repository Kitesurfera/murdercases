// El avatar del jugador (fase 51): los rasgos que se eligen en el editor del perfil y su código corto, que es lo que
// se guarda en la cuenta y viaja a la sala. Sin dibujo aquí: la cara la arma `faceOfAvatar` (ui/face.ts) y la pinta
// el mismo retrato que las fichas de los personajes.

/** Rasgos en el orden del código: uno por carácter (base 36). Los nuevos, siempre al final. */
export const AVATAR_TRAITS = {
  body: ['m', 'f'],
  build: ['slim', 'medium', 'broad'],
  skin: ['porcelain', 'fair', 'rose', 'beige', 'olive', 'honey', 'tan', 'brown', 'deep', 'ebony'],
  shape: ['oval', 'round', 'square', 'long', 'heart', 'diamond'],
  age: ['young', 'adult', 'mature', 'senior'],
  eyes: ['almond', 'round', 'hooded', 'narrow', 'cat', 'droopy'],
  iris: ['black', 'brown', 'amber', 'hazel', 'olive', 'green', 'teal', 'blue', 'ice', 'grey', 'violet'],
  brow: ['flat', 'arched', 'stern', 'worried', 'straight', 'round'],
  browW: ['thin', 'medium', 'thick'],
  nose: ['straight', 'wide', 'hooked', 'button', 'long', 'snub'],
  mouth: ['neutral', 'thin', 'full', 'wide', 'small', 'heart'],
  lips: ['none', 'rose', 'coral', 'red', 'wine', 'plum', 'black'],
  hair: [
    'bald', 'buzz', 'crop', 'caesar', 'quiff', 'pomp', 'side', 'sweep', 'slick', 'receding', 'curltop', 'curly', 'afro', 'mohawk', 'manbun', 'locs',
    'pixie', 'bob', 'bangs', 'lob', 'long', 'longbangs', 'waves', 'curls', 'ponytail', 'bun', 'lowbun', 'braids',
  ],
  hairC: [
    'black', 'espresso', 'brown', 'chestnut', 'auburn', 'red', 'copper', 'darkblond', 'blond', 'golden', 'platinum', 'salt', 'grey', 'white',
    'wine', 'pink', 'purple', 'blue', 'teal', 'green',
  ],
  beard: ['none', 'stubble', 'mustache', 'handlebar', 'goatee', 'vandyke', 'beard', 'longbeard', 'chops'],
  glasses: ['none', 'round', 'rect', 'cat', 'half', 'aviator', 'shades'],
  jewel: ['none', 'gold', 'pearl', 'hoops', 'stud'],
  mark: ['none', 'freckles', 'mole', 'beauty', 'scar', 'patch'],
  wear: ['detective', 'cape', 'suit', 'evening', 'butler', 'casual', 'turtle', 'tee', 'hoodie', 'leather', 'denim', 'uniform', 'press', 'doctor', 'artist', 'sailor', 'sport', 'chef'],
  wearC: ['camel', 'brown', 'black', 'charcoal', 'navy', 'blue', 'teal', 'green', 'mustard', 'rust', 'red', 'wine', 'purple', 'pink', 'cream', 'white'],
  hat: ['none', 'fedora', 'deerstalker', 'bowler', 'beret', 'flatcap', 'beanie', 'cap', 'police', 'scarf'],
  hatC: ['camel', 'brown', 'black', 'charcoal', 'navy', 'blue', 'teal', 'green', 'mustard', 'rust', 'red', 'wine', 'purple', 'pink', 'cream', 'white'],
  bg: ['office', 'blinds', 'city', 'rain', 'neon', 'cork', 'lineup', 'print', 'red', 'mustard', 'teal', 'plain'],
  pose: ['calm', 'smile', 'grin', 'smirk', 'wink', 'serious', 'think', 'surprise'],
} as const;

export type AvatarTrait = keyof typeof AVATAR_TRAITS;
export type AvatarValue<K extends AvatarTrait> = (typeof AVATAR_TRAITS)[K][number];
export type Avatar = { [K in AvatarTrait]: AvatarValue<K> };

export const AVATAR_KEYS = Object.keys(AVATAR_TRAITS) as AvatarTrait[];

/** El avatar en un código corto: un carácter por rasgo. */
export function encodeAvatar(a: Avatar): string {
  return AVATAR_KEYS.map((k) => Math.max(0, (AVATAR_TRAITS[k] as readonly string[]).indexOf(a[k])).toString(36)).join('');
}

/** El avatar de un código. Lo que falte (un código antiguo) o no valga se queda en la primera opción. */
export function decodeAvatar(code: string): Avatar {
  const out: Record<string, string> = {};
  AVATAR_KEYS.forEach((k, i) => {
    const vs = AVATAR_TRAITS[k] as readonly string[];
    out[k] = vs[parseInt(code[i] ?? '0', 36)] ?? vs[0];
  });
  return out as Avatar;
}

/** Valida lo que llega de fuera: devuelve el código limpio, o nada si no es un avatar. */
export function cleanAvatar(x: unknown): string | undefined {
  if (typeof x !== 'string' || !/^[0-9a-z]{8,40}$/.test(x)) return undefined;
  return encodeAvatar(decodeAvatar(x));
}

const NATURAL = 14;

/** Un avatar al azar con sentido: pelo de su tipo, colores naturales casi siempre y complementos de vez en cuando. */
export function randomAvatar(rnd: () => number, keep: Partial<Avatar> = {}): Avatar {
  const pick = <T,>(xs: readonly T[]): T => xs[Math.min(xs.length - 1, Math.floor(rnd() * xs.length))];
  const T = AVATAR_TRAITS;
  const some = <T,>(p: number, xs: readonly T[], none: T): T => (rnd() < p ? pick(xs) : none);
  const body = keep.body ?? pick(T.body);
  const f = body === 'f';
  const age = pick(T.age);
  const skin = pick(T.skin);
  const dark = T.skin.indexOf(skin) >= 7;
  const hair = f
    ? pick(['pixie', 'bob', 'bangs', 'lob', 'long', 'longbangs', 'waves', 'curls', 'ponytail', 'bun', 'lowbun', 'braids', 'afro', 'crop'] as const)
    : pick(['buzz', 'crop', 'caesar', 'quiff', 'pomp', 'side', 'sweep', 'slick', 'curltop', 'curly', 'afro', 'manbun', 'locs', 'mohawk', ...(age === 'mature' || age === 'senior' ? (['receding', 'bald', 'receding'] as const) : [])] as const);
  const hairC =
    rnd() < 0.08
      ? pick(T.hairC.slice(NATURAL))
      : age === 'senior'
        ? pick(['salt', 'grey', 'white', 'brown'] as const)
        : dark
          ? pick(['black', 'espresso', 'brown', 'black'] as const)
          : pick(T.hairC.slice(0, 11));
  return {
    body,
    build: pick(T.build),
    skin,
    shape: pick(T.shape),
    age,
    eyes: pick(T.eyes),
    iris: dark ? pick(['black', 'brown', 'amber', 'hazel'] as const) : pick(T.iris.slice(0, 10)),
    brow: pick(T.brow),
    browW: pick(f ? (['thin', 'medium'] as const) : (['medium', 'thick'] as const)),
    nose: pick(T.nose),
    mouth: pick(T.mouth),
    lips: f ? some(0.6, T.lips.slice(1, 6), 'none') : 'none',
    hair,
    hairC,
    beard: f ? 'none' : some(0.55, T.beard, 'none'),
    glasses: some(0.35, T.glasses.slice(1), 'none'),
    jewel: some(f ? 0.6 : 0.12, f ? T.jewel.slice(1) : (['stud', 'hoops'] as const), 'none'),
    mark: some(0.3, T.mark.slice(1, 5), 'none'),
    wear: pick(T.wear),
    wearC: pick(T.wearC),
    hat: some(0.35, T.hat.slice(1, 9), 'none'),
    hatC: pick(T.hatC),
    bg: pick(T.bg),
    pose: pick(T.pose),
    ...keep,
  };
}
