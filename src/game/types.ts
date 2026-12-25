// Tipos compartidos por el cliente (React) y el servidor (función de Vercel).
// Nada de este archivo puede depender del DOM.
import type { ScenePhoto } from './photo.js';
import type { MicData, TypeDefect } from './documents.js';
import type { CourseId } from './diplomas.js';
import type { Face } from '../ui/face.js';
import type { Shout, WalkCast } from './walk.js';
import type { PieceId, Theory } from './theory.js';
import type { DuoState } from './duo.js';
import type { CallPlace } from './call.js';
import type { HomeSpot, Weak } from './home.js';
import type { BlankId, FormState } from './form.js';

export const LANGS = ['es', 'en', 'fr', 'pt', 'it', 'de'] as const;
export type Lang = (typeof LANGS)[number];

export const ROLE_IDS = ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist'] as const;
export type RoleId = (typeof ROLE_IDS)[number];

export type Difficulty = 1 | 2 | 3 | 4;

/** Texto escrito a mano en los cuatro idiomas originales; los demás salen de los diccionarios (game/i18n). */
export type L = { es: string; en: string; fr: string; pt: string } & Partial<Record<Lang, string>>;

export type Block =
  | { t: 'p'; text: string }
  | { t: 'h'; text: string }
  | { t: 'kv'; rows: [string, string][] }
  | { t: 'table'; head: string[]; rows: string[][] }
  | { t: 'chat'; msgs: { from: string; time: string; text: string; out?: boolean }[] }
  | { t: 'log'; rows: { time: string; text: string }[] }
  | { t: 'list'; items: string[] }
  | { t: 'note'; text: string }
  | { t: 'tip'; text: string };

export type DocStyle = 'report' | 'phone' | 'terminal' | 'file' | 'letter' | 'notebook' | 'telegram';

export interface Doc {
  style: DocStyle;
  title: string;
  blocks: Block[];
}

export interface Option {
  id: string;
  label: string;
}

interface TaskBase {
  id: string;
  role: RoleId;
  title: string;
  icon: string;
  /** Ids de tareas que deben estar resueltas para desbloquear esta. */
  requires?: string[];
  /** Ids de pistas que se descubren al resolverla. */
  reveals: string[];
  /** Ayudas progresivas (de la más vaga a la más concreta). La solución se añade sola como último nivel. */
  hints?: string[];
}

export interface ReadTask extends TaskBase {
  kind: 'read';
  doc: Doc;
}

export interface CodeTask extends TaskBase {
  kind: 'code';
  lock: string;
  prompt: string;
  answer: string;
}

/** La llamada anónima (call.ts): se añade al empezar la partida, y no aparece hasta que suena. */
export interface CallTask extends TaskBase {
  kind: 'call';
  /** Tareas resueltas con las que suena. */
  after: number;
  /** Desde dónde llaman, y con cuál de las tres voces. */
  place: CallPlace;
  voice: 0 | 1 | 2;
  booths: { place: CallPlace; number: string; name: string; text: string }[];
  answer: string;
}

/** El registro de la casa de un sospechoso (home.ts): no existe hasta que el juez firma la orden para esa casa. */
export interface HomeTask extends TaskBase {
  kind: 'home';
  suspect: string;
  /** Azar de la casa: los colores, los cuadros, los muebles. */
  seed: number;
  spots: { id: HomeSpot; emoji: string; label: string; text: string }[];
  /** Dónde está lo que importa. */
  answer: HomeSpot;
}

export interface ChoiceTask extends TaskBase {
  kind: 'choice';
  question: string;
  options: Option[];
  answer: string;
  doc?: Doc;
}

export interface SearchItem {
  id: string;
  emoji: string;
  /** Posición en % del ancho / alto de la escena. */
  x: number;
  y: number;
  label: string;
  /** Rastro que solo se ve con luz ultravioleta (luminol): sangre limpiada, fluidos… */
  uv?: boolean;
}

export interface SearchTask extends TaskBase {
  kind: 'search';
  prompt: string;
  scene: { bg: [string, string]; props: string[]; items: SearchItem[] };
}

export interface ConfrontTask extends TaskBase {
  kind: 'confront';
  suspectId: string;
  statement: string;
  /** Id de la pista del tablón que contradice la declaración. */
  answer: string;
  reply: string;
}

/** Ordenar hechos en orden cronológico. `items` está en el orden en que se muestran. */
export interface OrderTask extends TaskBase {
  kind: 'order';
  prompt: string;
  items: Option[];
  answer: string[];
}

/** Emparejar cada fila con una opción (p. ej. número de teléfono → sospechoso). */
export interface MatchTask extends TaskBase {
  kind: 'match';
  prompt: string;
  doc?: Doc;
  rows: Option[];
  options: Option[];
  answer: Record<string, string>;
}

// ---------- Minijuegos (fase 3) ----------

export const BODY_ZONES = ['head', 'neck', 'chest', 'abdomen', 'arms', 'hands', 'legs', 'pocket'] as const;
export type BodyZone = (typeof BODY_ZONES)[number];

/** Lo que se ve dibujado sobre el cadáver. Cada marca corresponde al hallazgo escrito de su zona. */
export type BodyMarkKind =
  | 'contusion' // golpe: hematoma y herida
  | 'stab' // herida punzante
  | 'gunshot' // orificio de bala
  | 'chemical' // veneno: manchas en el abdomen, labios y uñas azulados
  | 'ligature' // surco en el cuello y petequias
  | 'throttle' // estrangulamiento a mano: hematomas de dedos a los lados del cuello y petequias
  | 'fracture' // pierna fracturada
  | 'drag' // rozaduras en los talones: lo arrastraron
  | 'grip' // hematomas de agarre en las muñecas: alguien lo sujetó
  | 'defense' // cortes de defensa en los antebrazos
  | 'button' // un botón arrancado en el puño
  | 'hypoxia' // falta de oxígeno: labios azulados y petequias
  | 'nails' // sangre bajo las uñas
  | 'scar' // cicatriz antigua (señuelo)
  | 'tattoo' // tatuaje antiguo (señuelo)
  | 'watch' // reloj roto en la muñeca
  | 'keys' // efectos personales: cartera y llavero con etiqueta
  | 'effects'; // efectos personales: pañuelo, monedas y llaves
export type BodyArt =
  | 'grapes' | 'knife' | 'ankh' | 'star' | 'swallow' | 'edelweiss' | 'rose' | 'loco' | 'clapper' | 'eagle' | 'compass'
  | 'gallbladder' | 'hernia' | 'cesarean' | 'bypass' | 'burn'
  | 'foam' | 'cherry' | 'seal' | 'fingers' | 'push';

export interface BodyMark {
  zone: BodyZone;
  kind: BodyMarkKind;
  /** Lado del cuerpo de la víctima (su derecha o su izquierda). */
  side?: 'L' | 'R';
  /** Herida en la parte de atrás. */
  back?: boolean;
  /**
   * Cómo es, cuando el hallazgo lo cuenta: el dibujo del tatuaje (o su texto, si no es uno de los dibujos), la
   * operación de la cicatriz, la espuma en la boca, la piel de color cereza (monóxido), el sello de un anillo, el
   * empujón en el pecho de quien cayó, la hora a la que se paró el reloj, el botón (y el color de su hilo) o los
   * efectos personales de la bandeja, separados por espacios (src/ar/autopsyTray.ts).
   */
  art?: BodyArt | (string & {});
}

/** Autopsia: tocar zonas del cuerpo y marcar los hallazgos relacionados con el crimen. */
export interface BodyTask extends TaskBase {
  kind: 'body';
  prompt: string;
  regions: { id: BodyZone; label: string; finding: string }[];
  /** Zonas con hallazgos relevantes. */
  answer: BodyZone[];
  /** Marcas visibles en la ilustración del cadáver. */
  marks?: BodyMark[];
}

export type PrintPattern = 'arch' | 'tented' | 'loop' | 'whorl' | 'double';
export interface PrintSpec {
  pattern: PrintPattern;
  seed: number;
  /** Huella latente: girada, parcial y con ruido. */
  latent?: boolean;
}

