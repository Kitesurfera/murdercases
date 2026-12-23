// Textos de los giros (fase 49), en los seis idiomas. El sello nombra el tipo de prueba, nunca «culpable».
import type { TwistKind, TwistStamp } from './twists.js';
import type { Case, Lang } from './types.js';

export interface TwistText {
  title: string;
  /** Con {n}. */
  nth: string;
  kinds: Record<TwistKind, string>;
  stamps: Record<TwistStamp, string>;
  /** Huellas: con {n} puntos. */
  points: string;
  evidence: string;
  /** Con {name}. */
  recordOf: string;
  said: string;
  polygraph: string;
  /** El oficio que comprueba la coartada. */
  check: string;
  suspicion: string;
  death: string;
  sent: string;
  taken: string;
  wrote: string;
  read: string;
  genuine: string;
  buoy: string;
  paper: string;
  special: string;
  nails: string;
  tap: string;
  /** La llamada (story.ts), con {who}: quién llama. Por teléfono o por radio. */
  phone: string;
  radio: string;
  firstCall: string;
  /** Móvil: la escena está en la tele. */
  onTv: string;
  /** Informe: con {n}. */
  chapter: string;
}

export const TWIST_TEXT: Record<Lang, TwistText> = {
  es: {
    title: 'Giro en el caso',
    nth: '{n}.º giro',
    kinds: { print: 'Huella dactilar', dna: 'ADN', micro: 'Balística', tool: 'Marca de herramienta', type: 'Máquina de escribir', shoe: 'Pisadas', place: 'Antenas del móvil', hum: 'Hora de la grabación', photo: 'Datos de la foto', gps: 'Rastro del GPS', tamper: 'Documento retocado', forged: 'Firma calcada', message: 'Mensaje de la víctima', press: 'Hemeroteca', match: 'Solo encaja uno', lie: 'Declaración', confess: 'Declaración', alibi: 'Coartada', call: 'Última hora' },
    stamps: { match: 'Coincide', fits: 'Encaja', there: 'Estaba allí', false: 'Coartada falsa', tamper: 'Retocado', forged: 'Falsa', decoded: 'Descifrado', secret: 'Secreto', lied: 'Mintió', confess: 'Confiesa', alibi: 'Coartada', refuted: 'Desmentida' },
    points: '{n} puntos coincidentes', evidence: 'Prueba', recordOf: 'Ficha · {name}', said: 'Declaró · {name}', polygraph: 'Polígrafo', check: 'Coartada comprobada', suspicion: 'Lo que apuntaba a {name}', death: 'Muerte', sent: 'Mandada', taken: 'Hecha', wrote: 'Pone', read: 'Ponía', genuine: 'Auténtica', buoy: 'Boya 2', paper: 'El Diario', special: 'Hemeroteca', nails: 'Bajo las uñas', tap: 'Toca para seguir', phone: 'Llamada · {who}', radio: 'Por radio · {who}', firstCall: 'La primera llamada', onTv: 'Mirad la tele', chapter: 'Giro {n}',
  },
  en: {
    title: 'Twist in the case',
    nth: 'Twist {n}',
    kinds: { print: 'Fingerprint', dna: 'DNA', micro: 'Ballistics', tool: 'Tool mark', type: 'Typewriter', shoe: 'Footprints', place: 'Phone masts', hum: 'Time of the recording', photo: 'Photo data', gps: 'GPS track', tamper: 'Altered document', forged: 'Traced signature', message: 'Message from the victim', press: 'Press archive', match: 'Only one fits', lie: 'Statement', confess: 'Statement', alibi: 'Alibi', call: 'Breaking news' },
    stamps: { match: 'Match', fits: 'It fits', there: 'Was there', false: 'False alibi', tamper: 'Altered', forged: 'Forged', decoded: 'Decoded', secret: 'Secret', lied: 'Lied', confess: 'Confession', alibi: 'Alibi', refuted: 'Debunked' },
    points: '{n} matching points', evidence: 'Evidence', recordOf: 'On file · {name}', said: 'Stated · {name}', polygraph: 'Polygraph', check: 'Alibi checked', suspicion: 'What pointed at {name}', death: 'Death', sent: 'Sent', taken: 'Taken', wrote: 'Now', read: 'Before', genuine: 'Genuine', buoy: 'Buoy 2', paper: 'The Daily', special: 'Press archive', nails: 'Under the nails', tap: 'Tap to continue', phone: 'Call · {who}', radio: 'By radio · {who}', firstCall: 'The first call', onTv: 'Look at the TV', chapter: 'Twist {n}',
  },
  fr: {
    title: 'Coup de théâtre',
    nth: 'Rebondissement {n}',
    kinds: { print: 'Empreinte digitale', dna: 'ADN', micro: 'Balistique', tool: 'Trace d’outil', type: 'Machine à écrire', shoe: 'Traces de pas', place: 'Antennes du mobile', hum: 'Heure de l’enregistrement', photo: 'Données de la photo', gps: 'Tracé GPS', tamper: 'Document retouché', forged: 'Signature décalquée', message: 'Message de la victime', press: 'Archives de presse', match: 'Un seul correspond', lie: 'Déclaration', confess: 'Déclaration', alibi: 'Alibi', call: 'Dernière minute' },
    stamps: { match: 'Concorde', fits: 'Correspond', there: 'Sur place', false: 'Faux alibi', tamper: 'Retouché', forged: 'Fausse', decoded: 'Déchiffré', secret: 'Secret', lied: 'Mensonge', confess: 'Aveux', alibi: 'Alibi', refuted: 'Démenti' },
    points: '{n} points concordants', evidence: 'Pièce', recordOf: 'Fiche · {name}', said: 'Déclaration · {name}', polygraph: 'Polygraphe', check: 'Alibi vérifié', suspicion: 'Ce qui visait {name}', death: 'Mort', sent: 'Envoyée', taken: 'Prise', wrote: 'Maintenant', read: 'Avant', genuine: 'Authentique', buoy: 'Bouée 2', paper: 'Le Journal', special: 'Archives de presse', nails: 'Sous les ongles', tap: 'Touchez pour continuer', phone: 'Appel · {who}', radio: 'Par radio · {who}', firstCall: 'Le premier appel', onTv: 'Regardez la télé', chapter: 'Rebondissement {n}',
  },
  pt: {
    title: 'Reviravolta no caso',
    nth: '{n}.ª reviravolta',
    kinds: { print: 'Impressão digital', dna: 'ADN', micro: 'Balística', tool: 'Marca de ferramenta', type: 'Máquina de escrever', shoe: 'Pegadas', place: 'Antenas do telemóvel', hum: 'Hora da gravação', photo: 'Dados da foto', gps: 'Rasto do GPS', tamper: 'Documento alterado', forged: 'Assinatura decalcada', message: 'Mensagem da vítima', press: 'Hemeroteca', match: 'Só um encaixa', lie: 'Declaração', confess: 'Declaração', alibi: 'Álibi', call: 'Última hora' },
    stamps: { match: 'Coincide', fits: 'Encaixa', there: 'Estava lá', false: 'Álibi falso', tamper: 'Alterado', forged: 'Falsa', decoded: 'Decifrado', secret: 'Segredo', lied: 'Mentiu', confess: 'Confessa', alibi: 'Álibi', refuted: 'Desmentido' },
    points: '{n} pontos coincidentes', evidence: 'Prova', recordOf: 'Ficha · {name}', said: 'Declarou · {name}', polygraph: 'Polígrafo', check: 'Álibi verificado', suspicion: 'O que apontava para {name}', death: 'Morte', sent: 'Enviada', taken: 'Tirada', wrote: 'Diz', read: 'Dizia', genuine: 'Autêntica', buoy: 'Boia 2', paper: 'O Diário', special: 'Hemeroteca', nails: 'Debaixo das unhas', tap: 'Toca para continuar', phone: 'Chamada · {who}', radio: 'Por rádio · {who}', firstCall: 'A primeira chamada', onTv: 'Olhem para a TV', chapter: 'Reviravolta {n}',
  },
  it: {
    title: 'Colpo di scena',
    nth: '{n}º colpo di scena',
    kinds: { print: 'Impronta digitale', dna: 'DNA', micro: 'Balistica', tool: 'Segno d’attrezzo', type: 'Macchina da scrivere', shoe: 'Orme', place: 'Celle del telefono', hum: 'Ora della registrazione', photo: 'Dati della foto', gps: 'Traccia GPS', tamper: 'Documento ritoccato', forged: 'Firma ricalcata', message: 'Messaggio della vittima', press: 'Archivio stampa', match: 'Solo uno combacia', lie: 'Dichiarazione', confess: 'Dichiarazione', alibi: 'Alibi', call: 'Ultim’ora' },
    stamps: { match: 'Coincide', fits: 'Combacia', there: 'Era lì', false: 'Alibi falso', tamper: 'Ritoccato', forged: 'Falsa', decoded: 'Decifrato', secret: 'Segreto', lied: 'Menzogna', confess: 'Confessa', alibi: 'Alibi', refuted: 'Smentito' },
    points: '{n} punti coincidenti', evidence: 'Prova', recordOf: 'Scheda · {name}', said: 'Ha dichiarato · {name}', polygraph: 'Poligrafo', check: 'Alibi verificato', suspicion: 'Cosa indicava {name}', death: 'Morte', sent: 'Inviata', taken: 'Scattata', wrote: 'Ora', read: 'Prima', genuine: 'Autentica', buoy: 'Boa 2', paper: 'Il Giornale', special: 'Archivio stampa', nails: 'Sotto le unghie', tap: 'Tocca per continuare', phone: 'Telefonata · {who}', radio: 'Via radio · {who}', firstCall: 'La prima telefonata', onTv: 'Guardate la TV', chapter: 'Colpo di scena {n}',
  },
  de: {
    title: 'Wende im Fall',
    nth: '{n}. Wende',
    kinds: { print: 'Fingerabdruck', dna: 'DNA', micro: 'Ballistik', tool: 'Werkzeugspur', type: 'Schreibmaschine', shoe: 'Fußspuren', place: 'Funkmasten', hum: 'Zeit der Aufnahme', photo: 'Fotodaten', gps: 'GPS-Spur', tamper: 'Geändertes Dokument', forged: 'Durchgepauste Unterschrift', message: 'Nachricht des Opfers', press: 'Pressearchiv', match: 'Nur eine Person passt', lie: 'Aussage', confess: 'Aussage', alibi: 'Alibi', call: 'Eilmeldung' },
    stamps: { match: 'Treffer', fits: 'Passt', there: 'War dort', false: 'Falsches Alibi', tamper: 'Geändert', forged: 'Gefälscht', decoded: 'Entschlüsselt', secret: 'Geheimnis', lied: 'Gelogen', confess: 'Geständnis', alibi: 'Alibi', refuted: 'Widerlegt' },
    points: '{n} übereinstimmende Punkte', evidence: 'Beweis', recordOf: 'Akte · {name}', said: 'Aussage · {name}', polygraph: 'Lügendetektor', check: 'Alibi geprüft', suspicion: 'Was gegen {name} sprach', death: 'Tod', sent: 'Gesendet', taken: 'Gemacht', wrote: 'Jetzt', read: 'Vorher', genuine: 'Echt', buoy: 'Boje 2', paper: 'Tagblatt', special: 'Pressearchiv', nails: 'Unter den Nägeln', tap: 'Zum Fortfahren tippen', phone: 'Anruf · {who}', radio: 'Über Funk · {who}', firstCall: 'Der erste Anruf', onTv: 'Schaut auf den TV', chapter: 'Wende {n}',
  },
};

/** Una pista que llegó por una llamada no la encontró nadie: se dice quién llamó. */
export const callLine = (c: Pick<Case, 'story'>, who: string, T: TwistText): string => `${c.story?.by === 'radio' ? '📻' : '☎️'} ${(c.story?.by === 'radio' ? T.radio : T.phone).replace('{who}', who)}`;
