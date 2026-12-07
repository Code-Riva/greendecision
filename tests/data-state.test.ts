import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { Project, Result } from '@/types';
import publicReproducibilityHashes from './public-reproducibility-hashes.json';
import { alternativesCsv, csvText, parseCsv, previewAlternativesCsv } from '@/lib/csv';
import { eligibilityCsv, parseProjectJson, projectJson, rankingCsv, reportHtml, sensitivityCsv, sensitivityDetailsCsv } from '@/lib/export';
import { createCustomProject, createResearchProject } from '@/lib/presets';
import { evaluateProject } from '@/lib/evaluate';
import { analyzeSensitivity } from '@/lib/sensitivity';
import { ProjectRepository, STORAGE_KEY, type StoragePort } from '@/lib/storage';
import { reviseProject } from '@/lib/projects';
import { validateProject } from '@/lib/validation';

function unwrap<T>(result: Result<T>): T { if (!result.ok) throw new Error(JSON.stringify(result.issues)); return result.value; }
function custom(): Project { const p = createCustomProject(); p.alternatives = [{ id: 'B', label: 'B', values: { K1: 75, K2: 2500000 } }, { id: 'A', label: 'A', values: { K1: 90, K2: 1000000 } }]; return p; }
class MemoryStorage implements StoragePort {
  values = new Map<string, string>();
  writes = 0;
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.writes++; this.values.set(key, value); }
}