/** Comparar una huella latente con fichas de referencia. */
export interface PrintsTask extends TaskBase {
  kind: 'prints';
  prompt: string;
  latent: PrintSpec;
  options: (Option & { spec: PrintSpec })[];
  answer: string;
}

/** Mensaje cifrado con César. `answer` es el desplazamiento (como texto). */
export interface CipherTask extends TaskBase {
  kind: 'cipher';
  prompt: string;
  cipher: string;
  answer: string;
}

export interface Frame {
  t: string;
  /** Figura en el pasillo: posición horizontal (0–100) y estatura en cm. */
  fig?: { x: number; h: number };
  door?: boolean;
}

/** Cámara fotograma a fotograma con una pregunta de opciones. */
export interface FramesTask extends TaskBase {
  kind: 'frames';
  prompt: string;
  cam: string;
  marks: boolean;
  /** Película de época (noticiario, cinematógrafo): sepia, con perforaciones y sin piloto de grabación. */
  film?: boolean;
  frames: Frame[];
  question: string;
  options: Option[];
  answer: string;
}

export interface InterviewQuestion {
  id: string;
  text: string;
  reply: string;
  /** Nervios que suma (0–100). */
  delta: number;
  /** Pregunta clave: hay que hacerla para terminar el interrogatorio. */
  key?: boolean;
  /** Solo se puede hacer después de esta otra. */
  after?: string;
}

/** Interrogatorio: elegir preguntas sin que los nervios lleguen a 100. `answer` es una secuencia válida. */
export interface InterviewTask extends TaskBase {
  kind: 'interview';
  suspectId: string;
  intro: string;
  start: number;
  questions: InterviewQuestion[];
  lawyer: string;
  answer: string[];
}

export type DioramaProp = 'bed' | 'table' | 'sofa' | 'desk' | 'shelf' | 'crate';

/** Maqueta 3D de la escena (generada en el móvil) para ver en realidad aumentada. */
export interface DioramaSpec {
  kind: 'elevator' | 'room';
  seed: number;
  /** Colores: suelo, paredes, acento. */
  palette: [string, string, string];
  props: DioramaProp[];
  /** Número de marcadores de pruebas. */
  tents: number;
  /** Número del precinto policial (pegado por detrás de la pared del fondo). */
  seal: string;
  /** Número señuelo visible dentro (habitación, planta…). */
  plate: string;
}

/** Encontrar un número rodeando la maqueta en RA (AR Quick Look en iPhone, WebXR en Android, 3D en ordenador). */
export interface DioramaTask extends TaskBase {
  kind: 'diorama';
  prompt: string;
  lock: string;
  scene: DioramaSpec;
  answer: string;
}

// ---------- Fotografía forense (fase 45) ----------

/**
 * El reportaje fotográfico de la escena: con la cámara, en la habitación a tamaño real, de cada marcador pedido
 * un plano general, uno medio y un detalle perpendicular con escala (ver game/photo.ts). Se resuelve sola cuando
 * las fotos buenas del equipo cubren todo.
 */
export interface PhotoTask extends TaskBase {
  kind: 'photo';
  prompt: string;
  /** La habitación del crimen, tal como la verá quien entra con la cámara (con su sangre y sus disparos). */
  room: DioramaSpec;
  blood?: BloodSpec;
  gun?: TrajectorySpec;
  /** Los marcadores que hay que documentar (los primeros de la habitación). */
  marks: number[];
  /** El protocolo, en una frase: lo que se enseña como solución. */
  how: string;
  /** Un reportaje que cumple el protocolo (ver examplePhotos): para las pruebas y la simulación. */
  answer: ScenePhoto[];
}

// ---------- Manchas de sangre (fase 15) ----------

/** Cómo estaba la víctima al sangrar: de pie, sentada o de rodillas, o tendida en el suelo. */
export const POSTURES = ['standing', 'low', 'floor'] as const;
export type Posture = (typeof POSTURES)[number];

/**
 * Salpicadura de impacto alrededor del punto donde la víctima recibió los golpes. La geometría (manchas,
 * hilos, rastros proyectados) sale de la semilla y de la habitación de la maqueta: ver game/blood.ts.
 */
export interface BloodSpec {
  seed: number;
  posture: Posture;
  /** Dónde estaba la herida: cabeza (golpes) o pecho (puñaladas). Sirve para leer la altura. */
  wound: 'head' | 'chest';
  /** Manchas que hay que medir (3–5). */
  stains: number;
  /** Rastros de gotas proyectadas por el arma al echarla atrás (0 = ninguno). Golpes ≥ rastros + 1. */
  castoff: number;
  /** Quién hace las cuentas: la app ('auto') o el jugador con la calculadora ('manual'). */
  calc: 'auto' | 'manual';
}

/** Análisis de manchas de sangre: medir, ángulos de impacto, convergencia, origen y golpes. */
export interface BloodTask extends TaskBase {
  kind: 'blood';
  prompt: string;
  /** La habitación de la maqueta (las manchas caen en su suelo libre, junto al cuerpo). */
  room: DioramaSpec;
  blood: BloodSpec;
  /** Las tres posturas, en el orden de POSTURES. */
  options: Option[];
  /** Golpes mínimos, con «{n}» (p. ej. «al menos {n} golpes»). */
  blows: string;
  /** `postura` o `postura-golpes` (p. ej. «standing-3»): ver bloodAnswer. */
  answer: string;
}

// ---------- Balística (fase 16) ----------

/**
 * Trayectorias: orificios de bala en las paredes con su varilla, el láser hasta el tirador y, si hay, una
 * ventana con dos orificios. La geometría sale de la semilla y de la habitación: ver game/ballistics.ts.
 */
export interface TrajectorySpec {
  seed: number;
  /** Cómo disparó el tirador (altura de la boca del cañón): de pie, sentado o de rodillas, o tumbado. */
  posture: Posture;
  /** Orificios en las paredes que se miden con varilla (2–3). */
  holes: number;
  /** Ventana de la pared del fondo con dos orificios: de qué lado vinieron y cuál atravesó primero. */
  glass?: { from: 'in' | 'out'; first: 'A' | 'B' };
  /** Quién hace las cuentas: la app ('auto') o el jugador ('manual': lee el inclinómetro y calcula las alturas). */
  calc: 'auto' | 'manual';
}

/** Reconstrucción de trayectorias (criminalista): varillas, láser, altura del cañón y cristal. */
export interface TrajectoryTask extends TaskBase {
  kind: 'trajectory';
  prompt: string;
  room: DioramaSpec;
  gun: TrajectorySpec;
  /** Las tres posturas del tirador, en el orden de POSTURES. */
  options: Option[];
  /** Con ventana: «Desde dentro», «Desde fuera» y «Primero el orificio {x}» (para la solución). */
  glassText?: { in: string; out: string; first: string };
  /** `postura` o, con ventana, `postura-lado-primero` (p. ej. «standing-in-B»): ver trajectoryAnswer. */
  answer: string;
}

/** Distancia de disparo por los residuos en la piel (forense). */
export interface RangeSpec {
  seed: number;
  /** Distancia de la boca del cañón a la piel (cm): 0 = apoyado; más allá del tatuaje, larga distancia. */
  cm: number;
  /** Arma de los disparos de prueba: el revólver escupe más pólvora (por el hueco del tambor). */
  weapon: 'revolver' | 'pistol' | 'rifle';
  /** Dónde está el orificio de entrada (piel descubierta). */
  zone: 'head' | 'chest';
  /** La app interpola en la tabla de disparos de prueba ('auto') o el jugador ('manual'). */
  calc: 'auto' | 'manual';
}

/** Distancia de disparo: hollín, tatuaje de pólvora, su diámetro y los disparos de prueba. */
export interface GunshotTask extends TaskBase {
  kind: 'gunshot';
  prompt: string;
  range: RangeSpec;
  /** «contact», «d35» (unos 35 cm)… y «distant»: ver rangeOptions. */
  options: Option[];
  answer: string;
  /** Aviso propio del caso en el informe (p. ej., si el disparo atravesó la ropa); si no, el común. */
  caveat?: string;
}

