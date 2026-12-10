// Solo en desarrollo (/dev/gallery): muestrario de retratos y cadáveres para revisarlos de un vistazo.
import type { BodyMark, Outfit, Person } from '../game/types';
import { Corpse } from '../ui/Corpse';
import { Mugshot } from '../ui/Portrait';

const OUTFITS: Outfit[] = ['suit', 'evening', 'casual', 'chef', 'uniform', 'sailor', 'butler', 'doctor', 'artist', 'worker', 'sport', 'press', 'guard', 'photo', 'smock'];

export default function Gallery() {
  const q = new URLSearchParams(location.search);
  const start = Number(q.get('from') ?? 0);
  if (q.get('corpse')) return <Corpses />;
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
