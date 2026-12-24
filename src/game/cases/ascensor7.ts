import type { Case, L, Lang } from '../types.js';

/** Caso tutorial escrito a mano. Todas las cadenas están en los cuatro idiomas. */
export function ascensor7(lang: Lang): Case {
  const t = (l: L) => l[lang] ?? l.es;

  const names = { elena: 'Elena Ríos', tomas: 'Tomás Vidal', carla: 'Carla Montero', victor: 'Víctor Salas' };

  return {
    id: 'ascensor-7',
    tutorial: true,
    title: t({ es: 'Ascensor 7', en: 'Elevator 7', fr: 'Ascenseur 7', pt: 'Elevador 7' }),
    tagline: t({
      es: 'Un tutorial con cadáver incluido.',
      en: 'A tutorial, body included.',
      fr: 'Un tutoriel, cadavre compris.',
      pt: 'Um tutorial com cadáver incluído.',
    }),
    emoji: '🛗',
    place: t({
      es: 'Torre Meridiana, planta 13',
      en: 'Meridian Tower, 13th floor',
      fr: 'Tour Méridienne, 13e étage',
      pt: 'Torre Meridiana, 13.º andar',
    }),
    difficulty: 1,
    minutes: 25,
    ambience: 'hum',
    intro: [
      t({
        es: 'Martes, 23:40. Llueve sobre la ciudad. El ascensor 7 de la Torre Meridiana lleva dos horas detenido en la planta 13, con las puertas cerradas y la cámara apagada.',
        en: 'Tuesday, 11:40 p.m. Rain over the city. Elevator 7 in Meridian Tower has been stuck on the 13th floor for two hours, doors shut, camera dead.',
        fr: 'Mardi, 23 h 40. Il pleut sur la ville. L’ascenseur 7 de la Tour Méridienne est immobilisé au 13e étage depuis deux heures, portes closes, caméra éteinte.',
        pt: 'Terça-feira, 23h40. Chove sobre a cidade. O elevador 7 da Torre Meridiana está parado no 13.º andar há duas horas, com as portas fechadas e a câmara desligada.',
      }),
      t({
        es: 'Cuando el vigilante nocturno consigue abrirlo, encuentra dentro a Víctor Salas, director financiero de Navesur Logística. Muerto.',
        en: 'When the night guard finally forces it open, he finds Víctor Salas, CFO of Navesur Logistics, inside. Dead.',
        fr: 'Quand le gardien de nuit parvient à l’ouvrir, il trouve à l’intérieur Víctor Salas, directeur financier de Navesur Logistique. Mort.',
        pt: 'Quando o vigilante noturno consegue abri-lo, encontra lá dentro Víctor Salas, diretor financeiro da Navesur Logística. Morto.',
      }),
      t({
        es: 'Después de las 21:00 solo quedaban tres personas en el edificio. Repartíos el trabajo, hablad mucho y cerrad el caso antes de que amanezca.',
        en: 'After 9 p.m. only three people were left in the building. Split the work, talk a lot, and close the case before dawn.',
        fr: 'Après 21 h, il ne restait que trois personnes dans l’immeuble. Répartissez-vous le travail, parlez beaucoup et bouclez l’affaire avant l’aube.',
        pt: 'Depois das 21h só restavam três pessoas no edifício. Dividam o trabalho, falem muito e fechem o caso antes do amanhecer.',
      }),
    ],
    roleBriefs: {
      inspector: t({
        es: 'Diriges la investigación. Lee el parte, reconstruye la noche con las pistas del tablón (eso desbloquea la cronología) y, cuando lo tengáis claro, acusa. Solo tenéis dos intentos.',
        en: 'You lead the investigation. Read the report, rebuild the night from the board clues (that unlocks the timeline) and, when you are sure, accuse. You only get two tries.',
        fr: 'Vous dirigez l’enquête. Lisez le rapport, reconstituez la nuit grâce aux indices du tableau (cela débloque la chronologie) et, quand tout est clair, accusez. Deux essais seulement.',
        pt: 'Diriges a investigação. Lê o relatório, reconstrói a noite com as pistas do quadro (isso desbloqueia a cronologia) e, quando tiverem a certeza, acusa. Só têm duas tentativas.',
      }),
      forensic: t({
        es: 'El cuerpo habla si sabes escucharlo. Examina el cadáver y averigua cuándo y cómo murió Víctor.',
        en: 'The body talks if you know how to listen. Examine it and work out when and how Víctor died.',
        fr: 'Le corps parle, si on sait l’écouter. Examinez-le et découvrez quand et comment Víctor est mort.',
        pt: 'O corpo fala, se souberes ouvi-lo. Examina o cadáver e descobre quando e como Víctor morreu.',
      }),
      csi: t({
        es: 'Tu maletín está cerrado con un código. Pídeselo al inspector y luego recorre el ascensor con la linterna.',
        en: 'Your kit is locked with a code. Ask the inspector for it, then sweep the elevator with your torch.',
        fr: 'Votre mallette est verrouillée par un code. Demandez-le à l’inspecteur, puis fouillez l’ascenseur à la lampe torche.',
        pt: 'A tua mala está fechada com um código. Pede-o ao inspetor e depois percorre o elevador com a lanterna.',
      }),
      interrogator: t({
        es: 'Tres testigos, tres versiones. Escucha y, cuando alguien mienta, ponle delante la prueba que lo contradiga.',
        en: 'Three witnesses, three stories. Listen, and when someone lies, put the contradicting evidence in front of them.',
        fr: 'Trois témoins, trois versions. Écoutez et, quand quelqu’un ment, mettez-lui sous le nez la preuve qui le contredit.',
        pt: 'Três testemunhas, três versões. Ouve e, quando alguém mentir, põe-lhe à frente a prova que o contradiz.',
      }),
      analyst: t({
        es: 'El móvil de la víctima está bloqueado. Alguien del equipo tiene lo que necesitas para desbloquearlo.',
        en: 'The victim’s phone is locked. Someone on the team has what you need to unlock it.',
        fr: 'Le téléphone de la victime est verrouillé. Quelqu’un de l’équipe a ce qu’il vous faut pour le débloquer.',
        pt: 'O telemóvel da vítima está bloqueado. Alguém da equipa tem o que precisas para o desbloquear.',
      }),
      archivist: t({
        es: 'Tienes las fichas de todo el mundo. Lo que tú sabes, los demás no lo ven: léeselo en voz alta.',
        en: 'You hold everyone’s files. What you know, the others can’t see: read it out loud.',
        fr: 'Vous avez les fiches de tout le monde. Ce que vous savez, les autres ne le voient pas : lisez-le à voix haute.',
        pt: 'Tens as fichas de toda a gente. O que tu sabes, os outros não veem: lê-lho em voz alta.',
      }),
    },
    victim: {
      id: 'victim',
      name: names.victor,
      gender: 'm',
      avatar: 7,
      age: 52,
      outfit: 'suit',
      role: t({
        es: 'Director financiero, 52 años',
        en: 'Chief financial officer, 52',
        fr: 'Directeur financier, 52 ans',
        pt: 'Diretor financeiro, 52 anos',
      }),
      bio: t({
        es: 'Cofundó Navesur con Carla Montero hace quince años. Meticuloso y poco querido.',
        en: 'Co-founded Navesur with Carla Montero fifteen years ago. Meticulous, not much loved.',
        fr: 'Cofondateur de Navesur avec Carla Montero il y a quinze ans. Méticuleux et peu aimé.',
        pt: 'Cofundou a Navesur com Carla Montero há quinze anos. Meticuloso e pouco querido.',
      }),
    },
    suspects: [
      {
        id: 's1',
        name: names.elena,
        gender: 'f',
        avatar: 11,
        age: 34,
        outfit: 'suit',
        role: t({ es: 'Contable', en: 'Accountant', fr: 'Comptable', pt: 'Contabilista' }),
        bio: t({
          es: 'Ocho años en la empresa. Metódica, puntual y harta de que no la asciendan.',
          en: 'Eight years at the company. Methodical, punctual and fed up with being passed over.',
          fr: 'Huit ans dans l’entreprise. Méthodique, ponctuelle et lasse de ne jamais être promue.',
          pt: 'Oito anos na empresa. Metódica, pontual e farta de não ser promovida.',
        }),
      },
      {
        id: 's2',
        name: names.tomas,
        gender: 'm',
        avatar: 23,
        age: 58,
        outfit: 'uniform',
        role: t({ es: 'Vigilante nocturno', en: 'Night guard', fr: 'Gardien de nuit', pt: 'Vigilante noturno' }),
        bio: t({
          es: 'Encontró el cadáver. Veinte años de guardias en la torre; conoce cada rincón.',
          en: 'Found the body. Twenty years of night shifts in the tower; knows every corner.',
          fr: 'A trouvé le corps. Vingt ans de gardes dans la tour ; en connaît chaque recoin.',
          pt: 'Encontrou o cadáver. Vinte anos de turnos na torre; conhece cada canto.',
        }),
      },
      {
        id: 's3',
        name: names.carla,
        gender: 'f',
        avatar: 31,
        age: 49,
        outfit: 'evening',
        role: t({ es: 'Socia fundadora', en: 'Founding partner', fr: 'Associée fondatrice', pt: 'Sócia fundadora' }),
        bio: t({
          es: 'Fundó Navesur con Víctor. Elegante, brillante y siempre con prisa.',
          en: 'Founded Navesur with Víctor. Elegant, brilliant and always in a hurry.',
          fr: 'A fondé Navesur avec Víctor. Élégante, brillante et toujours pressée.',
          pt: 'Fundou a Navesur com Víctor. Elegante, brilhante e sempre com pressa.',
        }),
      },
    ],
    methods: [
      { id: 'm-blunt', label: t({ es: 'Golpe con objeto contundente', en: 'Blow with a blunt object', fr: 'Coup porté avec un objet contondant', pt: 'Pancada com objeto contundente' }) },
      { id: 'm-strangle', label: t({ es: 'Estrangulamiento', en: 'Strangulation', fr: 'Strangulation', pt: 'Estrangulamento' }) },
      { id: 'm-poison', label: t({ es: 'Envenenamiento', en: 'Poisoning', fr: 'Empoisonnement', pt: 'Envenenamento' }) },
      { id: 'm-fall', label: t({ es: 'Caída por el hueco del ascensor', en: 'Fall down the lift shaft', fr: 'Chute dans la cage d’ascenseur', pt: 'Queda pelo poço do elevador' }) },
    ],
    motives: [
      { id: 'mo-fraud', label: t({ es: 'Ocultar un desfalco', en: 'Covering up embezzlement', fr: 'Cacher un détournement de fonds', pt: 'Esconder um desfalque' }) },
      { id: 'mo-promo', label: t({ es: 'Rencor por un ascenso negado', en: 'Grudge over a denied promotion', fr: 'Rancune pour une promotion refusée', pt: 'Rancor por uma promoção negada' }) },
      { id: 'mo-fired', label: t({ es: 'Venganza por un despido', en: 'Revenge for a dismissal', fr: 'Vengeance après un licenciement', pt: 'Vingança por um despedimento' }) },
      { id: 'mo-love', label: t({ es: 'Celos', en: 'Jealousy', fr: 'Jalousie', pt: 'Ciúmes' }) },
    ],
    solution: {
      suspectId: 's3',
      methodId: 'm-blunt',
      motiveId: 'mo-fraud',
      story: [
        t({
          es: 'Víctor había descubierto que Carla Montero desviaba dinero de Navesur a una cuenta en Malta y pensaba denunciarlo en el consejo del día siguiente.',
          en: 'Víctor had discovered that Carla Montero was siphoning Navesur’s money into an account in Malta, and he meant to expose her at the next morning’s board meeting.',
          fr: 'Víctor avait découvert que Carla Montero détournait l’argent de Navesur vers un compte à Malte, et comptait la dénoncer au conseil du lendemain.',
          pt: 'Víctor tinha descoberto que Carla Montero desviava dinheiro da Navesur para uma conta em Malta e pensava denunciá-la no conselho do dia seguinte.',
        }),
        t({
          es: 'Carla lo citó en la planta 13. Apagó la cámara del ascensor 7 a las 21:41 y, cuando Víctor se negó a callar, lo golpeó de frente con la mano izquierda usando el pisapapeles con forma de ancla de su despacho.',
          en: 'Carla arranged to meet him on the 13th floor. She switched off elevator 7’s camera at 21:41 and, when Víctor refused to keep quiet, struck him head-on with her left hand, using the anchor-shaped paperweight from her office.',
          fr: 'Carla lui a donné rendez-vous au 13e. Elle a coupé la caméra de l’ascenseur 7 à 21 h 41 et, quand Víctor a refusé de se taire, l’a frappé de face, de la main gauche, avec le presse-papiers en forme d’ancre de son bureau.',
          pt: 'Carla marcou encontro com ele no 13.º andar. Desligou a câmara do elevador 7 às 21h41 e, quando Víctor se recusou a calar-se, atingiu-o de frente com a mão esquerda, usando o pisa-papéis em forma de âncora do seu gabinete.',
        }),
        t({
          es: 'Bajó por la escalera de emergencia hasta el garaje y salió a las 22:12, convencida de que nadie la había visto. No contaba con sus tacones del 38… ni con vosotros.',
          en: 'She took the fire stairs down to the car park and left at 22:12, sure nobody had seen her. She hadn’t counted on her size-38 heels… or on you.',
          fr: 'Elle est descendue par l’escalier de secours jusqu’au parking et est sortie à 22 h 12, persuadée que personne ne l’avait vue. Elle n’avait pas prévu ses talons pointure 38… ni vous.',
          pt: 'Desceu pela escada de emergência até à garagem e saiu às 22h12, convencida de que ninguém a tinha visto. Não contava com os saltos 38… nem convosco.',
        }),
      ],
    },
    clues: {
      'c-suspects': {
        id: 'c-suspects',
        text: t({
          es: 'Después de las 21:00 solo quedaban en el edificio Elena Ríos (contable), Tomás Vidal (vigilante) y Carla Montero (socia fundadora).',
          en: 'After 9 p.m. the only people in the building were Elena Ríos (accountant), Tomás Vidal (guard) and Carla Montero (founding partner).',
          fr: 'Après 21 h, il ne restait dans l’immeuble qu’Elena Ríos (comptable), Tomás Vidal (gardien) et Carla Montero (associée fondatrice).',
          pt: 'Depois das 21h só estavam no edifício Elena Ríos (contabilista), Tomás Vidal (vigilante) e Carla Montero (sócia fundadora).',
        }),
      },
      'c-seal': {
        id: 'c-seal',
        private: true,
        text: t({ es: 'Precinto policial nº 7318. El criminalista lo necesita para abrir su maletín.', en: 'Police seal no. 7318. The CSI needs it to open the evidence kit.', fr: 'Scellé de police n° 7318. La police scientifique en a besoin pour ouvrir sa mallette.', pt: 'Selo policial n.º 7318. O perito criminal precisa dele para abrir a mala.' }),
      },
      'c-tod': {
        id: 'c-tod',
        time: 21 * 60 + 50, tod: true,
        text: t({ es: 'Hora de la muerte: hacia las 21:50.', en: 'Time of death: around 21:50.', fr: 'Heure du décès : vers 21 h 50.', pt: 'Hora da morte: por volta das 21h50.' }),
      },
      'c-lefty': {
        id: 'c-lefty',
        text: t({
          es: 'El agresor es zurdo: golpeó de frente con la mano izquierda.',
          en: 'The attacker is left-handed: a head-on blow with the left hand.',
          fr: 'L’agresseur est gaucher : il a frappé de face avec la main gauche.',
          pt: 'O agressor é canhoto: atingiu de frente com a mão esquerda.',
        }),
      },
      'c-cause': {
        id: 'c-cause',
        text: t({
          es: 'Causa de la muerte: golpe en la sien con un objeto metálico de bordes rectos.',
          en: 'Cause of death: a blow to the temple with a straight-edged metal object.',
          fr: 'Cause du décès : coup à la tempe avec un objet métallique à bords droits.',
          pt: 'Causa da morte: pancada na têmpora com um objeto metálico de arestas retas.',
        }),
      },
      'c-shoe': {
        id: 'c-shoe',
        text: t({
          es: 'Huella de zapato de tacón, talla 38, en el suelo del ascensor.',
          en: 'A high-heel print, size 38 (UK 5), on the elevator floor.',
          fr: 'Empreinte de chaussure à talon, pointure 38, sur le sol de l’ascenseur.',
          pt: 'Pegada de sapato de salto, tamanho 38, no chão do elevador.',
        }),
      },
      'c-weapon': {
        id: 'c-weapon',
        text: t({
          es: 'Arma: un pisapapeles de acero con forma de ancla, manchado de sangre.',
          en: 'Weapon: an anchor-shaped steel paperweight, stained with blood.',
          fr: 'Arme : un presse-papiers en acier en forme d’ancre, taché de sang.',
          pt: 'Arma: um pisa-papéis de aço em forma de âncora, manchado de sangue.',
        }),
      },
      'c-trail': {
        id: 'c-trail',
        text: t({
          es: 'Un rastro de gotas de sangre sale del ascensor hacia la escalera de emergencia.',
          en: 'A trail of blood drops leads from the elevator to the fire stairs.',
          fr: 'Une traînée de gouttes de sang part de l’ascenseur vers l’escalier de secours.',
          pt: 'Um rasto de gotas de sangue sai do elevador em direção à escada de emergência.',
        }),
      },
      'c-birth': {
        id: 'c-birth',
        private: true,
        text: t({
          es: 'Víctor Salas nació el 14 de marzo de 1972.',
          en: 'Víctor Salas was born on 14 March 1972.',
          fr: 'Víctor Salas est né le 14 mars 1972.',
          pt: 'Víctor Salas nasceu a 14 de março de 1972.',
        }),
      },
      'c-files': {
        id: 'c-files',
        private: true,
        text: t({
          es: 'Fichas — Elena Ríos: diestra, calza un 38. Tomás Vidal: zurdo, calza un 44. Carla Montero: zurda, calza un 38.',
          en: 'Files — Elena Ríos: right-handed, shoe size 38. Tomás Vidal: left-handed, size 44. Carla Montero: left-handed, size 38.',
          fr: 'Fiches — Elena Ríos : droitière, pointure 38. Tomás Vidal : gaucher, pointure 44. Carla Montero : gauchère, pointure 38.',
          pt: 'Fichas — Elena Ríos: destra, calça 38. Tomás Vidal: canhoto, calça 44. Carla Montero: canhota, calça 38.',
        }),
      },
      'c-mot-tomas': {
        id: 'c-mot-tomas',
        time: 18 * 60 + 5,
        text: t({
          es: 'Víctor había pedido el despido de Tomás por dormirse en las guardias.',
          en: 'Víctor had asked for Tomás to be fired for sleeping on duty.',
          fr: 'Víctor avait demandé le licenciement de Tomás pour s’être endormi pendant ses gardes.',
          pt: 'Víctor tinha pedido o despedimento de Tomás por adormecer nos turnos.',
        }),
      },
      'c-mot-elena': {
        id: 'c-mot-elena',
        time: 19 * 60 + 2,
        text: t({
          es: 'Elena le reprochó a Víctor que diera a otro el ascenso que ella esperaba.',
          en: 'Elena confronted Víctor for giving someone else the promotion she expected.',
          fr: 'Elena a reproché à Víctor d’avoir donné à un autre la promotion qu’elle attendait.',
          pt: 'Elena censurou Víctor por dar a outro a promoção que ela esperava.',
        }),
      },
      'c-mot-carla': {
        id: 'c-mot-carla',
        time: 21 * 60 + 32,
        text: t({
          es: 'Víctor descubrió las transferencias de Carla a Malta y pensaba contarlo al consejo.',
          en: 'Víctor found Carla’s transfers to Malta and planned to tell the board.',
          fr: 'Víctor a découvert les virements de Carla vers Malte et comptait en parler au conseil.',
          pt: 'Víctor descobriu as transferências de Carla para Malta e pensava contá-lo ao conselho.',
        }),
      },
      'c-cam-tomas': {
        id: 'c-cam-tomas',
        time: 21 * 60 + 30, until: 22 * 60 + 15,
        text: t({
          es: 'Cámara 1 (recepción): Tomás Vidal no se mueve de su puesto entre las 21:30 y las 22:15.',
          en: 'Camera 1 (reception): Tomás Vidal never leaves his desk between 21:30 and 22:15.',
          fr: 'Caméra 1 (accueil) : Tomás Vidal ne quitte pas son poste entre 21 h 30 et 22 h 15.',
          pt: 'Câmara 1 (receção): Tomás Vidal não sai do seu posto entre as 21h30 e as 22h15.',
        }),
      },
      'c-cam-elev': {
        id: 'c-cam-elev',
        time: 21 * 60 + 41,
        text: t({
          es: 'La cámara del ascensor 7 se desconectó manualmente a las 21:41.',
          en: 'Elevator 7’s camera was switched off by hand at 21:41.',
          fr: 'La caméra de l’ascenseur 7 a été coupée manuellement à 21 h 41.',
          pt: 'A câmara do elevador 7 foi desligada manualmente às 21h41.',
        }),
      },
      'c-exit-elena': {
        id: 'c-exit-elena',
        time: 21 * 60 + 58,
        text: t({
          es: 'Elena Ríos sale por el torniquete principal a las 21:58.',
          en: 'Elena Ríos exits through the main turnstile at 21:58.',
          fr: 'Elena Ríos sort par le tourniquet principal à 21 h 58.',
          pt: 'Elena Ríos sai pela catraca principal às 21h58.',
        }),
      },
      'c-exit-carla': {
        id: 'c-exit-carla',
        time: 22 * 60 + 12,
        text: t({
          es: 'Carla Montero sale por el garaje a las 22:12.',
          en: 'Carla Montero leaves through the car park at 22:12.',
          fr: 'Carla Montero sort par le parking à 22 h 12.',
          pt: 'Carla Montero sai pela garagem às 22h12.',
        }),
      },
      'c-elena-saw': {
        id: 'c-elena-saw',
        time: 21 * 60 + 45,
        text: t({
          es: 'Elena vio a Víctor vivo a las 21:45, nervioso, camino del ascensor 7.',
          en: 'Elena saw Víctor alive at 21:45, nervous, heading for elevator 7.',
          fr: 'Elena a vu Víctor vivant à 21 h 45, nerveux, en route vers l’ascenseur 7.',
          pt: 'Elena viu Víctor vivo às 21h45, nervoso, a caminho do elevador 7.',
        }),
      },
      'c-carla-lied': {
        id: 'c-carla-lied',
        text: t({
          es: 'Carla mintió: se quedó hasta las 22:12 y subió a ver a Víctor a la planta 13.',
          en: 'Carla lied: she stayed until 22:12 and went up to see Víctor on the 13th floor.',
          fr: 'Carla a menti : elle est restée jusqu’à 22 h 12 et est montée voir Víctor au 13e.',
          pt: 'Carla mentiu: ficou até às 22h12 e subiu para ver Víctor no 13.º andar.',
        }),
      },
      'c-chrono': {
        id: 'c-chrono',
        text: t({ es: 'Cronología: cuando murió Víctor, Elena y Carla seguían en el edificio; Tomás no se movió de recepción.', en: 'Timeline: when Víctor died, Elena and Carla were still in the building; Tomás never left reception.', fr: 'Chronologie : quand Víctor est mort, Elena et Carla étaient encore dans l’immeuble ; Tomás n’a pas quitté l’accueil.', pt: 'Cronologia: quando Víctor morreu, Elena e Carla ainda estavam no edifício; Tomás não saiu da receção.' }),
      },
      'c-watch': {
        id: 'c-watch',
        time: 21 * 60 + 52,
        text: t({ es: 'El reloj de Víctor se rompió al caer y se paró a las 21:52.', en: 'Víctor’s watch broke when he fell and stopped at 21:52.', fr: 'La montre de Víctor s’est brisée dans sa chute et s’est arrêtée à 21 h 52.', pt: 'O relógio de Víctor partiu-se na queda e parou às 21h52.' }),
      },
      'c-tomas-truth': {
        id: 'c-tomas-truth',
        text: t({
          es: 'Tomás confiesa que no hizo la ronda: estuvo en recepción viendo el fútbol. Las cámaras lo confirman.',
          en: 'Tomás admits he skipped his rounds: he sat at reception watching football. The cameras confirm it.',
          fr: 'Tomás avoue qu’il n’a pas fait sa ronde : il regardait le foot à l’accueil. Les caméras le confirment.',
          pt: 'Tomás confessa que não fez a ronda: esteve na receção a ver futebol. As câmaras confirmam.',
        }),
      },
    },
    timelineTask: 't-i2',
    tasks: [
      // ---------------- INSPECTOR ----------------
      {
        id: 't-i0',
        role: 'inspector',
        kind: 'diorama',
        icon: '🧊',
        title: t({ es: 'Maqueta 3D del ascensor', en: '3D model of the elevator', fr: 'Maquette 3D de l’ascenseur', pt: 'Maqueta 3D do elevador' }),
        prompt: t({ es: 'La científica ha reconstruido el ascensor en una maqueta. Colócala en tu mesa con la realidad aumentada (o gírala con el dedo) y encuentra el número del precinto policial.', en: 'Forensics rebuilt the elevator as a scale model. Place it on your table in augmented reality (or turn it with your finger) and find the police seal number.', fr: 'La police scientifique a reconstitué l’ascenseur en maquette. Posez-la sur votre table en réalité augmentée (ou faites-la tourner du doigt) et trouvez le numéro du scellé.', pt: 'A polícia científica reconstruiu o elevador numa maqueta. Coloca-a na tua mesa em realidade aumentada (ou roda-a com o dedo) e encontra o número do selo policial.' }),
        lock: t({ es: 'PRECINTO Nº', en: 'SEAL NO.', fr: 'SCELLÉ N°', pt: 'SELO N.º' }),
        scene: {
          kind: 'elevator',
          seed: 7,
          palette: ['#6a737e', '#9aa4af', '#c9a227'],
          props: [],
          tents: 3,
          seal: '7318',
          plate: '13',
        },
        answer: '7318',
        hints: [
          t({ es: 'Rodea la maqueta: el precinto no está dentro del ascensor. El 13 es la planta, no el precinto.', en: 'Walk around the model: the seal isn’t inside the elevator. 13 is the floor, not the seal.', fr: 'Faites le tour de la maquette : le scellé n’est pas dans l’ascenseur. Le 13 est l’étage, pas le scellé.', pt: 'Dá a volta à maqueta: o selo não está dentro do elevador. O 13 é o andar, não o selo.' }),
          t({ es: 'Está en la cinta policial pegada por detrás de la pared del fondo.', en: 'It’s on the police tape stuck to the back of the rear wall.', fr: 'Il est sur le ruban de police collé derrière le mur du fond.', pt: 'Está na fita policial colada atrás da parede do fundo.' }),
        ],
        reveals: ['c-seal'],
      },
      {
        id: 't-i1',
        role: 'inspector',
        kind: 'read',
        icon: '📋',
        title: t({ es: 'Parte de guardia', en: 'Duty report', fr: 'Rapport de garde', pt: 'Relatório de turno' }),
        reveals: ['c-suspects'],
        doc: {
          style: 'report',
          title: t({ es: 'PARTE DE GUARDIA · EXP. 4127', en: 'DUTY REPORT · FILE 4127', fr: 'RAPPORT DE GARDE · DOSSIER 4127', pt: 'RELATÓRIO DE TURNO · PROC. 4127' }),
          blocks: [
            {
              t: 'kv',
              rows: [
                [t({ es: 'Expediente', en: 'File no.', fr: 'Dossier', pt: 'Processo' }), '4127'],
                [
                  t({ es: 'Lugar', en: 'Location', fr: 'Lieu', pt: 'Local' }),
                  t({ es: 'Torre Meridiana, ascensor 7, planta 13', en: 'Meridian Tower, elevator 7, 13th floor', fr: 'Tour Méridienne, ascenseur 7, 13e étage', pt: 'Torre Meridiana, elevador 7, 13.º andar' }),
                ],
                [
                  t({ es: 'Aviso', en: 'Reported', fr: 'Signalement', pt: 'Alerta' }),
                  t({ es: '23:40, Tomás Vidal (vigilante)', en: '23:40, Tomás Vidal (guard)', fr: '23 h 40, Tomás Vidal (gardien)', pt: '23h40, Tomás Vidal (vigilante)' }),
                ],
                [
                  t({ es: 'Víctima', en: 'Victim', fr: 'Victime', pt: 'Vítima' }),
                  t({ es: 'Víctor Salas, 52 años, director financiero', en: 'Víctor Salas, 52, CFO', fr: 'Víctor Salas, 52 ans, directeur financier', pt: 'Víctor Salas, 52 anos, diretor financeiro' }),
                ],
              ],
            },
            {
              t: 'p',
              text: t({
                es: 'Según el registro de accesos, después de las 21:00 solo quedaban en el edificio tres personas: Elena Ríos (contable), Tomás Vidal (vigilante) y Carla Montero (socia fundadora).',
                en: 'According to the access log, after 9 p.m. only three people remained in the building: Elena Ríos (accountant), Tomás Vidal (guard) and Carla Montero (founding partner).',
                fr: 'D’après le registre des accès, après 21 h il ne restait que trois personnes dans l’immeuble : Elena Ríos (comptable), Tomás Vidal (gardien) et Carla Montero (associée fondatrice).',
                pt: 'Segundo o registo de acessos, depois das 21h só restavam três pessoas no edifício: Elena Ríos (contabilista), Tomás Vidal (vigilante) e Carla Montero (sócia fundadora).',
              }),
            },
            {
              t: 'tip',
              text: t({
                es: 'Las pistas con candado 🔒 solo las ves tú. Abre la maqueta 3D del ascensor: el criminalista necesita el número del precinto. Díselo en voz alta.',
                en: 'Clues with a padlock 🔒 are only visible to you. Open the 3D model of the elevator: the CSI needs the seal number. Say it out loud.',
                fr: 'Les indices avec un cadenas 🔒 ne sont visibles que par vous. Ouvrez la maquette 3D de l’ascenseur : la police scientifique a besoin du numéro du scellé. Dites-le à voix haute.',
                pt: 'As pistas com cadeado 🔒 só tu as vês. Abre a maqueta 3D do elevador: o perito criminal precisa do número do selo. Diz-lho em voz alta.',
              }),
            },
          ],
        },
      },
      {
        id: 't-i2',
        role: 'inspector',
        kind: 'order',
        icon: '🕰️',
        requires: ['t-a2', 't-a3', 't-n1', 't-f2'],
        title: t({ es: 'Reconstruir la noche', en: 'Rebuild the night', fr: 'Reconstituer la nuit', pt: 'Reconstruir a noite' }),
        prompt: t({ es: 'Toca los hechos del primero al último. Las horas están en las pistas del tablón.', en: 'Tap the events from first to last. The times are in the clues on the board.', fr: 'Touchez les faits du premier au dernier. Les heures figurent dans les indices du tableau.', pt: 'Toca nos factos do primeiro ao último. As horas estão nas pistas do quadro.' }),
        items: [
          { id: 'e4', label: t({ es: 'Muere Víctor Salas', en: 'Víctor Salas dies', fr: 'Víctor Salas meurt', pt: 'Víctor Salas morre' }) },
          { id: 'e6', label: t({ es: 'Carla sale por el garaje', en: 'Carla leaves through the car park', fr: 'Carla sort par le parking', pt: 'Carla sai pela garagem' }) },
          { id: 'e2', label: t({ es: 'Alguien apaga la cámara del ascensor 7', en: 'Someone switches off elevator 7’s camera', fr: 'Quelqu’un coupe la caméra de l’ascenseur 7', pt: 'Alguém desliga a câmara do elevador 7' }) },
          { id: 'e5', label: t({ es: 'Elena sale por el torniquete principal', en: 'Elena exits through the main turnstile', fr: 'Elena sort par le tourniquet principal', pt: 'Elena sai pela catraca principal' }) },
          { id: 'e1', label: t({ es: 'Víctor escribe a Carla: «Lo sé todo»', en: 'Víctor texts Carla: “I know everything”', fr: 'Víctor écrit à Carla : « Je sais tout »', pt: 'Víctor escreve à Carla: «Já sei tudo»' }) },
          { id: 'e3', label: t({ es: 'Elena ve a Víctor vivo junto a la máquina de café', en: 'Elena sees Víctor alive by the coffee machine', fr: 'Elena voit Víctor vivant près de la machine à café', pt: 'Elena vê Víctor vivo junto à máquina do café' }) },
        ],
        answer: ['e1', 'e2', 'e3', 'e4', 'e5', 'e6'],
        hints: [
          t({ es: 'Cada hecho tiene su hora en una pista del tablón (o en los mensajes que tiene el analista).', en: 'Each event has its time in a clue on the board (or in the messages the analyst has).', fr: 'Chaque fait a son heure dans un indice du tableau (ou dans les messages de l’analyste).', pt: 'Cada facto tem a sua hora numa pista do quadro (ou nas mensagens que o analista tem).' }),
          t({ es: 'Empieza por el mensaje de Víctor a Carla (21:32) y termina con la salida por el garaje (22:12).', en: 'Start with Víctor’s text to Carla (21:32) and end with the car-park exit (22:12).', fr: 'Commencez par le message de Víctor à Carla (21 h 32) et finissez par la sortie par le parking (22 h 12).', pt: 'Começa pela mensagem de Víctor à Carla (21h32) e acaba com a saída pela garagem (22h12).' }),
        ],
        reveals: ['c-chrono'],
      },
      // ---------------- FORENSE ----------------
      {
        id: 't-f0',
        role: 'forensic',
        kind: 'body',
        icon: '🫀',
        title: t({ es: 'Autopsia', en: 'Autopsy', fr: 'Autopsie', pt: 'Autópsia' }),
        prompt: t({ es: 'Examina el cuerpo zona por zona y marca solo los hallazgos relacionados con el crimen.', en: 'Examine the body area by area and mark only the findings linked to the crime.', fr: 'Examinez le corps zone par zone et marquez seulement les constatations liées au crime.', pt: 'Examina o corpo zona a zona e marca só as conclusões ligadas ao crime.' }),
        regions: [
          { id: 'head', label: t({ es: 'Cabeza', en: 'Head', fr: 'Tête', pt: 'Cabeça' }), finding: t({ es: 'Herida contusa en la sien derecha, producida de frente. Bordes rectos y restos metálicos en la piel.', en: 'Contusion wound on the right temple, inflicted from the front. Straight edges and metal traces in the skin.', fr: 'Plaie contuse à la tempe droite, portée de face. Bords droits et traces métalliques dans la peau.', pt: 'Ferida contusa na têmpora direita, produzida de frente. Arestas retas e vestígios metálicos na pele.' }) },
          { id: 'neck', label: t({ es: 'Cuello', en: 'Neck', fr: 'Cou', pt: 'Pescoço' }), finding: t({ es: 'Sin marcas ni hematomas.', en: 'No marks or bruising.', fr: 'Ni marques ni hématomes.', pt: 'Sem marcas nem hematomas.' }) },
          { id: 'chest', label: t({ es: 'Tórax', en: 'Chest', fr: 'Thorax', pt: 'Tórax' }), finding: t({ es: 'Sin lesiones. Labios de color normal: ningún signo de veneno.', en: 'No injuries. Normal lip colour: no sign of poison.', fr: 'Aucune lésion. Lèvres de couleur normale : aucun signe de poison.', pt: 'Sem lesões. Lábios de cor normal: nenhum sinal de veneno.' }) },
          { id: 'abdomen', label: t({ es: 'Abdomen', en: 'Abdomen', fr: 'Abdomen', pt: 'Abdómen' }), finding: t({ es: 'Cicatriz antigua de una operación de apendicitis.', en: 'Old appendectomy scar.', fr: 'Vieille cicatrice d’appendicite.', pt: 'Cicatriz antiga de uma operação ao apêndice.' }) },
          { id: 'arms', label: t({ es: 'Brazos', en: 'Arms', fr: 'Bras', pt: 'Braços' }), finding: t({ es: 'Reloj de pulsera roto por el golpe contra el suelo: se paró a las 21:52.', en: 'Wristwatch broken when he hit the floor: it stopped at 21:52.', fr: 'Montre-bracelet brisée par le choc au sol : arrêtée à 21 h 52.', pt: 'Relógio de pulso partido com a queda: parou às 21h52.' }) },
          { id: 'hands', label: t({ es: 'Manos', en: 'Hands', fr: 'Mains', pt: 'Mãos' }), finding: t({ es: 'Uñas limpias y cortas. Nada bajo ellas.', en: 'Clean, short nails. Nothing underneath.', fr: 'Ongles propres et courts. Rien dessous.', pt: 'Unhas limpas e curtas. Nada por baixo.' }) },
          { id: 'legs', label: t({ es: 'Piernas', en: 'Legs', fr: 'Jambes', pt: 'Pernas' }), finding: t({ es: 'Sin fracturas: no hubo caída desde altura.', en: 'No fractures: no fall from height.', fr: 'Aucune fracture : pas de chute de hauteur.', pt: 'Sem fraturas: não houve queda de altura.' }) },
          { id: 'pocket', label: t({ es: 'Bolsillos', en: 'Pockets', fr: 'Poches', pt: 'Bolsos' }), finding: t({ es: 'Un pañuelo, unas monedas y las llaves de casa.', en: 'A handkerchief, some coins and his house keys.', fr: 'Un mouchoir, quelques pièces et les clés de chez lui.', pt: 'Um lenço, umas moedas e as chaves de casa.' }) },
        ],
        answer: ['head', 'arms'],
        marks: [
          { zone: 'head', kind: 'contusion', side: 'R' },
          { zone: 'arms', kind: 'watch', side: 'L', art: '21:52' },
          { zone: 'abdomen', kind: 'scar', side: 'R' },
          { zone: 'pocket', kind: 'effects', art: 'hanky coins keys' },
        ],
        hints: [
          t({ es: 'No todo lo raro tiene que ver con el crimen: una cicatriz antigua no cuenta.', en: 'Not everything odd is linked to the crime: an old scar doesn’t count.', fr: 'Tout ce qui est étrange n’est pas lié au crime : une vieille cicatrice ne compte pas.', pt: 'Nem tudo o que é estranho tem a ver com o crime: uma cicatriz antiga não conta.' }),
          t({ es: 'Hay dos hallazgos relevantes: la herida y algo que marca la hora.', en: 'There are two relevant findings: the wound and something that marks the time.', fr: 'Il y a deux constatations pertinentes : la plaie et quelque chose qui indique l’heure.', pt: 'Há duas conclusões relevantes: a ferida e algo que marca a hora.' }),
        ],
        reveals: ['c-watch'],
      },
      {
        id: 't-f1',
        role: 'forensic',
        kind: 'read',
        icon: '🩻',
        title: t({ es: 'Examen del cadáver', en: 'Body examination', fr: 'Examen du corps', pt: 'Exame do cadáver' }),
        reveals: [],
        doc: {
          style: 'report',
          title: t({ es: 'INFORME PRELIMINAR', en: 'PRELIMINARY REPORT', fr: 'RAPPORT PRÉLIMINAIRE', pt: 'RELATÓRIO PRELIMINAR' }),
          blocks: [
            {
              t: 'kv',
              rows: [
                [t({ es: 'Hora del examen', en: 'Examined at', fr: 'Heure de l’examen', pt: 'Hora do exame' }), '23:50'],
                [t({ es: 'Temperatura corporal', en: 'Body temperature', fr: 'Température corporelle', pt: 'Temperatura corporal' }), '35,0 °C'],
                [t({ es: 'Temperatura del ascensor', en: 'Elevator temperature', fr: 'Température de l’ascenseur', pt: 'Temperatura do elevador' }), '21 °C'],
              ],
            },
            {
              t: 'note',
              text: t({
                es: 'Regla de campo: en las primeras horas, un cuerpo pierde más o menos 1 °C por hora desde los 37 °C.',
                en: 'Rule of thumb: in the first hours a body loses roughly 1 °C per hour from 37 °C.',
                fr: 'Règle de terrain : dans les premières heures, un corps perd environ 1 °C par heure à partir de 37 °C.',
                pt: 'Regra de campo: nas primeiras horas, um corpo perde cerca de 1 °C por hora a partir dos 37 °C.',
              }),
            },
          ],
        },
      },
      {
        id: 't-f2',
        role: 'forensic',
        kind: 'choice',
        icon: '🌡️',
        requires: ['t-f1'],
        title: t({ es: 'Hora de la muerte', en: 'Time of death', fr: 'Heure du décès', pt: 'Hora da morte' }),
        question: t({
          es: 'Con la temperatura del cuerpo y la regla de campo, ¿a qué hora murió Víctor?',
          en: 'Using the body temperature and the rule of thumb, what time did Víctor die?',
          fr: 'Avec la température du corps et la règle de terrain, à quelle heure Víctor est-il mort ?',
          pt: 'Com a temperatura do corpo e a regra de campo, a que horas morreu Víctor?',
        }),
        options: [
          { id: '2050', label: '20:50' },
          { id: '2150', label: '21:50' },
          { id: '2250', label: '22:50' },
          { id: '2320', label: '23:20' },
        ],
        answer: '2150',
        hints: [
          t({ es: 'Mira la temperatura del cuerpo y la regla de campo de tu informe.', en: 'Look at the body temperature and the rule of thumb in your report.', fr: 'Regardez la température du corps et la règle de terrain de votre rapport.', pt: 'Olha para a temperatura do corpo e para a regra de campo do teu relatório.' }),
          t({ es: '37 − 35 = 2 grados, o sea, unas 2 horas antes del examen de las 23:50.', en: '37 − 35 = 2 degrees, so about 2 hours before the 23:50 examination.', fr: '37 − 35 = 2 degrés, soit environ 2 heures avant l’examen de 23 h 50.', pt: '37 − 35 = 2 graus, ou seja, cerca de 2 horas antes do exame das 23h50.' }),
        ],
        reveals: ['c-tod'],
      },
      {
        id: 't-f3',
        role: 'forensic',
        kind: 'choice',
        icon: '✋',
        requires: ['t-f0'],
        title: t({ es: 'La mano del agresor', en: 'The attacker’s hand', fr: 'La main de l’agresseur', pt: 'A mão do agressor' }),
        question: t({
          es: 'La herida está en la sien derecha y el golpe fue de frente. ¿Con qué mano golpeó el agresor?',
          en: 'The wound is on the right temple and the blow came from the front. Which hand did the attacker use?',
          fr: 'La plaie est à la tempe droite et le coup a été porté de face. De quelle main l’agresseur a-t-il frappé ?',
          pt: 'A ferida está na têmpora direita e a pancada foi de frente. Com que mão atingiu o agressor?',
        }),
        options: [
          { id: 'R', label: t({ es: 'Con la derecha', en: 'Right hand', fr: 'La main droite', pt: 'Com a direita' }) },
          { id: 'L', label: t({ es: 'Con la izquierda', en: 'Left hand', fr: 'La main gauche', pt: 'Com a esquerda' }) },
          { id: 'X', label: t({ es: 'Imposible saberlo', en: 'Impossible to tell', fr: 'Impossible à dire', pt: 'Impossível saber' }) },
        ],
        answer: 'L',
        hints: [
          t({ es: 'Imagina la escena: agresor y víctima, frente a frente.', en: 'Picture the scene: attacker and victim, face to face.', fr: 'Imaginez la scène : agresseur et victime, face à face.', pt: 'Imagina a cena: agressor e vítima, frente a frente.' }),
          t({
          es: 'Ponte frente a alguien: para darle en su lado derecho de frente, tienes que usar tu mano izquierda.',
          en: 'Stand facing someone: to hit their right side from the front, you have to use your left hand.',
          fr: 'Mettez-vous face à quelqu’un : pour atteindre son côté droit de face, il faut utiliser votre main gauche.',
          pt: 'Põe-te de frente para alguém: para lhe acertar no lado direito de frente, tens de usar a tua mão esquerda.',
        }),
        ],
        reveals: ['c-lefty'],
      },
      {
        id: 't-f4',
        role: 'forensic',
        kind: 'choice',
        icon: '💀',
        requires: ['t-f0'],
        title: t({ es: 'Causa de la muerte', en: 'Cause of death', fr: 'Cause du décès', pt: 'Causa da morte' }),
        question: t({
          es: 'Según tu informe, ¿cómo murió Víctor?',
          en: 'According to your report, how did Víctor die?',
          fr: 'D’après votre rapport, comment Víctor est-il mort ?',
          pt: 'Segundo o teu relatório, como morreu Víctor?',
        }),
        options: [
          { id: 'm-blunt', label: t({ es: 'Golpe con objeto contundente', en: 'Blow with a blunt object', fr: 'Coup avec un objet contondant', pt: 'Pancada com objeto contundente' }) },
          { id: 'm-strangle', label: t({ es: 'Estrangulamiento', en: 'Strangulation', fr: 'Strangulation', pt: 'Estrangulamento' }) },
          { id: 'm-poison', label: t({ es: 'Envenenamiento', en: 'Poisoning', fr: 'Empoisonnement', pt: 'Envenenamento' }) },
          { id: 'm-fall', label: t({ es: 'Caída', en: 'Fall', fr: 'Chute', pt: 'Queda' }) },
        ],
        answer: 'm-blunt',
        hints: [
          t({ es: 'Lee lo que NO encontró el examen: cuello, veneno, fracturas.', en: 'Read what the examination did NOT find: neck, poison, fractures.', fr: 'Lisez ce que l’examen n’a PAS trouvé : cou, poison, fractures.', pt: 'Lê o que o exame NÃO encontrou: pescoço, veneno, fraturas.' }),
          t({ es: 'Una herida en la sien con restos metálicos indica un golpe.', en: 'A temple wound with metal traces points to a blow.', fr: 'Une plaie à la tempe avec des traces métalliques indique un coup.', pt: 'Uma ferida na têmpora com vestígios metálicos indica uma pancada.' }),
        ],
        reveals: ['c-cause'],
      },
      // ---------------- CRIMINALISTA ----------------
      {
        id: 't-c1',
        role: 'csi',
        kind: 'code',
        icon: '🧰',
        title: t({ es: 'Maletín de pruebas', en: 'Evidence kit', fr: 'Mallette à indices', pt: 'Mala de provas' }),
        lock: t({ es: 'MALETÍN · Nº DE PRECINTO', en: 'KIT · SEAL NO.', fr: 'MALLETTE · SCELLÉ N°', pt: 'MALA · SELO N.º' }),
        prompt: t({
          es: 'El maletín se abre con el número del precinto policial. El inspector lo encontrará en la maqueta 3D del ascensor.',
          en: 'The kit opens with the police seal number. The inspector will find it on the 3D model of the elevator.',
          fr: 'La mallette s’ouvre avec le numéro du scellé de police. L’inspecteur le trouvera sur la maquette 3D de l’ascenseur.',
          pt: 'A mala abre-se com o número do selo policial. O inspetor vai encontrá-lo na maqueta 3D do elevador.',
        }),
        answer: '7318',
        hints: [
          t({ es: 'El inspector tiene la maqueta 3D del ascensor: el precinto está pegado por fuera.', en: 'The inspector has the 3D model of the elevator: the seal is stuck on the outside.', fr: 'L’inspecteur a la maquette 3D de l’ascenseur : le scellé est collé à l’extérieur.', pt: 'O inspetor tem a maqueta 3D do elevador: o selo está colado por fora.' }),
          t({ es: 'Es un número de cuatro cifras en la cinta policial de la parte trasera de la maqueta.', en: 'It’s a four-digit number on the police tape at the back of the model.', fr: 'C’est un nombre à quatre chiffres sur le ruban de police, à l’arrière de la maquette.', pt: 'É um número de quatro dígitos na fita policial da parte de trás da maqueta.' }),
        ],
        reveals: [],
      },
      {
        id: 't-c2',
        role: 'csi',
        kind: 'search',
        icon: '🔦',
        requires: ['t-c1'],
        title: t({ es: 'Ascensor 7', en: 'Elevator 7', fr: 'Ascenseur 7', pt: 'Elevador 7' }),
        prompt: t({
          es: 'Está oscuro. Mueve la linterna con el dedo y toca cada prueba que encuentres. Hay tres.',
          en: 'It’s dark. Move the torch with your finger and tap every piece of evidence you find. There are three.',
          fr: 'Il fait noir. Déplacez la lampe avec le doigt et touchez chaque indice trouvé. Il y en a trois.',
          pt: 'Está escuro. Move a lanterna com o dedo e toca em cada prova que encontrares. São três.',
        }),
        scene: {
          bg: ['#2a2f36', '#0e1014'],
          props: ['elevator'],
          items: [
            { id: 'shoe', emoji: '👠', x: 26, y: 80, label: t({ es: 'Huella de tacón, talla 38', en: 'Heel print, size 38', fr: 'Empreinte de talon, pointure 38', pt: 'Pegada de salto, tamanho 38' }) },
            { id: 'anchor', emoji: '⚓', x: 74, y: 66, label: t({ es: 'Pisapapeles con forma de ancla', en: 'Anchor-shaped paperweight', fr: 'Presse-papiers en forme d’ancre', pt: 'Pisa-papéis em forma de âncora' }) },
            { id: 'trail', emoji: '🩸', x: 52, y: 90, uv: true, label: t({ es: 'Gotas de sangre hacia la salida', en: 'Blood drops towards the exit', fr: 'Gouttes de sang vers la sortie', pt: 'Gotas de sangue em direção à saída' }) },
          ],
        },
        hints: [
          t({ es: 'Recorre la escena despacio: el suelo, los rincones y la puerta.', en: 'Sweep the scene slowly: the floor, the corners and the door.', fr: 'Balayez la scène lentement : le sol, les coins et la porte.', pt: 'Percorre a cena devagar: o chão, os cantos e a porta.' }),
          t({
          es: 'Una prueba está en el suelo a la izquierda, otra en el rincón derecho y otra junto a la puerta.',
          en: 'One is on the floor to the left, one in the right-hand corner and one by the door.',
          fr: 'Un indice est au sol à gauche, un dans le coin droit et un près de la porte.',
          pt: 'Uma prova está no chão à esquerda, outra no canto direito e outra junto à porta.',
        }),
        ],
        reveals: ['c-shoe', 'c-weapon', 'c-trail'],
      },
      // ---------------- ANALISTA ----------------
      {
        id: 't-a1',
        role: 'analyst',
        kind: 'code',
        icon: '📱',
        title: t({ es: 'Móvil de la víctima', en: 'Victim’s phone', fr: 'Téléphone de la victime', pt: 'Telemóvel da vítima' }),
        lock: t({ es: 'MÓVIL DE VÍCTOR · PIN', en: 'VÍCTOR’S PHONE · PIN', fr: 'TÉLÉPHONE DE VÍCTOR · PIN', pt: 'TELEMÓVEL DE VÍCTOR · PIN' }),
        prompt: t({
          es: 'PIN de 4 cifras. Mucha gente usa su cumpleaños: día y mes.',
          en: '4-digit PIN. Lots of people use their birthday: day then month.',
          fr: 'Code PIN à 4 chiffres. Beaucoup de gens utilisent leur anniversaire : jour puis mois.',
          pt: 'PIN de 4 dígitos. Muita gente usa o aniversário: dia e mês.',
        }),
        answer: '1403',
        hints: [
          t({
          es: 'El archivista tiene la fecha de nacimiento de Víctor.',
          en: 'The archivist has Víctor’s date of birth.',
          fr: 'L’archiviste a la date de naissance de Víctor.',
          pt: 'O arquivista tem a data de nascimento de Víctor.',
        }),
          t({ es: 'Día y mes con dos cifras cada uno: el 5 de marzo sería 0503.', en: 'Day and month, two digits each: 5 March would be 0503.', fr: 'Jour et mois, deux chiffres chacun : le 5 mars donnerait 0503.', pt: 'Dia e mês com dois dígitos cada: 5 de março seria 0503.' }),
        ],
        reveals: [],
      },
      {
        id: 't-a2',
        role: 'analyst',
        kind: 'read',
        icon: '💬',
        requires: ['t-a1'],
        title: t({ es: 'Mensajes del móvil', en: 'Phone messages', fr: 'Messages du téléphone', pt: 'Mensagens do telemóvel' }),
        reveals: ['c-mot-tomas', 'c-mot-elena', 'c-mot-carla'],
        doc: {
          style: 'phone',
          title: t({ es: 'Mensajes', en: 'Messages', fr: 'Messages', pt: 'Mensagens' }),
          blocks: [
            {
              t: 'chat',
              msgs: [
                {
                  from: t({ es: 'Víctor → RR. HH.', en: 'Víctor → HR', fr: 'Víctor → RH', pt: 'Víctor → RH' }),
                  time: '18:05',
                  out: true,
                  text: t({
                    es: 'Adjunto queja formal contra el vigilante Tomás Vidal: tercera vez que lo pillo dormido. Pido su despido.',
                    en: 'Attached: formal complaint against guard Tomás Vidal. Third time I’ve caught him asleep. I want him fired.',
                    fr: 'Ci-joint une plainte officielle contre le gardien Tomás Vidal : troisième fois que je le surprends endormi. Je demande son licenciement.',
                    pt: 'Segue queixa formal contra o vigilante Tomás Vidal: terceira vez que o apanho a dormir. Peço o despedimento.',
                  }),
                },
                {
                  from: names.elena,
                  time: '19:02',
                  text: t({
                    es: '¿En serio le has dado el ascenso a Marcos? Llevo ocho años aquí. Esto no va a quedar así.',
                    en: 'You really gave the promotion to Marcos? I’ve been here eight years. This isn’t over.',
                    fr: 'Sérieusement, tu as donné la promotion à Marcos ? Ça fait huit ans que je suis là. Ça ne va pas en rester là.',
                    pt: 'A sério que deste a promoção ao Marcos? Estou cá há oito anos. Isto não vai ficar assim.',
                  }),
                },
                {
                  from: t({ es: 'Víctor → Carla', en: 'Víctor → Carla', fr: 'Víctor → Carla', pt: 'Víctor → Carla' }),
                  time: '21:32',
                  out: true,
                  text: t({
                    es: 'Lo sé todo. Las transferencias a Malta salen con tu firma. Mañana lo llevo al consejo.',
                    en: 'I know everything. The transfers to Malta carry your signature. Tomorrow it goes to the board.',
                    fr: 'Je sais tout. Les virements vers Malte portent ta signature. Demain, je le présente au conseil.',
                    pt: 'Já sei tudo. As transferências para Malta saem com a tua assinatura. Amanhã levo isto ao conselho.',
                  }),
                },
                {
                  from: names.carla,
                  time: '21:35',
                  text: t({
                    es: 'No hagas nada sin hablar conmigo. Sube a la 13. Diez minutos.',
                    en: 'Don’t do anything before we talk. Come up to 13. Ten minutes.',
                    fr: 'Ne fais rien avant qu’on parle. Monte au 13. Dix minutes.',
                    pt: 'Não faças nada sem falar comigo. Sobe ao 13. Dez minutos.',
                  }),
                },
              ],
            },
          ],
        },
      },
      {
        id: 't-a3',
        role: 'analyst',
        kind: 'read',
        icon: '📹',
        title: t({ es: 'Cámaras y accesos', en: 'Cameras and access log', fr: 'Caméras et accès', pt: 'Câmaras e acessos' }),
        reveals: ['c-cam-tomas', 'c-cam-elev', 'c-exit-elena', 'c-exit-carla'],
        doc: {
          style: 'terminal',
          title: 'SECURITAS-OS · LOG 2026',
          blocks: [
            {
              t: 'log',
              rows: [
                {
                  time: '21:30',
                  text: t({
                    es: 'CAM 1 · RECEPCIÓN — Tomás Vidal en su puesto (sin cambios hasta las 22:15)',
                    en: 'CAM 1 · RECEPTION — Tomás Vidal at his desk (no change until 22:15)',
                    fr: 'CAM 1 · ACCUEIL — Tomás Vidal à son poste (aucun changement jusqu’à 22 h 15)',
                    pt: 'CAM 1 · RECEÇÃO — Tomás Vidal no seu posto (sem alterações até às 22h15)',
                  }),
                },
                {
                  time: '21:41',
                  text: t({
                    es: 'CAM 7 · ASCENSOR 7 — Señal perdida: desconexión manual',
                    en: 'CAM 7 · ELEVATOR 7 — Signal lost: manual shutdown',
                    fr: 'CAM 7 · ASCENSEUR 7 — Signal perdu : coupure manuelle',
                    pt: 'CAM 7 · ELEVADOR 7 — Sinal perdido: desligamento manual',
                  }),
                },
                {
                  time: '21:58',
                  text: t({
                    es: 'TORNIQUETE PRINCIPAL — Salida: Elena Ríos',
                    en: 'MAIN TURNSTILE — Exit: Elena Ríos',
                    fr: 'TOURNIQUET PRINCIPAL — Sortie : Elena Ríos',
                    pt: 'CATRACA PRINCIPAL — Saída: Elena Ríos',
                  }),
                },
                {
                  time: '22:12',
                  text: t({
                    es: 'GARAJE — Salida: Carla Montero',
                    en: 'CAR PARK — Exit: Carla Montero',
                    fr: 'PARKING — Sortie : Carla Montero',
                    pt: 'GARAGEM — Saída: Carla Montero',
                  }),
                },
                {
                  time: '23:40',
                  text: t({
                    es: 'CAM 1 · RECEPCIÓN — Tomás Vidal corre hacia los ascensores',
                    en: 'CAM 1 · RECEPTION — Tomás Vidal runs towards the elevators',
                    fr: 'CAM 1 · ACCUEIL — Tomás Vidal court vers les ascenseurs',
                    pt: 'CAM 1 · RECEÇÃO — Tomás Vidal corre para os elevadores',
                  }),
                },
              ],
            },
          ],
        },
      },
      // ---------------- ARCHIVISTA ----------------
      {
        id: 't-r1',
        role: 'archivist',
        kind: 'read',
        icon: '🗃️',
        title: t({ es: 'Expediente de la víctima', en: 'Victim’s file', fr: 'Dossier de la victime', pt: 'Ficha da vítima' }),
        reveals: ['c-birth'],
        doc: {
          style: 'file',
          title: t({ es: 'FICHA · VÍCTOR SALAS ORTEGA', en: 'FILE · VÍCTOR SALAS ORTEGA', fr: 'FICHE · VÍCTOR SALAS ORTEGA', pt: 'FICHA · VÍCTOR SALAS ORTEGA' }),
          blocks: [
            {
              t: 'kv',
              rows: [
                [t({ es: 'Nacimiento', en: 'Born', fr: 'Naissance', pt: 'Nascimento' }), '14/03/1972'],
                [
                  t({ es: 'Cargo', en: 'Position', fr: 'Poste', pt: 'Cargo' }),
                  t({ es: 'Director financiero, Navesur Logística', en: 'CFO, Navesur Logistics', fr: 'Directeur financier, Navesur Logistique', pt: 'Diretor financeiro, Navesur Logística' }),
                ],
                [t({ es: 'Estado civil', en: 'Marital status', fr: 'Situation', pt: 'Estado civil' }), t({ es: 'Divorciado', en: 'Divorced', fr: 'Divorcé', pt: 'Divorciado' })],
              ],
            },
            {
              t: 'p',
              text: t({
                es: 'Cofundó Navesur con Carla Montero en 2011. Mañana a las 9:00 tenía una reunión extraordinaria del consejo.',
                en: 'Co-founded Navesur with Carla Montero in 2011. Had an extraordinary board meeting scheduled for 9:00 tomorrow.',
                fr: 'A cofondé Navesur avec Carla Montero en 2011. Avait un conseil extraordinaire prévu demain à 9 h.',
                pt: 'Cofundou a Navesur com Carla Montero em 2011. Amanhã às 9h tinha uma reunião extraordinária do conselho.',
              }),
            },
            {
              t: 'tip',
              text: t({
                es: 'La fecha de nacimiento le sirve al analista. Díselo en voz alta.',
                en: 'The analyst needs the date of birth. Say it out loud.',
                fr: 'L’analyste a besoin de la date de naissance. Dites-la à voix haute.',
                pt: 'A data de nascimento serve ao analista. Diz-lha em voz alta.',
              }),
            },
          ],
        },
      },
      {
        id: 't-r2',
        role: 'archivist',
        kind: 'read',
        icon: '🗂️',
        title: t({ es: 'Fichas de personal', en: 'Staff records', fr: 'Fiches du personnel', pt: 'Fichas de pessoal' }),
        reveals: ['c-files'],
        doc: {
          style: 'file',
          title: t({ es: 'FICHAS DE PERSONAL · NAVESUR', en: 'STAFF RECORDS · NAVESUR', fr: 'FICHES DU PERSONNEL · NAVESUR', pt: 'FICHAS DE PESSOAL · NAVESUR' }),
          blocks: [
            {
              t: 'table',
              head: [
                t({ es: 'Nombre', en: 'Name', fr: 'Nom', pt: 'Nome' }),
                t({ es: 'Mano dominante', en: 'Dominant hand', fr: 'Main dominante', pt: 'Mão dominante' }),
                t({ es: 'Calzado', en: 'Shoe size', fr: 'Pointure', pt: 'Calçado' }),
              ],
              rows: [
                [names.elena, t({ es: 'Derecha', en: 'Right', fr: 'Droite', pt: 'Direita' }), '38'],
                [names.tomas, t({ es: 'Izquierda', en: 'Left', fr: 'Gauche', pt: 'Esquerda' }), '44'],
                [names.carla, t({ es: 'Izquierda', en: 'Left', fr: 'Gauche', pt: 'Esquerda' }), '38'],
              ],
            },
            {
              t: 'note',
              text: t({
                es: 'Datos del reconocimiento médico de empresa y del pedido de botas de seguridad del almacén.',
                en: 'Taken from the company medical check-up and the warehouse safety-boot order.',
                fr: 'Données issues de la visite médicale d’entreprise et de la commande de chaussures de sécurité de l’entrepôt.',
                pt: 'Dados do exame médico da empresa e da encomenda de botas de segurança do armazém.',
              }),
            },
          ],
        },
      },
      // ---------------- INTERROGADOR ----------------
      {
        id: 't-n1',
        role: 'interrogator',
        kind: 'interview',
        icon: '🗣️',
        suspectId: 's1',
        title: t({ es: 'Interrogatorio: Elena Ríos', en: 'Interview: Elena Ríos', fr: 'Interrogatoire : Elena Ríos', pt: 'Interrogatório: Elena Ríos' }),
        intro: t({ es: 'Se frota las manos sin parar. Está a punto de llorar.', en: 'She keeps rubbing her hands. She’s close to tears.', fr: 'Elle se frotte les mains sans arrêt. Elle est au bord des larmes.', pt: 'Esfrega as mãos sem parar. Está quase a chorar.' }),
        start: 25,
        questions: [
          {
            id: 'q-where',
            key: true,
            delta: 10,
            text: t({ es: '¿Dónde estaba entre las nueve y las diez?', en: 'Where were you between nine and ten?', fr: 'Où étiez-vous entre neuf et dix heures ?', pt: 'Onde estava entre as nove e as dez?' }),
            reply: t({ es: '«En mi mesa, cuadrando cuentas. Me fui poco antes de las diez.»', en: '“At my desk, balancing the books. I left a little before ten.”', fr: '« À mon bureau, à faire les comptes. Je suis partie un peu avant dix heures. »', pt: '«Na minha secretária, a acertar contas. Saí pouco antes das dez.»' }),
          },
          {
            id: 'q-saw',
            key: true,
            after: 'q-where',
            delta: 15,
            text: t({ es: '¿Vio a Víctor esta noche?', en: 'Did you see Víctor tonight?', fr: 'Avez-vous vu Víctor ce soir ?', pt: 'Viu o Víctor esta noite?' }),
            reply: t({ es: '«Sí… a las 21:45, junto a la máquina de café de la planta 13. Estaba muy nervioso: dijo que tenía una reunión que no podía esperar y se fue hacia el ascensor 7.»', en: '“Yes… at 21:45, by the coffee machine on 13. He was very nervous: he said he had a meeting that couldn’t wait and headed for elevator 7.”', fr: '« Oui… à 21 h 45, près de la machine à café du 13e. Il était très nerveux : il a dit qu’il avait une réunion qui ne pouvait pas attendre et il est parti vers l’ascenseur 7. »', pt: '«Sim… às 21h45, junto à máquina do café do 13.º. Estava muito nervoso: disse que tinha uma reunião que não podia esperar e foi para o elevador 7.»' }),
          },
          {
            id: 'q-alibi',
            after: 'q-where',
            delta: 10,
            text: t({ es: '¿Alguien puede confirmar a qué hora se fue?', en: 'Can anyone confirm when you left?', fr: 'Quelqu’un peut-il confirmer l’heure de votre départ ?', pt: 'Alguém pode confirmar a que horas saiu?' }),
            reply: t({ es: '«El torniquete de la entrada registra la salida. Compruébenlo.»', en: '“The main turnstile logs every exit. Check it.”', fr: '« Le tourniquet de l’entrée enregistre les sorties. Vérifiez. »', pt: '«A catraca da entrada regista a saída. Confirmem.»' }),
          },
          {
            id: 'q-promo',
            delta: 35,
            text: t({ es: '¿Es verdad que le negó un ascenso?', en: 'Is it true he turned you down for a promotion?', fr: 'Est-il vrai qu’il vous a refusé une promotion ?', pt: 'É verdade que lhe negou uma promoção?' }),
            reply: t({ es: '«¿Y eso qué tiene que ver? ¡Ocho años aquí y se lo dan a otro! …Pero yo no le haría daño a nadie.»', en: '“What has that got to do with it? Eight years here and it goes to someone else! …But I would never hurt anyone.”', fr: '« Quel rapport ? Huit ans ici et c’est un autre qui l’obtient ! …Mais je ne ferais de mal à personne. »', pt: '«E isso que tem a ver? Oito anos aqui e dão-na a outro! …Mas eu não fazia mal a ninguém.»' }),
          },
          {
            id: 'q-press',
            delta: 50,
            text: t({ es: 'Sabemos que fue usted. Confiese.', en: 'We know it was you. Confess.', fr: 'Nous savons que c’est vous. Avouez.', pt: 'Sabemos que foi a senhora. Confesse.' }),
            reply: t({ es: '«¿Perdone? ¡Esto es increíble!»', en: '“Excuse me? This is unbelievable!”', fr: '« Pardon ? C’est incroyable ! »', pt: '«Desculpe? Isto é incrível!»' }),
          },
        ],
        lawyer: t({ es: '«No pienso decir ni una palabra más sin mi abogado.»', en: '“I’m not saying another word without my lawyer.”', fr: '« Je ne dirai plus un mot sans mon avocat. »', pt: '«Não digo nem mais uma palavra sem o meu advogado.»' }),
        answer: ['q-where', 'q-saw'],
        hints: [
          t({ es: 'Empieza por lo básico. Las acusaciones la cierran en banda.', en: 'Start with the basics. Accusations make her shut down.', fr: 'Commencez par les bases. Les accusations la bloquent.', pt: 'Começa pelo básico. As acusações fecham-na.' }),
          t({ es: 'Pregúntale dónde estaba y después si vio a Víctor.', en: 'Ask where she was, then whether she saw Víctor.', fr: 'Demandez-lui où elle était, puis si elle a vu Víctor.', pt: 'Pergunta-lhe onde estava e depois se viu o Víctor.' }),
        ],
        reveals: ['c-elena-saw'],
      },
      {
        id: 't-n2',
        role: 'interrogator',
        kind: 'confront',
        icon: '🎙️',
        requires: ['t-a3'],
        suspectId: 's2',
        title: t({ es: 'Interrogatorio: Tomás Vidal', en: 'Interview: Tomás Vidal', fr: 'Interrogatoire : Tomás Vidal', pt: 'Interrogatório: Tomás Vidal' }),
        statement: t({
          es: '«De 21:30 a 22:30 hice la ronda por las plantas altas, como todas las noches. No vi nada raro.»',
          en: '“From 21:30 to 22:30 I did my rounds on the upper floors, same as every night. I saw nothing unusual.”',
          fr: '« De 21 h 30 à 22 h 30, j’ai fait ma ronde dans les étages supérieurs, comme tous les soirs. Je n’ai rien vu d’anormal. »',
          pt: '«Das 21h30 às 22h30 fiz a ronda pelos andares de cima, como todas as noites. Não vi nada de estranho.»',
        }),
        answer: 'c-cam-tomas',
        reply: t({
          es: '«…Vale. No hice la ronda. Me quedé en recepción viendo el fútbol en el móvil. Por favor, no se lo digan a la empresa; ya me querían echar.»',
          en: '“…Fine. I didn’t do my rounds. I stayed at reception watching football on my phone. Please don’t tell the company; they already want me out.”',
          fr: '« …Bon. Je n’ai pas fait ma ronde. Je suis resté à l’accueil à regarder le foot sur mon téléphone. S’il vous plaît, ne le dites pas à la direction ; ils voulaient déjà me virer. »',
          pt: '«…Pronto. Não fiz a ronda. Fiquei na receção a ver futebol no telemóvel. Por favor, não digam à empresa; já me queriam pôr na rua.»',
        }),
        hints: [
          t({
          es: '¿Hay alguna cámara que diga dónde estaba Tomás de verdad?',
          en: 'Is there a camera that shows where Tomás really was?',
          fr: 'Une caméra montre-t-elle où se trouvait vraiment Tomás ?',
          pt: 'Há alguma câmara que mostre onde estava realmente o Tomás?',
        }),
          t({ es: 'La cámara 1 de recepción grabó a Tomás toda la noche.', en: 'Reception camera 1 recorded Tomás all night.', fr: 'La caméra 1 de l’accueil a filmé Tomás toute la soirée.', pt: 'A câmara 1 da receção gravou o Tomás a noite toda.' }),
        ],
        reveals: ['c-tomas-truth'],
      },
      {
        id: 't-n3',
        role: 'interrogator',
        kind: 'confront',
        icon: '🎙️',
        requires: ['t-a3'],
        suspectId: 's3',
        title: t({ es: 'Interrogatorio: Carla Montero', en: 'Interview: Carla Montero', fr: 'Interrogatoire : Carla Montero', pt: 'Interrogatório: Carla Montero' }),
        statement: t({
          es: '«Me fui a casa a las nueve en punto. Ni siquiera sabía que Víctor seguía en la oficina.»',
          en: '“I went home at nine sharp. I didn’t even know Víctor was still in the office.”',
          fr: '« Je suis rentrée chez moi à neuf heures pile. Je ne savais même pas que Víctor était encore au bureau. »',
          pt: '«Fui para casa às nove em ponto. Nem sabia que o Víctor ainda estava no escritório.»',
        }),
        answer: 'c-exit-carla',
        reply: t({
          es: '«Está bien… me quedé. Subí a hablar con Víctor a la planta 13, discutimos por unos papeles, pero cuando me fui estaba vivo. ¡Lo juro!»',
          en: '“All right… I stayed. I went up to talk to Víctor on 13, we argued about some papers, but he was alive when I left. I swear!”',
          fr: '« D’accord… je suis restée. Je suis montée parler à Víctor au 13e, on s’est disputés pour des papiers, mais il était vivant quand je suis partie. Je le jure ! »',
          pt: '«Está bem… fiquei. Subi para falar com o Víctor no 13.º, discutimos por causa de uns papéis, mas quando saí ele estava vivo. Juro!»',
        }),
        hints: [
          t({
          es: 'Busca en el tablón a qué hora salió Carla del edificio.',
          en: 'Check the board for when Carla left the building.',
          fr: 'Cherchez sur le tableau à quelle heure Carla a quitté l’immeuble.',
          pt: 'Procura no quadro a que horas a Carla saiu do edifício.',
        }),
          t({ es: 'Su salida por el garaje contradice su «me fui a las nueve».', en: 'Her car-park exit contradicts her “I left at nine”.', fr: 'Sa sortie par le parking contredit son « je suis partie à neuf heures ».', pt: 'A saída pela garagem contradiz o seu «fui-me embora às nove».' }),
        ],
        reveals: ['c-carla-lied'],
      },
    ],
  };
}