// ---------- Hora de la muerte (fase 19) ----------

/** Ropa y aire alrededor del cuerpo: la fila de la tabla de factores correctores. */
export type CoverId = 'naked-draught' | 'thin-draught' | 'naked' | 'thin' | 'street' | 'layers' | 'coat';
/** Signos que se exploran: rigidez, si vuelve tras romperla, livideces, presión sobre ellas, martillo, párpado, pupila y córnea. */
export type SignKind = 'rigor' | 'restiff' | 'livor' | 'press' | 'muscle' | 'eyelid' | 'pupil' | 'cornea';
export interface DeathSign {
  kind: SignKind;
  /** Fila de la tabla del manual (ver SIGN_STATES en game/deathtime.ts). */
  state: string;
}

/** Datos del cuerpo para el método compuesto: medidas para el nomograma de Henssge y los signos explorados. */
export interface DeathTimeSpec {
  /** Hora de las medidas (minutos desde medianoche). */
  at: number;
  /** Temperatura rectal (°C, una décima) y ambiente (°C, ≤ 23). */
  rectal: number;
  ambient: number;
  /** Peso del cuerpo (kg). */
  weight: number;
  cover: CoverId;
  signs: DeathSign[];
  /** 'auto': la app elige el factor y traza las líneas; 'manual': el jugador elige el factor, coloca la regla y lee el arco. */
  calc: 'auto' | 'manual';
}

/** Hora de la muerte (forense): nomograma, signos y cruce de intervalos → ventana de la muerte. */
export interface DeathTimeTask extends TaskBase {
  kind: 'deathtime';
  prompt: string;
  death: DeathTimeSpec;
  /** Cómo estaba el cuerpo (ropa, aire): para elegir el factor corrector. */
  scene: string;
  /** Ventanas «desde–hasta» (ver deathOptionWindows); la buena es deathAnswer. */
  options: Option[];
  answer: string;
}

// ---------------------------------------------------------------- Insectos (fase 23)

/** Moscas que colonizan un cuerpo: moscarda azul, mosca verde, mosca verde de bandas y mosca de la carne (pone larvas). */
export type FlySpecies = 'calliphora' | 'lucilia' | 'chrysomya' | 'sarcophaga';
/** Fases: huevo, larva de primer, segundo y tercer estadio, tercer estadio que ya no come (se aleja a pupar) y pupa. */
export type FlyStage = 'egg' | 'l1' | 'l2' | 'l3' | 'post' | 'pupa';

/** Una muestra recogida: su fase, su longitud (mm) y dónde estaba (en el cuerpo, en la ropa, en el suelo o debajo). */
export interface InsectSpecimen {
  id: string;
  stage: FlyStage;
  mm: number;
  where: 'body' | 'clothes' | 'floor' | 'under';
}

/** Datos de la entomología: la especie, las muestras, cuándo se recogieron y las temperaturas de la estación. */
export interface InsectSpec {
  seed: number;
  species: FlySpecies;
  specimens: InsectSpecimen[];
  /** Día y hora (minutos, múltiplo de 360) en que se recogieron y fijaron las muestras. */
  date: CaseDate;
  at: number;
  /** Temperatura media de la estación en cada bloque de 6 h, del más reciente (el que acaba en `at`) hacia atrás. */
  temps: number[];
  /** Corrección del lugar (°C que se suman a la estación); 0 si no hace falta. */
  offset: number;
  /** 'auto': la app mide las larvas y suma los grados-hora; 'manual': regla y cuentas a mano. */
  calc: 'auto' | 'manual';
}

/** Insectos (forense): especie, la muestra más vieja, los grados-hora que necesita y las temperaturas hacia atrás. */
export interface InsectsTask extends TaskBase {
  kind: 'insects';
  prompt: string;
  insects: InsectSpec;
  /** Dónde estaba el cuerpo (y por qué la temperatura del lugar no es la de la estación). */
  scene: string;
  question: string;
  /** Bloques de 6 h (ver insectOptionIds); el bueno es insectAnswer. */
  options: Option[];
  answer: string;
}

// ---------------------------------------------------------------- Toxicología (fase 24)

/** Sustancias de la tabla de referencia: las de la vida diaria y medicinas corrientes, y los sedantes que se buscan. */
export type ToxSubstance =
  | 'nicotine'
  | 'caffeine'
  | 'paracetamol'
  | 'ibuprofen'
  | 'omeprazole'
  | 'ghb'
  | 'zolpidem'
  | 'midazolam'
  | 'zopiclone'
  | 'gbl'
  | 'zaleplon'
  | 'alprazolam'
  | 'clonazepam';
export type ToxLevel = 'therapeutic' | 'toxic' | 'lethal';

/** Un pico del cromatograma: la sustancia (o el patrón interno, 'is'), su tiempo de retención (min) y su área. */
export interface ToxPeak {
  sub: ToxSubstance | 'is';
  rt: number;
  area: number;
}

/** Datos del análisis: el cromatograma, la tabla de referencia, la ficha de la víctima, la recta y la dosis inicial. */
export interface ToxSpec {
  seed: number;
  /** La sustancia que no cuadra (la que le dieron). */
  target: ToxSubstance;
  peaks: ToxPeak[];
  /** Tabla de referencia (tiempos de retención) que se enseña al jugador. */
  library: ToxSubstance[];
  /** Lo que tomaba o hacía la víctima a diario (su ficha médica): explica los otros picos. */
  usual: ToxSubstance[];
  /** Recta de calibrado: patrones de concentración `x` (mg/L) y cociente de áreas = m · c + b. */
  calib: { x: number[]; m: number; b: number };
  /** Concentración inicial estimada (mg/L) por la dosis y el peso. */
  c0: number;
  level: ToxLevel;
  /** 'auto': la app nombra los picos y lee la recta; 'manual': tiempos, cociente y concentración a mano. */
  calc: 'auto' | 'manual';
}

/** Toxicología (forense): qué sustancia no cuadra, cuánta había y cuántas horas antes de morir se la dieron. */
export interface ToxTask extends TaskBase {
  kind: 'tox';
  prompt: string;
  tox: ToxSpec;
  /** De dónde sale la dosis inicial (el vaso, el blíster…). */
  dose: string;
  question: string;
  /** Minutos antes de la muerte (ver toxOptionIds); el bueno es toxAnswer. */
  options: Option[];
  answer: string;
}

// ---------------------------------------------------------------- Huellas de calzado (fase 25)

/** Tipo de dibujo de la suela: espiga, gofre, barras, tacos o panal. */
export type SoleTread = 'chevron' | 'waffle' | 'bars' | 'lugs' | 'hex';
/** Dónde se gasta más la suela (según cómo pisa). */
export type ShoeWear = 'heel-out' | 'heel-in' | 'forefoot' | 'even';

/** Un modelo del catálogo de suelas: marca, nombre, dibujo y variante (para distinguir los de la misma familia). */
export interface ShoeModel {
  id: string;
  brand: string;
  name: string;
  tread: SoleTread;
  variant: number;
}

/** Datos de la huella: el modelo, el catálogo que se enseña, la longitud (→ talla), el paso (→ estatura) y el desgaste. */
export interface ShoeSpec {
  seed: number;
  /** El modelo que dejó la huella de la escena. */
  model: string;
  /** Catálogo que se enseña (incluye el bueno y uno de la misma familia). */
  catalog: string[];
  /** Longitud de la huella (cm): talla EU ≈ 1,5 × longitud − 2. */
  printLen: number;
  size: number;
  /** Longitud del paso en el rastro (cm): estatura ≈ paso ÷ 0,43. */
  step: number;
  wear: ShoeWear;
  /** 'auto': la app mide y calcula; 'manual': el jugador lee la regla y calcula la estatura. */
  calc: 'auto' | 'manual';
}

