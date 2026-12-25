// El catálogo entero: todos los casos escritos y los textos del generador en los seis idiomas. Es lo que usan el servidor
// y las pruebas; la app importa `caseBook` y carga cada caso cuando hace falta (ver lib/caseFiles.ts).
import { registerCase } from './caseBook.js';
import { registerGenText } from './gen/index.js';
import { ascensor7 } from './cases/ascensor7.js';
import { carnaval } from './cases/carnaval.js';
import { chefCocina } from './cases/chefCocina.js';
import { codigoMedianoche } from './cases/codigoMedianoche.js';
import { vhs1987 } from './cases/vhs1987.js';
import { ultimoTren } from './cases/ultimoTren.js';
import { jaqueMate } from './cases/jaqueMate.js';
import { vientoLevante } from './cases/vientoLevante.js';
import { ventisca } from './cases/ventisca.js';
import { funcionContinuar } from './cases/funcionContinuar.js';
import { puntaNegra } from './cases/puntaNegra.js';
import { sala12 } from './cases/sala12.js';
import { ultimoBrindis } from './cases/ultimoBrindis.js';
import { relojero1 } from './cases/relojero1.js';
import { relojero2 } from './cases/relojero2.js';
import { relojero3 } from './cases/relojero3.js';
import { relojero4 } from './cases/relojero4.js';
import { relojero5 } from './cases/relojero5.js';
import { belenista1 } from './cases/belenista1.js';
import { belenista2 } from './cases/belenista2.js';
import { belenista3 } from './cases/belenista3.js';
import { belenista4 } from './cases/belenista4.js';
import { cupido1 } from './cases/cupido1.js';
import { compana1 } from './cases/compana1.js';
import { compana2 } from './cases/compana2.js';
import { compana3 } from './cases/compana3.js';
import { compana4 } from './cases/compana4.js';
import { cupido2 } from './cases/cupido2.js';
import { cupido3 } from './cases/cupido3.js';
import { europa1 } from './cases/europa1.js';
import { europa2 } from './cases/europa2.js';
import { europa3 } from './cases/europa3.js';
import { europa4 } from './cases/europa4.js';
import { europa5 } from './cases/europa5.js';
import { barcelona1 } from './cases/barcelona1.js';
import { barcelona2 } from './cases/barcelona2.js';
import { barcelona3 } from './cases/barcelona3.js';
import { barcelona4 } from './cases/barcelona4.js';
import { barcelona5 } from './cases/barcelona5.js';
import { en } from './gen/text/en.js';
import { fr } from './gen/text/fr.js';
import { pt } from './gen/text/pt.js';
import { it } from './gen/text/it.js';
import { de } from './gen/text/de.js';

export * from './caseBook.js';

const ALL = {
  'ascensor-7': ascensor7,
  'ultimo-brindis': ultimoBrindis,
  'chef-cocina': chefCocina,
  'funcion-continuar': funcionContinuar,
  'sala-12': sala12,
  carnaval,
  'punta-negra': puntaNegra,
  'codigo-medianoche': codigoMedianoche,
  'vhs-1987': vhs1987,
  // Escritos en español; los demás idiomas, con diccionario (src/game/cases/i18n)
  'ultimo-tren': ultimoTren,
  'jaque-mate': jaqueMate,
  'viento-levante': vientoLevante,
  ventisca,
  // Campaña «La firma del Relojero» (escrita en español)
  'relojero-1': relojero1,
  'relojero-2': relojero2,
  'relojero-3': relojero3,
  'relojero-4': relojero4,
  'relojero-5': relojero5,
  // Campaña especial de Navidad «El Belenista» (escrita en español; solo se juega en su temporada)
  'belenista-1': belenista1,
  'belenista-2': belenista2,
  'belenista-3': belenista3,
  'belenista-4': belenista4,
  'cupido-1': cupido1,
  'cupido-2': cupido2,
  'cupido-3': cupido3,
  // Campaña especial de Difuntos «La Santa Compaña» (escrita en español; solo se juega en su temporada)
  'compana-1': compana1,
  'compana-2': compana2,
  'compana-3': compana3,
  'compana-4': compana4,
  // Campaña «Europa Express» (escrita en español)
  'europa-1': europa1,
  'europa-2': europa2,
  'europa-3': europa3,
  'europa-4': europa4,
  'europa-5': europa5,
  // Campaña «Barcelona, 1929» (escrita en español)
  'barcelona-1': barcelona1,
  'barcelona-2': barcelona2,
  'barcelona-3': barcelona3,
  'barcelona-4': barcelona4,
  'barcelona-5': barcelona5,
};

for (const [id, make] of Object.entries(ALL)) registerCase(id, make);
for (const [lang, text] of Object.entries({ en, fr, pt, it, de })) registerGenText(lang as 'en', text);
