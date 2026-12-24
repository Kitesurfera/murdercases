import { describe, expect, it } from 'vitest';
import { sanitizeLook } from '../src/game/account';
import { AVATAR_KEYS, AVATAR_TRAITS, cleanAvatar, decodeAvatar, encodeAvatar, randomAvatar } from '../src/game/avatar';
import { avatarOf, avatarOfPlayer, lookOf, lookPerson } from '../src/game/dossier';
import { buildCase } from '../src/game/catalog';
import { generateCase, similarParams } from '../src/game/gen';
import { applyComposite } from '../src/game/composite';
import { rng } from '../src/game/rng';
import { LANGS } from '../src/game/types';
import { avatarNames, avatarText, AVATAR_TABS } from '../src/i18n/avatar';
import { HAIR_COLOURS, IRIS, faceOf, faceOfAvatar } from '../src/ui/face';
import { applyAction, newRoom } from '../server/game';

const A = 'jugador-avatar-1';

describe('avatar del jugador (fase 51)', () => {
  it('el código va y vuelve, y es corto', () => {
    const r = rng(5);
    for (let i = 0; i < 300; i++) {
      const a = randomAvatar(() => r.next());
      const code = encodeAvatar(a);
      expect(code).toMatch(/^[0-9a-z]+$/);
      expect(code.length).toBe(AVATAR_KEYS.length);
      expect(decodeAvatar(code)).toEqual(a);
      expect(cleanAvatar(code)).toBe(code);
      expect(faceOfAvatar(code).ink).toBe(HAIR_COLOURS[a.hairC]);
      expect(faceOfAvatar(code).iris).toBe(IRIS[a.iris]);
    }
  });

  it('cada rasgo cabe en un carácter y no repite opciones', () => {
    for (const k of AVATAR_KEYS) {
      expect(AVATAR_TRAITS[k].length).toBeLessThanOrEqual(36);
      expect(new Set(AVATAR_TRAITS[k]).size).toBe(AVATAR_TRAITS[k].length);
    }
  });

  it('lo que llega de fuera se limpia', () => {
    for (const x of [undefined, null, 5, {}, '', 'abc', '<script>alert(1)</script>', 'A'.repeat(24), '0'.repeat(41)]) expect(cleanAvatar(x)).toBeUndefined();
    // Un código antiguo (más corto) vale: lo que falta se queda en la primera opción; lo que se sale, también.
    expect(cleanAvatar('11111111')).toBe('11111111'.padEnd(AVATAR_KEYS.length, '0'));
    expect(cleanAvatar('z'.repeat(24))).toBe('0'.repeat(AVATAR_KEYS.length));
  });

  it('la cuenta guarda el avatar, limpio', () => {
    const av = encodeAvatar(randomAvatar(() => 0.4));
    expect(sanitizeLook({ seed: 3, g: 'f', outfit: 'suit', av })).toEqual({ seed: 3, g: 'f', outfit: 'suit', av });
    expect(sanitizeLook({ seed: 3, g: 'f', outfit: 'suit', av: '<b>' })).toEqual({ seed: 3, g: 'f', outfit: 'suit' });
  });

  it('sin tocar nada, cada uno tiene el suyo, siempre el mismo y con la ropa que ya había elegido', () => {
    expect(avatarOf(lookOf(undefined, A))).toBe(avatarOf(lookOf(undefined, A)));
    expect(avatarOfPlayer({ id: A })).toBe(avatarOf(lookOf(undefined, A)));
    const a = decodeAvatar(avatarOf({ seed: 9, g: 'f', outfit: 'press' }));
    expect([a.body, a.wear, a.hat]).toEqual(['f', 'press', 'none']);
    expect(lookPerson({ seed: 9, g: 'f', outfit: 'press' }, 'Ana').look).toBe(avatarOf({ seed: 9, g: 'f', outfit: 'press' }));
  });

  it('viaja a la sala al entrar y se puede cambiar dentro', () => {
    const av = encodeAvatar(randomAvatar(() => 0.3));
    const av2 = encodeAvatar(randomAvatar(() => 0.7));
    let s = newRoom('ABCD', A, { type: 'create', caseRef: { id: 'ascensor-7' }, name: 'Ana', av }, 1);
    expect(s.players[0].av).toBe(av);
    s = applyAction(s, 'jugador-luis-2', { type: 'join', name: 'Luis', av: '¡malo!' }, 2).state;
    expect(s.players[1].av).toBeUndefined();
    s = applyAction(s, A, { type: 'join', name: 'Ana', av: av2 }, 3).state;
    expect(s.players[0].av).toBe(av2);
    expect(s.players).toHaveLength(2);
  });

  it('todo tiene nombre en los seis idiomas', () => {
    for (const lang of LANGS) {
      const t = avatarText(lang);
      for (const tab of AVATAR_TABS) expect(t.tabs[tab]).toBeTruthy();
      for (const k of AVATAR_KEYS) {
        const names = avatarNames(lang, k);
        expect(names.length, `${lang} ${k}`).toBe(AVATAR_TRAITS[k].length);
        expect(names.every((n) => n.trim() === n && n.length > 0), `${lang} ${k}`).toBe(true);
        expect(new Set(names).size, `${lang} ${k}: repetidos`).toBe(names.length);
        expect(t.traits[k]).toBeTruthy();
      }
    }
  });
});

describe('colores de los personajes', () => {
  const people = (id: string) => {
    const c = buildCase({ id }, 'es')!;
    return [c.victim, ...c.suspects];
  };
  it('en los casos en que el pelo es una pista, las fichas van en blanco y negro y con la misma tinta', () => {
    for (const id of ['compana-2', 'compana-4']) {
      const faces = people(id).map((p) => faceOf(p));
      expect(faces.every((f) => f.bw)).toBe(true);
      expect(new Set(faces.map((f) => f.ink[0])).size).toBe(1);
    }
  });
  it('en los generados: si el pelo es una pista, sin color; si no, el que dice su ficha', () => {
    let clue = 0;
    let shown = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const c = generateCase({ ...similarParams(buildCase({ id: 'ascensor-7' }, 'es')!, String(seed)), difficulty: ((seed % 4) + 1) as 1 | 2 | 3 | 4 }, 'es');
      const bw = [c.victim, ...c.suspects].map((p) => !!faceOf(p).bw);
      expect(new Set(bw).size, `semilla ${seed}`).toBe(1);
      if (c.clues['c-hair']) expect(bw[0], `semilla ${seed}`).toBe(true);
      if (bw[0]) clue++;
      else shown++;
    }
    expect(clue).toBeGreaterThan(3);
    expect(shown).toBeGreaterThan(3);
  });
  it('en el resto llevan color', () => {
    expect(people('ascensor-7').some((p) => faceOf(p).bw)).toBe(false);
  });
  it('el retrato robot no delata a nadie por el color ni por el corte', () => {
    const [a, b] = people('jaque-mate').slice(1).map((p) => faceOf(p));
    const pick = { hair: 'short', eyes: 'round', nose: 'wide', extra: 'none' } as const;
    const x = applyComposite(a, pick);
    const y = applyComposite(b, pick);
    expect([x.cut, x.ink, x.iris, x.mark]).toEqual([y.cut, y.ink, y.iris, y.mark]);
  });
});