/** Huellas de calzado (criminalista): modelo de la suela, desgaste, estatura por el paso y talla por la longitud. */
export interface ShoeTask extends TaskBase {
  kind: 'shoe';
  prompt: string;
  shoe: ShoeSpec;
  question: string;
  /** Tallas EU (ver shoeOptionIds); la buena es shoeAnswer. */
  options: Option[];
  answer: string;
}

// ---------------------------------------------------------------- ADN (fase 33)

/** Un perfil de referencia (frotis bucal): de quién es y sus dos alelos en cada marcador, en el orden de `loci`. */
export interface DnaRef {
  id: string;
  alleles: [number, number][];
}

/** Perfil genético: la piel de debajo de las uñas de la víctima (se defendió) comparada con las referencias. Cada
 *  marcador STR da dos alelos por persona (uno de cada progenitor; si coinciden, un solo pico). */
export interface DnaSpec {
  seed: number;
  /** Marcadores que se leen (ids del catálogo `LOCI`), en orden. */
  loci: string[];
  /** Perfil de la víctima: en la mezcla salen también sus alelos. */
  victim: [number, number][];
  /** Referencias de los sospechosos. */
  refs: DnaRef[];
  /** Id de la referencia que cabe entera en la muestra (el culpable). */
  match: string;
  /** La muestra es una mezcla con la víctima (manual) o la app ya ha restado su perfil (auto). */
  mixed: boolean;
  /** 'auto': la app resta a la víctima y marca qué marcadores coinciden; 'manual': lo compara el jugador. */
  calc: 'auto' | 'manual';
}

/** ADN (forense): superponer las referencias sobre el perfil de la muestra hasta dar con la que cabe entera. */
export interface DnaTask extends TaskBase {
  kind: 'dna';
  prompt: string;
  dna: DnaSpec;
  question: string;
  /** Las referencias (id de la referencia, nombre); la buena es dnaAnswer. */
  options: Option[];
  answer: string;
}

// ---------------------------------------------------------------- Pelos y fibras (fase 33)

export type HairColour = 'brown' | 'blond' | 'red' | 'black' | 'grey';
/** Tejido de la ropa de la víctima: sus propias fibras salen siempre en la cinta. */
export type FabricId = 'wool' | 'cotton' | 'silk' | 'poly';
/** Lo que levanta la cinta: pelo humano, pelo de animal o fibra textil. */
export type TraceKind = 'human' | 'animal' | 'fibre';

/** Un resto pegado en la cinta. `root`: un pelo arrancado trae la raíz estirada con tejido; uno caído, el bulbo seco. */
export interface FibreTrace {
  id: string;
  kind: TraceKind;
  /** Color del pelo (humano o animal). Las fibras llevan el color de su tejido (`fabric`). */
  colour?: HairColour;
  root?: 'pulled' | 'shed';
  /** Animal: gato o perro. */
  animal?: 'cat' | 'dog';
  /** Fibra: de qué tejido. */
  fabric?: FabricId;
  /** Quién lo dejó (solo para pruebas y textos): la víctima, el culpable, otra persona o un animal. */
  from: 'victim' | 'culprit' | 'other' | 'pet';
  /** Posición en la cinta (0–100) y giro (grados). */
  x: number;
  y: number;
  angle: number;
}

/** Pelos y fibras: la cinta adhesiva pasada por la ropa de la víctima y lo que se ve al microscopio. */
export interface FibreSpec {
  seed: number;
  traces: FibreTrace[];
  /** Color del pelo arrancado en el forcejeo (el del culpable). */
  hair: HairColour;
  victimHair: HairColour;
  fabric: FabricId;
  /** 'auto': la app etiqueta cada resto (humano, animal, fibra, de la víctima); 'manual': lo distingue el jugador. */
  calc: 'auto' | 'manual';
}

/** Pelos y fibras (criminalista): levantar restos con cinta y dar con el pelo arrancado en el forcejeo. */
export interface FibreTask extends TaskBase {
  kind: 'fibres';
  prompt: string;
  fibres: FibreSpec;
  question: string;
  /** Los cinco colores de pelo (ver fibreOptionIds); el bueno es fibreAnswer. */
  options: Option[];
  answer: string;
}

// ---------------------------------------------------------------- Microscopio de comparación (fase 34)

/** Un arma requisada y su bala de prueba: de quién es, el modelo (con sus características de clase: número de estrías
 *  del cañón y sentido del giro), dónde caen sus campos (`phase`) y las marcas finas que su cañón graba en la bala. */
export interface GunRef {
  id: string;
  /** Modelo del catálogo `GUNS`. */
  model: string;
  /** Ángulo (0–359) del primer campo del cañón en la bala de prueba. */
  phase: number;
  /** Estrías finas, por su ángulo alrededor de la bala (0–359), ordenadas. */
  marks: number[];
}

/** La bala del cuerpo (dubitada) frente a las balas de prueba de las armas requisadas, en el microscopio de comparación. */
export interface MicroSpec {
  seed: number;
  guns: GunRef[];
  /** Id del arma que disparó la bala del cuerpo. */
  match: string;
  /** Giro con el que la bala dubitada quedó en la platina: la de prueba se alinea al rodarla hasta este ángulo. */
  offset: number;
  /** Tramos de la ventana visible de la bala dubitada que el impacto deformó (grados desde arriba): ahí no hay marcas. */
  damage: [number, number][];
  /** 'auto': la app descarta las armas de otra clase y mide la concordancia; 'manual': lo compara el jugador. */
  calc: 'auto' | 'manual';
}

/** Microscopio de comparación (criminalista): rodar la bala de prueba hasta que sus estrías sigan las de la dubitada. */
export interface MicroTask extends TaskBase {
  kind: 'microscope';
  prompt: string;
  micro: MicroSpec;
  question: string;
  /** Las armas (id del arma = id del sospechoso, nombre); la buena es microAnswer. */
  options: Option[];
  answer: string;
}

// ---------------------------------------------------------------- Marcas de herramienta (fase 34)

export type ToolKind = 'screwdriver' | 'chisel' | 'crowbar';

/** Una herramienta requisada: de quién es, qué es, la anchura de su punta (mm) y dónde tiene las muescas del filo
 *  (posición en % de la anchura, de izquierda a derecha). */
export interface ToolRef {
  id: string;
  tool: ToolKind;
  width: number;
  nicks: number[];
}

/** La marca que dejó la herramienta al forzar la entrada (sacada en un molde de silicona) y las herramientas requisadas. */
export interface ToolmarkSpec {
  seed: number;
  /** Qué se forzó: la puerta trasera, una ventana o el cajón del escritorio. */
  place: 'door' | 'window' | 'drawer';
  tools: ToolRef[];
  /** Id de la herramienta que dejó la marca. */
  match: string;
  /** 'auto': la pinza se pega al borde, la app tacha las anchuras que no son y compara las muescas; 'manual': a ojo. */
  calc: 'auto' | 'manual';
}

/** Marcas de herramienta (inspector): medir la marca con la pinza, hacer marcas de prueba y dar con la herramienta. */
export interface ToolmarkTask extends TaskBase {
  kind: 'toolmark';
  prompt: string;
  toolmark: ToolmarkSpec;
  question: string;
  /** Las herramientas (id = id del sospechoso, nombre); la buena es toolmarkAnswer. */
  options: Option[];
  answer: string;
}

// ---------------------------------------------------------------- Antenas de telefonía (fase 26)

/** Una antena (estación base) en el mapa: posición, hacia dónde apunta su sector (0=N, 1=NE, … 7=NO) y el avance de
 *  tiempo con el que respondió el móvil (cada unidad ≈ 550 m de distancia). */
export interface AntennaTower {
  id: string;
  x: number;
  y: number;
  /** Sector de la antena (0=N, 1=NE, 2=E, … 7=NO, en sentido horario): el móvil está en ese gajo. */
  sector: number;
  /** Timing advance (entero): distancia ≈ ta × paso. */
  ta: number;
  /** Distancia en metros (ta × paso), ya redondeada. */
  dist: number;
}

