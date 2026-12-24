import { describe, expect, it } from 'vitest';
import { TV_MAX_NOTES, boardCap, boardGap, boardLayout, clueMs, noteSize, pickNotes, roundedPath, splitName, stringRoute, namesFit } from '../src/lib/tvLayout';
import { isPhone, isSmartTv, isTablet, stageFor } from '../src/lib/tvDevice';

describe('tablón de la tele', () => {
  it('elige la letra según lo larga que sea la pista', () => {
    expect([60, 150, 200, 300, 700].map((n) => noteSize('x'.repeat(n)))).toEqual(['xl', 'l', 'm', 's', 'xs']);
  });

  it('todas las pistas caben en una sola página, sin pasar páginas', () => {
    const area = { w: 1330, h: 560 };
    for (let n = 1; n <= 40; n++) {
      const l = boardLayout(n, area);
      // Todas caben (la grande cuenta por cuatro) y ningún hueco se sale del tablón.
      expect(l.cols * l.rows).toBeGreaterThanOrEqual(n + (l.big ? 3 : 0));
      expect(l.cols * l.cellW + (l.cols - 1) * l.gap).toBeLessThanOrEqual(area.w + 0.01);
      expect(l.rows * l.cellH + (l.rows - 1) * l.gap).toBeLessThanOrEqual(area.h + 0.01);
      expect(l.cellW).toBeGreaterThan(0);
      expect(l.cellH).toBeGreaterThan(0);
      // Siempre queda pasillo para los hilos.
      expect(l.gap).toBeGreaterThanOrEqual(20);
    }
  });

  it('con pocas pistas, notas grandes; con muchas, la última en grande y el resto pequeñas', () => {
    const area = { w: 1330, h: 560 };
    expect(boardLayout(6, area)).toMatchObject({ cols: 3, rows: 2, big: false, compact: false });
    expect(boardLayout(4, area)).toMatchObject({ cols: 2, rows: 2, big: false });
    const many = boardLayout(20, area);
    expect(many.big).toBe(true);
    expect(many.compact).toBe(true);
    // Las pequeñas siguen siendo legibles: unos 190×110 px del escenario como poco.
    expect(many.cellW).toBeGreaterThan(170);
    expect(many.cellH).toBeGreaterThan(100);
    expect(boardGap(4)).toBeGreaterThan(boardGap(20));
  });

  it('en una pantalla de pie el tablón usa menos columnas y más filas', () => {
    const l = boardLayout(12, { w: 1100, h: 1250 });
    expect(l.rows).toBeGreaterThan(l.cols);
  });

  it('la pista nueva se queda en grande entre 6,5 y 14 segundos', () => {
    expect(clueMs('corta')).toBe(6500);
    expect(clueMs('x'.repeat(120))).toBe(3500 + 120 * 45);
    expect(clueMs('x'.repeat(900))).toBe(14000);
  });

  it('los hilos de la primera fila suben recto al pasillo y van a su sospechoso', () => {
    const r = stringRoute({ pin: { x: 300, y: 420 }, card: { x: 820, y: 380 }, row: 0, channel: 395, rowGaps: [395, 690], gutters: [40, 480, 900], lane: 2 });
    expect(r).toEqual([{ x: 300, y: 420 }, { x: 300, y: 395 }, { x: 820, y: 395 }, { x: 820, y: 380 }]);
  });

  it('los de filas de abajo suben por el hueco entre columnas más a mano, sin cruzar ninguna nota', () => {
    const r = stringRoute({ pin: { x: 300, y: 700 }, card: { x: 820, y: 380 }, row: 1, channel: 395, rowGaps: [395, 680], gutters: [40, 480, 900], lane: 2 });
    // Sube al pasillo de su fila, va al hueco x=480 (el que menos rodeo da), sube y llega al sospechoso.
    expect(r).toEqual([
      { x: 300, y: 700 },
      { x: 300, y: 680 },
      { x: 480, y: 680 },
      { x: 480, y: 395 },
      { x: 820, y: 395 },
      { x: 820, y: 380 },
    ]);
    // Todos los tramos son horizontales o verticales.
    for (let i = 1; i < r.length; i++) expect(r[i].x === r[i - 1].x || r[i].y === r[i - 1].y).toBe(true);
    // Otro hilo por el mismo sitio va unos píxeles al lado.
    const other = stringRoute({ pin: { x: 300, y: 700 }, card: { x: 820, y: 380 }, row: 1, channel: 395, rowGaps: [395, 680], gutters: [40, 480, 900], lane: 3 });
    expect(other[2].x).toBe(485);
    expect(other[3].y).toBe(400);
  });

  it('el trazado redondea las esquinas y empieza y acaba en la chincheta y en la ficha', () => {
    const d = roundedPath([{ x: 0, y: 100 }, { x: 0, y: 0 }, { x: 100, y: 0 }], 16);
    expect(d).toBe('M0,100 L0,16 Q0,0 16,0 L100,0');
    expect(roundedPath([{ x: 5, y: 5 }])).toBe('');
    // Una esquina corta no se pasa de la mitad del tramo.
    expect(roundedPath([{ x: 0, y: 10 }, { x: 0, y: 0 }, { x: 100, y: 0 }], 16)).toBe('M0,10 L0,5 Q0,0 5,0 L100,0');
  });

  it('el escenario se adapta a tele, iPad tumbado e iPad de pie', () => {
    expect(stageFor(1920, 1080)).toEqual({ w: 1920, h: 1080, k: 1, portrait: false });
    expect(stageFor(3840, 2160).k).toBe(2);
    const h = stageFor(1180, 820);
    expect(h.portrait).toBe(false);
    expect(h.h).toBe(1334);
    expect(h.w * h.k).toBeLessThanOrEqual(1180.01);
    expect(h.h * h.k).toBeLessThanOrEqual(820.01);
    const v = stageFor(820, 1180);
    expect(v).toMatchObject({ w: 1200, portrait: true });
    expect(v.h * v.k).toBeLessThanOrEqual(1180.01);
    expect(v.w * v.k).toBeCloseTo(820, 0);
  });

  it('reconoce un iPad (también el que se hace pasar por Mac) y una tableta Android', () => {
    const ipad = 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15';
    const ipadDesk = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15';
    expect(isTablet(ipad, 5)).toBe(true);
    expect(isTablet(ipadDesk, 5)).toBe(true);
    expect(isTablet(ipadDesk, 0)).toBe(false); // un Mac de verdad
    expect(isTablet('Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 Safari/537.36', 10)).toBe(true);
    expect(isTablet('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile Safari/537.36', 5)).toBe(false);
    expect(isTablet('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', 5)).toBe(false);
  });

  // Agentes de usuario reales de teles: la app va directa al tablón, sin pedir cuenta.
  const TVS = [
    'Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) 76.0.3809.146/6.0 TV Safari/537.36',
    'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/79.0.3945.79 Safari/537.36 WebAppManager',
    'Mozilla/5.0 (Linux; Android 9; AFTMM Build/PS7233) AppleWebKit/537.36 (KHTML, like Gecko) Silk/112.3.1 like Chrome/112.0.5615.213 Safari/537.36',
    'Mozilla/5.0 (Linux; Android 10; BRAVIA 4K VH2 Build/QTG3.200305.006.S292) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.5735.196 Safari/537.36',
    'Mozilla/5.0 (Linux; Andr0id 9; NETTV/4.6.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/80.0 Safari/537.36 PHILIPSTV/1.1.1',
    'Mozilla/5.0 (Linux; VIDAA) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/80.0.3987.162 Safari/537.36 Hisense',
    'Mozilla/5.0 (X11; Linux aarch64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/96.0 Safari/537.36 CrKey/1.56.500000',
  ];
  const NOT_TVS = [
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36',
    'Mozilla/5.0 (Linux; Android 10; HLTE300E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/90.0 Mobile Safari/537.36 Hisense',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
    'Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
  ];
  it('reconoce las teles (y no confunde móviles, tabletas ni ordenadores)', () => {
    for (const ua of TVS) expect(isSmartTv(ua), ua).toBe(true);
    for (const ua of NOT_TVS) expect(isSmartTv(ua), ua).toBe(false);
    // Android TV no es una tableta aunque diga «Android» sin «Mobile».
    expect(isTablet(TVS[3], 0)).toBe(false);
    expect(isPhone(NOT_TVS[0])).toBe(true);
    expect(isPhone(NOT_TVS[1])).toBe(true);
    expect(isPhone(NOT_TVS[3])).toBe(false);
    expect(isPhone(TVS[0])).toBe(false);
  });
});

