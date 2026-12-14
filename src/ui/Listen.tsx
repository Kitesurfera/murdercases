import { useEffect, useRef, useState } from 'react';
import type { Lang } from '../game/types';
import { useT } from '../i18n';
import { onSpeaking, speak, stopSpeaking, voiceSupported, type VoiceSpec, type VoiceStyle } from '../lib/voice';

/** Botón «🔊 Escuchar» (y «Parar» mientras habla). Suena aunque la voz automática esté apagada. */
export function ListenButton({
  text,
  spec,
  lang,
  label,
  style,
  className = 'btn btn-ghost',
}: {
  text: string[] | string;
  spec: VoiceSpec;
  lang?: Lang;
  label?: string;
  /** Nervios, sala o cinta, veredicto (como cuando suena sola). */
  style?: VoiceStyle;
  className?: string;
}) {
  const { s, lang: uiLang } = useT();
  const [on, setOn] = useState(false);
  const mine = useRef(false);
  useEffect(
    () =>
      onSpeaking((speaking) => {
        if (!speaking) {
          mine.current = false;
          setOn(false);
        }
      }),
    [],
  );
  // Si se cierra lo que se estaba leyendo, se calla.
  useEffect(
    () => () => {
      if (mine.current) stopSpeaking();
    },
    [],
  );
  if (!voiceSupported()) return null;
  return (
    <button
      type="button"
      className={`${className} listen-btn`}
      data-act="listen"
      aria-pressed={on}
      onClick={() => {
        if (on) {
          stopSpeaking();
          return;
        }
        if (!speak(text, lang ?? uiLang, spec, { ...style, interrupt: true, force: true })) return;
        mine.current = true;
        setOn(true);
      }}
    >
      {on ? `⏹ ${s.voice.stop}` : `🔊 ${label ?? s.voice.listen}`}
    </button>
  );
}