/** Un sitio marcado en el mapa: la escena o un lugar que alega un sospechoso. */
export interface AntennaPlace {
  id: string;
  x: number;
  y: number;
}

/** Datos de la localización por antenas: las tres antenas a las que se conectó el móvil, los sitios marcados y cuál
 *  queda en el cruce de los tres sectores y anillos (la escena). */
export interface AntennaSpec {
  seed: number;
  /** Metros por unidad de avance de tiempo (≈ 550). */
  step: number;
  /** Metros por unidad del mapa (para pasar distancias a kilómetros). */
  scale: number;
  towers: AntennaTower[];
  places: AntennaPlace[];
  /** El sitio que queda en el cruce (la escena). */
  answer: string;
  /** 'auto': la app dibuja los anillos y marca el cruce; 'manual': el jugador saca las distancias y lo cruza. */
  calc: 'auto' | 'manual';
}

/** Antenas de telefonía (analista): cruzar los sectores y las distancias de las antenas para situar el móvil. */
export interface AntennaTask extends TaskBase {
  kind: 'antenna';
  prompt: string;
  antenna: AntennaSpec;
  question: string;
  /** Los sitios marcados (ver antennaOptionIds); el bueno es antennaAnswer. */
  options: Option[];
  answer: string;
}

// ---------------------------------------------------------------- Zumbido de la red (fase 27)

/** Un momento marcado en el registro: la hora de verdad (la que encaja) o una hora suelta que alega el sospechoso.
 *  `off` es el minuto del registro donde empezaría la grabación si fuese ese momento. */
export interface EnfMark {
  id: string;
  /** Desfase (minuto del registro) de ese momento. El bueno es el que encaja la curva (enfTruth). */
  off: number;
}

/** Datos del zumbido de la red eléctrica: el registro de la operadora para esa noche (pequeñas variaciones de la
 *  frecuencia alrededor de los 50 o 60 Hz) y la curva sacada de la grabación, que encaja en un solo minuto del registro. */
export interface EnfSpec {
  seed: number;
  /** Frecuencia nominal de la red: 50 Hz (Europa) o 60 Hz (América). */
  base: 50 | 60;
  /** Registro de la operadora: desviaciones en miliherzios, una por minuto. */
  log: number[];
  /** Curva sacada de la grabación (un tramo del registro): desviaciones en miliherzios. */
  rec: number[];
  /** Minuto del registro donde encaja la curva (único). */
  truth: number;
  /** Momentos marcados; el bueno (enfAnswer) es el que tiene off === truth. */
  marks: EnfMark[];
  /** El momento que encaja: id del marcado con off === truth. */
  answer: string;
  /** 'auto': la app engancha la curva y marca el minuto; 'manual': el jugador la desliza hasta que encaja. */
  calc: 'auto' | 'manual';
}

/** Zumbido de la red (analista): enganchar la curva de la grabación en el registro de la red para datar la hora. */
export interface EnfTask extends TaskBase {
  kind: 'enf';
  prompt: string;
  enf: EnfSpec;
  question: string;
  /** Los momentos marcados (ver enfOptionIds); el bueno es enfAnswer. */
  options: Option[];
  answer: string;
}

// ---------------------------------------------------------------- Retrato robot (fase 28)

/** Las cuatro ranuras del retrato robot: pelo, ojos, nariz y un detalle (gafas/barba…). */
export type CompositeSlot = 'hair' | 'eyes' | 'nose' | 'extra';

/** Una ranura del retrato: su título, las cuatro opciones (id = clave de rasgo) y la que vio el testigo. */
export interface CompositeSlotView {
  key: CompositeSlot;
  title: string;
  options: Option[];
  answer: string;
}

/** Retrato robot (interrogador): armar la cara que describe el testigo a partir de sus rasgos.
 *  `base` es la cara del culpable (geometría y piel); el montaje aplica encima los cuatro rasgos elegidos. */
export interface CompositeTask extends TaskBase {
  kind: 'composite';
  prompt: string;
  /** Declaración del testigo (prosa). */
  statement: string;
  /** Cara base sobre la que se dibuja el montaje (la del culpable). */
  base: Face;
  /** 'auto': la app apunta el rasgo que dijo el testigo; 'manual': solo la declaración. */
  calc: 'auto' | 'manual';
  slots: CompositeSlotView[];
  /** Código montado correcto: slots.map(answer).join('|'). */
  answer: string;
}

// ---------------------------------------------------------------- Informática forense (fase 20)

/** Día del caso (para las horas Unix y el horario de verano). */
export interface CaseDate {
  y: number;
  m: number;
  d: number;
}

export interface MsgRow {
  id: number;
  /** Con quién es la conversación (nombre del contacto o número). */
  chat: string;
  fromMe: boolean;
  /** Segundos Unix (UTC), como los guarda la base de datos. */
  ts: number;
  text: string;
}

/** Un registro recuperado del diario (WAL) de la base de datos: borrado (llena un hueco), una versión vieja de un
 *  mensaje que sigue en la tabla, o un registro de otra tabla (contactos), que no tiene hora. */
export interface Carved {
  off: number;
  kind: 'deleted' | 'old' | 'other';
  id: number;
  ts?: number;
  chat?: string;
  fromMe?: boolean;
  text: string;
}

export interface ExifPhoto {
  /** Quién la mandó y qué dijo al mandarla. */
  owner: string;
  ownerName: string;
  sentAt: number;
  claim: string;
  /** Lugar que se ve en la foto (índice del lugar del caso) y lo que dice su letrero. */
  place: number;
  sign: string;
  /** DateTimeOriginal: hora local de la cámara (minutos), y su desfase si el móvil lo guarda. */
  taken: number;
  offset?: number;
  /** Hora UTC del GPS (minutos desde la medianoche UTC del día del caso). */
  gpsUtc?: number;
  make: string;
  model: string;
  /** Editada con una app: ModifyDate es cuando se editó, no cuando se hizo. */
  software?: string;
  modified?: number;
  /** Miniatura incrustada: la foto sin recortar, con el reloj de pared que el recorte quitó. */
  thumbClock?: boolean;
  genuine: boolean;
}

/** Manchas que no son del patrón: deslizar hacia arriba, bajar la persiana de avisos, tocar «Emergencia». */
export type SmudgeDecoy = 'swipe-up' | 'shade' | 'tap-sos';

/** Patrón de desbloqueo (analista): las manchas de grasa del dedo, vistas con luz rasante. */
export interface PatternTask extends TaskBase {
  kind: 'pattern';
  prompt: string;
  /** Lo que enseña la pantalla bloqueada. */
  lock: { time: string; date: string; owner: string };
  /** `path`: el patrón (puntos 0–8); `faint`: manchas tenues que solo se ven casi de lado (Leyenda). */
  smudge: { path: number[]; decoys: SmudgeDecoy[]; faint: boolean };
  /** El patrón como texto («03478»). */
  answer: string;
}

/** Mensajes borrados (analista): huecos en la numeración, registros del diario y hora Unix → hora del móvil. */
export interface RecoverTask extends TaskBase {
  kind: 'recover';
  prompt: string;
  db: {
    /** Zona horaria como la enseñan los ajustes del móvil, y su desfase en invierno (minutos). */
    zone: string;
    base: number;
    date: CaseDate;
    rows: MsgRow[];
    carved: Carved[];
    /** 'auto': la app pone el desfase; 'manual': el jugador decide si era horario de verano. */
    calc: 'auto' | 'manual';
  };
  /** El mensaje borrado por el que se pregunta (su _id). */
  key: number;
  question: string;
  options: Option[];
  answer: string;
}

/** Metadatos de foto (analista): ¿se hizo cada foto cuando se mandó? La que no, ¿a qué hora se hizo? */
export interface ExifTask extends TaskBase {
  kind: 'exif';
  prompt: string;
  date: CaseDate;
  base: number;
  summer: boolean;
  /** Coordenadas (iguales en todas: el mismo edificio). */
  gps: string;
  photos: ExifPhoto[];
  question: string;
  options: Option[];
  answer: string;
}

