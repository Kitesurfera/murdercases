// Tele 2: lo que un móvil envía a la tele. Documentos y pruebas en grande, la cámara (el móvil hace de
// mando), el careo como una grabación con la voz del sospechoso y el interrogatorio en directo, con los
// nervios, lo que se va diciendo y las preguntas que sugiere el equipo.
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { findTask, simulateInterview } from '../game/engine';
import type { Case, Cast, ConfrontTask, InterviewTask, RoomState, Task } from '../game/types';
import { useT } from '../i18n';
import { hasGpu } from '../lib/gpu';
import { fitText, onFontsReady, useTvLite } from '../lib/tvDevice';
import { speak, VOICE_STYLE } from '../lib/voice';
import { RoleIcon } from '../ui/Art';
import { confrontFace } from '../ui/faceMotion';
import { DocView } from '../ui/Doc';
import { Fingerprint } from '../ui/Fingerprint';
import { Morgue } from '../ui/Morgue';
import { CctvFrame, CctvShot } from './Minigames';
import { IvRoom } from '../ui/IvRoom';
import { IvCard, IvHud } from '../ui/IvHud';

// La escena en 3D por la cámara de pecho de quien anda por ella (fase 59)
const WalkTv = lazy(() => import('../ar/WalkTv'));
// Y el registro en casa de un sospechoso (fase 87)
const HomeTv = lazy(() => import('../ar/HomeTv'));

export function TvCast({ c, state, cast, voice }: { c: Case; state: RoomState; cast: Cast; voice: boolean }) {
  const { s, f } = useT();
  const task = findTask(c, cast.taskId);
  const root = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const fit = () => root.current && fitText(root.current.querySelectorAll<HTMLElement>('[data-fit]'), 18);
    fit();
    return onFontsReady(fit);
  });
  if (!task) return null;
  const by = state.players.find((p) => p.id === cast.by)?.name ?? '?';
  const solved = !!state.solved[task.id];
  if (task.kind === 'search')
    return (
      <section className="tv-cast kind-search" data-cast={task.id} aria-label={task.title}>
        <Suspense>
          <WalkTv c={c} state={state} task={task} cast={cast} />
        </Suspense>
      </section>
    );
  if (task.kind === 'home')
    return (
      <section className="tv-cast kind-search" data-cast={task.id} aria-label={task.title}>
        <Suspense>
          <HomeTv c={c} state={state} task={task} cast={cast} />
        </Suspense>
      </section>
    );
  const live = task.kind === 'interview';
  return (
    <section className={`tv-cast kind-${task.kind}`} data-cast={task.id} ref={root} aria-label={task.title}>
      <header className="tv-cast-head">
        <span className={`tv-cast-badge ${live ? 'live' : ''}`}>
          <i className="rec-dot" aria-hidden /> {live ? s.cast.live : s.cast.onTv}
        </span>
        <h2>
          {task.icon} {task.title}
        </h2>
        <span className="tv-cast-by">
          <RoleIcon role={task.role} /> {f(s.cast.tvBy, { name: by })}
        </span>
        {solved && (
          <span className="tv-cast-solved" data-solved>
            ✔
          </span>
        )}
      </header>
      <CastBody c={c} state={state} task={task} cast={cast} voice={voice} solved={solved} />
    </section>
  );
}

