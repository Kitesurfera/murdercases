// Fase 65: textos de la recreación que monta el equipo, en los seis idiomas.
import type { Lang } from '../game/types';
import type { HowId, PieceId } from '../game/theory';

interface TheoryText {
  title: string;
  hint: string;
  open: string;
  see: string;
  /** Cuántas piezas hay puestas. */
  placed: string;
  q: Record<PieceId | 'trace', string>;
  how: Record<HowId, string>;
  front: string;
  back: string;
  /** La pieza está cerrada: falta esa tarea. */
  need: string;
  needMine: string;
  /** La pone otro rol. */
  waits: string;
  your: string;
  look: string;
  run: string;
  runHint: string;
  again: string;
  fits: string;
  fitsHint: string;
  noFit: string;
  noFitHint: string;
  contradicts: string;
  tries: string;
  /** En el informe y la radio. */
  proven: string;
  failed: string;
  /** Al acusar: el cómo ya está demostrado. */
  howProven: string;
}

export const THEORY: Record<Lang, TheoryText> = {
  es: {
    title: 'Recrear el crimen',
    hint: 'Montad la escena en 3D con vuestras pruebas. Cada rol pone lo que ha averiguado. Si todo encaja, el «cómo» queda demostrado antes de acusar.',
    open: 'Montar la escena',
    see: 'Ver la recreación',
    placed: '{n} de {m} piezas puestas',
    q: { how: '¿Qué le hicieron?', side: '¿Por dónde le atacaron?', pose: '¿Cómo estaba la víctima?', range: '¿Desde qué distancia dispararon?', weapon: '¿Con qué?', trace: '¿Qué rastro dejó en la escena?', build: '¿Cuánto mide quien lo hizo?', when: '¿A qué hora?' },
    how: { blow: 'Un golpe', stab: 'Una puñalada', shot: 'Un disparo', strangle: 'Estrangulamiento', smother: 'Asfixia mientras dormía', push: 'Un empujón', poison: 'Veneno', absent: 'Sin tocarle: gas, humo o sabotaje', drown: 'Le sujetaron la cabeza bajo el agua' },
    front: 'De frente',
    back: 'Por la espalda',
    need: 'Falta «{task}»: la resuelve {name}.',
    needMine: 'Primero resuelve «{task}».',
    waits: 'La pone {name}.',
    your: 'Tu prueba',
    look: 'Volver a mirarla',
    run: 'Reproducir la escena',
    runHint: 'Se verá también en la tele.',
    again: 'Verla otra vez',
    fits: 'Encaja',
    fitsHint: 'Todas las pruebas dicen lo mismo. El «cómo» está demostrado.',
    noFit: 'No encaja',
    noFitHint: 'Algo de esta escena contradice vuestras pruebas.',
    contradicts: 'Lo contradice «{task}»',
    tries: 'Intentos: {n}',
    proven: 'La recreación del crimen encaja con las pruebas ({name})',
    failed: '{name} reproduce la recreación: algo no encaja',
    howProven: 'Demostrado en la recreación',
  },
  en: {
    title: 'Re-create the crime',
    hint: 'Build the scene in 3D from your evidence. Each role adds what they found out. If it all fits, the “how” is proven before you accuse.',
    open: 'Build the scene',
    see: 'Watch the re-creation',
    placed: '{n} of {m} pieces in place',
    q: { how: 'What was done to them?', side: 'Which side did the attack come from?', pose: 'How was the victim?', range: 'How far away was the shooter?', weapon: 'With what?', trace: 'What trace was left at the scene?', build: 'How tall is the culprit?', when: 'At what time?' },
    how: { blow: 'A blow', stab: 'A stabbing', shot: 'A gunshot', strangle: 'Strangling', smother: 'Smothered while asleep', push: 'A push', poison: 'Poison', absent: 'Without touching them: gas, smoke or sabotage', drown: 'Head held under water' },
    front: 'From the front',
    back: 'From behind',
    need: '“{task}” is missing: {name} solves it.',
    needMine: 'Solve “{task}” first.',
    waits: '{name} places this one.',
    your: 'Your evidence',
    look: 'Look at it again',
    run: 'Play the scene',
    runHint: 'It will also play on the TV.',
    again: 'Watch it again',
    fits: 'It fits',
    fitsHint: 'All the evidence says the same. The “how” is proven.',
    noFit: 'It doesn’t fit',
    noFitHint: 'Something in this scene contradicts your evidence.',
    contradicts: '“{task}” contradicts it',
    tries: 'Tries: {n}',
    proven: 'The re-creation of the crime fits the evidence ({name})',
    failed: '{name} plays the re-creation: something doesn’t fit',
    howProven: 'Proven in the re-creation',
  },
  fr: {
    title: 'Recréer le crime',
    hint: 'Montez la scène en 3D avec vos preuves. Chaque rôle pose ce qu’il a découvert. Si tout colle, le « comment » est prouvé avant d’accuser.',
    open: 'Monter la scène',
    see: 'Voir la reconstitution',
    placed: '{n} pièces posées sur {m}',
    q: { how: 'Que lui a-t-on fait ?', side: 'D’où est venue l’attaque ?', pose: 'Comment était la victime ?', range: 'À quelle distance a-t-on tiré ?', weapon: 'Avec quoi ?', trace: 'Quelle trace est restée sur place ?', build: 'Combien mesure le coupable ?', when: 'À quelle heure ?' },
    how: { blow: 'Un coup', stab: 'Un coup de couteau', shot: 'Un coup de feu', strangle: 'Une strangulation', smother: 'Un étouffement pendant le sommeil', push: 'Une poussée', poison: 'Du poison', absent: 'Sans la toucher : gaz, fumée ou sabotage', drown: 'La tête maintenue sous l’eau' },
    front: 'De face',
    back: 'Par-derrière',
    need: 'Il manque « {task} » : c’est à {name} de la résoudre.',
    needMine: 'Résolvez d’abord « {task} ».',
    waits: 'C’est {name} qui la pose.',
    your: 'Votre preuve',
    look: 'La revoir',
    run: 'Lancer la scène',
    runHint: 'Elle passera aussi à la télé.',
    again: 'La revoir',
    fits: 'Ça colle',
    fitsHint: 'Toutes les preuves disent la même chose. Le « comment » est prouvé.',
    noFit: 'Ça ne colle pas',
    noFitHint: 'Quelque chose dans cette scène contredit vos preuves.',
    contradicts: '« {task} » la contredit',
    tries: 'Essais : {n}',
    proven: 'La reconstitution du crime colle aux preuves ({name})',
    failed: '{name} lance la reconstitution : quelque chose ne colle pas',
    howProven: 'Prouvé par la reconstitution',
  },
  pt: {
    title: 'Recriar o crime',
    hint: 'Montem a cena em 3D com as vossas provas. Cada papel põe o que descobriu. Se tudo encaixar, o «como» fica provado antes de acusar.',
    open: 'Montar a cena',
    see: 'Ver a recriação',
    placed: '{n} de {m} peças postas',
    q: { how: 'O que lhe fizeram?', side: 'De que lado veio o ataque?', pose: 'Como estava a vítima?', range: 'De que distância dispararam?', weapon: 'Com quê?', trace: 'Que rasto ficou na cena?', build: 'Quanto mede quem o fez?', when: 'A que horas?' },
    how: { blow: 'Uma pancada', stab: 'Uma facada', shot: 'Um tiro', strangle: 'Estrangulamento', smother: 'Asfixia durante o sono', push: 'Um empurrão', poison: 'Veneno', absent: 'Sem lhe tocar: gás, fumo ou sabotagem', drown: 'A cabeça debaixo de água' },
    front: 'De frente',
    back: 'Pelas costas',
    need: 'Falta «{task}»: quem a resolve é {name}.',
    needMine: 'Primeiro resolve «{task}».',
    waits: 'Quem a põe é {name}.',
    your: 'A tua prova',
    look: 'Voltar a vê-la',
    run: 'Reproduzir a cena',
    runHint: 'Também se verá na TV.',
    again: 'Ver outra vez',
    fits: 'Encaixa',
    fitsHint: 'Todas as provas dizem o mesmo. O «como» está provado.',
    noFit: 'Não encaixa',
    noFitHint: 'Algo nesta cena contradiz as vossas provas.',
    contradicts: '«{task}» contradiz isto',
    tries: 'Tentativas: {n}',
    proven: 'A recriação do crime encaixa com as provas ({name})',
    failed: '{name} reproduz a recriação: algo não encaixa',
    howProven: 'Provado na recriação',
  },
  it: {
    title: 'Ricreare il delitto',
    hint: 'Montate la scena in 3D con le vostre prove. Ogni ruolo mette quello che ha scoperto. Se tutto torna, il «come» è dimostrato prima di accusare.',
    open: 'Monta la scena',
    see: 'Guarda la ricostruzione',
    placed: '{n} pezzi messi su {m}',
    q: { how: 'Che cosa le hanno fatto?', side: 'Da che parte è arrivato l’attacco?', pose: 'Com’era la vittima?', range: 'Da che distanza hanno sparato?', weapon: 'Con che cosa?', trace: 'Che traccia è rimasta sulla scena?', build: 'Quanto è alto il colpevole?', when: 'A che ora?' },
    how: { blow: 'Un colpo', stab: 'Una pugnalata', shot: 'Uno sparo', strangle: 'Strangolamento', smother: 'Soffocamento nel sonno', push: 'Una spinta', poison: 'Veleno', absent: 'Senza toccarla: gas, fumo o sabotaggio', drown: 'La testa tenuta sott’acqua' },
    front: 'Di fronte',
    back: 'Alle spalle',
    need: 'Manca «{task}»: la risolve {name}.',
    needMine: 'Prima risolvi «{task}».',
    waits: 'La mette {name}.',
    your: 'La tua prova',
    look: 'Riguardala',
    run: 'Riproduci la scena',
    runHint: 'Si vedrà anche sulla TV.',
    again: 'Rivedila',
    fits: 'Torna tutto',
    fitsHint: 'Tutte le prove dicono la stessa cosa. Il «come» è dimostrato.',
    noFit: 'Non torna',
    noFitHint: 'Qualcosa in questa scena contraddice le vostre prove.',
    contradicts: 'Lo contraddice «{task}»',
    tries: 'Tentativi: {n}',
    proven: 'La ricostruzione del delitto torna con le prove ({name})',
    failed: '{name} riproduce la ricostruzione: qualcosa non torna',
    howProven: 'Dimostrato nella ricostruzione',
  },
  de: {
    title: 'Die Tat nachstellen',
    hint: 'Baut die Szene in 3D aus euren Beweisen. Jede Rolle fügt hinzu, was sie herausgefunden hat. Passt alles, ist das „Wie“ schon vor der Anklage bewiesen.',
    open: 'Szene aufbauen',
    see: 'Nachstellung ansehen',
    placed: '{n} von {m} Teilen gesetzt',
    q: { how: 'Was ist geschehen?', side: 'Von wo kam der Angriff?', pose: 'Wie war die Haltung des Opfers?', range: 'Aus welcher Entfernung fiel der Schuss?', weapon: 'Womit?', trace: 'Welche Spur blieb am Tatort?', build: 'Wie groß ist die Täterperson?', when: 'Um wie viel Uhr?' },
    how: { blow: 'Ein Schlag', stab: 'Ein Stich', shot: 'Ein Schuss', strangle: 'Erwürgen', smother: 'Im Schlaf erstickt', push: 'Ein Stoß', poison: 'Gift', absent: 'Ohne Berührung: Gas, Rauch oder Sabotage', drown: 'Kopf unter Wasser gedrückt' },
    front: 'Von vorn',
    back: 'Von hinten',
    need: '„{task}“ fehlt noch: Das löst {name}.',
    needMine: 'Löse zuerst „{task}“.',
    waits: 'Dieses Teil setzt {name}.',
    your: 'Dein Beweis',
    look: 'Noch einmal ansehen',
    run: 'Szene abspielen',
    runHint: 'Sie läuft auch auf dem Fernseher.',
    again: 'Noch einmal ansehen',
    fits: 'Es passt',
    fitsHint: 'Alle Beweise sagen dasselbe. Das „Wie“ ist bewiesen.',
    noFit: 'Es passt nicht',
    noFitHint: 'Etwas an dieser Szene widerspricht euren Beweisen.',
    contradicts: '„{task}“ widerspricht dem',
    tries: 'Versuche: {n}',
    proven: 'Die Nachstellung der Tat passt zu den Beweisen ({name})',
    failed: '{name} spielt die Nachstellung ab: Etwas passt nicht',
    howProven: 'In der Nachstellung bewiesen',
  },
};