import { castable, liveCast, openQuestions, tvPresent } from '../src/game/cast';
import { buildCase } from '../src/game/catalog';
import type { RoomState } from '../src/game/types';

describe('enviar a la tele (sin servidor)', () => {
  const c = buildCase({ id: 'europa-1' }, 'es')!;
  const base = { phase: 'playing', players: [{ id: 'p1', seenAt: 1_000_000 }], cast: { taskId: 'x', by: 'p1', at: 1 } } as unknown as RoomState;

  it('qué se puede ver en grande', () => {
    const kinds = Object.fromEntries(c.tasks.map((t) => [t.kind, castable(t)]));
    expect(kinds).toMatchObject({ interview: true, frames: true, confront: true, body: true, read: true, diorama: false, code: false, search: false, blood: false });
  });

  it('la tele cuenta como abierta un minuto desde su última señal', () => {
    expect(tvPresent({ ...base, tvAt: 1_000_000 }, 1_059_000)).toBe(true);
    expect(tvPresent({ ...base, tvAt: 1_000_000 }, 1_061_000)).toBe(false);
    expect(tvPresent(base, 1_000_000)).toBe(false);
  });

  it('lo enviado deja de verse si quien lo mandó desaparece o la partida acaba', () => {
    expect(liveCast(base, 1_050_000)?.taskId).toBe('x');
    expect(liveCast(base, 1_100_000)).toBeNull();
    expect(liveCast({ ...base, phase: 'ended' }, 1_000_000)).toBeNull();
    expect(liveCast({ ...base, players: [] }, 1_000_000)).toBeNull();
  });

  it('solo se sugieren preguntas que se pueden hacer ya', () => {
    const iv = c.tasks.find((t) => t.kind === 'interview')!;
    if (iv.kind !== 'interview') throw new Error();
    const first = openQuestions(iv, []);
    expect(first.every((q) => !q.after)).toBe(true);
    const after = iv.questions.find((q) => q.after);
    if (after) expect(openQuestions(iv, [after.after!]).some((q) => q.id === after.id)).toBe(true);
    expect(openQuestions(iv, iv.answer)).toEqual([]);
  });
});

