// Generado por tools/calls/build.py: no editar a mano. Ruidos de Freesound con licencia CC0 (créditos en tools/calls/calls.json).
import type { CallPlace } from '../game/call';
import type { Lang } from '../game/types';

export const CALL_RING = "/calls/ring.28636ae3.mp3";
export const CALL_BACK: Record<CallPlace, string> = {
  "station": "/calls/station.191649f3.mp3",
  "halt": "/calls/halt.bef6bd3c.mp3",
  "dock": "/calls/dock.d2717bb3.mp3",
  "promenade": "/calls/promenade.d1d12fbd.mp3",
  "ferry": "/calls/ferry.82ba412b.mp3",
  "square": "/calls/square.b22a3e2e.mp3",
  "chapel": "/calls/chapel.2f1b40d3.mp3",
  "bar": "/calls/bar.085a4daf.mp3",
  "fair": "/calls/fair.fd769144.mp3",
  "works": "/calls/works.93259864.mp3",
  "crossing": "/calls/crossing.3c0f2b96.mp3",
  "lighthouse": "/calls/lighthouse.76c737fe.mp3"
};
/** Las tres voces de cada idioma, con lo que dicen. */
export const CALL_VOICE: Record<Lang, { file: string; seconds: number; text: string }[]> = {
  "es": [
    {
      "file": "/calls/es-1.a56ad712.mp3",
      "seconds": 21.91,
      "text": "No diga mi nombre en voz alta. Escuche, porque no voy a repetirlo. … Están mirando a quien no es. Yo sé de dónde viene esa sospecha, y no tiene nada que ver con la muerte. … Si quieren saber más, tendrán que venir a buscarme. … Tengo que colgar."
    },
    {
      "file": "/calls/es-2.4439540f.mp3",
      "seconds": 18.32,
      "text": "¿Es la policía? … No, no voy a decirle quién soy. Hay una persona en su lista que no ha hecho nada, y yo puedo explicarlo. … Pero no por teléfono. … Espere. … Viene alguien. Lo siento."
    },
    {
      "file": "/calls/es-3.ab2e1482.mp3",
      "seconds": 18.37,
      "text": "Llevo horas dándole vueltas. … Sé algo de una de las personas que investigan. Lo que esconde no es lo que ustedes creen. … Aquí no puedo hablar, me conoce todo el mundo. … Búsquenme antes de que me arrepienta."
    }
  ],
  "en": [
    {
      "file": "/calls/en-1.dd427b62.mp3",
      "seconds": 19.06,
      "text": "Don’t say my name out loud. Listen, because I won’t repeat it. … You’re looking at the wrong person. I know where that suspicion comes from, and it has nothing to do with the death. … If you want to know more, you’ll have to come and find me. … I have to hang up."
    },
    {
      "file": "/calls/en-2.3075c8ba.mp3",
      "seconds": 18.08,
      "text": "Is this the police? … No, I won’t tell you who I am. Someone on your list has done nothing, and I can explain it. … But not over the phone. … Wait. … Someone’s coming. I’m sorry."
    },
    {
      "file": "/calls/en-3.26514e66.mp3",
      "seconds": 19.38,
      "text": "I’ve been turning it over for hours. … I know something about one of the people you’re investigating. What they’re hiding isn’t what you think. … I can’t talk here, everybody knows me. … Find me before I change my mind."
    }
  ],
  "it": [
    {
      "file": "/calls/it-1.e82ab2f9.mp3",
      "seconds": 21.02,
      "text": "Non dica il mio nome ad alta voce. Ascolti, perché non lo ripeterò. … State guardando la persona sbagliata. Io so da dove viene quel sospetto, e con la morte non c’entra niente. … Se volete saperne di più, dovrete venire a cercarmi. … Devo riattaccare."
    },
    {
      "file": "/calls/it-2.6fa5b7fc.mp3",
      "seconds": 18.55,
      "text": "È la polizia? … No, non le dirò chi sono. C’è una persona nella vostra lista che non ha fatto niente, e io posso spiegarlo. … Ma non al telefono. … Aspetti. … Arriva qualcuno. Mi dispiace."
    },
    {
      "file": "/calls/it-3.24feeaa5.mp3",
      "seconds": 17.03,
      "text": "Ci penso da ore. … So qualcosa di una delle persone su cui indagate. Quello che nasconde non è quello che credete. … Qui non posso parlare, mi conoscono tutti. … Trovatemi prima che cambi idea."
    }
  ],
  "de": [
    {
      "file": "/calls/de-1.765a6658.mp3",
      "seconds": 20.51,
      "text": "Sagen Sie meinen Namen nicht laut. Hören Sie zu, denn ich wiederhole es nicht. … Sie haben die falsche Person im Blick. Ich weiß, woher dieser Verdacht kommt, und er hat nichts mit dem Tod zu tun. … Wenn Sie mehr wissen wollen, müssen Sie mich finden. … Ich muss auflegen."
    },
    {
      "file": "/calls/de-2.8dd53109.mp3",
      "seconds": 19.68,
      "text": "Ist dort die Polizei? … Nein, ich sage Ihnen nicht, wer ich bin. Jemand auf Ihrer Liste hat nichts getan, und ich kann es erklären. … Aber nicht am Telefon. … Warten Sie. … Da kommt jemand. Es tut mir leid."
    },
    {
      "file": "/calls/de-3.183f028f.mp3",
      "seconds": 21.89,
      "text": "Ich denke seit Stunden darüber nach. … Ich weiß etwas über eine der Personen, gegen die Sie ermitteln. Was sie verbirgt, ist nicht das, was Sie glauben. … Hier kann ich nicht reden, mich kennt jeder. … Finden Sie mich, bevor ich es mir anders überlege."
    }
  ],
  "fr": [
    {
      "file": "/calls/fr-1.2547da77.mp3",
      "seconds": 22.3,
      "text": "Ne dites pas mon nom à voix haute. Écoutez, parce que je ne le répéterai pas. … Vous regardez la mauvaise personne. Je sais d’où vient ce soupçon, et il n’a rien à voir avec la mort. … Si vous voulez en savoir plus, il faudra venir me chercher. … Je dois raccrocher."
    },
    {
      "file": "/calls/fr-2.01994e8d.mp3",
      "seconds": 18.63,
      "text": "C’est la police ? … Non, je ne vous dirai pas qui je suis. Quelqu’un sur votre liste n’a rien fait, et je peux l’expliquer. … Mais pas au téléphone. … Attendez. … Quelqu’un arrive. Je suis désolé."
    },
    {
      "file": "/calls/fr-3.c1352a4f.mp3",
      "seconds": 16.87,
      "text": "J’y pense depuis des heures. … Je sais quelque chose sur l’une des personnes que vous suivez. Ce qu’elle cache n’est pas ce que vous croyez. … Je ne peux pas parler ici, tout le monde me connaît. … Trouvez-moi avant que je change d’avis."
    }
  ],
  "pt": [
    {
      "file": "/calls/pt-1.f1f2ec6e.mp3",
      "seconds": 20.54,
      "text": "Não diga o meu nome em voz alta. Ouça, porque não vou repetir. … Estão a olhar para a pessoa errada. Eu sei de onde vem essa suspeita, e não tem nada a ver com a morte. … Se quiserem saber mais, terão de vir buscar-me. … Tenho de desligar."
    },
    {
      "file": "/calls/pt-2.b3f1ce1f.mp3",
      "seconds": 17.48,
      "text": "É da polícia? … Não, não vou dizer quem sou. Há uma pessoa na vossa lista que não fez nada, e eu posso explicar. … Mas não por telefone. … Espere. … Vem aí alguém. Desculpe."
    },
    {
      "file": "/calls/pt-3.ce5c43cd.mp3",
      "seconds": 18.74,
      "text": "Ando há horas a pensar nisto. … Sei uma coisa sobre uma das pessoas que investigam. O que esconde não é o que pensam. … Aqui não posso falar, toda a gente me conhece. … Encontrem-me antes que eu me arrependa."
    }
  ]
};