describe('public reproducibility sources remain immutable and exclude private PDF', () => {
  it('matches all ten retained public SHA-256 hashes and excludes private manuscript PDF', () => {
    expect(Object.keys(publicReproducibilityHashes)).toHaveLength(10);
    expect(publicReproducibilityHashes).not.toHaveProperty('Makalah IEEE DSS.pdf');
    expect(existsSync('Makalah IEEE DSS.pdf')).toBe(false);
    for (const [path, hash] of Object.entries(publicReproducibilityHashes)) {
      expect(createHash('sha256').update(readFileSync(path)).digest('hex'), path).toBe(hash);
    }
  });
});
describe('CSV boundaries and atomic previews', () => {
  it('reads BOM, commas, escaped quotes, CRLF, multiline fields and preserved flags', () => {
    const rows = unwrap(parseCsv('\uFEFFID,label,flags\r\nA,"Nama, ""Laundry""\nUtama",0011\r\n'));
    expect(rows).toEqual([{ ID: 'A', label: 'Nama, "Laundry"\nUtama', flags: '0011' }]);
  });
  it.each(['', 'ID,ID\nA,B', 'ID,label\nA', 'ID,label\nA,"unclosed', 'ID,label\nA,"closed"oops', 'ID,label\nA,a"b'])('rejects malformed CSV %#', text => expect(parseCsv(text).ok).toBe(false));
  it('round-trips all raw research and custom inputs, never loading result columns', () => {
    const p = createResearchProject(), preview = previewAlternativesCsv(alternativesCsv(p), p);
    expect(preview.issues).toEqual([]); expect(preview.alternatives).toEqual(p.alternatives);
    const fromRoot = previewAlternativesCsv(readFileSync('Dataset_Simulasi_20_Laundry.csv', 'utf8'), p);
    expect(fromRoot.issues).toEqual([]); expect(fromRoot.alternatives).toEqual(p.alternatives);
    const c = custom(); expect(previewAlternativesCsv(alternativesCsv(c), c).alternatives).toEqual(c.alternatives);
  });
  it('flags missing/bad numeric fields, duplicate IDs, invalid raw data and boolean tech', () => {
    const p = custom(), before = projectJson(p);
    const bad = previewAlternativesCsv('ID,label,K1,K2\nA,Alpha,,5\nA,Beta,NaN,10', p);
    expect(bad.issues.length).toBeGreaterThanOrEqual(3); expect(projectJson(p)).toBe(before);
    const research = createResearchProject(), raw = alternativesCsv(research);
    const rows = unwrap(parseCsv(raw)), headers = Object.keys(rows[0]); rows[0].tech = 'False'; rows[0].flags = '0011';
    const boolCsv = csvText([headers, ...rows.map(r => headers.map(h => r[h]))]);
    const preview = previewAlternativesCsv(boolCsv, research); expect(preview.issues).toEqual([]); expect(preview.alternatives[0].raw!.tech).toBe(0); expect(preview.alternatives[0].raw!.flags).toBe('0011');
    rows[0].e0 = '0'; expect(previewAlternativesCsv(csvText([headers, ...rows.map(r => headers.map(h => r[h]))]), research).issues.length).toBeGreaterThan(0);
  });
  it('accepts the tested 1000-row limit and refuses 1001 without truncation', () => {
    const p = custom(), csv = (count: number) => 'ID,label,K1,K2\n' + Array.from({ length: count }, (_, i) => `X${i},Test,50,100`).join('\n');
    const valid = previewAlternativesCsv(csv(1000), p); expect(valid.issues).toEqual([]); expect(valid.alternatives).toHaveLength(1000);
    const invalid = previewAlternativesCsv(csv(1001), p); expect(invalid.rowCount).toBe(1001); expect(invalid.alternatives).toEqual([]); expect(invalid.issues).not.toEqual([]);
    p.alternatives = valid.alternatives; expect(evaluateProject(p, 'custom').ranking).toHaveLength(1000);
  });
  it('escapes untrusted spreadsheet formula text while preserving numeric negatives', () => {
    const encoded = csvText([['=SUM(1,2)', '+cmd', '-cmd', '@cmd', ' \t=cmd', -1.2, null, true]]);
    expect(encoded).toContain('"\'=SUM(1,2)"'); expect(encoded).toContain('"\'+cmd"'); expect(encoded).toContain('"\'-cmd"'); expect(encoded).toContain('"\'@cmd"'); expect(encoded).toContain('"-1.2"'); expect(encoded).toContain('"True"'.toLowerCase());
  });
});
describe('JSON and current export integrity', () => {
  it('round-trips research/custom inputs and rejects future, malformed and orphaned payloads', () => {
    for (const p of [createResearchProject(), custom()]) expect(unwrap(parseProjectJson(projectJson(p)))).toEqual(p);
    expect(parseProjectJson('{').ok).toBe(false); expect(parseProjectJson('{"schemaVersion":2}').ok).toBe(false);
    const p = custom(); p.profiles[0].matrix[0][1] = 2; expect(parseProjectJson(projectJson(p)).ok).toBe(false);
    p.profiles[0].matrix[1][0] = .5; p.criteria[0].upper = p.criteria[0].lower; expect(parseProjectJson(projectJson(p)).ok).toBe(false);
    p.criteria[0].upper = 100; p.profiles[0].rules.push({ id: 'r', criterionId: 'orphan', op: 'gt', threshold: 0 }); expect(validateProject(p).ok).toBe(false);
    expect(validateProject(null).ok).toBe(false);
  });
  it('exports exact current fixture scores and row counts with metadata', () => {
    const p = createResearchProject(), e = evaluateProject(p, 'CSR'), s = unwrap(analyzeSensitivity(e, .2, true));
    const ranking = unwrap(parseCsv(unwrap(rankingCsv(p, e)))); expect(ranking).toHaveLength(15); expect(ranking[0].ID).toBe('A02'); expect(Number(ranking[0].Score)).toBe(e.ranking[0].score); expect(ranking[0].Math_version).toBe('math-v1');
    expect(unwrap(parseCsv(unwrap(eligibilityCsv(p, e))))).toHaveLength(20);
    expect(unwrap(parseCsv(unwrap(sensitivityCsv(p, e, s))))).toHaveLength(14);
    expect(unwrap(parseCsv(unwrap(sensitivityDetailsCsv(p, e, s))))).toHaveLength(210);
    const changed = reviseProject(p, current => ({ ...current, name: 'Changed' }));
    expect(rankingCsv(changed, e).ok).toBe(false); expect(sensitivityCsv(changed, e, s).ok).toBe(false); expect(reportHtml(changed, e).ok).toBe(false);
    const differentProfile = evaluateProject(p, 'Investor'); expect(sensitivityCsv(p, differentProfile, s).ok).toBe(false);
  });
  it('blocks inconsistent exports and permits empty eligibility reports', () => {
    const p = custom(); p.criteria.push({ ...p.criteria[0], id: 'K3' }); p.profiles[0].criterionIds.push('K3'); p.profiles[0].matrix = [[1, 9, 1 / 9], [1 / 9, 1, 9], [9, 1 / 9, 1]];
    const e = evaluateProject(p, 'custom'); expect(rankingCsv(p, e).ok).toBe(false); expect(eligibilityCsv(p, e).ok).toBe(false);
    const empty = createResearchProject(); empty.alternatives.forEach(a => { a.raw!.tech = 0; }); const noEligible = evaluateProject(empty, 'CSR'); expect(rankingCsv(empty, noEligible).ok).toBe(false); expect(eligibilityCsv(empty, noEligible).ok).toBe(true); expect(reportHtml(empty, noEligible).ok).toBe(true);
  });
  it('rejects stale exports even when a caller changes inputs without incrementing revision', () => {
    const p = custom(), e = evaluateProject(p, 'custom'), s = unwrap(analyzeSensitivity(e));
    p.criteria[0].upper = 200;
    expect(rankingCsv(p, e).ok).toBe(false); expect(eligibilityCsv(p, e).ok).toBe(false); expect(reportHtml(p, e).ok).toBe(false);
    const current = evaluateProject(p, 'custom'); expect(sensitivityCsv(p, current, s).ok).toBe(false);
    expect(rankingCsv(p, current).ok).toBe(true);
  });
  it('escapes HTML injection and includes calculation/report metadata', () => {
    const p = custom(); p.name = '<script>bad()</script>'; p.assumptions = '<img src=x onerror=bad()>'; p.alternatives[0].label = '<iframe src=evil>';
    const e = evaluateProject(p, 'custom'), report = unwrap(reportHtml(p, e));
    expect(report).not.toContain('<script>'); expect(report).not.toContain('<img'); expect(report).not.toContain('<iframe'); expect(report).toContain('&lt;script&gt;'); expect(report).toContain('math-v1'); expect(report).toContain('Jejak perhitungan'); expect(report).toContain(p.updatedAt);
  });
});
describe('validated local-only project repository', () => {
  it('CRUD, reload, revision, duplicate, reset and import preserve real inputs', () => {
    const storage = new MemoryStorage(), repository = new ProjectRepository();
    expect(repository.getSnapshot().ready).toBe(false); expect(repository.addProject(custom()).ok).toBe(false);
    repository.hydrate(storage); const p = createResearchProject(); expect(repository.addProject(p).ok).toBe(true); expect(repository.addProject(p).ok).toBe(false);
    repository.updateProject(p.id, current => { current.alternatives[0].raw!.kg = 1; return { ...current, name: 'Edited' }; });
    expect(repository.getSnapshot().projects[0].revision).toBe(1); expect(p.alternatives[0].raw!.kg).toBe(2400);
    const loaded = new ProjectRepository(); loaded.hydrate(storage); expect(loaded.getSnapshot().projects).toEqual(repository.getSnapshot().projects);
    const copyId = loaded.duplicateProject(p.id)!; expect(copyId).not.toBe(p.id); expect(loaded.getSnapshot().projects).toHaveLength(2);
    loaded.resetResearchProject(p.id); const restored = loaded.getSnapshot().projects.find(x => x.id === p.id)!; expect(restored.revision).toBe(0); expect(restored.alternatives[0].raw!.kg).toBe(2400); expect(restored.name).toBe('Edited');
    const imported = unwrap(loaded.importProject(projectJson(p))); expect(imported.id).not.toBe(p.id); loaded.deleteProject(copyId); expect(loaded.getSnapshot().projects.some(x => x.id === copyId)).toBe(false);
    expect(loaded.duplicateProject('missing')).toBeNull(); expect(() => loaded.updateProject('missing', p => p)).toThrow();
  });
  it('rejects invalid imports/updates atomically and keeps user edits independent of fixtures', () => {
    const repo = new ProjectRepository(); repo.hydrate(new MemoryStorage()); const p = custom(); repo.addProject(p);
    const before = repo.getSnapshot(); expect(repo.importProject('invalid').ok).toBe(false); expect(repo.getSnapshot()).toBe(before);
    expect(() => repo.updateProject(p.id, current => ({ ...current, name: '' }))).toThrow(); expect(repo.getSnapshot()).toBe(before);
    repo.updateProject(p.id, current => ({ ...current, alternatives: current.alternatives.map(a => ({ ...a, values: { ...a.values, K1: null } })) }));
    expect(evaluateProject(repo.getSnapshot().projects[0], 'custom').status).toBe('empty');
  });
  it('preserves corrupt/future storage without silent overwrite', () => {
    for (const text of ['invalid', '{"schemaVersion":2,"projects":[]}']) {
      const storage = new MemoryStorage(); storage.values.set(STORAGE_KEY, text); const repo = new ProjectRepository(); repo.hydrate(storage);
      expect(repo.getSnapshot().storageError).toBeTruthy(); repo.addProject(custom()); expect(storage.getItem(STORAGE_KEY)).toBe(text); expect(storage.writes).toBe(0); expect(repo.getSnapshot().projects).toHaveLength(1);
    }
  });
  it('exposes quota/read failures and retains usable memory state', () => {
    const failingWrite: StoragePort = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
    const repo = new ProjectRepository(); repo.hydrate(failingWrite); const p = custom(); expect(repo.addProject(p).ok).toBe(true); expect(repo.getSnapshot().storageError).toContain('memori'); expect(repo.getSnapshot().projects[0]).toEqual(p);
    const readFailure = new ProjectRepository(); readFailure.hydrate({ getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } }); expect(readFailure.getSnapshot().ready).toBe(true); expect(readFailure.getSnapshot().storageError).toBeTruthy();
  });
});
