// Fase 85: caso exprés. Un caso de Novato generado en el que solo queda lo que se juega en diez minutos: una escena, tres
// sospechosos, algo que hacer para cada rol y el giro de la llamada. No añade nada al esqueleto: recorta el caso ya
// montado y junta lo que daban las tareas que se van, así que vale para los seis idiomas y los ocho escenarios.
import type { Case, Lang, RoleId, Task } from '../types.js';

/** Las que se quedan. El resto (cronología, móvil, prensa, balística, sangre…) no cabe en diez minutos. */
const KEEP = ['g-diorama', 'g-locker', 'g-scene', 'g-body', 'g-hand', 'g-lab', 'g-autopsy', 'g-tod', 'g-cctv', 'g-frames', 'g-records', 'g-safe', 'g-safedocs', 'g-notes'];

/** La primera frase de la científica la cambia `sealDoor` por la de la puerta. */
const BRIEFS: Record<Lang, Record<RoleId, string>> = {
  es: {
    inspector: 'Diriges, y hay poco tiempo. Abre la puerta precintada, ve atando las pistas del tablón a cada sospechoso y acusa en cuanto lo tengáis claro.',
    forensic: 'El cuerpo dice cómo murió la víctima. Mírale también los bolsillos: lo que lleva encima le hace falta a otra persona del equipo.',
    csi: 'Entra en cuanto se abra la puerta. Busca con la linterna: lo que hay en el suelo describe a quien lo hizo.',
    interrogator: 'Ya has visto a los tres. Lee tus notas en voz alta y, cuando salga algo de las cámaras, pónselo delante a quien haya mentido.',
    analyst: 'Las cámaras dicen quién estaba dónde. Encuentra a quien no tiene coartada.',
    archivist: 'Solo tú tienes las fichas: léelas en voz alta cuando te pregunten. Y la caja fuerte guarda los motivos.',
  },
  en: {
    inspector: 'You lead, and time is short. Open the sealed door, tie the clues on the board to each suspect and accuse as soon as you are sure.',
    forensic: 'The body tells you how the victim died. Check the pockets too: someone else on the team needs what is in there.',
    csi: 'Go in as soon as the door opens. Search with your torch: what is on the floor describes whoever did it.',
    interrogator: 'You have already met all three. Read your notes aloud and, when the cameras turn something up, put it in front of whoever lied.',
    analyst: 'The cameras say who was where. Find the one with no alibi.',
    archivist: 'Only you have the files: read them aloud when asked. And the safe holds the motives.',
  },
  fr: {
    inspector: 'Vous dirigez, et le temps presse. Ouvrez la porte sous scellés, reliez les indices du tableau à chaque suspect et accusez dès que c’est clair.',
    forensic: 'Le corps dit comment la victime est morte. Regardez aussi les poches : ce qu’elles contiennent servira à quelqu’un d’autre.',
    csi: 'Entrez dès que la porte s’ouvre. Fouillez à la lampe : ce qui traîne au sol décrit la personne qui a fait ça.',
    interrogator: 'Vous avez déjà vu les trois. Lisez vos notes à voix haute et, quand les caméras parlent, mettez l’image sous le nez de qui a menti.',
    analyst: 'Les caméras disent qui était où. Trouvez qui n’a pas d’alibi.',
    archivist: 'Vous seul avez les fiches : lisez-les à voix haute quand on vous les demande. Et le coffre garde les mobiles.',
  },
  pt: {
    inspector: 'Diriges, e há pouco tempo. Abre a porta selada, vai ligando as pistas do quadro a cada suspeito e acusa assim que estiver claro.',
    forensic: 'O corpo diz como morreu a vítima. Vê também os bolsos: o que lá está faz falta a outra pessoa da equipa.',
    csi: 'Entra assim que a porta se abrir. Procura com a lanterna: o que está no chão descreve quem o fez.',
    interrogator: 'Já viste os três. Lê as tuas notas em voz alta e, quando as câmaras mostrarem algo, põe-no à frente de quem mentiu.',
    analyst: 'As câmaras dizem quem estava onde. Encontra quem não tem álibi.',
    archivist: 'Só tu tens as fichas: lê-as em voz alta quando te perguntarem. E o cofre guarda os motivos.',
  },
  it: {
    inspector: 'Guidi tu, e il tempo è poco. Apri la porta sigillata, collega gli indizi della bacheca a ogni sospettato e accusa appena è chiaro.',
    forensic: 'Il corpo dice com’è morta la vittima. Guarda anche nelle tasche: quello che c’è serve a qualcun altro della squadra.',
    csi: 'Entra appena si apre la porta. Cerca con la torcia: quello che c’è a terra descrive chi è stato.',
    interrogator: 'Li hai già visti tutti e tre. Leggi i tuoi appunti ad alta voce e, quando le telecamere mostrano qualcosa, mettilo davanti a chi ha mentito.',
    analyst: 'Le telecamere dicono chi era dove. Trova chi non ha un alibi.',
    archivist: 'Solo tu hai le schede: leggile ad alta voce quando te le chiedono. E la cassaforte custodisce i moventi.',
  },
  de: {
    inspector: 'Du leitest, und die Zeit ist knapp. Öffne die versiegelte Tür, verbinde die Spuren auf der Tafel mit den Verdächtigen und klage an, sobald es klar ist.',
    forensic: 'Die Leiche verrät, wie das Opfer starb. Sieh auch in die Taschen: Was darin ist, braucht jemand anderes im Team.',
    csi: 'Geh hinein, sobald die Tür aufgeht. Such mit der Taschenlampe: Was am Boden liegt, beschreibt, wer es war.',
    interrogator: 'Du hast alle drei schon gesehen. Lies deine Notizen laut vor und halte dem, der lügt, die Kamerabilder unter die Nase.',
    analyst: 'Die Kameras zeigen, wer wo war. Finde heraus, wer kein Alibi hat.',
    archivist: 'Nur du hast die Akten: Lies sie laut vor, wenn man dich fragt. Und im Safe liegen die Motive.',
  },
};

