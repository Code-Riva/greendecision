import { describe, expect, it } from 'vitest';
import type { CalculationRow, Project, Result } from '@/types';
import { calculateAhp, equalMatrix, setComparison } from '@/lib/ahp';
import { normalize, rankRows } from '@/lib/saw';
import { createCustomProject, createResearchProject } from '@/lib/presets';
import { deriveLaundry } from '@/lib/laundry';
import { laundryEligibility } from '@/lib/eligibility';
import { evaluateProject } from '@/lib/evaluate';
import { analyzeSensitivity, perturbWeights, spearman } from '@/lib/sensitivity';
import { replaceCriteria, setProfileCriteria } from '@/lib/projects';

function unwrap<T>(r: Result<T>): T { if (!r.ok) throw new Error(JSON.stringify(r.issues)); return r.value; }
function row(id: string, normalized: number[]): CalculationRow { return { id, label: id, status: 'eligible', reasons: [], values: {}, derived: null, normalized, clipped: normalized.map(() => false), contributions: null, score: null, rank: null }; }
export function custom(): Project {
  const p = createCustomProject();
  p.criteria[1].upper = 100;
  p.alternatives = [
    { id: 'A', label: 'A', values: { K1: 80, K2: 20 } }, { id: 'B', label: 'B', values: { K1: 90, K2: 50 } }, { id: 'C', label: 'C', values: { K1: 40, K2: 30 } },
  ]; return p;
}
describe('AHP principal eigenvector and validation', () => {
  it.each([{ a: [[1]], w: [1] }, { a: [[1, 3], [1 / 3, 1]], w: [0.75, 0.25] }, { a: [[1, 2, 4], [.5, 1, 2], [.25, .5, 1]], w: [4 / 7, 2 / 7, 1 / 7] }])('solves known $a', ({ a, w }) => {
    const r = unwrap(calculateAhp(a)); r.weights.forEach((v, i) => expect(v).toBeCloseTo(w[i], 12)); expect(r.lambdaMax).toBeCloseTo(a.length, 12); expect(r.CR).toBeCloseTo(0, 12); expect(r.residual).toBeLessThanOrEqual(1e-10);
  });
  it.each([[], [[1, 2]], [[2]], [[1, 2], [1, 1]], [[1, 0], [0, 1]], [[1, NaN], [1, 1]], [[1, Infinity], [0, 1]], [[1, 10], [.1, 1]], Array.from({ length: 11 }, () => Array(11).fill(1))].map(a => ({ a })))('rejects invalid matrix %#', ({ a }) => expect(calculateAhp(a).ok).toBe(false));
  it('blocks inconsistent matrix without suppressing diagnostics', () => {
    const a = [[1, 9, 1 / 9], [1 / 9, 1, 9], [9, 1 / 9, 1]];
    expect(unwrap(calculateAhp(a)).CR).toBeGreaterThan(.1);
    const p = custom(); p.criteria.push({ ...p.criteria[0], id: 'K3' }); p.profiles[0].criterionIds.push('K3'); p.profiles[0].matrix = a;
    const e = evaluateProject(p, 'custom'); expect(e.status).toBe('blocked'); expect(e.ahp!.consistent).toBe(false); expect(e.ranking).toEqual([]);
  });
  it('writes reciprocals immutably and supports ten criteria', () => { const a = equalMatrix(2), next = unwrap(setComparison(a, 0, 1, 7)); expect(next[1][0]).toBe(1 / 7); expect(a[0][1]).toBe(1); expect(setComparison(a, 1, 0, 7).ok).toBe(false); expect(unwrap(calculateAhp(equalMatrix(10))).weights.every(v => Math.abs(v - .1) < 1e-12)).toBe(true); });
});
describe('fixed-bound SAW, clipping and deterministic ties', () => {
  const c = createResearchProject().criteria[0];
  it('normalizes benefit/cost hand examples and clipping', () => {
    expect([-10, 0, 25, 50, 60].map(v => normalize(v, c).value)).toEqual([0, 0, .5, 1, 1]);
    expect([-1, 0, 5, 20, 30].map(v => normalize(v, { ...c, direction: 'cost', upper: 20 }).value)).toEqual([1, 1, .75, 0, 0]);
    expect(normalize(-10, c).clipped).toBe(true); expect(normalize(50, c).clipped).toBe(false);
    expect(() => normalize(0, { ...c, lower: 50 })).toThrow(); expect(() => normalize(Infinity, c)).toThrow();
  });
  it('computes independent contributions and competition ranks', () => {
    const r = rankRows([row('X', [.5, .75])], [.6, .4])[0]; expect(r.contributions[0]).toBeCloseTo(.3, 14); expect(r.contributions[1]).toBeCloseTo(.3, 14); expect(r.score).toBeCloseTo(.6, 14);
    expect(rankRows([row('B', [.8]), row('A', [.8]), row('C', [.6])], [1]).map(r => [r.id, r.rank])).toEqual([['A', 1], ['B', 1], ['C', 3]]);
    const near = rankRows([row('A', [.8]), row('B', [.8 + 5e-13])], [1]); expect(near.map(r => r.id)).toEqual(['B', 'A']); expect(near.map(r => r.rank)).toEqual([1, 1]);
  });
  it('rejects invalid weights/IDs and preserves previous scores on candidate addition', () => {
    expect(() => rankRows([row('A', [.5])], [0])).toThrow(); expect(() => rankRows([row('A', [.5])], [NaN])).toThrow(); expect(() => rankRows([row('A', [.5]), row('A', [.6])], [1])).toThrow();
    const p = custom(), before = evaluateProject(p, 'custom'); p.alternatives.push({ id: 'D', label: 'D', values: { K1: 100, K2: 0 } });
    const after = evaluateProject(p, 'custom'); for (const r of before.ranking) expect(after.ranking.find(a => a.id === r.id)!.score).toBe(r.score);
    p.alternatives[0].values.K1 = null; expect(evaluateProject(p, 'custom').rows[0].status).toBe('invalid');
  });
});
describe('laundry domain and eligibility thresholds', () => {
  const p = createResearchProject(), raw = p.alternatives[0].raw!, params = p.parameters!;
  it('derives hand examples, zero-rate annuity, null DSCR, and own capital excess', () => {
    const r = unwrap(deriveLaundry({ ...raw, e0: .5, e1: .3, w0: 20, w1: 12, flags: '1011' }, params)); expect(r.values.C1).toBe(40); expect(r.values.C2).toBe(40); expect(r.values.C3).toBe(4);
    const roi = unwrap(deriveLaundry({ ...raw, kg: 1000, e0: .4, e1: .2, w0: 20, w1: 10, invest: 10000000, own: 2000000, om: 120000 }, params)); expect(roi.net).toBe(300000); expect(roi.values.C4).toBe(36); expect(roi.values.C6).toBe(80); expect(roi.values.C7).toBe(8000000);
    const zeroRate = unwrap(deriveLaundry({ ...raw, invest: 14000000, own: 2000000 }, { ...params, loan_nominal_annual_rate: 0 })); expect(zeroRate.loan).toBe(12000000 / 36);
    const noDebt = unwrap(deriveLaundry({ ...raw, own: raw.invest! + 1, existing: 0 }, params)); expect(noDebt.values.C5).toBeNull(); expect(noDebt.gap).toBe(0); expect(laundryEligibility(raw, noDebt, params, 'investor')).toContain('Tidak membutuhkan pendanaan');
  });
  it('uses full-precision inclusive DSCR/grant thresholds and collects all failures', () => {
    const d = unwrap(deriveLaundry(raw, params)); d.values.C5 = 1.2; expect(laundryEligibility(raw, d, params, 'investor')).toEqual([]);
    d.gap = 20000000; expect(laundryEligibility(raw, d, params, 'csr')).toEqual([]); d.gap += .00001; expect(laundryEligibility(raw, d, params, 'csr')).toContain('Melebihi batas bantuan');
    d.values.C3 = 2; d.net = 0; d.values.C1 = -1; expect(laundryEligibility({ ...raw, tech: 0 }, d, params, 'investor').length).toBeGreaterThanOrEqual(4);
  });
  it('rejects invalid domains, missing inputs, bad flags and parameters', () => {
    for (const r of [{ ...raw, e0: 0 }, { ...raw, w0: 0 }, { ...raw, invest: 0 }, { ...raw, kg: null }, { ...raw, flags: '101' }, { ...raw, tech: 2 }, { ...raw, existing: -1 }, { ...raw, invest: Number.MAX_VALUE, kg: Number.MAX_VALUE }]) expect(deriveLaundry(r, params).ok).toBe(false);
    expect(deriveLaundry(raw, { ...params, electricity_rp_kwh: -1 }).ok).toBe(false); expect(deriveLaundry(raw, { ...params, loan_months: 0 }).ok).toBe(false);
  });
  it('handles no eligible set and ignores inactive missing DSCR for CSR', () => {
    const empty = createResearchProject(); empty.alternatives.forEach(a => { a.raw!.tech = 0; }); const e = evaluateProject(empty, 'Investor'); expect(e.status).toBe('empty'); expect(e.ranking).toEqual([]); expect(analyzeSensitivity(e).ok).toBe(false);
    const p = createResearchProject(); p.alternatives[0].raw!.own = p.alternatives[0].raw!.invest!; p.alternatives[0].raw!.existing = 0; const csr = evaluateProject(p, 'CSR'); expect(csr.rows[0].status).toBe('ineligible'); expect(csr.rows[0].reasons.some(r => r.includes('C5'))).toBe(false);
  });
});
describe('configuration and sensitivity edge cases', () => {
  it('resets comparisons on criterion-set change and preserves them on bound edits', () => {
    const p = custom(); p.profiles[0].matrix = [[1, 3], [1 / 3, 1]];
    expect(replaceCriteria(p, [...p.criteria].reverse()).profiles[0].matrix).toEqual(equalMatrix(2));
    expect(replaceCriteria(p, p.criteria.map(c => ({ ...c, upper: c.upper + 1 }))).profiles[0].matrix).toEqual(p.profiles[0].matrix);
    expect(setProfileCriteria(p, 'custom', ['K2']).profiles[0].matrix).toEqual([[1]]);
    expect(() => setProfileCriteria(p, 'custom', ['missing'])).toThrow();
  });
  it('supports custom rules, blocks invalid bounds/orphans/duplicate IDs', () => {
    const p = custom(); p.profiles[0].rules = [{ id: 'R1', criterionId: 'K1', op: 'gte', threshold: 90 }]; expect(evaluateProject(p, 'custom').ranking.map(r => r.id)).toEqual(['B']);
    p.profiles[0].rules[0].criterionId = 'absent'; expect(evaluateProject(p, 'custom').status).toBe('blocked');
    const q = custom(); q.criteria[0].lower = q.criteria[0].upper; expect(evaluateProject(q, 'custom').status).toBe('blocked');
    const dup = custom(); dup.alternatives[1].id = dup.alternatives[0].id; expect(evaluateProject(dup, 'custom').status).toBe('blocked');
  });
  it('renormalizes one selected weight and handles singleton/tied Spearman', () => {
    const weights = perturbWeights([.6, .4], 0, .2); expect(weights[0]).toBeCloseTo(.72 / 1.12, 14); expect(weights[0] + weights[1]).toBeCloseTo(1, 14);
    expect(() => perturbWeights([.6, .4], 0, 1)).toThrow();
    const tied = rankRows([row('A', [.5]), row('B', [.5])], [1]); expect(spearman(tied, tied)).toBeNull();
    const a = rankRows([row('A', [.9]), row('B', [.9]), row('C', [.5])], [1]);
    const b = rankRows([row('A', [.9]), row('B', [.5]), row('C', [.5])], [1]); expect(spearman(a, b)).toBeCloseTo(.5, 14);
    const p = custom(); p.alternatives = p.alternatives.slice(0, 1); const s = unwrap(analyzeSensitivity(evaluateProject(p, 'custom'))); expect(s.scenarios.every(s => s.spearman === null)).toBe(true);
  });
});