function CastBody({ c, state, task, cast, voice, solved }: { c: Case; state: RoomState; task: Task; cast: Cast; voice: boolean; solved: boolean }) {
  const [lite] = useTvLite();
  const [film3d, setFilm3d] = useState(() => !lite && hasGpu());
  const { s, f } = useT();
  switch (task.kind) {
    case 'interview':
      return <LiveInterview c={c} state={state} task={task} cast={cast} voice={voice} />;
    case 'confront':
      return <Recording c={c} task={task} cast={cast} voice={voice} solved={solved} />;
    case 'frames': {
      const i = Math.min(task.frames.length - 1, cast.frame ?? 0);
      return (
        <div className="tv-cast-split">
          <div className={`cctv tv-cctv ${task.film ? 'film' : ''}`} data-frame={i}>
            {film3d ? <CctvShot task={task} c={c} i={i} onFail={() => setFilm3d(false)} /> : <CctvFrame task={task} i={i} />}
          </div>
          <div className="tv-cast-side">
            <p className="tv-frame-n">{f(s.play.frameN, { n: i + 1, m: task.frames.length })}</p>
            <div className="tv-frame-dots" aria-hidden>
              {task.frames.map((_, k) => (
                <i key={k} className={k === i ? 'on' : ''} />
              ))}
            </div>
            <p className="tv-cast-q">{task.question}</p>
            <Options items={task.options} right={solved ? task.answer : undefined} />
          </div>
        </div>
      );
    }
    case 'read':
      return (
        <div className="tv-cast-doc" data-fit>
          <DocView doc={task.doc} />
        </div>
      );
    case 'choice':
      return (
        <div className={task.doc ? 'tv-cast-split' : 'tv-cast-col'}>
          {task.doc && (
            <div className="tv-cast-doc" data-fit>
              <DocView doc={task.doc} />
            </div>
          )}
          <div className="tv-cast-side" data-fit>
            <p className="tv-cast-q">{task.question}</p>
            <Options items={task.options} right={solved ? task.answer : undefined} />
          </div>
        </div>
      );
    case 'match':
      return (
        <div className={task.doc ? 'tv-cast-split' : 'tv-cast-col'}>
          {task.doc && (
            <div className="tv-cast-doc" data-fit>
              <DocView doc={task.doc} />
            </div>
          )}
          <div className="tv-cast-side" data-fit>
            <p className="tv-cast-q">{task.prompt}</p>
            <ul className="tv-cast-rows">
              {task.rows.map((r) => (
                <li key={r.id}>
                  <b>{r.label}</b>
                  {solved && <span> → {task.options.find((o) => o.id === task.answer[r.id])?.label}</span>}
                </li>
              ))}
            </ul>
            {!solved && <p className="tv-cast-hint">{task.options.map((o) => o.label).join(' · ')}</p>}
          </div>
        </div>
      );
    case 'order':
      return (
        <div className="tv-cast-col" data-fit>
          <p className="tv-cast-q">{task.prompt}</p>
          <ol className="tv-cast-rows">
            {(solved ? task.answer.map((id) => task.items.find((x) => x.id === id)!) : task.items).map((o) => (
              <li key={o.id}>{o.label}</li>
            ))}
          </ol>
        </div>
      );
    case 'body':
      return (
        <div className="tv-cast-split">
          <div className="tv-corpse">
            <Morgue task={task} victim={c.victim} tour={solved ? task.answer : []} />
          </div>
          <div className="tv-cast-side" data-fit>
            <p className="tv-cast-q">{task.prompt}</p>
            {solved && (
              <ul className="tv-cast-rows">
                {task.regions
                  .filter((r) => task.answer.includes(r.id))
                  .map((r) => (
                    <li key={r.id}>
                      <b>{r.label}:</b> {r.finding}
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </div>
      );
    case 'prints':
      return (
        <div className="tv-prints">
          <div className="tv-latent">
            <Fingerprint spec={task.latent} size={420} label={s.play.printsLatent} />
          </div>
          <div className="tv-print-cards">
            {task.options.map((o) => (
              <div key={o.id} className={`tv-print ${solved && o.id === task.answer ? 'right' : ''}`}>
                <Fingerprint spec={o.spec} size={190} label={o.label} />
              </div>
            ))}
          </div>
        </div>
      );
    case 'cipher':
      return (
        <div className="tv-cast-col" data-fit>
          <p className="tv-cast-q">{task.prompt}</p>
          <p className="tv-cipher">{task.cipher}</p>
        </div>
      );
    default:
      return null;
  }
}

function Options({ items, right }: { items: { id: string; label: string }[]; right?: string }) {
  return (
    <ul className="tv-cast-opts">
      {items.map((o) => (
        <li key={o.id} className={o.id === right ? 'right' : ''}>
          {o.label}
        </li>
      ))}
    </ul>
  );
}

/** El careo, como una grabación: la tele pone la declaración con la voz del sospechoso cada vez que se lo piden. */
function Recording({ c, task, cast, voice, solved }: { c: Case; task: ConfrontTask; cast: Cast; voice: boolean; solved: boolean }) {
  const { s, lang } = useT();
  const suspect = c.suspects.find((x) => x.id === task.suspectId)!;
  const who = { gender: suspect.gender, seed: suspect.name };
  const played = useRef<number | null>(null);
  useEffect(() => {
    const n = cast.play ?? 0;
    if (played.current !== null && n > played.current && voice && !solved) speak(task.statement, lang, who, { ...VOICE_STYLE.statement, interrupt: true });
    // Al aparecer en la tele por primera vez también se oye (si se pidió hace un momento).
    if (played.current === null && n > 0 && voice && !solved && Date.now() - cast.at < 15_000) speak(task.statement, lang, who, { ...VOICE_STYLE.statement, interrupt: true });
    played.current = n;
  }, [cast.play]);
  const wasSolved = useRef(solved);
  useEffect(() => {
    if (solved && !wasSolved.current && voice) speak(task.reply, lang, who, { ...VOICE_STYLE.caught, interrupt: true });
    wasSolved.current = solved;
  }, [solved]);
  const face = confrontFace(c, suspect.name, solved);
  return (
    <div className="tv-iv">
      <IvRoom caseId={c.id} suspect={suspect} nerves={face.nerves} tells={face.tells} mood={solved ? 'nervous' : 'calm'} view="tv" room={s.play.room2}>
        <IvHud caseId={c.id} name={suspect.name} />
        {solved && <IvCard text={c.clues[task.answer]?.text ?? ''} />}
      </IvRoom>
      <div className="tv-iv-talk" data-fit>
        <div className="tv-quote">
          <span className="muted">{s.play.statement}</span>
          <p>{task.statement}</p>
        </div>
        {solved && (
          <div className="tv-quote reply">
            <span className="muted">{s.play.reply}</span>
            <p>{task.reply}</p>
          </div>
        )}
      </div>
    </div>
  );
}

/** Interrogatorio en directo: nervios, la última pregunta y respuesta en grande, y las sugerencias del equipo. */
function LiveInterview({ c, state, task, cast, voice }: { c: Case; state: RoomState; task: InterviewTask; cast: Cast; voice: boolean }) {
  const { s, lang } = useT();
  const suspect = c.suspects.find((x) => x.id === task.suspectId)!;
  const who = { gender: suspect.gender, seed: suspect.name };
  const asked = cast.asked ?? [];
  const run = simulateInterview(task, asked);
  const nerves = run.nerves[run.nerves.length - 1];
  const last = run.asked[run.asked.length - 1];
  const lastQ = last ? task.questions.find((q) => q.id === last) : undefined;
  // Si la tele ve el interrogatorio con preguntas ya hechas justo al enviarlo, también dice la última respuesta.
  const heard = useRef(Date.now() - cast.at < 15_000 ? 0 : asked.length);
  useEffect(() => {
    if (heard.current === 0 && asked.length > 0 && lastQ && voice) speak(run.failed ? [lastQ.reply, task.lawyer] : lastQ.reply, lang, who, { ...VOICE_STYLE.interview(nerves), interrupt: true });
    heard.current = asked.length;
  }, []);
  useEffect(() => {
    if (asked.length > heard.current && lastQ && voice) speak(run.failed ? [lastQ.reply, task.lawyer] : lastQ.reply, lang, who, { ...VOICE_STYLE.interview(nerves), interrupt: true });
    heard.current = asked.length;
  }, [asked.length]);
  const tips = (cast.tips ?? []).map((t) => ({ q: task.questions.find((q) => q.id === t.q), by: state.players.find((p) => p.id === t.by)?.name ?? '?' })).filter((t) => t.q);
  return (
    <div className="tv-iv" data-nerves={nerves}>
      <IvRoom caseId={c.id} suspect={suspect} nerves={nerves} view="tv" room={s.play.room2}>
        <IvHud caseId={c.id} name={suspect.name} nerves={nerves} />
      </IvRoom>
      <div className="tv-iv-talk">
        <div className="tv-iv-transcript" data-fit>
          {!lastQ && <p className="tv-iv-intro">{task.intro}</p>}
          {/* Solo la última pregunta y su respuesta, en grande (las de antes, en el móvil). */}
          {lastQ && (
            <div className="tv-iv-now" key={lastQ.id}>
              <p className="q">— {lastQ.text}</p>
              <p className="a">— {lastQ.reply}</p>
            </div>
          )}
          {run.failed && <p className="tv-iv-lawyer">— {task.lawyer}</p>}
        </div>
        {tips.length > 0 && (
          <div className="tv-tips" data-tips={tips.length}>
            <h3>💡 {s.cast.tvTips}</h3>
            <ul>
              {tips.slice(-2).map((t) => (
                <li key={t.q!.id}>
                  {t.q!.text} <em>· {t.by}</em>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
