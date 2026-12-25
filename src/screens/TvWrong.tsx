// Fase 76: la acusación equivocada, contada como una escena. Tres planos: la sala de interrogatorios (quien no fue dice
// la verdad), la prueba que le exculpa y el periódico de la mañana con el error en portada. Sale una vez, cuando ocurre.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Accusation, Case, RoomState } from '../game/types';
import { useT } from '../i18n';
import { WRONG } from '../i18n/wrongx';
import { VOICE_STYLE } from '../lib/voice';
import { useScenes, type Scene as Spoken } from '../lib/tvScenes';
import { useAlibi } from '../ui/Freed';
import { IvRoom } from '../ui/IvRoom';
import { feedback } from '../ui/Kit';
import { Mugshot } from '../ui/Portrait';

export function TvWrong({ c, state, voice }: { c: Case; state: RoomState; voice: boolean }) {
  const last = state.accusations[state.accusations.length - 1];
  // Al abrir la tele no se repite la última.
  const seen = useRef(last?.at);
  const [on, setOn] = useState<Accusation | null>(null);
  useEffect(() => {
    if (!last || last.at === seen.current) return;
    seen.current = last.at;
    if (!last.correct) setOn(last);
  }, [last?.at]);
  if (!on) return null;
  return <Film key={on.at} c={c} state={state} suspectId={on.suspectId} voice={voice} onDone={() => setOn(null)} />;
}

type Scene = Spoken & { k: 'room' | 'proof' | 'paper' };

function Film({ c, state, suspectId, voice, onDone }: { c: Case; state: RoomState; suspectId: string; voice: boolean; onDone: () => void }) {
  const { s, f, lang } = useT();
  const T = WRONG[lang];
  const x = c.suspects.find((p) => p.id === suspectId)!;
  const now = useAlibi(c, state, suspectId);
  // La de cuando se acusó, aunque mientras tanto alguien resuelva algo.
  const [proof] = useState(now);
  const room = f(T.room, { name: x.name });
  const sub = f(T.sub, { name: x.name, victim: c.victim.name });
  const scenes = useMemo<Scene[]>(
    () => [
      { k: 'room', ms: 6500, say: [room], after: 1100, min: 5000 },
      ...(proof ? [{ k: 'proof' as const, ms: 8000, say: [`${proof.title}.`], after: 500, min: 7000 }] : []),
      { k: 'paper', ms: 9500, say: [`${T.headline}.`, `${T.left}.`], after: 1300, min: 8500 },
    ],
    [],
  );
  const { i } = useScenes(scenes, { voice, lang, speak: { ...VOICE_STYLE.verdict, interrupt: true } }, onDone);
  const { k } = scenes[i];
  useEffect(() => {
    const t = setTimeout(() => feedback(k === 'proof' ? 'clue' : 'stamp'), k === 'paper' ? 900 : 300);
    return () => clearTimeout(t);
  }, [k]);
  return (
    <div className={`tv-wrong ${k}`} data-tv-wrong={k} role="dialog" aria-modal="true" aria-label={T.free}>
      {k !== 'paper' && (
        <IvRoom caseId={c.id} suspect={x} nerves={k === 'room' ? 62 : 30} view="tv" room={s.play.room2}>
          <div className="tv-wrong-shade" aria-hidden />
        </IvRoom>
      )}
      {k === 'room' && (
        <div className="tv-wrong-proof say">
          <h2>{T.later}</h2>
          <p>{room}</p>
        </div>
      )}
      {k === 'proof' && proof && (
        <div className={`tv-wrong-proof ${proof.k}`} data-alibi={proof.k}>
          <h2>{proof.title}</h2>
          {proof.text && <p>{proof.text}</p>}
        </div>
      )}
      {k === 'paper' && (
        <article className="tv-paper">
          <header>{T.paper}</header>
          <h2>{T.headline}</h2>
          <div>
            <figure>
              <Mugshot person={x} size={400} mood="calm" />
              <b>{T.free}</b>
            </figure>
            <section>
              <p>{sub}</p>
              <i aria-hidden />
              <strong>{T.left}</strong>
            </section>
          </div>
        </article>
      )}
      <button className="tv-ctl tv-op-skip" data-act="skip-wrong" data-tvnav autoFocus onClick={onDone}>
        ⏭ {s.finale.skip}
      </button>
    </div>
  );
}
