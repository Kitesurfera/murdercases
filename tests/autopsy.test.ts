import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parsePack } from '../src/ar/autopsyData';
import { Pose, type V3 } from '../src/ar/autopsyPose';
import { hitSpot, planMarks } from '../src/ar/autopsyMarks';
import { TRAY_ITEMS } from '../src/ar/autopsyTray';
import { BUILTIN_REFS, buildCase } from '../src/game/catalog';
import { generateCase } from '../src/game/gen';
import { GEN_VERSION } from '../src/game/gen/data';
import type { BodyTask, Case, Difficulty } from '../src/game/types';
import { faceOf } from '../src/ui/face';
import check from './data/autopsy-pose.json';

const read = (f: string) => {
  const b = readFileSync(`src/ar/autopsy/${f}.bin`);
  return parsePack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
};
const body = read('cuerpo');
const inside = read('interior');

describe('modelos de la autopsia', () => {
  it('están completos y pesan poco', () => {
    expect(Object.keys(body.mesh).sort()).toEqual(['beard', 'bun', 'cap', 'curly', 'fan', 'goatee', 'mustache', 'receding', 'short', 'skin']);
    expect(Object.keys(inside.mesh).sort()).toEqual(['bone', 'brain', 'gut', 'heart', 'kidney', 'liver', 'lungs', 'stomach', 'trachea']);
    expect(Object.keys(body.cloth).sort()).toEqual(['bandF', 'proneF', 'proneM', 'sheetF', 'sheetM']);
    for (const m of [...Object.values(body.mesh), ...Object.values(inside.mesh)]) {
      const n = m.pos.length / 3;
      expect(m.idx.every((i) => i < n)).toBe(true);
      expect(m.pos.every(Number.isFinite)).toBe(true);
    }
    expect(readFileSync('src/ar/autopsy/cuerpo.bin').length).toBeLessThan(1_150_000);
    expect(readFileSync('src/ar/autopsy/interior.bin').length).toBeLessThan(1_100_000);
  });

  it('la postura es la misma con la que cayeron los paños', () => {
    for (const p of check.poses) {
      const [female, build, prone, twist] = p.a as [boolean, number, boolean, [number, number]];
      const pose = new Pose(body.mesh.skin.pos, body.joints, { female, build, prone, twist });
      expect(Math.abs(pose.drop[0] - p.K[0])).toBeLessThan(0.004);
      expect(Math.abs(pose.lift - p.lift)).toBeLessThan(0.002);
      check.rest.forEach((r, i) => {
        const q = pose.at(r as V3);
        for (let c = 0; c < 3; c++) expect(Math.abs(q[c] - p.out[i][c]), `${p.a} ${i}`).toBeLessThan(0.002);
      });
    }
  });
});

const cases: Case[] = [
  ...BUILTIN_REFS.map((r) => buildCase(r, 'es')!),
  ...Array.from({ length: 60 }, (_, i) => generateCase({ seed: 1000 + i * 37, difficulty: ((i % 4) + 1) as Difficulty, minutes: 60, v: GEN_VERSION }, 'es')),
];
const autopsies = cases.flatMap((c) => c.tasks.filter((t): t is BodyTask => t.kind === 'body').map((task) => ({ c, task })));

describe('las señales de cada caso, en el cuerpo 3D', () => {
  it('cada zona de la respuesta enseña algo', () => {
    expect(autopsies.length).toBeGreaterThan(60);
    for (const { c, task } of autopsies) {
      const p = planMarks(task.marks, faceOf(c.victim).female, task.answer);
      const shown = new Set<string>([...p.decals.map((d) => d.zone), ...p.lesions.map((l) => l.zone), ...p.behind]);
      if (p.lips !== 'normal' || p.petechiae) shown.add('head');
      if (p.nails !== 'normal' || p.blood.L || p.blood.R || p.button) shown.add('hands');
      if (p.watch) shown.add('arms').add('hands');
      if (p.tray) shown.add('pocket');
      for (const z of task.answer) expect(shown.has(z), `${c.id}: ${z}`).toBe(true);
      expect(p.decals.length, c.id).toBeLessThanOrEqual(24);
    }
  });

  it('lo que está en la nuca o en la espalda sale por detrás', () => {
    for (const { c, task } of autopsies) {
      const p = planMarks(task.marks, faceOf(c.victim).female, task.answer);
      for (const r of task.regions)
        if (task.answer.includes(r.id) && /en la nuca|(en|por) la espalda/i.test(r.finding) && !p.cherry) expect(p.behind, `${c.id}: ${r.finding}`).toContain(r.id);
    }
  });

  it('los objetos de la bandeja existen', () => {
    for (const { c, task } of autopsies)
      for (const m of task.marks ?? []) {
        if (m.zone !== 'pocket' || !m.art) continue;
        for (const it of m.art.split(/[ ,]+/)) expect(TRAY_ITEMS, `${c.id}: ${it}`).toContain(it.split(':')[0]);
      }
  });

  it('ninguna señal queda debajo de la sábana', () => {
    const lim = { M: 0.16, F: 0.17 };
    for (const { c, task } of autopsies) {
      const female = faceOf(c.victim).female;
      for (const d of planMarks(task.marks, female, task.answer).decals) {
        if (d.spot.from === 'arm') continue;
        const { p } = hitSpot(body.mesh.skin, d.spot);
        const under = p[0] < lim[female ? 'F' : 'M'] && p[0] > -0.31;
        expect(under, `${c.id}: ${d.kind} ${d.zone} x=${p[0].toFixed(3)}`).toBe(false);
      }
    }
  });
});
