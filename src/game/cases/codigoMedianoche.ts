import type { Carved, Case, DioramaSpec, L, Lang, MsgRow } from '../types.js';
import { photoTask } from '../photoText.js';
import { unixOf } from '../digital.js';
import { recoverTask } from '../digitalText.js';
import { antennaSpecFor } from '../antenna.js';
import { antennaTask } from '../antennaText.js';
import { rng } from '../rng.js';

/** «Código Medianoche» — Inspector, 75 min. Una CEO muere encerrada en la sala de servidores cuando salta el gas de extinción. */
export function codigoMedianoche(lang: Lang): Case {
  // La sala del crimen: la maqueta del inspector y la escena que fotografía el criminalista
  const room: DioramaSpec = { kind: 'room', seed: 903, palette: ['#2a2f36', '#3d4652', '#3fb6ff'], props: ['shelf', 'crate', 'desk'], tents: 3, seal: '5513', plate: '42' };
  const T = (es: string, en: string, fr: string, pt: string) => ({ es, en, fr, pt } as L)[lang] ?? es;
  const n = { sofia: 'Sofía Arrieta', hugo: 'Hugo Ferrer', nerea: 'Nerea Galdós', pau: 'Pau Ribas', marina: 'Marina Soler', oscar: 'Óscar Llorens' };
  const h = (cm: number) => (lang === 'en' ? (cm / 100).toFixed(2) : (cm / 100).toFixed(2).replace('.', ','));
  const at = (hh: number, mm: number) => (hh < 12 ? 24 * 60 : 0) + hh * 60 + mm;
  // Mensajes del móvil de Sofía (miércoles 11 de marzo de 2026): la lectura enseña los que quedan; la base de datos, también los borrados.
  const sms = {
    pau: T('Pau: sé que filtraste el código. El lunes hablamos con Recursos Humanos.', 'Pau: I know you leaked the code. Monday we talk to HR.', 'Pau : je sais que tu as divulgué le code. Lundi, on voit ça avec les RH.', 'Pau: sei que divulgaste o código. Na segunda falamos com os Recursos Humanos.'),
    hugo: T('Hugo: mañana anuncio el nuevo director de tecnología. Lo siento.', 'Hugo: tomorrow I announce the new CTO. I’m sorry.', 'Hugo : demain j’annonce le nouveau directeur technique. Désolée.', 'Hugo: amanhã anuncio o novo diretor de tecnologia. Lamento.'),
    nerea: T('Nerea: he visto las métricas reales, la mitad de los usuarios son bots. Mañana se lo cuento al consejo y cancelo la salida a bolsa.', 'Nerea: I’ve seen the real metrics, half the users are bots. Tomorrow I tell the board and cancel the IPO.', 'Nerea : j’ai vu les vraies métriques, la moitié des utilisateurs sont des bots. Demain je le dis au conseil et j’annule l’introduction en Bourse.', 'Nerea: vi as métricas reais, metade dos utilizadores são bots. Amanhã conto ao conselho e cancelo a entrada em bolsa.'),
    nereaIn: T('No puedes hacerme esto. Hablemos esta noche, por favor.', 'You can’t do this to me. Let’s talk tonight, please.', 'Tu ne peux pas me faire ça. Parlons-en ce soir, s’il te plaît.', 'Não me podes fazer isto. Falamos esta noite, por favor.'),
    marina: T('Si cancelas la salida a bolsa, te saco del consejo.', 'If you cancel the IPO, I’ll throw you off the board.', 'Si tu annules l’introduction en Bourse, je te fais sortir du conseil.', 'Se cancelares a entrada em bolsa, tiro-te do conselho.'),
    lure: T(
      'Antes del consejo, déjame enseñarte las cifras de verdad. En la sala de servidores, a las doce. Y borra esto.',
      'Before the board meeting, let me show you the real numbers. In the server room, at midnight. And delete this.',
      'Avant le conseil, laisse-moi te montrer les vrais chiffres. Dans la salle des serveurs, à minuit. Et efface ce message.',
      'Antes do conselho, deixa-me mostrar-te os números a sério. Na sala dos servidores, à meia-noite. E apaga isto.',
    ),
    ok: T('Vale. Bajo a las doce.', 'OK. I’ll come down at midnight.', 'D’accord. Je descends à minuit.', 'Está bem. Desço à meia-noite.'),
    oldNerea: T('No puedes hacerme esto.', 'You can’t do this to me.', 'Tu ne peux pas me faire ça.', 'Não me podes fazer isto.'),
    mum: T('¿Sigues en la oficina? Llámame cuando salgas.', 'Still at the office? Call me when you leave.', 'Tu es encore au bureau ? Appelle-moi quand tu sors.', 'Ainda estás no escritório? Liga-me quando saíres.'),
  };
  const mum = T('Mamá', 'Mum', 'Maman', 'Mãe');
  const day = { y: 2026, m: 3, d: 11 };
  const ts = (min: number, sec: number) => unixOf(60, day, min) + sec;
  const rows: MsgRow[] = [
    { id: 4410, chat: n.pau, fromMe: true, ts: ts(19 * 60 + 15, 8), text: sms.pau },
    { id: 4411, chat: n.hugo, fromMe: true, ts: ts(20 * 60 + 30, 41), text: sms.hugo },
    { id: 4412, chat: n.nerea, fromMe: true, ts: ts(21 * 60 + 50, 17), text: sms.nerea },
    { id: 4413, chat: n.nerea, fromMe: false, ts: ts(22 * 60 + 5, 52), text: sms.nereaIn },
    { id: 4414, chat: n.marina, fromMe: false, ts: ts(22 * 60 + 40, 3), text: sms.marina },
    { id: 4417, chat: mum, fromMe: false, ts: ts(24 * 60 + 31, 26), text: sms.mum },
  ];
  const carved: Carved[] = [
    { off: 0x1f2a0, kind: 'old', id: 4413, chat: n.nerea, fromMe: false, ts: ts(22 * 60 + 5, 52), text: sms.oldNerea },
    { off: 0x1f3c8, kind: 'deleted', id: 4416, chat: n.nerea, fromMe: true, ts: ts(23 * 60 + 53, 30), text: sms.ok },
    { off: 0x1f4f0, kind: 'other', id: 37, text: `${mum}|+34 655 418 902` },
    { off: 0x1f610, kind: 'deleted', id: 4415, chat: n.nerea, fromMe: false, ts: ts(23 * 60 + 52, 11), text: sms.lure },
  ];
  // Antenas de telefonía: el móvil de Nerea se conectó junto a Nimbus a las 00:04, cuando ella decía estar en casa. Tres
  // antenas lo sitúan en el Parc Tecnològic (la escena); los señuelos son otros sitios de la ciudad.
  const antenna = antennaSpecFor(rng(4040), { seed: 4040, calc: 'manual', decoys: 3 });
  const antLabels: Record<string, string> = {
    scene: T('Parc Tecnològic (sede de Nimbus)', 'Tech park (Nimbus HQ)', 'Parc technologique (siège de Nimbus)', 'Parque tecnológico (sede da Nimbus)'),
    p1: T('Sarrià (casa de Nerea)', 'Sarrià (Nerea’s home)', 'Sarrià (chez Nerea)', 'Sarrià (casa da Nerea)'),
    p2: T('Aeropuerto del Prat', 'El Prat airport', 'Aéroport du Prat', 'Aeroporto do Prat'),
    p3: T('Hotel de la Barceloneta', 'A hotel in Barceloneta', 'Un hôtel de la Barceloneta', 'Hotel da Barceloneta'),
  };

  return {
    id: 'codigo-medianoche',
    title: T('Código Medianoche', 'Midnight Code', 'Code Minuit', 'Código Meia-Noite'),
    tagline: T('Una CEO muerta en la sala de servidores. La IA de la empresa es testigo.', 'A CEO dead in the server room. The company AI is a witness.', 'Une PDG morte dans la salle des serveurs. L’IA de l’entreprise est témoin.', 'Uma CEO morta na sala dos servidores. A IA da empresa é testemunha.'),
    emoji: '🤖',
    place: T('Nimbus, distrito 22@, Barcelona', 'Nimbus, 22@ district, Barcelona', 'Nimbus, quartier 22@, Barcelone', 'Nimbus, distrito 22@, Barcelona'),
    difficulty: 3,
    minutes: 75,
    ambience: 'hum',
    intro: [
      T(
        'Jueves, 00:40. Mañana Nimbus sale a bolsa. Pau, el técnico de guardia, llega corriendo a la oficina tras una alerta: ha saltado el gas de extinción en la sala de servidores.',
        'Thursday, 12:40 a.m. Tomorrow Nimbus goes public. Pau, the on-call engineer, rushes into the office after an alert: the fire-suppression gas has gone off in the server room.',
        'Jeudi, 0 h 40. Demain, Nimbus entre en Bourse. Pau, le technicien d’astreinte, arrive en courant au bureau après une alerte : le gaz d’extinction s’est déclenché dans la salle des serveurs.',
        'Quinta-feira, 00h40. Amanhã a Nimbus entra em bolsa. O Pau, o técnico de piquete, chega a correr ao escritório depois de um alerta: disparou o gás de extinção na sala dos servidores.',
      ),
      T(
        'Dentro, entre los armarios de servidores, está Sofía Arrieta, la fundadora y CEO. Murió sin oxígeno, con las uñas rotas de arañar la puerta. Una puerta que tendría que haberse abierto sola.',
        'Inside, between the server racks, lies Sofía Arrieta, founder and CEO. She died without oxygen, her nails broken from clawing at the door. A door that should have opened by itself.',
        'À l’intérieur, entre les baies de serveurs, gît Sofía Arrieta, fondatrice et PDG. Elle est morte privée d’oxygène, les ongles cassés à force de griffer la porte. Une porte qui aurait dû s’ouvrir toute seule.',
        'Lá dentro, entre os bastidores de servidores, está a Sofía Arrieta, fundadora e CEO. Morreu sem oxigénio, com as unhas partidas de arranhar a porta. Uma porta que se devia ter aberto sozinha.',
      ),
      T(
        'Cinco personas tenían acceso al edificio esa noche. Y ARIA, la IA de la empresa, lo escucha todo. Pero solo contesta a quien sabe preguntar.',
        'Five people had building access that night. And ARIA, the company AI, hears everything. But it only answers those who know how to ask.',
        'Cinq personnes avaient accès au bâtiment cette nuit-là. Et ARIA, l’IA de l’entreprise, entend tout. Mais elle ne répond qu’à ceux qui savent demander.',
        'Cinco pessoas tinham acesso ao edifício nessa noite. E a ARIA, a IA da empresa, ouve tudo. Mas só responde a quem sabe perguntar.',
      ),
    ],
    roleBriefs: {
      inspector: T(
        'Diriges la investigación. Busca el precinto en la maqueta 3D de la sala de servidores, explica por qué la puerta no se abrió y reconstruye la noche.',
        'You lead the investigation. Find the seal on the 3D model of the server room, explain why the door didn’t open and rebuild the night.',
        'Vous dirigez l’enquête. Trouvez le scellé sur la maquette 3D de la salle des serveurs, expliquez pourquoi la porte ne s’est pas ouverte et reconstituez la nuit.',
        'Diriges a investigação. Encontra o selo na maqueta 3D da sala dos servidores, explica porque a porta não se abriu e reconstrói a noite.',
      ),
      forensic: T(
        'Sofía murió sin oxígeno, pero no por accidente. Su reloj inteligente sabe a qué hora dejó de latirle el corazón.',
        'Sofía died without oxygen, but not by accident. Her smartwatch knows when her heart stopped.',
        'Sofía est morte privée d’oxygène, mais pas par accident. Sa montre connectée sait à quelle heure son cœur s’est arrêté.',
        'A Sofía morreu sem oxigénio, mas não por acidente. O relógio inteligente sabe a que horas o coração lhe parou.',
      ),
      csi: T(
        'Tu maletín está precintado. Después registra la cabina de seguridad y el pasillo de la sala de servidores.',
        'Your kit is sealed. Then search the security booth and the server-room corridor.',
        'Votre mallette est scellée. Ensuite, fouillez la cabine de sécurité et le couloir de la salle des serveurs.',
        'A tua mala está selada. Depois revista a cabine de segurança e o corredor da sala dos servidores.',
      ),
      interrogator: T(
        'El técnico de guardia conoce el sistema mejor que nadie. Pregúntale y luego desmonta las coartadas de los otros cuatro.',
        'The on-call engineer knows the system better than anyone. Question him, then take apart the other four alibis.',
        'Le technicien d’astreinte connaît le système mieux que personne. Interrogez-le, puis démontez les alibis des quatre autres.',
        'O técnico de piquete conhece o sistema melhor do que ninguém. Pergunta-lhe e depois desmonta os álibis dos outros quatro.',
      ),
      analyst: T(
        'La cámara del pasillo de la cabina de seguridad, el registro de la consola y el móvil de Sofía. El PIN lo tiene el archivista.',
        'The camera on the security-booth corridor, the console log and Sofía’s phone. The archivist has the PIN.',
        'La caméra du couloir de la cabine de sécurité, le journal de la console et le téléphone de Sofía. L’archiviste a le code.',
        'A câmara do corredor da cabine de segurança, o registo da consola e o telemóvel da Sofía. O PIN tem-no o arquivista.',
      ),
      archivist: T(
        'Fichas de personal, los perfiles de voz que usa ARIA y los papeles del consejo. Tú puedes decir de quién es una voz.',
        'Staff files, the voice profiles ARIA uses and the board papers. You can tell whose voice is whose.',
        'Fiches du personnel, profils vocaux utilisés par ARIA et documents du conseil. Vous pouvez dire à qui appartient une voix.',
        'Fichas do pessoal, os perfis de voz que a ARIA usa e os papéis do conselho. Tu consegues dizer de quem é uma voz.',
      ),
    },
    victim: {
      id: 'victim',
      name: n.sofia,
      gender: 'f',
      avatar: 372,
      age: 45,
      outfit: 'suit',
      role: T('Fundadora y CEO de Nimbus, 45 años', 'Founder and CEO of Nimbus, 45', 'Fondatrice et PDG de Nimbus, 45 ans', 'Fundadora e CEO da Nimbus, 45 anos'),
      bio: T('Construyó Nimbus desde un garaje. Mañana iba a tocar la campana de la bolsa.', 'Built Nimbus from a garage. Tomorrow she was going to ring the stock-exchange bell.', 'Elle a bâti Nimbus dans un garage. Demain, elle devait sonner la cloche de la Bourse.', 'Construiu a Nimbus a partir de uma garagem. Amanhã ia tocar o sino da bolsa.'),
    },
    suspects: [
      {
        id: 's1',
        name: n.hugo,
        gender: 'm',
        avatar: 383,
        age: 39,
        outfit: 'casual',
        role: T('Cofundador y director de tecnología', 'Co-founder and CTO', 'Cofondateur et directeur technique', 'Cofundador e diretor de tecnologia'),
        bio: T('Escribió las primeras líneas de código de Nimbus. Últimamente, Sofía le escuchaba cada vez menos.', 'Wrote Nimbus’s first lines of code. Lately Sofía listened to him less and less.', 'Il a écrit les premières lignes de code de Nimbus. Ces derniers temps, Sofía l’écoutait de moins en moins.', 'Escreveu as primeiras linhas de código da Nimbus. Ultimamente, a Sofía ouvia-o cada vez menos.'),
      },
      {
        id: 's2',
        name: n.nerea,
        gender: 'f',
        avatar: 394,
        age: 36,
        outfit: 'suit',
        role: T('Directora financiera', 'Chief financial officer', 'Directrice financière', 'Diretora financeira'),
        bio: T('Ha preparado la salida a bolsa cifra a cifra. Su despacho está en la planta 4.', 'Prepared the IPO figure by figure. Her office is on the 4th floor.', 'Elle a préparé l’introduction en Bourse chiffre par chiffre. Son bureau est au 4e étage.', 'Preparou a entrada em bolsa número a número. O gabinete dela fica no 4.º andar.'),
      },
      {
        id: 's3',
        name: n.pau,
        gender: 'm',
        avatar: 405,
        age: 27,
        outfit: 'worker',
        role: T('Técnico de sistemas, de guardia esa noche', 'Systems engineer, on call that night', 'Technicien systèmes, d’astreinte cette nuit-là', 'Técnico de sistemas, de piquete nessa noite'),
        bio: T('Brillante y despistado. Encontró el cuerpo.', 'Brilliant and absent-minded. He found the body.', 'Brillant et distrait. C’est lui qui a trouvé le corps.', 'Brilhante e distraído. Foi ele que encontrou o corpo.'),
      },
      {
        id: 's4',
        name: n.marina,
        gender: 'f',
        avatar: 416,
        age: 52,
        outfit: 'suit',
        role: T('Inversora y miembro del consejo', 'Investor and board member', 'Investisseuse et membre du conseil', 'Investidora e membro do conselho'),
        bio: T('Su fondo tiene el 20 % de Nimbus. La salida a bolsa la haría muy rica.', 'Her fund owns 20% of Nimbus. The IPO would make her very rich.', 'Son fonds détient 20 % de Nimbus. L’introduction en Bourse la rendrait très riche.', 'O fundo dela tem 20 % da Nimbus. A entrada em bolsa ia torná-la muito rica.'),
      },
      {
        id: 's5',
        name: n.oscar,
        gender: 'm',
        avatar: 427,
        age: 46,
        outfit: 'guard',
        role: T('Vigilante del edificio', 'Building security guard', 'Agent de sécurité de l’immeuble', 'Vigilante do edifício'),
        bio: T('Doce años de turnos de noche. La consola de seguridad está a su nombre.', 'Twelve years of night shifts. The security console is in his name.', 'Douze ans de services de nuit. La console de sécurité est à son nom.', 'Doze anos de turnos da noite. A consola de segurança está em nome dele.'),
      },
    ],
    methods: [
      { id: 'm-gas', label: T('Asfixia: la encerraron con el gas de extinción', 'Asphyxia: locked in with the suppression gas', 'Asphyxie : enfermée avec le gaz d’extinction', 'Asfixia: fechada com o gás de extinção') },
      { id: 'm-strangle', label: T('Estrangulamiento', 'Strangulation', 'Strangulation', 'Estrangulamento') },
      { id: 'm-heart', label: T('Infarto', 'Heart attack', 'Crise cardiaque', 'Enfarte') },
      { id: 'm-electric', label: T('Electrocución con un servidor', 'Electrocution by a server', 'Électrocution par un serveur', 'Eletrocussão num servidor') },
    ],
    motives: [
      { id: 'mo-ipo', label: T('Que destapara las cifras falsas antes de la salida a bolsa', 'Her exposing the fake figures before the IPO', 'Qu’elle révèle les faux chiffres avant l’introduction en Bourse', 'Que revelasse os números falsos antes da entrada em bolsa') },
      { id: 'mo-cto', label: T('Que lo apartara de la empresa que fundó', 'Being pushed out of the company he founded', 'Être écarté de l’entreprise qu’il a fondée', 'Ser afastado da empresa que fundou') },
      { id: 'mo-leak', label: T('Que le despidiera por filtrar código', 'Being fired for leaking code', 'Être licencié pour avoir divulgué du code', 'Ser despedido por divulgar código') },
      { id: 'mo-board', label: T('Perder su dinero si se cancelaba la salida a bolsa', 'Losing her money if the IPO was cancelled', 'Perdre son argent si l’introduction en Bourse était annulée', 'Perder o dinheiro se a entrada em bolsa fosse cancelada') },
    ],
    solution: {
      suspectId: 's2',
      methodId: 'm-gas',
      motiveId: 'mo-ipo',
      story: [
        T(
          'Casi la mitad de los usuarios de Nimbus eran bots, y las cifras las había firmado Nerea. A las 21:50, Sofía le escribió que al día siguiente se lo contaría al consejo y cancelaría la salida a bolsa.',
          'Almost half of Nimbus’s users were bots, and Nerea had signed off the figures. At 21:50 Sofía texted her that the next day she would tell the board and cancel the IPO.',
          'Près de la moitié des utilisateurs de Nimbus étaient des bots, et c’est Nerea qui avait signé les chiffres. À 21 h 50, Sofía lui a écrit que le lendemain elle informerait le conseil et annulerait l’introduction en Bourse.',
          'Quase metade dos utilizadores da Nimbus eram bots, e os números tinham sido assinados pela Nerea. Às 21h50, a Sofía escreveu-lhe que no dia seguinte contaria tudo ao conselho e cancelaria a entrada em bolsa.',
        ),
        T(
          'A las 23:58, Sofía bajó a la sala de servidores. Nerea entró a las 00:03 en la cabina de seguridad, pidió a ARIA que apagara las cámaras —ARIA se negó— y, con la contraseña del pósit de Óscar, bloqueó a las 00:05 las puertas de la sala.',
          'At 23:58 Sofía went down to the server room. At 00:03 Nerea walked into the security booth, asked ARIA to switch off the cameras — ARIA refused — and, with the password on Óscar’s sticky note, locked the server-room doors at 00:05.',
          'À 23 h 58, Sofía est descendue dans la salle des serveurs. À 0 h 03, Nerea est entrée dans la cabine de sécurité, a demandé à ARIA de couper les caméras — ARIA a refusé — et, avec le mot de passe du post-it d’Óscar, a verrouillé les portes de la salle à 0 h 05.',
          'Às 23h58, a Sofía desceu à sala dos servidores. Às 00h03 a Nerea entrou na cabine de segurança, pediu à ARIA que desligasse as câmaras — a ARIA recusou — e, com a palavra-passe do post-it do Óscar, trancou às 00h05 as portas da sala.',
        ),
        T(
          'A las 00:06 levantó la tapa del pulsador del pasillo y disparó el gas. Las puertas tendrían que haberse abierto solas, pero seguían bloqueadas. Sofía arañó la puerta hasta las 00:12. La IA lo oyó todo; solo hacía falta saber de quién era la voz.',
          'At 00:06 she lifted the cover of the corridor button and released the gas. The doors should have opened by themselves, but they were still locked. Sofía clawed at the door until 00:12. The AI heard everything; all you needed was to know whose voice it was.',
          'À 0 h 06, elle a soulevé le capot du bouton du couloir et déclenché le gaz. Les portes auraient dû s’ouvrir seules, mais elles restaient verrouillées. Sofía a griffé la porte jusqu’à 0 h 12. L’IA a tout entendu ; il suffisait de savoir à qui était la voix.',
          'Às 00h06 levantou a tampa do botão do corredor e disparou o gás. As portas deviam ter-se aberto sozinhas, mas continuavam trancadas. A Sofía arranhou a porta até às 00h12. A IA ouviu tudo; só era preciso saber de quem era a voz.',
        ),
      ],
    },
    clues: {
      'c-suspects': {
        id: 'c-suspects',
        text: T(
          'Esa noche tenían acceso al edificio: Hugo Ferrer (CTO), Nerea Galdós (directora financiera), Pau Ribas (técnico de guardia), Marina Soler (inversora) y Óscar Llorens (vigilante).',
          'That night five people had access to the building: Hugo Ferrer (CTO), Nerea Galdós (CFO), Pau Ribas (on-call engineer), Marina Soler (investor) and Óscar Llorens (security guard).',
          'Cette nuit-là, cinq personnes avaient accès à l’immeuble : Hugo Ferrer (directeur technique), Nerea Galdós (directrice financière), Pau Ribas (technicien d’astreinte), Marina Soler (investisseuse) et Óscar Llorens (agent de sécurité).',
          'Nessa noite tinham acesso ao edifício: Hugo Ferrer (CTO), Nerea Galdós (diretora financeira), Pau Ribas (técnico de piquete), Marina Soler (investidora) e Óscar Llorens (vigilante).',
        ),
      },
      'c-found': {
        id: 'c-found',
        time: at(0, 40),
        text: T('00:40 · Pau abre la sala de servidores con la apertura de emergencia y encuentra a Sofía.', '00:40 · Pau opens the server room with the emergency release and finds Sofía.', '0 h 40 · Pau ouvre la salle des serveurs avec l’ouverture d’urgence et trouve Sofía.', '00h40 · O Pau abre a sala dos servidores com a abertura de emergência e encontra a Sofía.'),
      },
      'c-seal': {
        id: 'c-seal',
        private: true,
        text: T('Precinto policial nº 5513. El criminalista lo necesita para abrir su maletín.', 'Police seal no. 5513. The CSI needs it to open the evidence kit.', 'Scellé de police n° 5513. La police scientifique en a besoin pour ouvrir sa mallette.', 'Selo policial n.º 5513. O perito criminal precisa dele para abrir a mala.'),
      },
      'c-hypoxia': {
        id: 'c-hypoxia',
        text: T('Labios azulados y petequias en los ojos: Sofía murió por falta de oxígeno.', 'Bluish lips and petechiae in the eyes: Sofía died from lack of oxygen.', 'Lèvres bleuâtres et pétéchies dans les yeux : Sofía est morte par manque d’oxygène.', 'Lábios azulados e petéquias nos olhos: a Sofía morreu por falta de oxigénio.'),
      },
      'c-tod': {
        id: 'c-tod',
        time: at(0, 12),
        tod: true,
        text: T('Hora de la muerte: 00:12, último pulso registrado por su reloj inteligente.', 'Time of death: 00:12, the last pulse recorded by her smartwatch.', 'Heure du décès : 0 h 12, dernier pouls enregistré par sa montre connectée.', 'Hora da morte: 00h12, último pulso registado pelo relógio inteligente.'),
      },
      'c-nails': {
        id: 'c-nails',
        text: T('Uñas rotas y ensangrentadas con pintura gris de la puerta: Sofía intentó salir.', 'Broken, bloody nails with grey paint from the door: Sofía tried to get out.', 'Ongles cassés et ensanglantés avec de la peinture grise de la porte : Sofía a tenté de sortir.', 'Unhas partidas e ensanguentadas com tinta cinzenta da porta: a Sofía tentou sair.'),
      },
      'c-cause': {
        id: 'c-cause',
        text: T('Causa de la muerte: asfixia por el gas de extinción, con las puertas cerradas.', 'Cause of death: asphyxia from the suppression gas, with the doors locked.', 'Cause du décès : asphyxie par le gaz d’extinction, portes verrouillées.', 'Causa da morte: asfixia pelo gás de extinção, com as portas fechadas.'),
      },
      'c-gas': {
        id: 'c-gas',
        text: T('Con el gas, el oxígeno baja al 12 %. Por seguridad, las puertas se desbloquean solas al descargar… salvo bloqueo manual desde la consola de seguridad.', 'With the gas, oxygen drops to 12%. For safety, the doors unlock automatically on discharge… unless manually locked from the security console.', 'Avec le gaz, l’oxygène tombe à 12 %. Par sécurité, les portes se déverrouillent seules à la décharge… sauf verrouillage manuel depuis la console de sécurité.', 'Com o gás, o oxigénio desce para 12 %. Por segurança, as portas destrancam-se sozinhas na descarga… salvo bloqueio manual a partir da consola de segurança.'),
      },
      'c-postit': {
        id: 'c-postit',
        text: T('Un pósit pegado en el monitor de la cabina de seguridad con la contraseña del usuario admin-seg-02.', 'A sticky note on the security-booth monitor with the password for user admin-seg-02.', 'Un post-it collé sur l’écran de la cabine de sécurité avec le mot de passe de l’utilisateur admin-seg-02.', 'Um post-it colado no monitor da cabine de segurança com a palavra-passe do utilizador admin-seg-02.'),
      },
      'c-coffee': {
        id: 'c-coffee',
        text: T('En la cabina, un vaso de café de la máquina de la planta 4, con carmín, todavía tibio. Óscar no toma café.', 'In the booth, a coffee cup from the 4th-floor machine, with lipstick, still warm. Óscar doesn’t drink coffee.', 'Dans la cabine, un gobelet de café de la machine du 4e étage, avec du rouge à lèvres, encore tiède. Óscar ne boit pas de café.', 'Na cabine, um copo de café da máquina do 4.º andar, com batom, ainda morno. O Óscar não bebe café.'),
      },
      'c-cover': {
        id: 'c-cover',
        text: T('El pulsador manual de extinción del pasillo tiene la tapa levantada: alguien lo apretó a mano.', 'The corridor’s manual suppression button has its cover lifted: someone pressed it by hand.', 'Le bouton manuel d’extinction du couloir a le capot relevé : quelqu’un l’a enfoncé à la main.', 'O botão manual de extinção do corredor tem a tampa levantada: alguém o carregou à mão.'),
      },
      'c-print': {
        id: 'c-print',
        text: T('La huella de la tapa del pulsador de extinción es de Nerea Galdós.', 'The print on the suppression button’s cover belongs to Nerea Galdós.', 'L’empreinte sur le capot du bouton d’extinction est celle de Nerea Galdós.', 'A impressão da tampa do botão de extinção é da Nerea Galdós.'),
      },
      'c-figure': {
        id: 'c-figure',
        time: at(0, 3),
        text: T(`00:03 · Cámara del pasillo: alguien que mide entre ${h(160)} y ${h(170)} m entra en la cabina de seguridad.`, `00:03 · Corridor camera: someone between ${h(160)} and ${h(170)} m tall walks into the security booth.`, `0 h 03 · Caméra du couloir : quelqu’un mesurant entre ${h(160)} et ${h(170)} m entre dans la cabine de sécurité.`, `00h03 · Câmara do corredor: alguém que mede entre ${h(160)} e ${h(170)} m entra na cabine de segurança.`),
      },
      'c-sofia-in': {
        id: 'c-sofia-in',
        time: at(23, 58),
        text: T('23:58 · Sofía entra en la sala de servidores con su tarjeta.', '23:58 · Sofía enters the server room with her card.', '23 h 58 · Sofía entre dans la salle des serveurs avec son badge.', '23h58 · A Sofía entra na sala dos servidores com o cartão.'),
      },
      'c-lock': {
        id: 'c-lock',
        time: at(0, 5),
        text: T('00:05 · Consola de seguridad: bloqueo manual de las puertas de la sala de servidores con el usuario admin-seg-02.', '00:05 · Security console: manual lock of the server-room doors with user admin-seg-02.', '0 h 05 · Console de sécurité : verrouillage manuel des portes de la salle des serveurs avec l’utilisateur admin-seg-02.', '00h05 · Consola de segurança: bloqueio manual das portas da sala dos servidores com o utilizador admin-seg-02.'),
      },
      'c-trigger': {
        id: 'c-trigger',
        time: at(0, 6),
        text: T('00:06 · Alguien pulsa el extintor manual del pasillo: descarga de gas con las puertas bloqueadas.', '00:06 · Someone presses the corridor’s manual suppression button: gas released with the doors locked.', '0 h 06 · Quelqu’un appuie sur le bouton d’extinction manuel du couloir : gaz libéré, portes verrouillées.', '00h06 · Alguém carrega no botão manual de extinção do corredor: descarga de gás com as portas trancadas.'),
      },
      'c-marina-left': {
        id: 'c-marina-left',
        time: at(23, 20),
        text: T('23:20 · Marina Soler sale del edificio por el torniquete principal.', '23:20 · Marina Soler leaves the building through the main turnstile.', '23 h 20 · Marina Soler quitte l’immeuble par le tourniquet principal.', '23h20 · A Marina Soler sai do edifício pela catraca principal.'),
      },
      'c-metrics': {
        id: 'c-metrics',
        time: at(21, 50),
        text: T('21:50 · Sofía a Nerea: «He visto las métricas reales: la mitad de los usuarios son bots. Mañana se lo cuento al consejo y cancelo la salida a bolsa».', '21:50 · Sofía to Nerea: “I’ve seen the real metrics: half the users are bots. Tomorrow I tell the board and cancel the IPO.”', '21 h 50 · Sofía à Nerea : « J’ai vu les vraies métriques : la moitié des utilisateurs sont des bots. Demain je le dis au conseil et j’annule l’introduction en Bourse. »', '21h50 · A Sofía à Nerea: «Vi as métricas reais: metade dos utilizadores são bots. Amanhã conto ao conselho e cancelo a entrada em bolsa.»'),
      },
      'c-hugo-msg': {
        id: 'c-hugo-msg',
        time: at(20, 30),
        text: T('20:30 · Sofía a Hugo: «Mañana anuncio el nuevo director de tecnología. Lo siento, Hugo».', '20:30 · Sofía to Hugo: “Tomorrow I announce the new CTO. I’m sorry, Hugo.”', '20 h 30 · Sofía à Hugo : « Demain j’annonce le nouveau directeur technique. Désolée, Hugo. »', '20h30 · A Sofía ao Hugo: «Amanhã anuncio o novo diretor de tecnologia. Lamento, Hugo.»'),
      },
      'c-lure': {
        id: 'c-lure',
        time: at(23, 52),
        text: T(
          'Mensaje borrado del móvil de Sofía, 23:52 · Nerea: «Antes del consejo, déjame enseñarte las cifras de verdad. En la sala de servidores, a las doce. Y borra esto». Sofía contestó «Vale» y lo borró todo.',
          'Deleted message on Sofía’s phone, 23:52 · Nerea: “Before the board meeting, let me show you the real numbers. In the server room, at midnight. And delete this.” Sofía replied “OK” and deleted it all.',
          'Message effacé du téléphone de Sofía, 23 h 52 · Nerea : « Avant le conseil, laisse-moi te montrer les vrais chiffres. Dans la salle des serveurs, à minuit. Et efface ce message. » Sofía a répondu « D’accord » et a tout effacé.',
          'Mensagem apagada do telemóvel da Sofía, 23h52 · Nerea: «Antes do conselho, deixa-me mostrar-te os números a sério. Na sala dos servidores, à meia-noite. E apaga isto.» A Sofía respondeu «Está bem» e apagou tudo.',
        ),
      },
      'c-antenna': {
        id: 'c-antenna',
        time: at(0, 4),
        text: T(
          'Antenas de telefonía: el móvil de Nerea Galdós se conectó a las antenas del Parc Tecnològic a las 00:04, junto a la sede de Nimbus. Había dicho que a esa hora ya estaba en su casa, al otro lado de la ciudad.',
          'Cell towers: Nerea Galdós’s phone connected to the towers at the tech park at 00:04, next to Nimbus HQ. She had said she was already home by then, on the other side of the city.',
          'Antennes-relais : le téléphone de Nerea Galdós s’est connecté aux antennes du parc technologique à 0 h 04, près du siège de Nimbus. Elle avait dit qu’à cette heure-là elle était déjà chez elle, à l’autre bout de la ville.',
          'Antenas de telefonia: o telemóvel da Nerea Galdós ligou-se às antenas do parque tecnológico às 00h04, junto à sede da Nimbus. Tinha dito que a essa hora já estava em casa, do outro lado da cidade.',
        ),
      },
      'c-pau-msg': {
        id: 'c-pau-msg',
        time: at(19, 15),
        text: T('19:15 · Sofía a Pau: «Sé que filtraste el código. El lunes hablamos con Recursos Humanos».', '19:15 · Sofía to Pau: “I know you leaked the code. Monday we talk to HR.”', '19 h 15 · Sofía à Pau : « Je sais que tu as divulgué le code. Lundi, on voit ça avec les RH. »', '19h15 · A Sofía ao Pau: «Sei que divulgaste o código. Na segunda falamos com os Recursos Humanos.»'),
      },
      'c-marina-msg': {
        id: 'c-marina-msg',
        time: at(22, 40),
        text: T('22:40 · Marina a Sofía: «Si cancelas la salida a bolsa, te saco del consejo».', '22:40 · Marina to Sofía: “If you cancel the IPO, I’ll throw you off the board.”', '22 h 40 · Marina à Sofía : « Si tu annules l’introduction en Bourse, je te fais sortir du conseil. »', '22h40 · A Marina à Sofía: «Se cancelares a entrada em bolsa, tiro-te do conselho.»'),
      },
      'c-heights': {
        id: 'c-heights',
        private: true,
        text: T(`Estaturas: Hugo ${h(182)} · Nerea ${h(168)} · Pau ${h(175)} · Marina ${h(162)} · Óscar ${h(190)} m.`, `Heights: Hugo ${h(182)} · Nerea ${h(168)} · Pau ${h(175)} · Marina ${h(162)} · Óscar ${h(190)} m.`, `Tailles : Hugo ${h(182)} · Nerea ${h(168)} · Pau ${h(175)} · Marina ${h(162)} · Óscar ${h(190)} m.`, `Alturas: Hugo ${h(182)} · Nerea ${h(168)} · Pau ${h(175)} · Marina ${h(162)} · Óscar ${h(190)} m.`),
      },
      'c-console-user': {
        id: 'c-console-user',
        text: T('El usuario admin-seg-02 de la consola de seguridad es el del vigilante, Óscar Llorens.', 'User admin-seg-02 on the security console belongs to the guard, Óscar Llorens.', 'L’utilisateur admin-seg-02 de la console de sécurité est celui de l’agent, Óscar Llorens.', 'O utilizador admin-seg-02 da consola de segurança é o do vigilante, Óscar Llorens.'),
      },
      'c-voice': {
        id: 'c-voice',
        time: at(0, 4),
        text: T('00:04 · La voz que pide a ARIA «apaga las cámaras del pasillo» es la de Nerea Galdós.', '00:04 · The voice asking ARIA to “switch off the corridor cameras” is Nerea Galdós’s.', '0 h 04 · La voix qui demande à ARIA « éteins les caméras du couloir » est celle de Nerea Galdós.', '00h04 · A voz que pede à ARIA «desliga as câmaras do corredor» é a da Nerea Galdós.'),
      },
      'c-audit': {
        id: 'c-audit',
        text: T('Auditoría encargada por Sofía: el 48 % de los usuarios activos de Nimbus son bots. Firma las cifras oficiales: Nerea Galdós.', 'Audit commissioned by Sofía: 48% of Nimbus’s active users are bots. The official figures were signed by Nerea Galdós.', 'Audit commandé par Sofía : 48 % des utilisateurs actifs de Nimbus sont des bots. Les chiffres officiels sont signés par Nerea Galdós.', 'Auditoria encomendada pela Sofía: 48 % dos utilizadores ativos da Nimbus são bots. Os números oficiais estão assinados pela Nerea Galdós.'),
      },
      'c-pin': {
        id: 'c-pin',
        private: true,
        text: T('Sofía usa como PIN el día y el mes en que fundó Nimbus: 9 de marzo (0903).', 'Sofía’s PIN is the day and month she founded Nimbus: 9 March (0903).', 'Le code de Sofía, c’est le jour et le mois de la fondation de Nimbus : le 9 mars (0903).', 'A Sofía usa como PIN o dia e o mês em que fundou a Nimbus: 9 de março (0903).'),
      },
      'c-pau-home': {
        id: 'c-pau-home',
        text: T('Pau estaba en casa, de guardia: la alerta le saltó a las 00:06 y su conexión por VPN no se corta hasta que llega a las 00:40.', 'Pau was at home, on call: the alert went off at 00:06 and his VPN connection doesn’t drop until he arrives at 00:40.', 'Pau était chez lui, d’astreinte : l’alerte s’est déclenchée à 0 h 06 et sa connexion VPN ne coupe qu’à son arrivée à 0 h 40.', 'O Pau estava em casa, de piquete: o alerta disparou-lhe às 00h06 e a ligação por VPN só cai quando chega, às 00h40.'),
      },
      'c-doors': {
        id: 'c-doors',
        text: T('Según Pau, cuando salta el gas las puertas se abren solas; solo se pueden mantener cerradas desde la consola de la cabina de seguridad.', 'According to Pau, when the gas goes off the doors open automatically; they can only be kept shut from the security-booth console.', 'Selon Pau, quand le gaz se déclenche, les portes s’ouvrent seules ; on ne peut les maintenir fermées que depuis la console de la cabine de sécurité.', 'Segundo o Pau, quando o gás dispara as portas abrem-se sozinhas; só se podem manter fechadas a partir da consola da cabine de segurança.'),
      },
      'c-password': {
        id: 'c-password',
        text: T('Según Pau, Óscar tiene la contraseña de la consola en un pósit pegado al monitor. «Lo sabe media empresa».', 'According to Pau, Óscar keeps the console password on a sticky note on the monitor. “Half the company knows.”', 'Selon Pau, Óscar garde le mot de passe de la console sur un post-it collé à l’écran. « La moitié de la boîte le sait. »', 'Segundo o Pau, o Óscar tem a palavra-passe da consola num post-it colado ao monitor. «Meia empresa sabe.»'),
      },
      'c-trap': {
        id: 'c-trap',
        text: T('Alguien encerró a Sofía a propósito: bloqueó las puertas desde la consola de seguridad y disparó a mano el gas del pasillo.', 'Someone locked Sofía in on purpose: they locked the doors from the security console and released the corridor gas by hand.', 'Quelqu’un a enfermé Sofía exprès : il a verrouillé les portes depuis la console de sécurité et déclenché à la main le gaz du couloir.', 'Alguém fechou a Sofía de propósito: trancou as portas a partir da consola de segurança e disparou à mão o gás do corredor.'),
      },
      'c-oscar-alibi': {
        id: 'c-oscar-alibi',
        text: T('Óscar tenía la contraseña a la vista de todos, pero de 23:55 a 00:15 estuvo fichando en los puntos de ronda de la planta 5.', 'Óscar left his password in plain sight, but from 23:55 to 00:15 he was scanning the patrol checkpoints on the 5th floor.', 'Óscar laissait son mot de passe à la vue de tous, mais de 23 h 55 à 0 h 15 il pointait aux bornes de ronde du 5e étage.', 'O Óscar tinha a palavra-passe à vista de todos, mas das 23h55 às 00h15 esteve a picar nos pontos de ronda do 5.º andar.'),
      },
      'c-nerea-lied': {
        id: 'c-nerea-lied',
        text: T('Nerea admite que bajó y que pidió a ARIA apagar las cámaras «para que no nos grabaran discutiendo». Dice que la puerta ya estaba cerrada.', 'Nerea admits she went down and asked ARIA to switch off the cameras “so they wouldn’t record us arguing”. She says the door was already shut.', 'Nerea admet être descendue et avoir demandé à ARIA de couper les caméras « pour qu’on ne nous filme pas en train de nous disputer ». Elle dit que la porte était déjà fermée.', 'A Nerea admite que desceu e que pediu à ARIA para desligar as câmaras «para não nos gravarem a discutir». Diz que a porta já estava fechada.'),
      },
      'c-hugo-alibi': {
        id: 'c-hugo-alibi',
        text: T('A Hugo lo iban a apartar, pero de 23:30 a 00:30 estuvo en una videollamada grabada con el equipo de San Francisco.', 'Hugo was being pushed out, but from 23:30 to 00:30 he was on a recorded video call with the San Francisco team.', 'Hugo allait être écarté, mais de 23 h 30 à 0 h 30 il était en visioconférence enregistrée avec l’équipe de San Francisco.', 'O Hugo ia ser afastado, mas das 23h30 às 00h30 esteve numa videochamada gravada com a equipa de São Francisco.'),
      },
      'c-marina-alibi': {
        id: 'c-marina-alibi',
        text: T('Marina amenazó a Sofía, pero salió del edificio a las 23:20 y no volvió a entrar.', 'Marina threatened Sofía, but she left the building at 23:20 and never came back in.', 'Marina a menacé Sofía, mais elle a quitté l’immeuble à 23 h 20 et n’est pas revenue.', 'A Marina ameaçou a Sofía, mas saiu do edifício às 23h20 e não voltou a entrar.'),
      },
      'c-chrono': {
        id: 'c-chrono',
        text: T('Noche reconstruida: Sofía entra en la sala a las 23:58; a las 00:03 alguien entra en la cabina, a las 00:05 bloquea las puertas, a las 00:06 dispara el gas. Sofía muere a las 00:12.', 'Night rebuilt: Sofía enters the room at 23:58; at 00:03 someone enters the booth, at 00:05 locks the doors, at 00:06 releases the gas. Sofía dies at 00:12.', 'Nuit reconstituée : Sofía entre dans la salle à 23 h 58 ; à 0 h 03, quelqu’un entre dans la cabine, à 0 h 05 verrouille les portes, à 0 h 06 déclenche le gaz. Sofía meurt à 0 h 12.', 'Noite reconstruída: a Sofía entra na sala às 23h58; às 00h03 alguém entra na cabine, às 00h05 tranca as portas, às 00h06 dispara o gás. A Sofía morre às 00h12.'),
      },
    },
    timelineTask: 'cm-i3',
    tasks: [
      // ---------------- INSPECTOR ----------------
      {
        id: 'cm-i0',
        role: 'inspector',
        kind: 'read',
        icon: '📋',
        title: T('Parte de guardia', 'Duty report', 'Rapport de garde', 'Relatório de turno'),
        reveals: ['c-suspects', 'c-found'],
        doc: {
          style: 'report',
          title: T('PARTE DE GUARDIA · EXP. 0903', 'DUTY REPORT · FILE 0903', 'RAPPORT DE GARDE · DOSSIER 0903', 'RELATÓRIO DE TURNO · PROC. 0903'),
          blocks: [
            {
              t: 'kv',
              rows: [
                [T('Lugar', 'Location', 'Lieu', 'Local'), T('Nimbus, sala de servidores (sótano)', 'Nimbus, server room (basement)', 'Nimbus, salle des serveurs (sous-sol)', 'Nimbus, sala dos servidores (cave)')],
                [T('Aviso', 'Reported', 'Signalement', 'Alerta'), T('00:40, Pau Ribas (técnico de guardia)', '00:40, Pau Ribas (on-call engineer)', '0 h 40, Pau Ribas (technicien d’astreinte)', '00h40, Pau Ribas (técnico de piquete)')],
                [T('Víctima', 'Victim', 'Victime', 'Vítima'), T('Sofía Arrieta, 45 años, CEO', 'Sofía Arrieta, 45, CEO', 'Sofía Arrieta, 45 ans, PDG', 'Sofía Arrieta, 45 anos, CEO')],
                [T('Estado', 'Condition', 'État', 'Estado'), T('Gas de extinción descargado; puertas bloqueadas', 'Suppression gas released; doors locked', 'Gaz d’extinction libéré ; portes verrouillées', 'Gás de extinção descarregado; portas trancadas')],
              ],
            },
            {
              t: 'p',
              text: T(
                'Esa noche tenían acceso al edificio cinco personas: Hugo Ferrer (cofundador y CTO), Nerea Galdós (directora financiera), Pau Ribas (técnico de guardia), Marina Soler (inversora) y Óscar Llorens (vigilante).',
                'That night five people had access to the building: Hugo Ferrer (co-founder and CTO), Nerea Galdós (CFO), Pau Ribas (on-call engineer), Marina Soler (investor) and Óscar Llorens (security guard).',
                'Cette nuit-là, cinq personnes avaient accès à l’immeuble : Hugo Ferrer (cofondateur et directeur technique), Nerea Galdós (directrice financière), Pau Ribas (technicien d’astreinte), Marina Soler (investisseuse) et Óscar Llorens (agent de sécurité).',
                'Nessa noite cinco pessoas tinham acesso ao edifício: Hugo Ferrer (cofundador e CTO), Nerea Galdós (diretora financeira), Pau Ribas (técnico de piquete), Marina Soler (investidora) e Óscar Llorens (vigilante).',
              ),
            },
            { t: 'tip', text: T('Abre la maqueta 3D de la sala de servidores: el criminalista necesita el número del precinto.', 'Open the 3D model of the server room: the CSI needs the seal number.', 'Ouvrez la maquette 3D de la salle des serveurs : la police scientifique a besoin du numéro du scellé.', 'Abre a maqueta 3D da sala dos servidores: o perito criminal precisa do número do selo.') },
          ],
        },
      },
      {
        id: 'cm-i1',
        role: 'inspector',
        kind: 'diorama',
        icon: '🧊',
        title: T('Maqueta 3D de la sala de servidores', '3D model of the server room', 'Maquette 3D de la salle des serveurs', 'Maqueta 3D da sala dos servidores'),
        prompt: T(
          'La científica ha reconstruido la sala de servidores. Colócala en tu mesa con la realidad aumentada (o gírala con el dedo) y encuentra el número del precinto.',
          'Forensics rebuilt the server room. Place it on your table in augmented reality (or turn it with your finger) and find the seal number.',
          'La police scientifique a reconstitué la salle des serveurs. Posez-la sur votre table en réalité augmentée (ou faites-la tourner du doigt) et trouvez le numéro du scellé.',
          'A polícia científica reconstruiu a sala dos servidores. Coloca-a na tua mesa em realidade aumentada (ou roda-a com o dedo) e encontra o número do selo.',
        ),
        lock: T('PRECINTO Nº', 'SEAL NO.', 'SCELLÉ N°', 'SELO N.º'),
        scene: room,
        answer: '5513',
        hints: [
          T('Rodea la maqueta. El 42 es el número de un armario de servidores, no el precinto.', 'Walk around the model. 42 is a server rack number, not the seal.', 'Faites le tour de la maquette. Le 42 est un numéro de baie, pas le scellé.', 'Dá a volta à maqueta. O 42 é o número de um bastidor, não o selo.'),
          T('Está en la cinta policial pegada por detrás de la pared del fondo.', 'It’s on the police tape stuck to the back of the rear wall.', 'Il est sur le ruban de police collé derrière le mur du fond.', 'Está na fita policial colada atrás da parede do fundo.'),
        ],
        reveals: ['c-seal'],
      },
      {
        id: 'cm-i2',
        role: 'inspector',
        kind: 'choice',
        icon: '🚪',
        requires: ['cm-a1', 'cm-n0'],
        title: T('La puerta que no se abrió', 'The door that didn’t open', 'La porte qui ne s’est pas ouverte', 'A porta que não se abriu'),
        question: T('Con el registro de la consola y lo que explicó Pau, ¿por qué Sofía no pudo salir?', 'From the console log and Pau’s explanation, why couldn’t Sofía get out?', 'D’après le journal de la console et l’explication de Pau, pourquoi Sofía n’a-t-elle pas pu sortir ?', 'Com o registo da consola e o que o Pau explicou, porque é que a Sofía não conseguiu sair?'),
        options: [
          { id: 'g-pressure', label: T('La presión del gas atascó la puerta', 'The gas pressure jammed the door', 'La pression du gaz a bloqué la porte', 'A pressão do gás encravou a porta') },
          { id: 'g-herself', label: T('Ella misma se encerró por error', 'She locked herself in by mistake', 'Elle s’est enfermée par erreur', 'Ela própria se fechou por engano') },
          { id: 'g-console', label: T('Alguien mantuvo las puertas bloqueadas desde la consola y disparó el gas', 'Someone kept the doors locked from the console and released the gas', 'Quelqu’un a maintenu les portes verrouillées depuis la console et déclenché le gaz', 'Alguém manteve as portas trancadas a partir da consola e disparou o gás') },
          { id: 'g-power', label: T('Se fue la luz y la cerradura se bloqueó', 'The power went out and the lock jammed', 'Le courant a sauté et la serrure s’est bloquée', 'Faltou a luz e a fechadura bloqueou') },
        ],
        answer: 'g-console',
        hints: [
          T('¿Qué hacen las puertas, normalmente, cuando salta el gas?', 'What do the doors normally do when the gas goes off?', 'Que font normalement les portes quand le gaz se déclenche ?', 'O que fazem normalmente as portas quando o gás dispara?'),
          T('Se abren solas… salvo que alguien las bloquee a mano desde la consola, como pasó a las 00:05.', 'They open by themselves… unless someone locks them by hand from the console, as happened at 00:05.', 'Elles s’ouvrent seules… sauf si quelqu’un les verrouille à la main depuis la console, comme à 0 h 05.', 'Abrem-se sozinhas… a não ser que alguém as tranque à mão a partir da consola, como aconteceu às 00h05.'),
        ],
        reveals: ['c-trap'],
      },
      {
        id: 'cm-i3',
        role: 'inspector',
        kind: 'order',
        icon: '🕰️',
        requires: ['cm-a0', 'cm-a1', 'cm-a3', 'cm-f0'],
        title: T('Reconstruir la noche', 'Rebuild the night', 'Reconstituer la nuit', 'Reconstruir a noite'),
        prompt: T('Toca los hechos del primero al último. Las horas están en las pistas del tablón.', 'Tap the events from first to last. The times are in the clues on the board.', 'Touchez les faits du premier au dernier. Les heures figurent dans les indices du tableau.', 'Toca nos factos do primeiro ao último. As horas estão nas pistas do quadro.'),
        items: [
          { id: 'e4', label: T('Bloqueo manual de las puertas de la sala', 'The room’s doors are locked manually', 'Verrouillage manuel des portes de la salle', 'Bloqueio manual das portas da sala') },
          { id: 'e1', label: T('Sofía avisa a Nerea de que cancela la salida a bolsa', 'Sofía warns Nerea she’s cancelling the IPO', 'Sofía prévient Nerea qu’elle annule l’introduction en Bourse', 'A Sofía avisa a Nerea de que cancela a entrada em bolsa') },
          { id: 'e6', label: T('Muere Sofía', 'Sofía dies', 'Sofía meurt', 'A Sofía morre') },
          { id: 'e3', label: T('Alguien entra en la cabina de seguridad', 'Someone enters the security booth', 'Quelqu’un entre dans la cabine de sécurité', 'Alguém entra na cabine de segurança') },
          { id: 'e5', label: T('Alguien dispara a mano el gas del pasillo', 'Someone releases the corridor gas by hand', 'Quelqu’un déclenche à la main le gaz du couloir', 'Alguém dispara à mão o gás do corredor') },
          { id: 'e2', label: T('Sofía entra en la sala de servidores', 'Sofía enters the server room', 'Sofía entre dans la salle des serveurs', 'A Sofía entra na sala dos servidores') },
        ],
        answer: ['e1', 'e2', 'e3', 'e4', 'e5', 'e6'],
        hints: [
          T('Cada hecho tiene su hora en una pista del tablón. Cuidado con la medianoche.', 'Each event has its time in a clue on the board. Careful around midnight.', 'Chaque fait a son heure dans un indice du tableau. Attention à minuit.', 'Cada facto tem a sua hora numa pista do quadro. Cuidado com a meia-noite.'),
          T('Empieza a las 21:50 y termina a las 00:12. Lo de después de las 00:00 va al final.', 'Start at 21:50 and end at 00:12. Anything after 00:00 goes last.', 'Commencez à 21 h 50 et finissez à 0 h 12. Ce qui suit minuit va à la fin.', 'Começa às 21h50 e acaba às 00h12. O que é depois das 00h00 fica no fim.'),
        ],
        reveals: ['c-chrono'],
      },
      // ---------------- FORENSE ----------------
      {
        id: 'cm-f0',
        role: 'forensic',
        kind: 'body',
        icon: '🫀',
        title: T('Autopsia', 'Autopsy', 'Autopsie', 'Autópsia'),
        prompt: T('Examina el cuerpo zona por zona y marca solo los hallazgos relacionados con el crimen.', 'Examine the body area by area and mark only the findings linked to the crime.', 'Examinez le corps zone par zone et marquez seulement les constatations liées au crime.', 'Examina o corpo zona a zona e marca só as conclusões ligadas ao crime.'),
        regions: [
          { id: 'head', label: T('Cabeza', 'Head', 'Tête', 'Cabeça'), finding: T('Labios azulados y petequias en los ojos: murió por falta de oxígeno.', 'Bluish lips and petechiae in the eyes: she died from lack of oxygen.', 'Lèvres bleuâtres et pétéchies dans les yeux : elle est morte par manque d’oxygène.', 'Lábios azulados e petéquias nos olhos: morreu por falta de oxigénio.') },
          { id: 'neck', label: T('Cuello', 'Neck', 'Cou', 'Pescoço'), finding: T('Sin marcas: no la estrangularon.', 'No marks: she wasn’t strangled.', 'Aucune marque : on ne l’a pas étranglée.', 'Sem marcas: não foi estrangulada.') },
          { id: 'chest', label: T('Tórax', 'Chest', 'Thorax', 'Tórax'), finding: T('Corazón sano.', 'Healthy heart.', 'Cœur sain.', 'Coração saudável.') },
          { id: 'abdomen', label: T('Abdomen', 'Abdomen', 'Abdomen', 'Abdómen'), finding: T('Cicatriz antigua de apendicitis.', 'Old appendectomy scar.', 'Vieille cicatrice d’appendicite.', 'Cicatriz antiga de apendicite.') },
          { id: 'arms', label: T('Brazos', 'Arms', 'Bras', 'Braços'), finding: T('Su reloj inteligente registró el pulso hasta las 00:12. Ni una quemadura eléctrica.', 'Her smartwatch recorded a pulse until 00:12. Not a single electrical burn.', 'Sa montre connectée a enregistré le pouls jusqu’à 0 h 12. Pas la moindre brûlure électrique.', 'O relógio inteligente registou o pulso até às 00h12. Nem uma queimadura elétrica.') },
          { id: 'hands', label: T('Manos', 'Hands', 'Mains', 'Mãos'), finding: T('Uñas rotas y ensangrentadas, con pintura gris de la puerta de la sala: intentó salir.', 'Broken, bloody nails with grey paint from the room’s door: she tried to get out.', 'Ongles cassés et ensanglantés, avec de la peinture grise de la porte de la salle : elle a tenté de sortir.', 'Unhas partidas e ensanguentadas, com tinta cinzenta da porta da sala: tentou sair.') },
          { id: 'legs', label: T('Piernas', 'Legs', 'Jambes', 'Pernas'), finding: T('Sin lesiones.', 'No injuries.', 'Aucune lésion.', 'Sem lesões.') },
          { id: 'pocket', label: T('Bolsillos', 'Pockets', 'Poches', 'Bolsos'), finding: T('Tarjeta de acceso, llaves y su móvil.', 'Access card, keys and her phone.', 'Badge, clés et son téléphone.', 'Cartão de acesso, chaves e o telemóvel.') },
        ],
        answer: ['head', 'arms', 'hands'],
        marks: [
          { zone: 'head', kind: 'hypoxia' },
          { zone: 'arms', kind: 'watch', side: 'L', art: 'smart 00:12' },
          { zone: 'hands', kind: 'nails' },
          { zone: 'abdomen', kind: 'scar', side: 'R' },
          { zone: 'pocket', kind: 'keys', art: 'card keys phone' },
        ],
        hints: [
          T('Las cicatrices antiguas no cuentan. Busca cómo murió, a qué hora y qué hizo antes de morir.', 'Old scars don’t count. Look for how she died, when, and what she did before dying.', 'Les vieilles cicatrices ne comptent pas. Cherchez comment elle est morte, à quelle heure et ce qu’elle a fait avant.', 'As cicatrizes antigas não contam. Procura como morreu, a que horas e o que fez antes de morrer.'),
          T('Hay tres hallazgos relevantes: cabeza, brazos y manos.', 'There are three relevant findings: head, arms and hands.', 'Il y a trois constatations pertinentes : tête, bras et mains.', 'Há três conclusões relevantes: cabeça, braços e mãos.'),
        ],
        reveals: ['c-hypoxia', 'c-tod', 'c-nails'],
      },
      {
        id: 'cm-f1',
        role: 'forensic',
        kind: 'choice',
        icon: '💀',
        requires: ['cm-f0'],
        title: T('Causa de la muerte', 'Cause of death', 'Cause du décès', 'Causa da morte'),
        question: T('Según tu autopsia, ¿cómo murió Sofía?', 'According to your autopsy, how did Sofía die?', 'D’après votre autopsie, comment Sofía est-elle morte ?', 'Segundo a tua autópsia, como morreu a Sofía?'),
        options: [
          { id: 'm-strangle', label: T('Estrangulamiento', 'Strangulation', 'Strangulation', 'Estrangulamento') },
          { id: 'm-gas', label: T('Asfixia: la encerraron con el gas de extinción', 'Asphyxia: locked in with the suppression gas', 'Asphyxie : enfermée avec le gaz d’extinction', 'Asfixia: fechada com o gás de extinção') },
          { id: 'm-heart', label: T('Infarto', 'Heart attack', 'Crise cardiaque', 'Enfarte') },
          { id: 'm-electric', label: T('Electrocución con un servidor', 'Electrocution by a server', 'Électrocution par un serveur', 'Eletrocussão num servidor') },
        ],
        answer: 'm-gas',
        hints: [
          T('Sin marcas en el cuello, corazón sano y ni una quemadura.', 'No marks on the neck, a healthy heart and not a single burn.', 'Aucune marque au cou, cœur sain et pas une brûlure.', 'Sem marcas no pescoço, coração saudável e nem uma queimadura.'),
          T('Falta de oxígeno y uñas rotas de arañar la puerta: la encerraron con el gas.', 'Lack of oxygen and nails broken from clawing at the door: she was locked in with the gas.', 'Manque d’oxygène et ongles cassés à griffer la porte : on l’a enfermée avec le gaz.', 'Falta de oxigénio e unhas partidas de arranhar a porta: fecharam-na com o gás.'),
        ],
        reveals: ['c-cause'],
      },
      {
        id: 'cm-f2',
        role: 'forensic',
        kind: 'read',
        icon: '🧯',
        requires: ['cm-f0'],
        title: T('Informe del sistema de extinción', 'Fire-suppression system report', 'Rapport du système d’extinction', 'Relatório do sistema de extinção'),
        reveals: ['c-gas'],
        doc: {
          style: 'report',
          title: T('EXTINCIÓN POR GAS INERTE · SALA DE SERVIDORES', 'INERT-GAS SUPPRESSION · SERVER ROOM', 'EXTINCTION PAR GAZ INERTE · SALLE DES SERVEURS', 'EXTINÇÃO POR GÁS INERTE · SALA DOS SERVIDORES'),
          blocks: [
            {
              t: 'kv',
              rows: [
                [T('Oxígeno tras la descarga', 'Oxygen after discharge', 'Oxygène après la décharge', 'Oxigénio após a descarga'), '12 %'],
                [T('Efecto en personas', 'Effect on people', 'Effet sur les personnes', 'Efeito nas pessoas'), T('Pérdida de consciencia en 1–2 min', 'Loss of consciousness in 1–2 min', 'Perte de connaissance en 1 à 2 min', 'Perda de consciência em 1–2 min')],
                [T('Puertas', 'Doors', 'Portes', 'Portas'), T('Se desbloquean solas al descargar', 'Unlock automatically on discharge', 'Se déverrouillent seules à la décharge', 'Destrancam-se sozinhas na descarga')],
              ],
            },
            { t: 'note', text: T('Excepción: si alguien activa el bloqueo manual desde la consola de seguridad, las puertas siguen cerradas.', 'Exception: if someone activates the manual lock from the security console, the doors stay shut.', 'Exception : si quelqu’un active le verrouillage manuel depuis la console de sécurité, les portes restent fermées.', 'Exceção: se alguém ativar o bloqueio manual a partir da consola de segurança, as portas continuam fechadas.') },
          ],
        },
      },
      // ---------------- CRIMINALISTA ----------------
      {
        id: 'cm-c0',
        role: 'csi',
        kind: 'code',
        icon: '🧰',
        title: T('Maletín de pruebas', 'Evidence kit', 'Mallette à indices', 'Mala de provas'),
        lock: T('MALETÍN · Nº DE PRECINTO', 'KIT · SEAL NO.', 'MALLETTE · SCELLÉ N°', 'MALA · SELO N.º'),
        prompt: T('El maletín se abre con el número del precinto. El inspector lo encontrará en la maqueta 3D de la sala de servidores.', 'The kit opens with the seal number. The inspector will find it on the 3D model of the server room.', 'La mallette s’ouvre avec le numéro du scellé. L’inspecteur le trouvera sur la maquette 3D de la salle des serveurs.', 'A mala abre-se com o número do selo. O inspetor vai encontrá-lo na maqueta 3D da sala dos servidores.'),
        answer: '5513',
        hints: [
          T('Pregunta al inspector: el precinto está en su maqueta 3D.', 'Ask the inspector: the seal is on their 3D model.', 'Demandez à l’inspecteur : le scellé est sur sa maquette 3D.', 'Pergunta ao inspetor: o selo está na maqueta 3D.'),
          T('Cuatro cifras en la cinta policial de la parte de atrás. El 42 no es.', 'Four digits on the police tape at the back. 42 isn’t it.', 'Quatre chiffres sur le ruban de police, à l’arrière. Ce n’est pas 42.', 'Quatro dígitos na fita policial da parte de trás. O 42 não é.'),
        ],
        reveals: [],
      },
      {
        id: 'cm-c1',
        role: 'csi',
        kind: 'search',
        icon: '🔦',
        requires: ['cm-c0'],
        title: T('Cabina de seguridad y pasillo', 'Security booth and corridor', 'Cabine de sécurité et couloir', 'Cabine de segurança e corredor'),
        prompt: T('Solo quedan encendidas las luces de emergencia. Mueve la linterna con el dedo y toca cada prueba que encuentres. Hay tres.', 'Only the emergency lights are on. Move the torch with your finger and tap every piece of evidence you find. There are three.', 'Seules les lumières de secours sont allumées. Déplacez la lampe avec le doigt et touchez chaque indice trouvé. Il y en a trois.', 'Só as luzes de emergência estão acesas. Move a lanterna com o dedo e toca em cada prova que encontrares. São três.'),
        scene: {
          bg: ['#14202c', '#05080c'],
          props: ['spot'],
          items: [
            { id: 'postit', emoji: '🗒️', x: 30, y: 46, label: T('Pósit con una contraseña en el monitor', 'Sticky note with a password on the monitor', 'Post-it avec un mot de passe sur l’écran', 'Post-it com uma palavra-passe no monitor') },
            { id: 'coffee', emoji: '☕', x: 60, y: 76, label: T('Vaso de café con carmín, todavía tibio', 'Coffee cup with lipstick, still warm', 'Gobelet de café avec du rouge à lèvres, encore tiède', 'Copo de café com batom, ainda morno') },
            { id: 'cover', emoji: '🧯', x: 88, y: 58, label: T('Pulsador de extinción con la tapa levantada', 'Suppression button with its cover lifted', 'Bouton d’extinction au capot relevé', 'Botão de extinção com a tampa levantada') },
          ],
        },
        hints: [
          T('Revisa el monitor de la consola, la mesa y la pared del pasillo.', 'Check the console monitor, the desk and the corridor wall.', 'Examinez l’écran de la console, le bureau et le mur du couloir.', 'Revê o monitor da consola, a mesa e a parede do corredor.'),
          T('Una prueba a la izquierda, a media altura; otra abajo, en el centro; otra a la derecha, en la pared.', 'One on the left, halfway up; one at the bottom in the middle; one on the right, on the wall.', 'Un indice à gauche, à mi-hauteur ; un en bas, au centre ; un à droite, sur le mur.', 'Uma prova à esquerda, a meia altura; outra em baixo, ao centro; outra à direita, na parede.'),
        ],
        reveals: ['c-postit', 'c-coffee', 'c-cover'],
      },
      {
        id: 'cm-c2',
        role: 'csi',
        kind: 'prints',
        icon: '🫆',
        requires: ['cm-c0'],
        title: T('La tapa del pulsador', 'The button cover', 'Le capot du bouton', 'A tampa do botão'),
        prompt: T('La tapa de plástico del pulsador de extinción conserva una huella. ¿De quién es?', 'The plastic cover of the suppression button holds a print. Whose is it?', 'Le capot en plastique du bouton d’extinction garde une empreinte. À qui est-elle ?', 'A tampa de plástico do botão de extinção conserva uma impressão. De quem é?'),
        latent: { pattern: 'tented', seed: 39401, latent: true },
        options: [
          { id: 'p-hugo', label: n.hugo, spec: { pattern: 'whorl', seed: 38301 } },
          { id: 'p-nerea', label: n.nerea, spec: { pattern: 'tented', seed: 39402 } },
          { id: 'p-pau', label: n.pau, spec: { pattern: 'loop', seed: 40501 } },
          { id: 'p-marina', label: n.marina, spec: { pattern: 'double', seed: 41601 } },
          { id: 'p-oscar', label: n.oscar, spec: { pattern: 'arch', seed: 42701 } },
        ],
        answer: 'p-nerea',
        hints: [
          T('Compara el dibujo general: arco, arco en tienda, lazo, espiral o doble lazo.', 'Compare the overall pattern: arch, tented arch, loop, whorl or double loop.', 'Comparez le dessin général : arc, arc en tente, boucle, spirale ou double boucle.', 'Compara o desenho geral: arco, arco em tenda, presilha, espiral ou dupla presilha.'),
          T('La huella de la tapa es un arco en tienda: sube en punta por el centro.', 'The print on the cover is a tented arch: it rises to a point in the middle.', 'L’empreinte du capot est un arc en tente : elle monte en pointe au centre.', 'A impressão da tampa é um arco em tenda: sobe em bico ao centro.'),
        ],
        reveals: ['c-print'],
      },
      photoTask(lang, { id: 'cm-c3', room, requires: ['cm-c1'], reveals: [] }),
      // ---------------- ANALISTA ----------------
      {
        id: 'cm-a0',
        role: 'analyst',
        kind: 'frames',
        icon: '🎞️',
        title: T('Cámara del pasillo de seguridad', 'Security corridor camera', 'Caméra du couloir de sécurité', 'Câmara do corredor de segurança'),
        prompt: T('Avanza fotograma a fotograma. El marco de la puerta de la cabina tiene marcas de altura.', 'Step through frame by frame. The booth door frame has height marks.', 'Avancez image par image. L’encadrement de la porte de la cabine porte des marques de hauteur.', 'Avança fotograma a fotograma. O aro da porta da cabine tem marcas de altura.'),
        cam: T('CAM 05 · PASILLO · CABINA DE SEGURIDAD', 'CAM 05 · CORRIDOR · SECURITY BOOTH', 'CAM 05 · COULOIR · CABINE DE SÉCURITÉ', 'CAM 05 · CORREDOR · CABINE DE SEGURANÇA'),
        marks: true,
        frames: [
          { t: '00:00:40' },
          { t: '00:01:00' },
          { t: '00:01:20', fig: { x: 8, h: 168 } },
          { t: '00:01:40', fig: { x: 26, h: 168 } },
          { t: '00:02:00', fig: { x: 44, h: 168 } },
          { t: '00:02:20', fig: { x: 62, h: 168 } },
          { t: '00:02:40', fig: { x: 80, h: 168 } },
          { t: '00:03:00', fig: { x: 96, h: 168 }, door: true },
          { t: '00:03:20', door: true },
          { t: '00:03:40' },
        ],
        question: T('¿Cuánto mide la persona que entra en la cabina?', 'How tall is the person who goes into the booth?', 'Combien mesure la personne qui entre dans la cabine ?', 'Quanto mede a pessoa que entra na cabine?'),
        options: [
          { id: 'h0', label: `${h(150)} – ${h(160)} m` },
          { id: 'h1', label: `${h(160)} – ${h(170)} m` },
          { id: 'h2', label: `${h(170)} – ${h(180)} m` },
          { id: 'h3', label: `${h(180)} – ${h(190)} m` },
        ],
        answer: 'h1',
        hints: [
          T('Para en el fotograma en que la figura está junto a la puerta y compárala con las marcas.', 'Stop on the frame where the figure stands by the door and compare it with the marks.', 'Arrêtez-vous sur l’image où la silhouette est près de la porte et comparez-la aux marques.', 'Para no fotograma em que a figura está junto à porta e compara-a com as marcas.'),
          T('Entre 1,60 y 1,70. Ojo: más de una persona mide eso.', 'Between 1.60 and 1.70. Careful: more than one person is that tall.', 'Entre 1,60 et 1,70. Attention : plusieurs personnes ont cette taille.', 'Entre 1,60 e 1,70. Atenção: mais de uma pessoa tem essa altura.'),
        ],
        reveals: ['c-figure'],
      },
      {
        id: 'cm-a1',
        role: 'analyst',
        kind: 'read',
        icon: '🖥️',
        title: T('Registro de la consola de seguridad', 'Security console log', 'Journal de la console de sécurité', 'Registo da consola de segurança'),
        reveals: ['c-marina-left', 'c-sofia-in', 'c-lock', 'c-trigger'],
        doc: {
          style: 'terminal',
          title: T('CONSOLA DE SEGURIDAD · ACCESOS Y EVENTOS', 'SECURITY CONSOLE · ACCESS AND EVENTS', 'CONSOLE DE SÉCURITÉ · ACCÈS ET ÉVÉNEMENTS', 'CONSOLA DE SEGURANÇA · ACESSOS E EVENTOS'),
          blocks: [
            {
              t: 'log',
              rows: [
                { time: '23:20', text: T('Torniquete principal · salida · M. SOLER', 'Main turnstile · exit · M. SOLER', 'Tourniquet principal · sortie · M. SOLER', 'Catraca principal · saída · M. SOLER') },
                { time: '23:58', text: T('Sala de servidores · entrada · S. ARRIETA', 'Server room · entry · S. ARRIETA', 'Salle des serveurs · entrée · S. ARRIETA', 'Sala dos servidores · entrada · S. ARRIETA') },
                { time: '00:05', text: T('Sala de servidores · BLOQUEO MANUAL DE PUERTAS · usuario admin-seg-02', 'Server room · MANUAL DOOR LOCK · user admin-seg-02', 'Salle des serveurs · VERROUILLAGE MANUEL DES PORTES · utilisateur admin-seg-02', 'Sala dos servidores · BLOQUEIO MANUAL DE PORTAS · utilizador admin-seg-02') },
                { time: '00:06', text: T('Pasillo · pulsador manual de extinción P-3', 'Corridor · manual suppression button P-3', 'Couloir · bouton d’extinction manuel P-3', 'Corredor · botão manual de extinção P-3') },
                { time: '00:06', text: T('Sala de servidores · descarga de gas · bloqueo de puertas MANTENIDO', 'Server room · gas discharge · door lock MAINTAINED', 'Salle des serveurs · décharge de gaz · verrouillage MAINTENU', 'Sala dos servidores · descarga de gás · bloqueio de portas MANTIDO') },
                { time: '00:40', text: T('Sala de servidores · apertura de emergencia · P. RIBAS', 'Server room · emergency release · P. RIBAS', 'Salle des serveurs · ouverture d’urgence · P. RIBAS', 'Sala dos servidores · abertura de emergência · P. RIBAS') },
              ],
            },
          ],
        },
      },
      {
        id: 'cm-a2',
        role: 'analyst',
        kind: 'code',
        icon: '📱',
        title: T('Móvil de Sofía', 'Sofía’s phone', 'Téléphone de Sofía', 'Telemóvel da Sofía'),
        lock: T('MÓVIL DE SOFÍA · PIN', 'SOFÍA’S PHONE · PIN', 'TÉLÉPHONE DE SOFÍA · PIN', 'TELEMÓVEL DA SOFÍA · PIN'),
        prompt: T('PIN de 4 cifras: el día y el mes de algo que Sofía creó.', '4-digit PIN: the day and month of something Sofía created.', 'Code à 4 chiffres : jour et mois de quelque chose que Sofía a créé.', 'PIN de 4 dígitos: dia e mês de algo que a Sofía criou.'),
        answer: '0903',
        hints: [
          T('El archivista tiene los papeles de la empresa.', 'The archivist has the company papers.', 'L’archiviste a les documents de l’entreprise.', 'O arquivista tem os papéis da empresa.'),
          T('La fundación de Nimbus: día y mes, con dos cifras cada uno.', 'Nimbus’s founding: day and month, two digits each.', 'La fondation de Nimbus : jour et mois, deux chiffres chacun.', 'A fundação da Nimbus: dia e mês, com dois dígitos cada.'),
        ],
        reveals: [],
      },
      {
        id: 'cm-a3',
        role: 'analyst',
        kind: 'read',
        icon: '💬',
        requires: ['cm-a2'],
        title: T('Mensajes de Sofía', 'Sofía’s messages', 'Messages de Sofía', 'Mensagens da Sofía'),
        reveals: ['c-pau-msg', 'c-hugo-msg', 'c-metrics', 'c-marina-msg'],
        doc: {
          style: 'phone',
          title: T('Mensajes · miércoles', 'Messages · Wednesday', 'Messages · mercredi', 'Mensagens · quarta-feira'),
          blocks: [
            {
              t: 'chat',
              msgs: [
                { from: n.sofia, out: true, time: '19:15', text: sms.pau },
                { from: n.sofia, out: true, time: '20:30', text: sms.hugo },
                { from: n.sofia, out: true, time: '21:50', text: sms.nerea },
                { from: n.nerea, time: '22:05', text: sms.nereaIn },
                { from: n.marina, time: '22:40', text: sms.marina },
              ],
            },
          ],
        },
      },
      recoverTask(lang, {
        id: 'cm-a4',
        title: T('Mensajes borrados de Sofía', 'Sofía’s deleted messages', 'Messages effacés de Sofía', 'Mensagens apagadas da Sofía'),
        prompt: T(
          'En la tabla de mensajes del móvil de Sofía falta algo: la numeración salta. Busca en el diario de la base de datos los registros que llenan el hueco y averigua a qué hora le escribieron.',
          'Something is missing from the messages table on Sofía’s phone: the numbering jumps. Look in the database journal for the records that fill the gap and find out when the message was sent.',
          'Il manque quelque chose dans la table des messages du téléphone de Sofía : la numérotation saute. Cherchez dans le journal de la base de données les enregistrements qui comblent le trou et trouvez à quelle heure on lui a écrit.',
          'Falta algo na tabela de mensagens do telemóvel da Sofía: a numeração salta. Procura no diário da base de dados os registos que preenchem o buraco e descobre a que horas lhe escreveram.',
        ),
        date: day,
        zone: T('Europa/Madrid (UTC+1)', 'Europe/Madrid (UTC+1)', 'Europe/Madrid (UTC+1)', 'Europa/Madrid (UTC+1)'),
        base: 60,
        rows,
        carved,
        key: 4415,
        calc: 'auto',
        requires: ['cm-a3'],
        reveals: ['c-lure'],
      }),
      antennaTask(lang, {
        id: 'cm-a5',
        antenna,
        labels: antLabels,
        requires: ['cm-a1'],
        reveals: ['c-antenna'],
      }),
      // ---------------- ARCHIVISTA ----------------
      {
        id: 'cm-r0',
        role: 'archivist',
        kind: 'read',
        icon: '🗂️',
        title: T('Fichas del personal', 'Staff files', 'Fiches du personnel', 'Fichas do pessoal'),
        reveals: ['c-heights', 'c-console-user'],
        doc: {
          style: 'file',
          title: T('NIMBUS · RECURSOS HUMANOS', 'NIMBUS · HUMAN RESOURCES', 'NIMBUS · RESSOURCES HUMAINES', 'NIMBUS · RECURSOS HUMANOS'),
          blocks: [
            {
              t: 'table',
              head: [T('Nombre', 'Name', 'Nom', 'Nome'), T('Estatura', 'Height', 'Taille', 'Altura'), T('Usuario de consola', 'Console user', 'Utilisateur console', 'Utilizador da consola')],
              rows: [
                [n.hugo, `${h(182)} m`, '—'],
                [n.nerea, `${h(168)} m`, '—'],
                [n.pau, `${h(175)} m`, '—'],
                [n.marina, `${h(162)} m`, '—'],
                [n.oscar, `${h(190)} m`, 'admin-seg-02'],
              ],
            },
            { t: 'tip', text: T('Las estaturas solo las ves tú: el analista las necesitará.', 'Only you can see the heights: the analyst will need them.', 'Vous seul voyez les tailles : l’analyste en aura besoin.', 'Só tu vês as alturas: o analista vai precisar delas.') },
          ],
        },
      },
      {
        id: 'cm-r1',
        role: 'archivist',
        kind: 'match',
        icon: '🎙️',
        title: T('Las voces de ARIA', 'ARIA’s voices', 'Les voix d’ARIA', 'As vozes da ARIA'),
        prompt: T('ARIA guarda tres grabaciones de esa noche. Empareja cada voz con la persona, usando los perfiles de voz del registro de ARIA.', 'ARIA kept three recordings from that night. Match each voice to a person using the voice profiles in ARIA’s register.', 'ARIA a gardé trois enregistrements de cette nuit-là. Associez chaque voix à une personne grâce aux profils vocaux du registre d’ARIA.', 'A ARIA guardou três gravações dessa noite. Emparelha cada voz com a pessoa, usando os perfis de voz do registo da ARIA.'),
        doc: {
          style: 'terminal',
          title: T('ARIA · GRABACIONES Y PERFILES DE VOZ', 'ARIA · RECORDINGS AND VOICE PROFILES', 'ARIA · ENREGISTREMENTS ET PROFILS VOCAUX', 'ARIA · GRAVAÇÕES E PERFIS DE VOZ'),
          blocks: [
            {
              t: 'log',
              rows: [
                { time: '23:41', text: T('Voz A (sala de reuniones 2): «Te paso la pantalla, que se os corta…» · masculina, 110 Hz, acento andaluz', 'Voice A (meeting room 2): “I’ll share my screen, you’re breaking up…” · male, 110 Hz, Andalusian accent', 'Voix A (salle de réunion 2) : « Je partage mon écran, ça coupe… » · masculine, 110 Hz, accent andalou', 'Voz A (sala de reuniões 2): «Partilho o ecrã, que está a cortar…» · masculina, 110 Hz, sotaque andaluz') },
                { time: '00:04', text: T('Voz B (pasillo del sótano): «ARIA, apaga las cámaras del pasillo». ARIA: «No tienes permisos para eso». · femenina, 205 Hz, acento vasco', 'Voice B (basement corridor): “ARIA, switch off the corridor cameras.” ARIA: “You don’t have permission for that.” · female, 205 Hz, Basque accent', 'Voix B (couloir du sous-sol) : « ARIA, éteins les caméras du couloir. » ARIA : « Tu n’as pas les droits pour ça. » · féminine, 205 Hz, accent basque', 'Voz B (corredor da cave): «ARIA, desliga as câmaras do corredor.» ARIA: «Não tens permissões para isso.» · feminina, 205 Hz, sotaque basco') },
                { time: '00:41', text: T('Voz C (sala de servidores): «¡ARIA, llama al 112!» · masculina, 125 Hz, acento catalán', 'Voice C (server room): “ARIA, call 112!” · male, 125 Hz, Catalan accent', 'Voix C (salle des serveurs) : « ARIA, appelle le 112 ! » · masculine, 125 Hz, accent catalan', 'Voz C (sala dos servidores): «ARIA, liga para o 112!» · masculina, 125 Hz, sotaque catalão') },
              ],
            },
            {
              t: 'table',
              head: [T('Perfil', 'Profile', 'Profil', 'Perfil'), T('Voz', 'Voice', 'Voix', 'Voz'), T('Tono', 'Pitch', 'Hauteur', 'Tom'), T('Acento', 'Accent', 'Accent', 'Sotaque')],
              rows: [
                [n.hugo, T('masculina', 'male', 'masculine', 'masculina'), '110 Hz', T('andaluz', 'Andalusian', 'andalou', 'andaluz')],
                [n.nerea, T('femenina', 'female', 'féminine', 'feminina'), '205 Hz', T('vasco', 'Basque', 'basque', 'basco')],
                [n.pau, T('masculina', 'male', 'masculine', 'masculina'), '125 Hz', T('catalán', 'Catalan', 'catalan', 'catalão')],
                [n.marina, T('femenina', 'female', 'féminine', 'feminina'), '190 Hz', T('catalán', 'Catalan', 'catalan', 'catalão')],
                [n.oscar, T('masculina', 'male', 'masculine', 'masculina'), '95 Hz', T('gallego', 'Galician', 'galicien', 'galego')],
              ],
            },
          ],
        },
        rows: [
          { id: 'va', label: T('Voz A · 23:41', 'Voice A · 23:41', 'Voix A · 23 h 41', 'Voz A · 23h41') },
          { id: 'vb', label: T('Voz B · 00:04', 'Voice B · 00:04', 'Voix B · 0 h 04', 'Voz B · 00h04') },
          { id: 'vc', label: T('Voz C · 00:41', 'Voice C · 00:41', 'Voix C · 0 h 41', 'Voz C · 00h41') },
        ],
        options: [
          { id: 'hugo', label: n.hugo },
          { id: 'nerea', label: n.nerea },
          { id: 'pau', label: n.pau },
          { id: 'marina', label: n.marina },
          { id: 'oscar', label: n.oscar },
        ],
        answer: { va: 'hugo', vb: 'nerea', vc: 'pau' },
        hints: [
          T('Compara tres cosas: si es voz masculina o femenina, el tono en Hz y el acento.', 'Compare three things: male or female voice, pitch in Hz and accent.', 'Comparez trois choses : voix masculine ou féminine, hauteur en Hz et accent.', 'Compara três coisas: voz masculina ou feminina, tom em Hz e sotaque.'),
          T('La voz B es femenina, de 205 Hz y con acento vasco: solo hay un perfil así.', 'Voice B is female, 205 Hz, with a Basque accent: only one profile matches.', 'La voix B est féminine, 205 Hz, accent basque : un seul profil correspond.', 'A voz B é feminina, 205 Hz e com sotaque basco: só há um perfil assim.'),
        ],
        reveals: ['c-voice'],
      },
      {
        id: 'cm-r2',
        role: 'archivist',
        kind: 'read',
        icon: '📑',
        title: T('Papeles del consejo', 'Board papers', 'Documents du conseil', 'Papéis do conselho'),
        reveals: ['c-audit', 'c-pin'],
        doc: {
          style: 'letter',
          title: T('NIMBUS · CONSEJO DE ADMINISTRACIÓN', 'NIMBUS · BOARD OF DIRECTORS', 'NIMBUS · CONSEIL D’ADMINISTRATION', 'NIMBUS · CONSELHO DE ADMINISTRAÇÃO'),
          blocks: [
            { t: 'h', text: T('Auditoría interna (confidencial)', 'Internal audit (confidential)', 'Audit interne (confidentiel)', 'Auditoria interna (confidencial)') },
            { t: 'p', text: T('Encargada por Sofía Arrieta. Conclusión: el 48 % de los usuarios activos declarados son bots. Las cifras oficiales las firma la directora financiera, Nerea Galdós.', 'Commissioned by Sofía Arrieta. Conclusion: 48% of the declared active users are bots. The official figures are signed by the CFO, Nerea Galdós.', 'Commandé par Sofía Arrieta. Conclusion : 48 % des utilisateurs actifs déclarés sont des bots. Les chiffres officiels sont signés par la directrice financière, Nerea Galdós.', 'Encomendada pela Sofía Arrieta. Conclusão: 48 % dos utilizadores ativos declarados são bots. Os números oficiais são assinados pela diretora financeira, Nerea Galdós.') },
            { t: 'h', text: T('Datos de la empresa', 'Company details', 'Informations sur l’entreprise', 'Dados da empresa') },
            { t: 'kv', rows: [[T('Fundación de Nimbus', 'Nimbus founded', 'Fondation de Nimbus', 'Fundação da Nimbus'), T('9 de marzo de 2016', '9 March 2016', '9 mars 2016', '9 de março de 2016')]] },
            { t: 'note', text: T('Nota de la asistente de Sofía (solo para ti): «Su PIN es el día y el mes de la fundación».', 'Note from Sofía’s assistant (for your eyes only): “Her PIN is the day and month of the founding.”', 'Note de l’assistante de Sofía (pour vous seul) : « Son code, c’est le jour et le mois de la fondation. »', 'Nota da assistente da Sofía (só para ti): «O PIN dela é o dia e o mês da fundação.»') },
          ],
        },
      },
      // ---------------- INTERROGADOR ----------------
      {
        id: 'cm-n0',
        role: 'interrogator',
        kind: 'interview',
        icon: '🗣️',
        suspectId: 's3',
        title: T(`Entrevista: ${n.pau}`, `Interview: ${n.pau}`, `Entretien : ${n.pau}`, `Entrevista: ${n.pau}`),
        intro: T('Fue él quien la encontró. Todavía le tiemblan las manos y no para de mirar el móvil.', 'He was the one who found her. His hands are still shaking and he keeps checking his phone.', 'C’est lui qui l’a trouvée. Ses mains tremblent encore et il ne lâche pas son téléphone.', 'Foi ele que a encontrou. Ainda lhe tremem as mãos e não para de olhar para o telemóvel.'),
        start: 30,
        questions: [
          { id: 'q-where', key: true, delta: 10, text: T('¿Dónde estaba cuando saltó la alarma?', 'Where were you when the alarm went off?', 'Où étiez-vous quand l’alarme s’est déclenchée ?', 'Onde estava quando o alarme disparou?'), reply: T('«En casa, de guardia. Me saltó la alerta a las 00:06 y llegué a las 00:40. Estaba conectado por VPN todo el rato: mírenlo.»', '“At home, on call. The alert went off at 00:06 and I got here at 00:40. I was on the VPN the whole time: check it.”', '« Chez moi, d’astreinte. L’alerte s’est déclenchée à 0 h 06 et je suis arrivé à 0 h 40. J’étais connecté au VPN tout le temps : vérifiez. »', '«Em casa, de piquete. O alerta disparou às 00h06 e cheguei às 00h40. Estive ligado por VPN o tempo todo: vejam.»') },
          { id: 'q-doors', key: true, after: 'q-where', delta: 15, text: T('¿Las puertas se bloquean cuando salta el gas?', 'Do the doors lock when the gas goes off?', 'Les portes se verrouillent-elles quand le gaz se déclenche ?', 'As portas trancam-se quando o gás dispara?'), reply: T('«Al revés: se abren solas, para que nadie se quede dentro. Solo se pueden mantener cerradas desde la consola de la cabina de seguridad.»', '“The opposite: they open by themselves, so nobody gets trapped. They can only be kept shut from the security-booth console.”', '« Au contraire : elles s’ouvrent seules, pour que personne ne reste coincé. On ne peut les maintenir fermées que depuis la console de la cabine de sécurité. »', '«Pelo contrário: abrem-se sozinhas, para ninguém ficar lá dentro. Só se podem manter fechadas a partir da consola da cabine de segurança.»') },
          { id: 'q-console', key: true, after: 'q-doors', delta: 15, text: T('¿Quién puede usar esa consola?', 'Who can use that console?', 'Qui peut utiliser cette console ?', 'Quem pode usar essa consola?'), reply: T('«En teoría, solo Óscar, con su usuario admin-seg-02. Pero tiene la contraseña en un pósit pegado al monitor. Lo sabe media empresa.»', '“In theory, only Óscar, with his user admin-seg-02. But he keeps the password on a sticky note on the monitor. Half the company knows.”', '« En théorie, seulement Óscar, avec son utilisateur admin-seg-02. Mais il a le mot de passe sur un post-it collé à l’écran. La moitié de la boîte le sait. »', '«Em teoria, só o Óscar, com o utilizador admin-seg-02. Mas tem a palavra-passe num post-it colado ao monitor. Meia empresa sabe.»') },
          { id: 'q-leak', delta: 35, text: T('Sofía iba a despedirle por filtrar código.', 'Sofía was going to fire you for leaking code.', 'Sofía allait vous licencier pour avoir divulgué du code.', 'A Sofía ia despedi-lo por divulgar código.'), reply: T('«Era un repositorio de pruebas… ¡No mato a nadie por un despido!»', '“It was a test repository… I don’t kill people over a firing!”', '« C’était un dépôt de test… Je ne tue personne pour un licenciement ! »', '«Era um repositório de testes… Não mato ninguém por um despedimento!»') },
          { id: 'q-press', delta: 50, text: T('Usted conoce el sistema mejor que nadie. Confiese.', 'You know the system better than anyone. Confess.', 'Vous connaissez le système mieux que personne. Avouez.', 'O senhor conhece o sistema melhor do que ninguém. Confesse.'), reply: T('«¡Yo fui el que intentó salvarla!»', '“I’m the one who tried to save her!”', '« C’est moi qui ai essayé de la sauver ! »', '«Fui eu que tentei salvá-la!»') },
        ],
        lawyer: T('«No digo nada más sin un abogado.»', '“I’m not saying anything else without a lawyer.”', '« Je ne dis plus rien sans avocat. »', '«Não digo mais nada sem um advogado.»'),
        answer: ['q-where', 'q-doors', 'q-console'],
        hints: [
          T('Está muy afectado: pregúntale por el sistema, no le acuses.', 'He’s very shaken: ask about the system, don’t accuse him.', 'Il est très secoué : interrogez-le sur le système, ne l’accusez pas.', 'Está muito afetado: pergunta-lhe pelo sistema, não o acuses.'),
          T('Dónde estaba, cómo funcionan las puertas y quién puede usar la consola. En ese orden.', 'Where he was, how the doors work and who can use the console. In that order.', 'Où il était, comment fonctionnent les portes et qui peut utiliser la console. Dans cet ordre.', 'Onde estava, como funcionam as portas e quem pode usar a consola. Por essa ordem.'),
        ],
        reveals: ['c-pau-home', 'c-doors', 'c-password'],
      },
      {
        id: 'cm-n1',
        role: 'interrogator',
        kind: 'confront',
        icon: '🎙️',
        requires: ['cm-c1'],
        suspectId: 's5',
        title: T(`Careo: ${n.oscar}`, `Confront: ${n.oscar}`, `Confrontation : ${n.oscar}`, `Acareação: ${n.oscar}`),
        statement: T('«Nadie más conoce mi contraseña de la consola. Y a esa hora yo estaba de ronda.»', '“Nobody else knows my console password. And at that time I was on patrol.”', '« Personne d’autre ne connaît mon mot de passe de la console. Et à cette heure-là, j’étais en ronde. »', '«Mais ninguém sabe a minha palavra-passe da consola. E a essa hora eu estava de ronda.»'),
        answer: 'c-postit',
        reply: T('«…Vale, el pósit. Todo el mundo lo ha visto. Pero de 23:55 a 00:15 estuve fichando en los puntos de ronda de la planta 5: está en el registro.»', '“…Fine, the sticky note. Everyone’s seen it. But from 23:55 to 00:15 I was scanning the patrol checkpoints on the 5th floor: it’s in the log.”', '« …D’accord, le post-it. Tout le monde l’a vu. Mais de 23 h 55 à 0 h 15 je pointais aux bornes de ronde du 5e étage : c’est dans le registre. »', '«…Pronto, o post-it. Toda a gente o viu. Mas das 23h55 às 00h15 estive a picar nos pontos de ronda do 5.º andar: está no registo.»'),
        hints: [
          T('¿Seguro que nadie más podía conocer su contraseña?', 'Sure nobody else could know his password?', 'Sûr que personne d’autre ne pouvait connaître son mot de passe ?', 'Tens a certeza de que mais ninguém podia saber a palavra-passe?'),
          T('Usa el pósit del monitor que encontró el criminalista.', 'Use the sticky note on the monitor the CSI found.', 'Servez-vous du post-it sur l’écran trouvé par la police scientifique.', 'Usa o post-it do monitor que o perito criminal encontrou.'),
        ],
        reveals: ['c-oscar-alibi'],
      },
      {
        id: 'cm-n2',
        role: 'interrogator',
        kind: 'confront',
        icon: '🎙️',
        requires: ['cm-r1'],
        suspectId: 's2',
        title: T(`Careo: ${n.nerea}`, `Confront: ${n.nerea}`, `Confrontation : ${n.nerea}`, `Acareação: ${n.nerea}`),
        statement: T('«Esta noche no me he movido de mi despacho, en la planta 4. Ni bajé al sótano.»', '“Tonight I didn’t leave my office on the 4th floor. I never went down to the basement.”', '« Cette nuit, je n’ai pas bougé de mon bureau, au 4e étage. Je ne suis pas descendue au sous-sol. »', '«Esta noite não saí do meu gabinete, no 4.º andar. Nem desci à cave.»'),
        answer: 'c-voice',
        reply: T('«…Bajé, sí. Quería hablar con Sofía, pero la puerta ya estaba cerrada. Le pedí a ARIA que apagara las cámaras porque… no quería que nos grabaran discutiendo.»', '“…I went down, yes. I wanted to talk to Sofía, but the door was already shut. I asked ARIA to turn off the cameras because… I didn’t want us recorded arguing.”', '« …Je suis descendue, oui. Je voulais parler à Sofía, mais la porte était déjà fermée. J’ai demandé à ARIA d’éteindre les caméras parce que… je ne voulais pas qu’on nous filme en train de nous disputer. »', '«…Desci, sim. Queria falar com a Sofía, mas a porta já estava fechada. Pedi à ARIA para desligar as câmaras porque… não queria que nos gravassem a discutir.»'),
        hints: [
          T('¿ARIA oyó a alguien en el pasillo del sótano?', 'Did ARIA hear anyone in the basement corridor?', 'ARIA a-t-elle entendu quelqu’un dans le couloir du sous-sol ?', 'A ARIA ouviu alguém no corredor da cave?'),
          T('Usa la voz de las 00:04.', 'Use the 00:04 voice.', 'Servez-vous de la voix de 0 h 04.', 'Usa a voz das 00h04.'),
        ],
        reveals: ['c-nerea-lied'],
      },
      {
        id: 'cm-n3',
        role: 'interrogator',
        kind: 'confront',
        icon: '🎙️',
        requires: ['cm-a3'],
        suspectId: 's1',
        title: T(`Careo: ${n.hugo}`, `Confront: ${n.hugo}`, `Confrontation : ${n.hugo}`, `Acareação: ${n.hugo}`),
        statement: T('«Sofía y yo estábamos de acuerdo en todo. Somos cofundadores, como hermanos.»', '“Sofía and I agreed on everything. We’re co-founders, like siblings.”', '« Sofía et moi étions d’accord sur tout. Nous sommes cofondateurs, comme frère et sœur. »', '«Eu e a Sofía estávamos de acordo em tudo. Somos cofundadores, como irmãos.»'),
        answer: 'c-hugo-msg',
        reply: T('«Me iba a apartar, sí. Pero de 23:30 a 00:30 estuve en una videollamada con el equipo de San Francisco. Está grabada.»', '“She was pushing me out, yes. But from 23:30 to 00:30 I was on a video call with the San Francisco team. It’s recorded.”', '« Elle allait m’écarter, oui. Mais de 23 h 30 à 0 h 30 j’étais en visio avec l’équipe de San Francisco. C’est enregistré. »', '«Ia afastar-me, sim. Mas das 23h30 às 00h30 estive numa videochamada com a equipa de São Francisco. Está gravada.»'),
        hints: [
          T('¿Qué le escribió Sofía a Hugo esa tarde?', 'What did Sofía write to Hugo that evening?', 'Qu’est-ce que Sofía a écrit à Hugo ce soir-là ?', 'O que é que a Sofía escreveu ao Hugo nessa tarde?'),
          T('Usa el mensaje de las 20:30.', 'Use the 20:30 message.', 'Servez-vous du message de 20 h 30.', 'Usa a mensagem das 20h30.'),
        ],
        reveals: ['c-hugo-alibi'],
      },
      {
        id: 'cm-n4',
        role: 'interrogator',
        kind: 'confront',
        icon: '🎙️',
        requires: ['cm-a3'],
        suspectId: 's4',
        title: T(`Careo: ${n.marina}`, `Confront: ${n.marina}`, `Confrontation : ${n.marina}`, `Acareação: ${n.marina}`),
        statement: T('«Yo apoyaba a Sofía y su salida a bolsa al cien por cien. Jamás discutimos.»', '“I backed Sofía and her IPO a hundred percent. We never argued.”', '« Je soutenais Sofía et son introduction en Bourse à cent pour cent. Nous ne nous sommes jamais disputées. »', '«Eu apoiava a Sofía e a entrada em bolsa a cem por cento. Nunca discutimos.»'),
        answer: 'c-marina-msg',
        reply: T('«La amenacé, sí: es el dinero de mi fondo. Pero salí del edificio a las 23:20. Miren el torniquete.»', '“I threatened her, yes: it’s my fund’s money. But I left the building at 23:20. Check the turnstile.”', '« Je l’ai menacée, oui : c’est l’argent de mon fonds. Mais j’ai quitté l’immeuble à 23 h 20. Vérifiez le tourniquet. »', '«Ameacei-a, sim: é o dinheiro do meu fundo. Mas saí do edifício às 23h20. Vejam a catraca.»'),
        hints: [
          T('¿Marina le escribió algo a Sofía esa noche?', 'Did Marina write anything to Sofía that night?', 'Marina a-t-elle écrit quelque chose à Sofía ce soir-là ?', 'A Marina escreveu alguma coisa à Sofía nessa noite?'),
          T('Usa el mensaje de las 22:40.', 'Use the 22:40 message.', 'Servez-vous du message de 22 h 40.', 'Usa a mensagem das 22h40.'),
        ],
        reveals: ['c-marina-alibi'],
      },
    ],
  };
}
