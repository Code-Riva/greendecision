import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Result } from '@/types';
import expected from '../reference/expected_baseline.json';
import { parseCsv } from '@/lib/csv';
import { createResearchProject } from '@/lib/presets';
import { evaluateProject } from '@/lib/evaluate';
import { deriveLaundry } from '@/lib/laundry';
import { normalize } from '@/lib/saw';
import { analyzeSensitivity } from '@/lib/sensitivity';

function unwrap<T>(r: Result<T>): T { if (!r.ok) throw new Error(JSON.stringify(r.issues)); return r.value; }
function csv(name: string) { return unwrap(parseCsv(readFileSync(name, 'utf8'))); }
function near(actual: number, target: number, tolerance = 1e-8) { expect(Math.abs(actual - target)).toBeLessThanOrEqual(tolerance); }

describe('all original research fixture rows (computed from raw inputs)', () => {
  const project = createResearchProject();
  const original = csv('Dataset_Simulasi_20_Laundry.csv');
  it('contains exactly the 20 raw input rows, with flags preserved and no expected output inputs', () => {
    const inputs = csv('reference/laundry_inputs.csv');
    expect(project.alternatives).toHaveLength(20);
    for (const [i, a] of project.alternatives.entries()) {
      expect(a.id).toBe(inputs[i].ID);
      expect(a.values).toEqual({});
      expect(a.raw!.flags).toBe(inputs[i].flags);
      for (const [key, value] of Object.entries(a.raw!)) if (key !== 'flags') near(Number(value), Number(inputs[i][key]), 0);
    }
  });
  it.each(project.alternatives.map((a, i) => ({ id: a.id, a, fixture: original[i] })))('$id: every derived field and all seven normalizations', ({ a, fixture }) => {
    const d = unwrap(deriveLaundry(a.raw!, project.parameters!));
    for (const key of ['energy_saved_kwh', 'water_saved_l', 'net', 'loan', 'ds', 'cfads1'] as const) near(d[key], Number(fixture[key]), Math.max(1e-5, Math.abs(Number(fixture[key])) * 1e-12));
    for (const c of project.criteria) {
      const value = d.values[c.id]!;
      near(value, Number(fixture[c.id]), c.id === 'C7' ? 1e-5 : 1e-8);
      near(normalize(value, c).value, Number(fixture[`R${c.id.slice(1)}`]));
    }
  });
  for (const profile of project.profiles) {
    const fixture = profile.id === 'Investor' ? expected.Investor : expected.CSR;
    const e = evaluateProject(project, profile.id);
    it(`${profile.id}: every eigenvalue, weight, status, reason, score and rank`, () => {
      expect(e.status).toBe('valid');
      expect(e.ranking).toHaveLength(15);
      expect(e.ranking.map(r => r.id)).toEqual(fixture.orderedIds);
      expect(e.rows).toHaveLength(20);
      near(e.ahp!.lambdaMax, fixture.lambdaMax, 1e-9); near(e.ahp!.CI, fixture.CI, 1e-9); near(e.ahp!.CR, fixture.CR, 1e-9);
      e.ahp!.weights.forEach((w, i) => near(w, fixture.weights[i], 1e-9));
      for (const row of e.rows) {
        const source = original.find(r => r.ID === row.id)!;
        expect(row.status === 'eligible').toBe(source[`${profile.id}_eligible`] === 'True');
        expect(row.reasons.join('; ') || 'Layak').toBe(source[`${profile.id}_reason`]);
        if (row.status === 'eligible') {
          near(row.score!, Number(source[`${profile.id}_score`]));
          expect(row.rank).toBe(Number(source[`${profile.id}_rank`]));
          near(row.contributions!.reduce((a, b) => a + b, 0), row.score!, 1e-14);
        } else { expect(row.score).toBeNull(); expect(row.rank).toBeNull(); expect(row.contributions).toBeNull(); }
      }
    });
  }
  it('has 14 shared eligible rows and reports A14 ROI/DSCR clipping', () => {
    const investor = evaluateProject(project, 'Investor'), csr = evaluateProject(project, 'CSR');
    expect(investor.ranking.filter(r => csr.ranking.some(c => c.id === r.id))).toHaveLength(14);
    const a14 = investor.ranking[0]; expect(a14.id).toBe('A14'); [.92, .94, 1, 1, 1].forEach((v, i) => near(a14.normalized[i]!, v));
    expect(a14.clipped).toEqual([false, false, false, true, true]);
  });
});

describe('all 26 sensitivity scenarios and 390 detailed rankings', () => {
  const project = createResearchProject();
  const summaries = csv('reference/Sensitivitas_AHP_SAW.csv'), details = csv('reference/Sensitivitas_Detail_AHP_SAW.csv');
  let testedScenarios = 0, testedRows = 0;
  for (const profile of project.profiles) {
    const e = evaluateProject(project, profile.id), sensitivity = unwrap(analyzeSensitivity(e, 0.2, profile.kind === 'csr'));
    it(`${profile.id}: every scenario matches all metrics, weights, scores and ranks`, () => {
      const expectedScenarios = summaries.filter(r => r.Perspektif === profile.id);
      expect(sensitivity.scenarios).toHaveLength(expectedScenarios.length);
      for (const scenario of sensitivity.scenarios) {
        const fixture = expectedScenarios.find(r => r.Skenario === scenario.label)!;
        expect(fixture, scenario.label).toBeDefined();
        scenario.weights.forEach((w, i) => near(w, Number(fixture[`w${i + 1}`]), 1e-9));
        expect(scenario.topId).toBe(fixture.Teratas); expect(scenario.top3.join(',')).toBe(fixture.Top3);
        near(scenario.spearman!, Number(fixture.Spearman)); expect(scenario.top3Overlap).toBe(Number(fixture.Top3_overlap)); expect(scenario.maxRankShift).toBe(Number(fixture.Max_rank_shift));
        const rows = details.filter(r => r.Perspektif === profile.id && r.Skenario === scenario.label);
        expect(scenario.ranking).toHaveLength(rows.length);
        for (const row of rows) { const actual = scenario.ranking.find(r => r.id === row.ID)!; near(actual.score, Number(row.Skor)); expect(actual.rank).toBe(Number(row.Ranking)); testedRows++; }
        testedScenarios++;
      }
      const perturbations = sensitivity.scenarios.filter(s => /:(minus|plus)$/.test(s.key));
      expect(perturbations.filter(s => s.topId === e.ranking[0].id)).toHaveLength(profile.kind === 'investor' ? 10 : 5);
      expect(perturbations.every(s => s.top3Overlap === 3)).toBe(true);
    });
  }
  it('covered fixture cardinalities exactly', () => { expect(testedScenarios).toBe(26); expect(testedRows).toBe(390); });
});