import { VOTE_SHOW_MS, isTeamVote, redactVote, voteOnTv, voteTally, voters } from '../src/game/vote';
import { sanitizeData } from '../src/game/account';
import { openingScenes } from '../src/screens/TvOpening';
import { finaleScenes } from '../src/screens/TvFinale';

describe('Tele 3 (sin servidor)', () => {
  const c = buildCase({ id: 'europa-2' }, 'es')!;
  const base = (over: Partial<RoomState> = {}): RoomState =>
    ({
      code: 'ABCD',
      rev: 1,
      createdAt: 0,
      updatedAt: 0,
      caseRef: { id: 'europa-2' },
      phase: 'playing',
      players: [
        { id: 'a', name: 'Ana', color: 0, roles: [], joinedAt: 0, seenAt: 1000 },
        { id: 'b', name: 'Bea', color: 1, roles: [], joinedAt: 0, seenAt: 1000 },
      ],
      solved: {},
      hints: [],
      mistakes: 0,
      marks: {},
      accusations: [],
      log: [],
      ...over,
    }) as RoomState;

  it('recuento: los más votados, con empate', () => {
    const [s1, s2, s3] = c.suspects;
    const t = voteTally(c.suspects, { at: 0, by: 'a', ballots: { a: s1.id, b: s2.id, c: s1.id } });
    expect(t.top).toBe(2);
    expect(t.leaders.map((x) => x.id)).toEqual([s1.id]);
    expect(t.rows.find((r) => r.suspect.id === s3.id)!.voters).toEqual([]);
    const tie = voteTally(c.suspects, { at: 0, by: 'a', ballots: { a: s1.id, b: s2.id } });
    expect(tie.leaders.map((x) => x.id)).toEqual([s1.id, s2.id]);
    expect(voteTally(c.suspects, { at: 0, by: 'a', ballots: {} }).leaders).toEqual([]);
  });

  it('cada uno ve solo su voto hasta abrir los sobres', () => {
    const s = base({ vote: { at: 0, by: 'a', ballots: { a: 'x', b: 'y' } } });
    expect(redactVote(s, 'a').vote!.ballots).toEqual({ a: 'x', b: '' });
    expect(redactVote(s).vote!.ballots).toEqual({ a: '', b: '' });
    expect(s.vote!.ballots).toEqual({ a: 'x', b: 'y' });
    const shown = base({ vote: { at: 0, by: 'a', ballots: { a: 'x', b: 'y' }, revealedAt: 5 } });
    expect(redactVote(shown, 'a').vote!.ballots).toEqual({ a: 'x', b: 'y' });
  });

  it('en la votación en equipo no hay sobres: todos ven todos los votos desde el principio', () => {
    const s = base({ vote: { at: 0, by: 'a', mode: 'team', ballots: { a: 'x', b: 'y' } } });
    expect(isTeamVote(s.vote)).toBe(true);
    expect(isTeamVote(base({ vote: { at: 0, by: 'a', ballots: {} } }).vote)).toBe(false);
    expect(redactVote(s, 'a').vote!.ballots).toEqual({ a: 'x', b: 'y' });
    expect(redactVote(s).vote!.ballots).toEqual({ a: 'x', b: 'y' });
  });

  it('el ajuste de votación se guarda en la cuenta (secreta si no es «team»)', () => {
    const d = (voteMode: unknown) => sanitizeData({ profile: { name: 'Ana', lang: 'es', voteMode }, badges: [], assigned: [] })!.profile.voteMode;
    expect(d('team')).toBe('team');
    expect(d('secret')).toBe('secret');
    expect(d(undefined)).toBe('secret');
    expect(d('<script>')).toBe('secret');
  });

  it('votan los que están conectados (o ya votaron); la tele enseña el resultado un minuto', () => {
    const s = base({ vote: { at: 0, by: 'a', ballots: {} } });
    expect(voters(s, 2000).map((p) => p.id)).toEqual(['a', 'b']);
    expect(voters(s, 200_000).map((p) => p.id)).toEqual([]);
    expect(voters(base({ vote: { at: 0, by: 'a', ballots: { b: 'x' } } }), 200_000).map((p) => p.id)).toEqual(['b']);
    expect(voteOnTv(s, 10)).toBe(true);
    const shown = base({ vote: { at: 0, by: 'a', ballots: {}, revealedAt: 100 } });
    expect(voteOnTv(shown, 100 + VOTE_SHOW_MS - 1)).toBe(true);
    expect(voteOnTv(shown, 100 + VOTE_SHOW_MS + 1)).toBe(false);
  });

  it('apertura y reconstrucción: una escena por párrafo, con duraciones razonables', () => {
    const op = openingScenes(c);
    expect(op.filter((x) => x.k === 'intro')).toHaveLength(c.intro.length);
    expect(op.map((x) => x.k)).toEqual(['presents', 'title', ...c.intro.map(() => 'intro'), 'victim', 'suspects', 'team']);
    const total = op.reduce((a, x) => a + x.ms, 0);
    expect(total).toBeGreaterThan(20_000);
    expect(total).toBeLessThan(90_000);
    const fin = finaleScenes(c);
    expect(fin.map((x) => x.k)).toEqual(['title', ...c.solution.story.map(() => 'story'), 'lineup']);
    for (const x of fin) expect(x.ms).toBeGreaterThanOrEqual(4500);
    // Con pistas clave, una sola escena más, justo antes de la historia y de menos de 11 s.
    const keys = finaleScenes(c, undefined, undefined, 3);
    expect(keys.map((x) => x.k)).toEqual(['title', 'keys', ...c.solution.story.map(() => 'story'), 'lineup']);
    expect(keys[1].ms).toBeGreaterThan(8000);
    expect(keys[1].ms).toBeLessThan(11_000);
  });
});

