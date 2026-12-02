// Diccionarios del italiano para los casos escritos a mano (se carga entero al elegir el idioma).
import type { Dict } from '../../../i18n.js';
import ascensor7 from './ascensor-7.js';
import carnaval from './carnaval.js';
import chefCocina from './chef-cocina.js';
import funcionContinuar from './funcion-continuar.js';
import jaqueMate from './jaque-mate.js';
import puntaNegra from './punta-negra.js';
import sala12 from './sala-12.js';
import ultimoBrindis from './ultimo-brindis.js';
import ultimoTren from './ultimo-tren.js';
import ventisca from './ventisca.js';
import vientoLevante from './viento-levante.js';

const dicts: Record<string, Dict> = {
  "ascensor-7": ascensor7,
  "carnaval": carnaval,
  "chef-cocina": chefCocina,
  "funcion-continuar": funcionContinuar,
  "jaque-mate": jaqueMate,
  "punta-negra": puntaNegra,
  "sala-12": sala12,
  "ultimo-brindis": ultimoBrindis,
  "ultimo-tren": ultimoTren,
  "ventisca": ventisca,
  "viento-levante": vientoLevante,
};

export default dicts;
