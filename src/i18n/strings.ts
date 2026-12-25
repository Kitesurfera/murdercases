// Los textos de la interfaz en los seis idiomas, juntos: para el servidor y las pruebas. En el móvil se cargan de uno en
// uno (ver i18n/base.ts y lib/caseDicts.ts): importar esto desde la app metería los seis en la descarga.
import type { Lang } from '../game/types.js';
import { es, type Strings } from './strings/es.js';
import { en } from './strings/en.js';
import { fr } from './strings/fr.js';
import { pt } from './strings/pt.js';
import { it } from './strings/it.js';
import { de } from './strings/de.js';

export type { Strings };
export { LANG_NAMES, fmt } from './base.js';

export const STRINGS: Record<Lang, Strings> = { es, en, fr, pt, it, de };
