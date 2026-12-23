// Diccionarios del italiano para los casos escritos a mano (se carga entero al elegir el idioma).
import type { Dict } from '../../../i18n.js';
import ascensor7 from './ascensor-7.js';
import barcelona1 from './barcelona-1.js';
import barcelona2 from './barcelona-2.js';
import barcelona3 from './barcelona-3.js';
import barcelona4 from './barcelona-4.js';
import barcelona5 from './barcelona-5.js';
import belenista1 from './belenista-1.js';
import belenista2 from './belenista-2.js';
import belenista3 from './belenista-3.js';
import belenista4 from './belenista-4.js';
import carnaval from './carnaval.js';
import chefCocina from './chef-cocina.js';
import codigoMedianoche from './codigo-medianoche.js';
import compana1 from './compana-1.js';
import compana2 from './compana-2.js';
import compana3 from './compana-3.js';
import compana4 from './compana-4.js';
import cupido1 from './cupido-1.js';
import cupido2 from './cupido-2.js';
import cupido3 from './cupido-3.js';
import europa1 from './europa-1.js';
import europa2 from './europa-2.js';
import europa3 from './europa-3.js';
import europa4 from './europa-4.js';
import europa5 from './europa-5.js';
import funcionContinuar from './funcion-continuar.js';
import jaqueMate from './jaque-mate.js';
import puntaNegra from './punta-negra.js';
import relojero1 from './relojero-1.js';
import relojero2 from './relojero-2.js';
import relojero3 from './relojero-3.js';
import relojero4 from './relojero-4.js';
import relojero5 from './relojero-5.js';
import sala12 from './sala-12.js';
import ultimoBrindis from './ultimo-brindis.js';
import ultimoTren from './ultimo-tren.js';
import ventisca from './ventisca.js';
import vhs1987 from './vhs-1987.js';
import vientoLevante from './viento-levante.js';

const dicts: Record<string, Dict> = {
  "ascensor-7": ascensor7,
  "barcelona-1": barcelona1,
  "barcelona-2": barcelona2,
  "barcelona-3": barcelona3,
  "barcelona-4": barcelona4,
  "barcelona-5": barcelona5,
  "belenista-1": belenista1,
  "belenista-2": belenista2,
  "belenista-3": belenista3,
  "belenista-4": belenista4,
  "carnaval": carnaval,
  "chef-cocina": chefCocina,
  "codigo-medianoche": codigoMedianoche,
  "compana-1": compana1,
  "compana-2": compana2,
  "compana-3": compana3,
  "compana-4": compana4,
  "cupido-1": cupido1,
  "cupido-2": cupido2,
  "cupido-3": cupido3,
  "europa-1": europa1,
  "europa-2": europa2,
  "europa-3": europa3,
  "europa-4": europa4,
  "europa-5": europa5,
  "funcion-continuar": funcionContinuar,
  "jaque-mate": jaqueMate,
  "punta-negra": puntaNegra,
  "relojero-1": relojero1,
  "relojero-2": relojero2,
  "relojero-3": relojero3,
  "relojero-4": relojero4,
  "relojero-5": relojero5,
  "sala-12": sala12,
  "ultimo-brindis": ultimoBrindis,
  "ultimo-tren": ultimoTren,
  "ventisca": ventisca,
  "vhs-1987": vhs1987,
  "viento-levante": vientoLevante,
};

export default dicts;

// Los titulares de la tele en este idioma, en el mismo fragmento.
export { default as heads } from '../../headlines/it';