/** Firma dudosa (archivero): las auténticas del archivo en transparencia encima de la dudosa y la lupa. */
export interface SignatureTask extends TaskBase {
  kind: 'signature';
  prompt: string;
  /** Semilla y nombre de quien firma: las firmas se dibujan a partir de ellos (`signatureSet`). */
  sig: { seed: number; name: string };
  exemplars: { id: string; label: string }[];
  /** El documento dudoso; `traced`: el ejemplar que sirvió de plantilla, o null si la firma es auténtica. */
  questioned: { title: string; lines: string[]; traced: string | null };
  /** 'auto': la transparencia se centra sola; 'manual': hay que arrastrarla hasta centrarla. */
  align: 'auto' | 'manual';
  /** Con la lupa: temblor, trazos romos y levantamientos de pluma. */
  loupe: boolean;
  question: string;
  options: Option[];
  answer: string;
}

/** Una fila de un registro escrito a mano; `altered`: la casilla retocada y lo que ponía antes (mismo largo). */
export interface UvRow {
  cells: string[];
  altered?: { cell: number; from: string };
}

/** Luz UV y rasante (archivero): la casilla retocada de un registro y lo que ponía antes. */
export interface UvTask extends TaskBase {
  kind: 'uvdoc';
  prompt: string;
  doc: string;
  head: string[];
  rows: UvRow[];
  /** Con el retoque apenas visible con ultravioleta (Leyenda). */
  faint: boolean;
  question: string;
  options: Option[];
  answer: string;
}

/** Puntos amarillos (archivero): la rejilla de la impresora láser dice cuál imprimió la hoja y a qué hora. */
export interface PrintTask extends TaskBase {
  kind: 'printdots';
  prompt: string;
  doc: { title: string; lines: string[] };
  mic: MicData;
  printers: { serial: string; label: string }[];
  /** 'auto': la app suma cada columna; 'manual': la suma el jugador. */
  calc: 'auto' | 'manual';
  question: string;
  options: Option[];
  answer: string;
}

/** Máquina de escribir (archivero): los tipos defectuosos de la carta señalan la máquina. */
export interface TypewriterTask extends TaskBase {
  kind: 'typewriter';
  prompt: string;
  doc: { title: string; lines: string[] };
  /** Texto de muestra escrito en cada máquina. */
  sample: string;
  machines: { id: string; label: string; defects: TypeDefect[] }[];
  used: string;
  question: string;
  options: Option[];
  answer: string;
}

export type Task =
  | CallTask
  | HomeTask
  | PhotoTask
  | ShoeTask
  | DnaTask
  | FibreTask
  | MicroTask
  | ToolmarkTask
  | AntennaTask
  | EnfTask
  | CompositeTask
  | ToxTask
  | InsectsTask
  | SignatureTask
  | UvTask
  | PrintTask
  | TypewriterTask
  | PatternTask
  | RecoverTask
  | ExifTask
  | DeathTimeTask
  | GunshotTask
  | TrajectoryTask
  | BloodTask
  | DioramaTask
  | ReadTask
  | CodeTask
  | ChoiceTask
  | SearchTask
  | ConfrontTask
  | OrderTask
  | MatchTask
  | BodyTask
  | PrintsTask
  | CipherTask
  | FramesTask
  | InterviewTask;

export interface Clue {
  id: string;
  text: string;
  /**
   * Titular para el corcho de la tele (fase 47): 4–8 palabras, sin la hora (la tele la pone aparte). El texto
   * entero sigue en el móvil, en la pista nueva en grande y en «Enviar a la tele». Si falta, se recorta el texto.
   */
  headline?: string;
  /** Las pistas privadas solo las ve el rol que las encuentra: hay que decirlas en voz alta. */
  private?: boolean;
  /** Minutos desde medianoche, para la cronología. `until` marca un intervalo. */
  time?: number;
  until?: number;
  /** Marca la hora de la muerte en la cronología. */
  tod?: boolean;
}

/** Ambiente sonoro del caso (sintetizado en el móvil y en la tele). */
export type Ambience = 'rain' | 'sea' | 'wind' | 'crowd' | 'hum' | 'train' | 'night';

/** Ropa del retrato, según el oficio o la relación con la víctima. */
export type Outfit =
  | 'suit'
  | 'evening'
  | 'casual'
  | 'chef'
  | 'uniform'
  | 'sailor'
  | 'butler'
  | 'doctor'
  | 'artist'
  | 'worker'
  | 'sport'
  | 'press'
  | 'guard'
  | 'photo'
  | 'smock'
  /** Gabardina y sombrero: el retrato del jugador en su expediente. */
  | 'detective';

export interface Person {
  id: string;
  name: string;
  role: string;
  bio: string;
  gender: 'f' | 'm';
  /** Semilla del retrato (y número de la ficha policial). */
  avatar: number;
  age?: number;
  outfit?: Outfit;
  /**
   * Color de pelo del dibujo: el de su ficha en los casos generados. 'clue': en este caso el pelo es una pista, así
   * que las fotos son en blanco y negro y no lo enseñan. Sin valor: uno que sale de su semilla.
   */
  hair?: 'brown' | 'blond' | 'red' | 'black' | 'grey' | 'clue';
  /** Código del avatar que ha hecho el jugador (ver avatar.ts); manda sobre todo lo demás. */
  look?: string;
}

export interface GenParams {
  seed: number;
  difficulty: Difficulty;
  minutes: number;
  v: number;
  /** Caso exprés de diez minutos (fase 85): ver gen/express.ts. */
  express?: true;
}

export interface CaseRef {
  id: string;
  gen?: GenParams;
  /** Capítulo de campaña adaptado al equipo: nivel al que se juega (se fija al empezar; ver adapt.ts). */
  lvl?: Difficulty;
  /** Con llamada anónima (se fija al empezar; ver call.ts). */
  call?: true;
  /** Con orden de registro (se fija al empezar; ver home.ts). */
  home?: true;
}

export interface Case {
  id: string;
  title: string;
  tagline: string;
  emoji: string;
  place: string;
  difficulty: Difficulty;
  minutes: number;
  tutorial?: boolean;
  generated?: boolean;
  /** Caso exprés (fase 85): diez minutos, sin aparatos cerrados, teoría ni informe, y con la llamada como giro. */
  express?: boolean;
  /** El escenario de un caso generado (hotel, tren…): decide su lugar en 3D (fase 52). */
  setting?: string;
  /** Caso escrito en un solo idioma (aún sin traducir): en los demás se juega en ese. */
  onlyLang?: Lang;
  /** Ambiente sonoro; si falta, lluvia. */
  ambience?: Ambience;
  /** Capítulo de una campaña: se desbloquea al resolver el anterior y añade una pista al expediente del villano. */
  campaign?: { id: string; chapter: number; dossier: string };
  /** Capítulo jugado a otro nivel que el escrito (campañas adaptativas): `difficulty` ya es `level`. */
  adapt?: { written: Difficulty; level: Difficulty };
  intro: string[];
  roleBriefs: Record<RoleId, string>;
  victim: Person;
  suspects: Person[];
  methods: Option[];
  motives: Option[];
  solution: {
    suspectId: string;
    methodId: string;
    motiveId: string;
    story: string[];
    /** Dónde cuenta la historia el golpe: qué párrafo y por dónde va (0–1). Los generados lo traen; los escritos, en
     *  `cases/strikes.ts`. La reconstrucción 3D de la tele cae a la vez que la voz. */
    strike?: [number, number];
  };
  /** Tarea que, al resolverse, desbloquea la cronología del tablón. */
  timelineTask?: string;
  tasks: Task[];
  clues: Record<string, Clue>;
  /** Informe final (fase 42): qué pistas señalan al culpable, cuáles dejan libre a cada inocente y cuáles despistan.
   *  Los generados lo traen de serie; los escritos lo sacan de `cases/report.ts`. */
  report?: CaseReportData;
  /** Giro de la historia (fase 49D): dos llamadas que llegan solas durante la partida. Ver `story.ts`. */
  story?: CaseStory;
  /** Llamada anónima (fase 86): a quién libra. Ver `call.ts`. */
  call?: { suspect: string };
  /** Se puede pedir una orden de registro (fase 87). Ver `home.ts`. */
  home?: true;
}

