import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseProjectJson, projectJson, reportHtml } from '@/lib/export';
import { evaluateProject } from '@/lib/evaluate';
import { isResearchBaseline } from '@/lib/presets';
import { ProjectRepository } from '@/lib/storage';

const text = readFileSync('Demo_GreenDecision.json', 'utf8');
function demo() { const r = parseProjectJson(text); if (!r.ok) throw new Error(JSON.stringify(r.issues)); return r.value; }

describe('release JSON demonstration, separate from the immutable research dataset', () => {
  it('imports actual schema, preserves synthetic/modified provenance and round-trips inputs without computed outputs', () => {
    const p = demo(); expect(p.name).toBe('Seleksi Pendanaan UMKM Laundry Bandung');
    expect(p.synthetic).toBe(true); expect(p.revision).toBe(1); expect(isResearchBaseline(p)).toBe(false);
    expect(p.assumptions).toContain('bukan dataset baseline');
    expect(p.alternatives.map(a => [a.id, a.label])).toEqual([
      ['B01', 'Aurora Laundry'], ['B02', 'Emerald Laundry'], ['B03', 'Sapphire Laundry'],
      ['B04', 'Natura Laundry'], ['B05', 'Crystal Laundry'], ['B06', 'Lotus Laundry'],
    ]);
    for (const a of p.alternatives) { expect(a.values).toEqual({}); expect(a).not.toHaveProperty('score'); expect(a).not.toHaveProperty('rank'); }
    const roundTrip = parseProjectJson(projectJson(p)); expect(roundTrip).toEqual({ ok: true, value: p });
    const repo = new ProjectRepository(); repo.hydrate(null);
    const imported = repo.importProject(text); expect(imported.ok).toBe(true);
    if (!imported.ok) throw new Error('Demo import failed');
    expect(imported.value.id).not.toBe(p.id); expect(imported.value.revision).toBe(1); expect(imported.value.synthetic).toBe(true);
    const report = reportHtml(imported.value, evaluateProject(imported.value, 'Investor'));
    expect(report.ok).toBe(true); if (report.ok) { expect(report.value).toContain('DIMODIFIKASI'); expect(report.value).toContain('Data SINTETIS'); }
  });

  it.each([
    { profile: 'Investor', ids: ['B03', 'B02', 'B01'], scores: [.9705144408057199, .8714282815501267, .8124627053578213], excluded: ['B04', 'B05', 'B06'] },
    { profile: 'CSR', ids: ['B02', 'B01', 'B04'], scores: [.873685460275693, .7750030878445279, .7111673801830751], excluded: ['B03', 'B05', 'B06'] },
  ])('$profile: every demo score/rank, consistency and exclusion', ({ profile, ids, scores, excluded }) => {
    const e = evaluateProject(demo(), profile); expect(e.status).toBe('valid');
    expect(e.ahp?.consistent).toBe(true); expect(e.ahp?.CR).toBeCloseTo(.002960463936577, 12);
    expect(e.ranking.map(r => r.id)).toEqual(ids); expect(e.ranking.map(r => r.rank)).toEqual([1, 2, 3]);
    for (const [i, row] of e.ranking.entries()) expect(row.score).toBeCloseTo(scores[i], 12);
    expect(e.rows.filter(r => r.status === 'ineligible').map(r => r.id)).toEqual(excluded);
    for (const row of e.rows.filter(r => r.status !== 'eligible')) { expect(row.score).toBeNull(); expect(row.rank).toBeNull(); expect(row.reasons.length).toBeGreaterThan(0); }
  });
});