describe('letra grande en la tele (fase 47D)', () => {
  const ids = Array.from({ length: 40 }, (_, i) => `p${i}`); // De la más nueva a la más vieja.

  it('el corcho tiene un tope de notas, según el sitio', () => {
    expect(boardCap({ w: 1770, h: 700 })).toBe(TV_MAX_NOTES);
    expect(boardCap({ w: 1170, h: 700 })).toBe(12);
    expect(boardCap({ w: 300, h: 200 })).toBe(6);
  });

  it('se quedan las que tienen hilo y las más nuevas', () => {
    const got = pickNotes(ids, new Set(['p30', 'p39', 'no-existe']), 12);
    expect(got.size).toBe(12);
    expect([...got]).toEqual(expect.arrayContaining(['p30', 'p39', 'p0', 'p1', 'p9']));
    expect(got.has('p10')).toBe(false);
    expect(got.has('no-existe')).toBe(false);
  });

  it('ningún hilo se esconde, y las tres últimas siempre salen', () => {
    const strung = new Set(ids.slice(20));
    const got = pickNotes(ids, strung, 12);
    expect(got.size).toBe(23);
    for (const id of [...strung, 'p0', 'p1', 'p2']) expect(got.has(id)).toBe(true);
    expect(pickNotes(ids.slice(0, 5), new Set(), 12).size).toBe(5);
  });

  it('el nombre de pila va en grande; los compuestos y los tratamientos no se parten', () => {
    expect(splitName('Lucas Barrachina')).toEqual(['Lucas', 'Barrachina']);
    expect(splitName('Mari Carmen Ortega')).toEqual(['Mari Carmen', 'Ortega']);
    expect(splitName('Ignacio Ruiz de la Prada')).toEqual(['Ignacio', 'Ruiz de la Prada']);
    expect(splitName('Montserrat')).toEqual(['Montserrat', '']);
  });
});