export interface CaseStory {
  /** La pista que le da una coartada al culpable y la que la tira. */
  cover: string;
  fall: string;
  suspect: string;
  /** Quién llama cada vez. */
  callers: [string, string];
  by: 'phone' | 'radio';
  /** Pistas de otros giros: la llamada no llega con la misma tarea. */
  avoid: string[];
}

/** Lo que el informe final necesita saber de las pistas de un caso (solo ids: vale para todos los idiomas). */
export interface CaseReportData {
  /** Las pistas decisivas contra el culpable. */
  key: string[];
  /** Por cada inocente, las pistas que lo dejaban libre. */
  clears: Record<string, string[]>;
  /** Pistas-señuelo: pista → inocente al que apuntan sin probar nada. */
  decoys?: Record<string, string>;
}

// ---------- Estado de una sala (vive en Redis / memoria) ----------

export interface Player {
  id: string;
  name: string;
  color: number;
  roles: RoleId[];
  joinedAt: number;
  seenAt: number;
  /** Rango del Expediente (0 Cadete … 8 Leyenda) de quien juega con cuenta; los invitados no lo mandan. */
  rank?: number;
  /** Cursos de la Academia aprobados (se muestran junto al nombre: prestigio, no cambian la partida). */
  dipl?: CourseId[];
  /** El avatar del jugador (fase 51): su código corto, para dibujarlo en la sala y en la tele. */
  av?: string;
}

export type Mark = 'cleared' | 'suspect';

export interface Accusation {
  by: string;
  at: number;
  suspectId: string;
  methodId: string;
  motiveId: string;
  correct: boolean;
}

/** Ajuste en directo de un capítulo de campaña adaptativo. */
export interface LiveState {
  /** El ajuste del equipo (como mucho uno por partida): −1 se suaviza, +1 modo experto. */
  shift?: { dir: -1 | 1; at: number };
  /** Tareas con otro modo de cálculo que el del caso (por el ajuste o por «Que la app haga las cuentas»). */
  calc?: Record<string, 'auto' | 'manual'>;
  /** Tareas a las que el ajuste quitó respuestas falsas. */
  trim?: string[];
  /** Tareas en las que alguien pidió «Que la app haga las cuentas» (cuesta como una ayuda). */
  assist?: string[];
}

export interface LogEntry {
  at: number;
  kind: 'join' | 'leave' | 'start' | 'solve' | 'hint' | 'mistake' | 'accuse' | 'end' | 'role' | 'pin' | 'cast' | 'vote' | 'reveal' | 'level' | 'assist' | 'theory' | 'duo' | 'form' | 'warrant';
  /** 'level': hacia dónde se ajustó el capítulo (−1 más fácil, +1 modo experto). */
  dir?: -1 | 1;
  by?: string;
  task?: string;
  role?: RoleId;
  ok?: boolean;
  /** 'pin': pista y sospechoso del hilo (sin sospechoso, el hilo se quitó). */
  clue?: string;
  suspect?: string;
  /** 'duo': quién leía el manual (sin nadie, se forzó o se jugaba solo). */
  with?: string;
  /** 'vote' y 'reveal': votación en equipo (sin valor, secreta). */
  team?: boolean;
}

export type AwardId = 'mvp' | 'flawless' | 'sharp' | 'speed' | 'closer';

export interface RoleScore {
  role: RoleId;
  players: string[];
  tasks: number;
  total: number;
  mistakes: number;
  hints: number;
  points: number;
}

export interface ScoreBreakdown {
  total: number;
  tasks: number;
  accusation: number;
  /** El informe del caso, si se presentó (fase 80). */
  form?: number;
  time: number;
  multiplier: number;
  roles: RoleScore[];
  awards: { id: AwardId; role?: RoleId }[];
}

export interface GameResult {
  score?: ScoreBreakdown;
  solved: boolean;
  stars: number;
  timeMs: number;
  culpritOk: boolean;
  methodOk: boolean;
  motiveOk: boolean;
  attempts: number;
  hints: number;
  mistakes: number;
}

export interface RoomState {
  code: string;
  rev: number;
  createdAt: number;
  updatedAt: number;
  caseRef: CaseRef;
  phase: 'lobby' | 'playing' | 'ended';
  players: Player[];
  startedAt?: number;
  endedAt?: number;
  solved: Record<string, { by: string; at: number }>;
  /** Una entrada por cada nivel de ayuda pedido (el id de la tarea se repite). */
  hints: string[];
  mistakes: number;
  /** Errores por tarea. */
  errs?: Record<string, number>;
  marks: Record<string, Mark>;
  accusations: Accusation[];
  log: LogEntry[];
  result?: GameResult;
  /** Notas que cualquier jugador comparte con el equipo (herramienta «Notas»). */
  notes?: TeamNote[];
  /** Partida con tarjetas impresas: las pruebas de la escena se encuentran escaneando tarjetas escondidas. */
  cards?: boolean;
  /** Capítulo de campaña «como está escrito»: no se adapta al nivel del equipo (lo elige quien crea la sala). */
  fixedLevel?: true;
  /** Ajuste en directo del capítulo (ver adapt.ts): se atascan → se suaviza; van sobrados → modo experto. */
  live?: LiveState;
  /** Tablón con hilos: pista del tablón → sospechoso con el que el equipo la relaciona. */
  pins?: Record<string, string>;
  /** Última señal de una tele abierta en la sala (/tv/CODE). Hay tele si llegó hace menos de un minuto. */
  tvAt?: number;
  /** Lo que un móvil está enseñando en la tele ahora mismo. */
  cast?: Cast;
  /** Votación secreta antes de acusar (Tele 3). */
  vote?: Vote;
  /** La recreación del crimen que monta el equipo (fase 65). */
  theory?: Theory;
  /** El informe del caso, a medio rellenar o presentado (fase 80). */
  form?: FormState;
  /** «Prueba y manual» (fase 79): los aparatos que cierran algunas pruebas. Sin este campo (salas viejas), ninguno. */
  duo?: Record<string, DuoState>;
  /** La llamada anónima (fase 86), ya contestada: cuándo y quién. */
  pickup?: { at: number; by: string };
  /** La orden de registro firmada (fase 87): para qué casa y con qué dos pistas. */
  warrant?: { at: number; by: string; suspect: string; clues: string[] };
  /** La última que el juez no firmó: qué pista no le vale y por qué. */
  refused?: { at: number; by: string; suspect: string; clue: string; why: Weak };
  /** Partida a distancia: cada jugador en su casa (se elige en la sala de espera). Las pistas 🔒 se pasan por la app. */
  remote?: true;
  /** A distancia: pistas 🔒 que se pasan los jugadores y peticiones de un dato. */
  mail?: Mail[];
  /** A distancia: la radio del equipo (mensajes escritos y de voz del walkie-talkie). */
  chat?: ChatMsg[];
  /** A distancia: «Mirad esto», lo que alguien señala ahora a todo el equipo. */
  look?: Look;
  /** A distancia: enlace a la videollamada del equipo (WhatsApp, FaceTime, Meet…). */
  call?: string;
  /** Fotografía forense: las fotos buenas de cada tarea (como datos de la cámara; el tablón y la tele las revelan). */
  photos?: Record<string, ScenePhoto[]>;
}

/**
 * A distancia: una pista 🔒 que un jugador pasa a otro (o a todo el equipo), o una petición de un dato que hace
 * falta para una tarea. Lo que en la misma habitación se dice en voz alta.
 */
export interface Mail {
  id: string;
  at: number;
  from: string;
  /** Un jugador, o '*' para todo el equipo. */
  to: string;
  kind: 'clue' | 'ask';
  /** 'clue': la pista que se pasa. */
  clue?: string;
  /** 'ask': la tarea que necesita el dato. */
  task?: string;
  /** 'ask': cuándo llegó lo que se pedía. */
  done?: number;
}

