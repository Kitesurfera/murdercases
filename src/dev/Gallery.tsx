// Solo en desarrollo (/dev/gallery): muestrario de retratos y cadáveres para revisarlos de un vistazo.
import type { BodyMark, BodyTask, BodyZone, Outfit, Person } from '../game/types';
import { Corpse } from '../ui/Corpse';
import { lazy, Suspense, useMemo, useState } from 'react';
import { GEN_VERSION } from '../game/gen/data';
import { generateCase } from '../game/gen/index';
import { buildCase } from '../game/catalog';
import type { ConfrontTask, InterviewTask } from '../game/types';
import { simulateInterview } from '../game/engine';
import { speak, VOICE_STYLE, unlockSpeechNow } from '../lib/voice';
import { loadPack } from '../lib/voicePack';
import { confrontFace } from '../ui/faceMotion';
import { Mugshot } from '../ui/Portrait';
import { AVATAR_TRAITS, decodeAvatar, encodeAvatar, randomAvatar, type Avatar, type AvatarTrait } from '../game/avatar';

const Places = lazy(() => import('./places/Places'));
const Cover = lazy(() => import('./places/Cover'));
const Door = lazy(() => import('./Door'));
const AutopsyView = lazy(() => import('../ar/AutopsyView'));

const OUTFITS: Outfit[] = ['suit', 'evening', 'casual', 'chef', 'uniform', 'sailor', 'butler', 'doctor', 'artist', 'worker', 'sport', 'press', 'guard', 'photo', 'smock'];

export default function Gallery() {
  const q = new URLSearchParams(location.search);
  const start = Number(q.get('from') ?? 0);
  if (q.get('place') !== null) return <Suspense><Places q={q} /></Suspense>;
  if (q.get('cover') !== null) return <Suspense><Cover q={q} /></Suspense>;
  if (q.get('door') !== null) return <Suspense><Door q={q} /></Suspense>;
  if (q.get('corpse')) return <Corpses />;
  if (q.get('autopsy') !== null) return <Autopsies q={q} />;
  if (q.get('recon') !== null) return <Recon q={q} />;
  if (q.get('avatar') !== null) return <Avatars q={q} />;
  if (q.get('talk') !== null) return <TalkingFaces q={q} />;
  if (q.get('live') !== null) return <LiveFaces q={q} />;
  const people: (Pick<Person, 'gender' | 'avatar' | 'age' | 'outfit'> & { k: string })[] = [];
  OUTFITS.forEach((o, i) =>
    (['m', 'f'] as const).forEach((g, j) => {
      for (let k = 0; k < 3; k++) {
        const avatar = start + i * 37 + j * 11 + k * 101;
        people.push({ k: `${o}-${g}-${k}`, gender: g, avatar, age: [27, 44, 63][k], outfit: o });
      }
    }),
  );
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, padding: 12, background: '#0b0d10' }}>
      {people.map((p) => (
        <div key={p.k} style={{ textAlign: 'center', color: '#999', fontSize: 10 }}>
          <Mugshot person={p} size={120} />
          <div>
            {p.outfit} {p.gender} {p.age}
          </div>
        </div>
      ))}
    </div>
  );
}

const BASE: Partial<Avatar> = { build: 'medium', skin: 'beige', shape: 'oval', age: 'adult', eyes: 'almond', iris: 'green', brow: 'flat', browW: 'medium', nose: 'straight', mouth: 'neutral', hairC: 'chestnut', wear: 'suit', wearC: 'navy', hatC: 'camel', bg: 'plain', pose: 'calm' };

