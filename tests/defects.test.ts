import { describe, expect, it } from 'vitest';
import type { CalculationRow, Project, Result } from '@/types';
import { createCustomProject, createResearchProject, isResearchBaseline } from '@/lib/presets';
import { parseProjectJson, projectJson, reportHtml } from '@/lib/export';
import { evaluateProject } from '@/lib/evaluate';
import { ProjectRepository, STORAGE_KEY } from '@/lib/storage';
import { rankRows } from '@/lib/saw';
import { spearman } from '@/lib/sensitivity';
import { alternativesCsv, criterionCsvColumn, parseCsv, previewAlternativesCsv } from '@/lib/csv';
import { MAX_TEXT_LENGTH } from '@/lib/validation';

function unwrap<T>(result: Result<T>): T { if (!result.ok) throw new Error(JSON.stringify(result.issues)); return result.value; }
function memory() { const values = new Map<string, string>(); return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } }; }

describe('QA-01: immutable research provenance', () => {
  it('preserves a genuine baseline with different project identity/name/timestamps', () => {
    const p = createResearchProject('Imported baseline'); p.updatedAt = '2026-12-07T01:00:00.000Z';
    const imported = unwrap(parseProjectJson(projectJson(p)));
    expect(imported.revision).toBe(0); expect(imported.synthetic).toBe(true); expect(isResearchBaseline(imported)).toBe(true);
  });
  it.each([
    ['raw input', (p: Project) => { p.alternatives[0].raw!.kg = p.alternatives[0].raw!.kg! * 2; }],
    ['bounds', (p: Project) => { p.criteria[0].upper = 60; }],
    ['policy', (p: Project) => { p.parameters!.min_dscr = 0; }],
    ['preferences', (p: Project) => { p.profiles[0].matrix[0][1] = 2; p.profiles[0].matrix[1][0] = .5; }],
    ['assumptions', (p: Project) => { p.assumptions = 'Altered assumptions'; }],
    ['candidate label', (p: Project) => { p.alternatives[0].label = 'Altered'; }],
  ] as const)('marks a revision-zero modified %s as modified and synthetic', (_name, edit) => {
    const p = createResearchProject(); edit(p); p.synthetic = false;
    const imported = unwrap(parseProjectJson(projectJson(p)));
    expect(imported.revision).toBe(1); expect(imported.synthetic).toBe(true); expect(isResearchBaseline(imported)).toBe(false);
    const report = unwrap(reportHtml(imported, evaluateProject(imported, 'Investor')));
    expect(report).toContain('DIMODIFIKASI'); expect(report).toContain('Data SINTETIS'); expect(report).not.toContain('Data pengguna');
  });
  it('repairs synthetic metadata at import and local-storage hydration without resetting revisions', () => {
    const p = createResearchProject(); p.synthetic = false; p.revision = 8;
    const imported = unwrap(parseProjectJson(projectJson(p))); expect(imported.synthetic).toBe(true); expect(imported.revision).toBe(8);
    p.revision = 0; p.alternatives[0].raw!.kg = 4800;
    const storage = memory(); storage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 1, projects: [p] }));
    const repo = new ProjectRepository(); repo.hydrate(storage); expect(repo.getSnapshot().projects[0].revision).toBe(1); expect(repo.getSnapshot().projects[0].synthetic).toBe(true);
    const copy = unwrap(repo.importProject(projectJson(p))); expect(copy.revision).toBe(1); expect(copy.synthetic).toBe(true); expect(copy.id).not.toBe(p.id);
  });
  it('rejects unknown preset claims and research claims on a custom project', () => {
    const p = createResearchProject(); p.presetVersion = 'research-v999'; expect(parseProjectJson(projectJson(p)).ok).toBe(false);
    const c = createCustomProject(); c.presetVersion = 'research-v1'; expect(parseProjectJson(projectJson(c)).ok).toBe(false);
  });
});

function row(id: string, score: number): CalculationRow {
  return { id, label: id, status: 'eligible', reasons: [], values: {}, derived: null, normalized: [score], clipped: [false], contributions: null, score: null, rank: null };
}
describe('QA-02: statistical midranks are independent of epsilon competition ranks', () => {
  it('returns rho=1 for unchanged strict order despite a chain of epsilon display ties', () => {
    const base = rankRows([row('A', .8), row('B', .8 - 7.5e-13), row('C', .8 - 1.5e-12), row('D', .2)], [1]);
    const scenario = rankRows([row('A', .9), row('B', .8), row('C', .7), row('D', .1)], [1]);
    expect(base.map(r => r.rank)).toEqual([1, 1, 2, 4]); expect(spearman(base, scenario)).toBe(1);
    expect(spearman([...base].reverse(), scenario)).toBe(1);
  });
  it('averages exact tied positions, aligns by ID and returns null for no rank variance', () => {
    const base = rankRows([row('A', .9), row('B', .9), row('C', .5)], [1]);
    const scenario = rankRows([row('A', .9), row('B', .5), row('C', .5)], [1]);
    expect(spearman(base, [...scenario].reverse())).toBeCloseTo(.5, 14);
    expect(spearman(rankRows([row('A', .5), row('B', .5)], [1]), rankRows([row('A', .5), row('B', .5)], [1]))).toBeNull();
    expect(spearman(base.slice(0, 1), scenario.slice(0, 1))).toBeNull();
  });
});