/** La radio del equipo a distancia: un mensaje escrito o de voz (el audio se guarda aparte, ver `clip`). */
export interface ChatMsg {
  id: string;
  at: number;
  by: string;
  /** Un jugador (mensaje solo para él) o '*' (todo el equipo). */
  to: string;
  text?: string;
  /** Mensaje de voz del walkie-talkie: su duración en milisegundos. El audio está en el almacén con este mismo id. */
  voice?: number;
}

/** «Mirad esto»: una pista del tablón o un sospechoso que alguien señala a todo el equipo. */
export interface Look {
  by: string;
  at: number;
  clue?: string;
  suspect?: string;
}

/** Límites de la partida a distancia. */
export const MAIL_MAX = 120;
export const CHAT_MAX = 150;
export const CHAT_MAX_CHARS = 280;
/** Un mensaje de voz dura como mucho 20 s (y al menos medio segundo). */
export const VOICE_MAX_MS = 20_000;
export const VOICE_MIN_MS = 400;
/** Tamaño máximo del audio de un mensaje de voz, en base64 (ADPCM a 8 kHz: 4 KB por segundo). */
export const VOICE_MAX_B64 = 120_000;
/** «Mirad esto» se ve durante 25 s. */
export const LOOK_MS = 25_000;
export const CALL_MAX_CHARS = 300;

/**
 * Votación antes de acusar: cada jugador vota quién cree que fue. En secreto (lo normal), hasta revelarla el
 * servidor solo dice quién ha votado (cada móvil ve su propio voto) y al revelarla todos ven todos los votos a
 * la vez. En equipo (`mode: 'team'`, se elige en Ajustes), los votos se ven en directo desde el principio.
 */
export interface Vote {
  at: number;
  by: string;
  /** Sin valor: secreta. */
  mode?: 'team';
  /** Jugador → sospechoso. En la secreta, antes de revelar, los votos ajenos llegan como '' («ha votado»). */
  ballots: Record<string, string>;
  revealedAt?: number;
}

/** «Enviar a la tele»: una tarea que un jugador enseña en la tele, con lo que hace falta para seguirla. */
export interface Cast {
  taskId: string;
  by: string;
  at: number;
  /** Interrogatorio en directo: las preguntas hechas, en orden (la tele saca los nervios de ahí). */
  asked?: string[];
  /** Cámara: el fotograma que se ve en la tele; el móvil hace de mando. */
  frame?: number;
  /** Careo: cuántas veces se ha pedido reproducir la declaración en la tele. */
  play?: number;
  /** Interrogatorio en directo: preguntas que sugieren los demás desde sus móviles. */
  tips?: { by: string; q: string }[];
  /** Paseo por la escena: por dónde va quien anda (la tele lo ve por su cámara de pecho). */
  walk?: WalkCast;
  /** Paseo por la escena: el último aviso que le dan los demás. */
  say?: { by: string; k: Shout; at: number };
}

export interface TeamNote {
  id: string;
  by: string;
  text: string;
  at: number;
}

/** Límites de las notas del equipo. */
export const NOTE_MAX_CHARS = 280;
export const NOTES_MAX = 60;

export type Action =
  /** `rank`: rango de quien crea la sala (con cuenta); `fixed`: capítulo «como está escrito» (Ajustes). */
  | { type: 'create'; caseRef: CaseRef; name?: string; tv?: boolean; rank?: number; fixed?: boolean; dipl?: CourseId[]; av?: string }
  | { type: 'join'; name: string; rank?: number; dipl?: CourseId[]; av?: string }
  | { type: 'leave' }
  | { type: 'rename'; name: string }
  | { type: 'role'; role: RoleId; take: boolean }
  | { type: 'autoAssign' }
  /** Opciones de la sala: tarjetas impresas (solo en la espera) y partida a distancia. */
  | { type: 'options'; cards?: boolean; remote?: boolean }
  /** `call`: con llamada anónima, si el caso la admite. */
  | { type: 'start'; call?: boolean; home?: boolean }
  /** Contestar a la llamada: deja de sonar en la tele y en los demás móviles. */
  | { type: 'pickup' }
  /** Pedir al juez el registro de una casa con dos pistas del tablón. */
  | { type: 'warrant'; suspectId: string; clues: string[] }
  | { type: 'ping' }
  | { type: 'solve'; taskId: string; answer?: string | string[] | Record<string, string> | ScenePhoto[] }
  | { type: 'hint'; taskId: string }
  | { type: 'assist'; taskId: string }
  | { type: 'mark'; suspectId: string; mark: Mark | null }
  | { type: 'accuse'; suspectId: string; methodId: string; motiveId: string }
  | { type: 'note'; text: string }
  | { type: 'unnote'; id: string }
  | { type: 'pin'; clueId: string; suspectId: string | null }
  /** La tele avisa de que está abierta (no hace falta ser jugador). */
  | { type: 'tv' }
  /** Enseñar una tarea en la tele (null = quitarla), o avanzar lo que se ve: preguntas, fotograma, reproducir. */
  | { type: 'cast'; taskId: string | null; asked?: string[]; frame?: number; play?: boolean; walk?: WalkCast }
  /** Sugerir una pregunta en un interrogatorio en directo, o avisar a quien pasea por la escena. */
  | { type: 'tip'; questionId: string }
  /** Votación secreta: abrirla, votar (o cambiar el voto), revelarla ya o cerrarla. */
  | { type: 'vote'; op: 'open'; mode?: 'team' }
  | { type: 'vote'; op: 'reveal' | 'close' }
  | { type: 'vote'; op: 'cast'; suspectId: string }
  /** La recreación: poner una pieza (quien lleva ese rol) o reproducirla entera (cualquiera). */
  | { type: 'theory'; op: 'pick'; piece: PieceId; value: string }
  | { type: 'theory'; op: 'run' }
  /** Informe con huecos: rellenar uno (cualquiera) o presentarlo. */
  | { type: 'form'; op: 'pick'; blank: BlankId; value: string }
  | { type: 'form'; op: 'read' }
  /** Prueba y manual: tenerla delante, probar a abrirla o forzarla sin el manual. */
  | { type: 'duo'; taskId: string; op: 'open' | 'force' }
  | { type: 'duo'; taskId: string; op: 'try'; value: string }
  /** A distancia: pasar una pista 🔒 a un jugador o a todo el equipo ('*'). */
  | { type: 'pass'; clueId: string; to: string }
  /** A distancia: pedir el dato que le falta a una tarea mía, a un jugador o a todo el equipo ('*'). */
  | { type: 'ask'; taskId: string; to: string }
  /** A distancia: un mensaje escrito en la radio del equipo (a todos, o solo a un jugador). */
  | { type: 'say'; text: string; to?: string }
  /**
   * A distancia: un mensaje de voz del walkie-talkie. El móvil manda el audio en `data` (base64); el servidor lo
   * guarda aparte y deja en la radio solo su id (`clip`) y la duración.
   */
  | { type: 'voice'; ms: number; to?: string; data?: string; clip?: string }
  /** A distancia: «Mirad esto» sobre una pista del tablón o un sospechoso (sin nada, se quita). */
  | { type: 'look'; clueId?: string; suspectId?: string }
  /** A distancia: el enlace de la videollamada del equipo (null lo quita). */
  | { type: 'call'; url: string | null }
  /** Fotografía forense: una foto para el reportaje (el servidor la juzga y guarda solo las buenas). */
  | { type: 'photo'; taskId: string; photo: ScenePhoto };

export interface ActionRequest {
  code?: string;
  playerId: string;
  action: Action;
}

export interface ActionResponse {
  ok: boolean;
  error?: string;
  state?: RoomState;
  now: number;
  /** Para 'solve' y 'accuse': si la respuesta era correcta. */
  correct?: boolean;
  storage?: 'redis' | 'memory';
}

export interface PollResponse {
  changed: boolean;
  state?: RoomState;
  now: number;
  error?: string;
}

export const MAX_PLAYERS = 6;
export const MIN_PLAYERS = 2;
export const MAX_ACCUSATIONS = 2;