/** Fase 51: el avatar. ?avatar=hair (todas las opciones de un rasgo), ?avatar=random (al azar), &g=f, &set=wear:tee,… */
function Avatars({ q }: { q: URLSearchParams }) {
  const t = q.get('avatar') || 'random';
  const size = Number(q.get('size') ?? 120);
  const over = Object.fromEntries((q.get('set') ?? '').split(',').filter(Boolean).map((x) => x.split(':'))) as Partial<Avatar>;
  const base = { ...decodeAvatar(''), ...BASE, body: q.get('g') === 'f' ? 'f' : 'm', hair: q.get('g') === 'f' ? 'lob' : 'crop', ...over } as Avatar;
  let seed = Number(q.get('from') ?? 1);
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const list: [string, Avatar][] =
    t === 'random' ? Array.from({ length: Number(q.get('n') ?? 40) }, (_, i) => [String(i), randomAvatar(rnd, over)]) : (AVATAR_TRAITS[t as AvatarTrait] as readonly string[]).map((v) => [v, { ...base, [t]: v } as Avatar]);
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, padding: 12, background: '#0b0d10' }}>
      {list.map(([k, a]) => (
        <div key={k} style={{ textAlign: 'center', color: '#999', fontSize: 10 }}>
          <Mugshot person={{ gender: a.body, avatar: 1, look: encodeAvatar(a) }} size={size} />
          {k}
        </div>
      ))}
    </div>
  );
}

const CASES: [string, Pick<Person, 'gender' | 'avatar' | 'age' | 'outfit'>, BodyMark[]][] = [
  ['tutorial', { gender: 'm', avatar: 7, age: 52, outfit: 'suit' }, [{ zone: 'head', kind: 'contusion', side: 'R' }, { zone: 'arms', kind: 'watch', side: 'L' }, { zone: 'abdomen', kind: 'scar', side: 'R' }, { zone: 'pocket', kind: 'effects' }]],
  ['golpe por detrás', { gender: 'f', avatar: 212, age: 61, outfit: 'evening' }, [{ zone: 'head', kind: 'contusion', side: 'L', back: true }, { zone: 'pocket', kind: 'keys' }, { zone: 'arms', kind: 'tattoo', side: 'R' }]],
  ['teatro: disparo', { gender: 'm', avatar: 141, age: 55, outfit: 'evening' }, [{ zone: 'chest', kind: 'gunshot', side: 'L' }, { zone: 'abdomen', kind: 'scar', side: 'R' }, { zone: 'arms', kind: 'tattoo', side: 'L' }, { zone: 'pocket', kind: 'effects' }]],
  ['agarre en las muñecas y disparo (Compaña)', { gender: 'm', avatar: 3801, age: 92, outfit: 'evening' }, [{ zone: 'chest', kind: 'gunshot' }, { zone: 'arms', kind: 'grip' }, { zone: 'hands', kind: 'nails' }, { zone: 'pocket', kind: 'effects' }]],
  ['chef: nuca y arrastre', { gender: 'm', avatar: 85, age: 48, outfit: 'chef' }, [{ zone: 'head', kind: 'contusion', side: 'R', back: true }, { zone: 'legs', kind: 'drag' }, { zone: 'arms', kind: 'tattoo', side: 'R' }, { zone: 'pocket', kind: 'keys' }]],
  ['apuñalamiento', { gender: 'm', avatar: 333, age: 38, outfit: 'casual' }, [{ zone: 'chest', kind: 'stab', side: 'L' }, { zone: 'pocket', kind: 'keys' }, { zone: 'hands', kind: 'nails' }]],
  ['veneno', { gender: 'f', avatar: 404, age: 45, outfit: 'suit' }, [{ zone: 'abdomen', kind: 'chemical' }, { zone: 'pocket', kind: 'keys' }, { zone: 'arms', kind: 'tattoo', side: 'L' }]],
  ['estrangulamiento', { gender: 'm', avatar: 555, age: 70, outfit: 'suit' }, [{ zone: 'neck', kind: 'ligature' }, { zone: 'pocket', kind: 'keys' }, { zone: 'abdomen', kind: 'scar', side: 'R' }]],
  ['estrangulada a mano (VHS)', { gender: 'f', avatar: 438, age: 19, outfit: 'artist' }, [{ zone: 'neck', kind: 'throttle' }, { zone: 'hands', kind: 'nails' }, { zone: 'arms', kind: 'tattoo', side: 'L' }, { zone: 'pocket', kind: 'effects' }]],
  ['caída', { gender: 'f', avatar: 616, age: 29, outfit: 'sport' }, [{ zone: 'legs', kind: 'fracture', side: 'R' }, { zone: 'pocket', kind: 'keys' }, { zone: 'hands', kind: 'nails' }]],
];

