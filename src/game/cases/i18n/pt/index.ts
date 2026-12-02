// Diccionarios del portugués para los casos escritos a mano (se carga entero al elegir el idioma).
import type { Dict } from '../../../i18n.js';
import jaqueMate from './jaque-mate.js';
import ultimoTren from './ultimo-tren.js';
import vientoLevante from './viento-levante.js';

const dicts: Record<string, Dict> = {
  "jaque-mate": jaqueMate,
  "ultimo-tren": ultimoTren,
  "viento-levante": vientoLevante,
};

export default dicts;