describe('nombres de las fichas de la tele', () => {
  // Letra de máquina: unos 0,57 em por carácter.
  const w = (t: string, px: number) => t.length * px * 0.57;
  const vhs = ['Carmen Valdés', 'Andrés Vigil', 'Charo Menéndez', 'Julio Cienfuegos', 'Fernando Llaneza', 'Begoña Suárez', 'Toni Arango'];

  it('cuatro fichas a todo lo ancho caben con la foto al lado; siete, no', () => {
    expect(namesFit(vhs.slice(0, 4), 1780, true, 92, w)).toBe(true);
    expect(namesFit(vhs, 1780, true, 92, w)).toBe(false);
  });

  it('un solo nombre largo basta para cambiar todas las fichas, y un apellido también', () => {
    expect(namesFit(['Ana Gil', 'Lola Montes', 'Quim Roig', 'Mari Carmen Rius'], 1180, true, 92, w)).toBe(false);
    expect(namesFit(['Ana Gil', 'Lola Montes', 'Quim Roig', 'Eva Rius'], 1180, true, 92, w)).toBe(true);
    expect(namesFit(['Ana Gil', 'Lola Montes', 'Quim Roig', 'Eva Etxeberria Goikoetxea'], 1180, true, 92, w)).toBe(false);
  });

  it('con la foto encima hay más sitio', () => {
    expect(namesFit(vhs.slice(0, 4), 1000, false, 116, w)).toBe(true);
    expect(namesFit(vhs, 1000, false, 116, w)).toBe(false);
  });
});