function Corpses() {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, padding: 12, background: '#0b0d10' }}>
      {CASES.map(([k, v, m]) => (
        <div key={k} style={{ width: 300, color: '#999', fontSize: 12, textAlign: 'center' }}>
          <div className="morgue">
            <Corpse victim={v} marks={m} tag="1007" />
          </div>
          {k}
        </div>
      ))}
    </div>
  );
}

/** Fase 53: la autopsia en 3D de un caso (?autopsy&case=…; &tv para la vista de la tele; &gen=semilla). */
function Autopsies({ q }: { q: URLSearchParams }) {
  const [z, setZ] = useState<BodyZone | null>(null);
  const c = useMemo(() => {
    const seed = q.get('gen');
    return seed ? generateCase({ seed: Number(seed), difficulty: 3, minutes: 30, v: GEN_VERSION }, 'es') : buildCase({ id: q.get('case') ?? 'ascensor-7' }, 'es')!;
  }, [q]);
  const t = c.tasks.find((x) => x.kind === 'body') as BodyTask;
  return (
    <div style={{ width: Number(q.get('w') ?? 360), margin: '0 auto' }}>
      <Suspense>
        <AutopsyView victim={c.victim} marks={t.marks} answer={t.answer} tag="1007" zones={t.regions} current={z} onZone={setZ} onFail={() => setZ('head')} tour={q.get('tv') !== null ? t.answer : undefined} label="autopsia" />
      </Suspense>
    </div>
  );
}

/** Fase 41A: caras vivas con distintos nervios (?live), una sola grande (?live&one=avatar&n=nervios&size=…). */
function LiveFaces({ q }: { q: URLSearchParams }) {
  const [bump, setBump] = useState(0);
  const [n, setN] = useState(Number(q.get('n') ?? 20));
  const size = Number(q.get('size') ?? 260);
  const one = q.get('one');
  const g = (q.get('g') ?? 'm') as 'm' | 'f';
  const mood = (v: number) => (v >= 100 ? 'angry' : v >= 60 ? 'nervous' : 'calm') as 'calm' | 'nervous' | 'angry';
  if (one !== null) {
    const p = { gender: g, avatar: Number(one), age: Number(q.get('age') ?? 44), outfit: (q.get('outfit') ?? 'suit') as Outfit };
    return (
      <div style={{ padding: 12, background: '#0b0d10', display: 'inline-block' }}>
        <div key={bump} data-face>
          <Mugshot person={p} size={size} mood={mood(n)} photo="photo" live={{ nerves: n, seed: 'gallery', tells: q.get('tells') !== null }} />
        </div>
        <div style={{ color: '#999', fontSize: 12 }}>
          <button data-act="tell" onClick={() => setBump((b) => b + 1)}>gesto</button>
          <button data-act="up" onClick={() => setN((v) => Math.min(100, v + 25))}>+25</button>
          <span data-n>{n}</span>
        </div>
      </div>
    );
  }
  const people = [
    { gender: 'm' as const, avatar: 141, age: 55, outfit: 'suit' as Outfit, n: 15 },
    { gender: 'f' as const, avatar: 212, age: 38, outfit: 'evening' as Outfit, n: 55 },
    { gender: 'm' as const, avatar: 85, age: 48, outfit: 'chef' as Outfit, n: 85 },
    { gender: 'f' as const, avatar: 404, age: 45, outfit: 'suit' as Outfit, n: 100 },
  ];
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, padding: 12, background: '#0b0d10' }}>
      {people.map((p) => (
        <div key={p.avatar} style={{ textAlign: 'center', color: '#999', fontSize: 12 }}>
          <Mugshot person={p} size={size} mood={mood(p.n)} photo="photo" live={{ nerves: p.n, seed: String(p.avatar) }} />
          nervios {p.n}
        </div>
      ))}
    </div>
  );
}