/** Recorta un caso de Novato a uno exprés. */
export function expressCase(c: Case, lang: Lang): Case {
  const culprit = c.solution.suspectId;
  const talk = c.tasks.find((t) => t.kind === 'interview');
  // Con la mano, la sangre o la cámara como prueba, el cuerpo ya da también la hora: su informe sobra.
  const busy = c.tasks.some((t) => t.id === 'g-hand' || t.id === 'g-lab' || t.id === 'g-frames');
  const keep = c.tasks.filter((t) => t.id === talk?.id || t.id === `g-conf-${culprit}` || (KEEP.includes(t.id) && !(busy && (t.id === 'g-autopsy' || t.id === 'g-tod'))));
  const here = new Set(keep.map((t) => t.id));
  // Los motivos que contaba el móvil pasan a la caja fuerte: ahí están los de todos.
  const motives = c.tasks.filter((t) => !here.has(t.id)).flatMap((t) => t.reveals.filter((id) => id.startsWith('c-mot-')));
  const tasks = keep.map((t): Task => {
    const requires = t.requires?.filter((id) => here.has(id));
    const reveals = t.id === 'g-body' ? [...t.reveals, 'c-cause', ...(busy ? ['c-tod'] : [])] : t.reveals;
    const base = { ...t, reveals, requires: requires?.length ? requires : undefined };
    if (base.id !== 'g-safedocs' || base.kind !== 'read' || !motives.length) return base;
    return { ...base, reveals: [...reveals, ...motives], doc: { ...base.doc, blocks: [...base.doc.blocks, ...motives.map((id) => ({ t: 'p' as const, text: c.clues[id].text }))] } };
  });
  const told = new Set(tasks.flatMap((t) => t.reveals));
  const only = (ids: string[]) => ids.filter((id) => told.has(id));
  return {
    ...c,
    express: true,
    tasks,
    // Leído en un papel de la caja, el motivo ya no lleva la hora del mensaje.
    clues: Object.fromEntries(
      Object.entries(c.clues)
        .filter(([id]) => told.has(id))
        .map(([id, q]) => [id, motives.includes(id) ? { ...q, time: undefined } : q]),
    ),
    timelineTask: undefined,
    roleBriefs: BRIEFS[lang],
    ...(c.report
      ? {
          report: {
            key: only(c.report.key),
            clears: Object.fromEntries(Object.entries(c.report.clears).map(([k, v]) => [k, only(v)])),
            decoys: Object.fromEntries(Object.entries(c.report.decoys ?? {}).filter(([id]) => told.has(id))),
          },
        }
      : {}),
  };
}
