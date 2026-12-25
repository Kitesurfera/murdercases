// Textos de las marcas de herramienta de la fase 72 (la punta en la marca, el plomo y las rayas), en los seis idiomas.
import type { Lang } from '../game/types';

export interface ToolxText {
  choose: string;
  push: string;
  wide: string;
  loose: string;
  fits: string;
  enters: string;
  scrape: string;
  mark: string;
  lead: string;
  /** Rayas que siguen (en automático). */
  hits: string;
  all: string;
  thread: string;
  submit: string;
}

export const TOOLX: Record<Lang, ToolxText> = {
  es: {
    choose: 'Elige una herramienta y prueba si su punta cabe en la marca.',
    push: 'Empuja la punta hacia arriba, hasta el fondo de la marca.',
    wide: 'No cabe',
    loose: 'Baila: es más estrecha',
    fits: '¡Encaja!',
    enters: 'Entra',
    scrape: 'Ahora arrástrala hacia abajo por el plomo.',
    mark: 'La marca',
    lead: 'El plomo',
    hits: 'Siguen {hit} de {total} rayas: no es esta',
    all: '¡Todas las rayas siguen!',
    thread: 'Con la buena, todas las rayas siguen en el plomo. Pasa el hilo rojo para comprobarlo.',
    submit: 'Se forzó con esta',
  },
  en: {
    choose: 'Pick a tool and see whether its tip fits the mark.',
    push: 'Push the tip up, right into the mark.',
    wide: 'Too wide',
    loose: 'It rattles: too narrow',
    fits: 'It fits!',
    enters: 'It goes in',
    scrape: 'Now drag it down across the lead.',
    mark: 'The mark',
    lead: 'The lead',
    hits: '{hit} of {total} lines carry on: not this one',
    all: 'Every line carries on!',
    thread: 'With the right tool, every line carries on in the lead. Slide the red thread to check.',
    submit: 'It was forced with this',
  },
  fr: {
    choose: 'Choisissez un outil et voyez si sa pointe entre dans la trace.',
    push: 'Poussez la pointe vers le haut, jusqu’au fond de la trace.',
    wide: 'Trop large',
    loose: 'Il flotte : trop étroit',
    fits: 'Ça colle !',
    enters: 'Il entre',
    scrape: 'Maintenant, faites-le glisser vers le bas sur le plomb.',
    mark: 'La trace',
    lead: 'Le plomb',
    hits: '{hit} stries sur {total} se prolongent : ce n’est pas lui',
    all: 'Toutes les stries se prolongent !',
    thread: 'Avec le bon outil, toutes les stries se prolongent dans le plomb. Passez le fil rouge pour vérifier.',
    submit: 'On a forcé avec celui-ci',
  },
  pt: {
    choose: 'Escolhe uma ferramenta e vê se a ponta cabe na marca.',
    push: 'Empurra a ponta para cima, até ao fundo da marca.',
    wide: 'Não cabe',
    loose: 'Dança: é mais estreita',
    fits: 'Encaixa!',
    enters: 'Entra',
    scrape: 'Agora arrasta-a para baixo pelo chumbo.',
    mark: 'A marca',
    lead: 'O chumbo',
    hits: 'Continuam {hit} de {total} riscas: não é esta',
    all: 'Todas as riscas continuam!',
    thread: 'Com a certa, todas as riscas continuam no chumbo. Passa o fio vermelho para confirmar.',
    submit: 'Forçaram com esta',
  },
  it: {
    choose: 'Scegli un attrezzo e prova se la punta entra nel segno.',
    push: 'Spingi la punta verso l’alto, fino in fondo al segno.',
    wide: 'Non entra',
    loose: 'Balla: è più stretto',
    fits: 'Combacia!',
    enters: 'Entra',
    scrape: 'Ora trascinalo verso il basso sul piombo.',
    mark: 'Il segno',
    lead: 'Il piombo',
    hits: 'Proseguono {hit} righe su {total}: non è questo',
    all: 'Tutte le righe proseguono!',
    thread: 'Con quello giusto, tutte le righe proseguono nel piombo. Passa il filo rosso per controllare.',
    submit: 'Hanno forzato con questo',
  },
  de: {
    choose: 'Wähle ein Werkzeug und prüfe, ob die Spitze in die Spur passt.',
    push: 'Schieb die Spitze nach oben, ganz in die Spur hinein.',
    wide: 'Zu breit',
    loose: 'Es wackelt: zu schmal',
    fits: 'Passt!',
    enters: 'Geht hinein',
    scrape: 'Zieh es jetzt über das Blei nach unten.',
    mark: 'Die Spur',
    lead: 'Das Blei',
    hits: '{hit} von {total} Riefen laufen weiter: Das ist es nicht',
    all: 'Alle Riefen laufen weiter!',
    thread: 'Beim richtigen Werkzeug laufen alle Riefen im Blei weiter. Prüf es mit dem roten Faden.',
    submit: 'Damit wurde aufgebrochen',
  },
};