/**
 * Fase 41B: el interrogatorio y el careo del tutorial con sus voces grabadas (?talk; ?talk&confront; ?talk&lvl=3).
 * «Hablar» dice la siguiente respuesta (o la declaración del careo) y la cara mueve los labios con la grabación.
 */
function TalkingFaces({ q }: { q: URLSearchParams }) {
  const lvl = Number(q.get('lvl') ?? 1) as 1 | 2 | 3 | 4;
  const c = buildCase({ id: 'ascensor-7', lvl }, 'es')!;
  const size = Number(q.get('size') ?? 300);
  const confront = q.get('confront') !== null;
  const iv = c.tasks.find((t) => t.kind === 'interview') as InterviewTask;
  const cf = c.tasks.find((t) => t.kind === 'confront') as ConfrontTask;
  const task = confront ? cf : iv;
  const suspect = c.suspects.find((x) => x.id === task.suspectId)!;
  const who = { gender: suspect.gender, seed: suspect.name };
  const [asked, setAsked] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const nerves = confront ? 0 : simulateInterview(iv, asked).nerves.slice(-1)[0];
  const say = async () => {
    unlockSpeechNow();
    if (!ready) {
      await loadPack('es', 'ascensor-7', true);
      setReady(true);
    }
    if (confront) return void speak(cf.statement, 'es', who, { ...VOICE_STYLE.statement, interrupt: true, force: true });
    const next = iv.questions.find((x) => !asked.includes(x.id) && (!x.after || asked.includes(x.after)));
    if (!next) return;
    const now = [...asked, next.id];
    setAsked(now);
    speak(next.reply, 'es', who, { ...VOICE_STYLE.interview(simulateInterview(iv, now).nerves.slice(-1)[0]), interrupt: true, force: true });
  };
  return (
    <div style={{ padding: 12, background: '#0b0d10', display: 'inline-block', color: '#999', fontSize: 12 }}>
      <div data-face>
        <Mugshot
          person={suspect}
          size={size}
          mood={confront ? 'calm' : nerves >= 100 ? 'angry' : nerves >= 60 ? 'nervous' : 'calm'}
          photo="photo"
          live={confront ? confrontFace(c, suspect.name, false) : { nerves, seed: suspect.name }}
        />
      </div>
      <button data-act="say" onClick={() => void say()}>
        hablar
      </button>{' '}
      {suspect.name} · nervios {nerves}
    </div>
  );
}

const ReconView = lazy(() => import('../ar/ReconView'));

/** Fase 46: la reconstrucción de un caso (?recon=<id> o ?recon=gen&seed=…&lvl=…&min=…), en un instante fijo con ?t=
 *  (?tv: como en la tele, con el centro más arriba para los subtítulos). */
function Recon({ q }: { q: URLSearchParams }) {
  const id = q.get('recon') ?? '';
  // Las capturas, con el lugar entero aunque WebGL vaya por software (?lento: como en un aparato lento)
  if (!q.has('lento')) void import('../ar/sceneViewer').then(({ SceneViewer }) => {
    SceneViewer.adapt = false;
    if (q.has('look')) SceneViewer.look = q.get('look') as typeof SceneViewer.look;
  });
  const c = useMemo(
    () =>
      id === 'gen'
        ? generateCase({ seed: Number(q.get('seed') ?? 7001), difficulty: Number(q.get('lvl') ?? 2) as 1 | 2 | 3 | 4, minutes: Number(q.get('min') ?? 30), v: GEN_VERSION }, 'es')
        : buildCase({ id }, 'es'),
    [q.toString()],
  );
  const t = q.get('t');
  const dur = q.get('dur');
  const w = Number(q.get('w') ?? 1280);
  if (!c) return <p>Sin caso</p>;
  return (
    <div style={{ width: w, maxWidth: '100%', margin: '0 auto' }}>
      <Suspense fallback={null}>
        <ReconView c={c} label={c.title} time={t !== null ? Number(t) : undefined} duration={dur !== null ? Number(dur) : undefined} strike={q.has('strike') ? Number(q.get('strike')) : undefined} subtitles={q.has('tv')} />
      </Suspense>
    </div>
  );
}