describe('QA-03: recoverable laundry drafts keep invalid candidates out of ranking', () => {
  it.each([
    ['missing kg', (p: Project) => { p.alternatives[0].raw!.kg = null; }],
    ['zero denominator input', (p: Project) => { p.alternatives[0].raw!.e0 = 0; }],
    ['negative quantity', (p: Project) => { p.alternatives[0].raw!.kg = -1; }],
    ['invalid readiness flags', (p: Project) => { p.alternatives[0].raw!.flags = '101'; }],
  ] as const)('round-trips a saved draft with %s through JSON and reload', (_name, edit) => {
    const p = createResearchProject(); edit(p);
    const first = new ProjectRepository(); first.hydrate(memory()); const saved = unwrap(first.addProject(p));
    const storage = memory(), restored = new ProjectRepository(); restored.hydrate(storage);
    const imported = unwrap(restored.importProject(projectJson(saved)));
    expect(imported.alternatives[0].raw).toEqual(saved.alternatives[0].raw);
    const reloaded = new ProjectRepository(); reloaded.hydrate(storage); const recovered = reloaded.getSnapshot().projects[0];
    const e = evaluateProject(recovered, 'Investor'); expect(e.rows[0].status).toBe('invalid'); expect(e.rows[0].score).toBeNull(); expect(e.rows[0].rank).toBeNull(); expect(e.ranking.some(r => r.id === 'A01')).toBe(false);
  });
  it('still rejects nonfinite JSON numbers, wrong schema, broken matrix and missing raw objects', () => {
    const p = createResearchProject(); expect(parseProjectJson(projectJson(p).replace('"kg": 2400', '"kg": 1e309')).ok).toBe(false);
    expect(parseProjectJson('{"schemaVersion":2}').ok).toBe(false);
    p.profiles[0].matrix[0][1] = 3; expect(parseProjectJson(projectJson(p)).ok).toBe(false);
    p.profiles[0].matrix[0][1] = 1; delete p.alternatives[0].raw; expect(parseProjectJson(projectJson(p)).ok).toBe(false);
  });
});

describe('QA-04: collision-free criterion CSV headers', () => {
  it.each(['ID', 'label', 'criterion:ID', '=SUM(1,2)', '+bonus', '@risk', 'Nama,"Kriteria"', 'Energi hijau'])('round-trips an accepted custom criterion ID %s', id => {
    const p = createCustomProject(); p.criteria[0].id = id; p.profiles[0].criterionIds[0] = id;
    p.alternatives = [{ id: 'A', label: 'Alpha', values: { [id]: 50, K2: 100 } }];
    expect(evaluateProject(p, 'custom').status).toBe('valid');
    const encoded = alternativesCsv(p), table = unwrap(parseCsv(encoded)); expect(Object.keys(table[0])).toHaveLength(4);
    const preview = previewAlternativesCsv(encoded, p); expect(preview.issues).toEqual([]); expect(preview.alternatives).toEqual(p.alternatives);
  });
  it('keeps escaped prefixes distinct and preserves legacy safe columns', () => {
    const ids = ['ID', 'label', 'criterion:ID', 'criterion:criterion:ID', '=x', 'K1'];
    expect(new Set(ids.map(criterionCsvColumn)).size).toBe(ids.length);
    const p = createCustomProject(); expect(previewAlternativesCsv('ID,label,K1,K2\nA,Alpha,50,100', p).issues).toEqual([]);
    expect(criterionCsvColumn('K1')).toBe('K1');
  });
});

describe('QA-05: CSV preview shares storage text validation', () => {
  it.each(['ID', 'label'] as const)('accepts the maximum length and rejects one extra character in %s before apply', column => {
    const p = createCustomProject();
    const csv = (length: number) => `ID,label,K1,K2\n${column === 'ID' ? 'x'.repeat(length) : 'A'},${column === 'label' ? 'x'.repeat(length) : 'Alpha'},50,100`;
    const valid = previewAlternativesCsv(csv(MAX_TEXT_LENGTH), p); expect(valid.issues).toEqual([]);
    const repo = new ProjectRepository(); repo.hydrate(memory()); repo.addProject(p);
    expect(() => repo.updateProject(p.id, current => ({ ...current, alternatives: valid.alternatives }))).not.toThrow();
    const before = repo.getSnapshot(); const invalid = previewAlternativesCsv(csv(MAX_TEXT_LENGTH + 1), p);
    expect(invalid.issues.some(i => i.path === `csv.row2.${column}` && i.message.includes(String(MAX_TEXT_LENGTH)))).toBe(true);
    expect(repo.getSnapshot()).toBe(before);
  });
});
