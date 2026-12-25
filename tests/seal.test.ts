// La puerta precintada (fase 59): el número, el candado de la científica y la búsqueda, en un solo momento.
import { describe, expect, it } from 'vitest';
import { BUILTIN_REFS, buildCase, rawCase } from '../src/game/catalog';
import { validateCase } from '../src/game/engine';
import { GEN_VERSION } from '../src/game/gen/data';
import { SEAL_BRIEF, SEAL_TEXT, sealLock } from '../src/game/seal';
import { registerDicts, type Dict } from '../src/game/i18n';
import { LANGS, type Case, type CaseRef, type Lang } from '../src/game/types';

const mods = import.meta.glob<{ default: Record<string, Dict> }>('../src/game/cases/i18n/*/index.ts', { eager: true });
for (const [path, m] of Object.entries(mods)) registerDicts(path.split('/').at(-2) as Lang, m.default);

const gens: CaseRef[] = [1, 5, 9, GEN_VERSION].flatMap((v) => [1, 2, 3, 4].map((difficulty) => ({ id: `gen-${v}-${difficulty}`, gen: { seed: 91 * v + difficulty, difficulty: difficulty as 1 | 2 | 3 | 4, minutes: 45, v } })));

describe('la puerta precintada', () => {
  it('todos los casos, escritos y generados de cualquier versión, la llevan', () => {
    for (const ref of [...BUILTIN_REFS, ...gens]) {
      const raw = rawCase(ref, 'es')!;
      const k = sealLock(raw)!;
      expect(k, ref.id).toBeTruthy();
      const c: Case = buildCase(ref, 'es')!;
      // El candado desaparece y nadie se queda esperándolo.
      expect(c.tasks.some((t) => t.id === k.lock.id), ref.id).toBe(false);
      expect(c.tasks.some((t) => t.requires?.includes(k.lock.id)), ref.id).toBe(false);
      expect(c.tasks.length).toBe(raw.tasks.length - 1);
      // La búsqueda la abre la puerta, y la puerta la abre la inspección desde el principio.
      const search = c.tasks.find((t) => t.kind === 'search')!;
      expect(search.requires, ref.id).toContain(k.door.id);
      const door = c.tasks.find((t) => t.id === k.door.id)!;
      expect(door.role).toBe('inspector');
      expect(door.title).toBe(SEAL_TEXT.es.title);
      // El número no sale en la pista de la puerta: ya no hay que decírselo a nadie.
      expect(door.reveals.some((id) => c.clues[id].private && c.clues[id].text.includes(k.door.answer)), ref.id).toBe(false);
      expect(validateCase(c), ref.id).toEqual([]);
    }
  });

  it('con sus textos en los seis idiomas', () => {
    for (const lang of LANGS) {
      const door = buildCase({ id: 'ascensor-7' }, lang)!.tasks.find((t) => t.kind === 'diorama')!;
      expect(door.title).toBe(SEAL_TEXT[lang].title);
      expect(door.hints).toHaveLength(2);
    }
    expect(new Set(LANGS.map((l) => SEAL_TEXT[l].prompt)).size).toBe(6);
  });

  it('nadie habla ya del maletín cerrado ni de buscar el número en la maqueta', () => {
    const old = /3D|maletín (está|del Gabinete)|\b(kit|case) is (sealed|locked)|mallette|A tua mala|A mala do|valigetta|Dein Koffer|Der Koffer des|Beweiskiste/;
    for (const lang of LANGS)
      for (const ref of [...BUILTIN_REFS, ...gens.slice(-4)]) {
        const c = buildCase(ref, lang)!;
        const B = SEAL_BRIEF[lang];
        expect(c.roleBriefs.csi.startsWith(B.csi), `${lang} ${ref.id}`).toBe(true);
        // …y la científica sigue sabiendo qué más le toca
        expect(c.roleBriefs.csi.length, `${lang} ${ref.id}`).toBeGreaterThan(B.csi.length + 20);
        expect(c.roleBriefs.csi, `${lang} ${ref.id}`).not.toMatch(old);
        expect(c.roleBriefs.inspector, `${lang} ${ref.id}`).not.toMatch(old);
        const tips = c.tasks.flatMap((t) => (t.kind === 'read' ? t.doc.blocks : [])).flatMap((b) => (b.t === 'tip' ? [b.text] : []));
        for (const t of tips) expect(t, `${lang} ${ref.id}`).not.toMatch(/3D/);
      }
  });
});
