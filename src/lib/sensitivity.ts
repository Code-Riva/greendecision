import type { Evaluation, RankedAlternative, Result, SensitivityResult, SensitivityScenario } from '@/types';
import { rankRows, validateWeights } from './saw';

function averageRanks(rows: RankedAlternative[]): Map<string, number> {
  const ranks = new Map<string, number>();
  const ordered = [...rows].sort((a, b) => b.score - a.score);
  // Statistical ranks use exact score ties and average sorted positions.
  // Competition display ranks have an epsilon and need not form disjoint tie groups.
  for (let start = 0; start < ordered.length;) {
    let end = start + 1;
    while (end < ordered.length && ordered[end].score === ordered[start].score) end++;
    const rank = (start + 1 + end) / 2;
    for (let i = start; i < end; i++) ranks.set(ordered[i].id, rank);
    start = end;
  }
  return ranks;
}
export function spearman(base: RankedAlternative[], scenario: RankedAlternative[]): number | null {
  if (base.length < 2 || base.length !== scenario.length) return null;
  const a = averageRanks(base), b = averageRanks(scenario);
  const x = base.map(r => a.get(r.id)!), y = base.map(r => b.get(r.id));
  if (y.some(v => v === undefined)) return null;
  const yy = y as number[];
  const meanX = x.reduce((s, v) => s + v, 0) / x.length, meanY = yy.reduce((s, v) => s + v, 0) / yy.length;
  let covariance = 0, varianceX = 0, varianceY = 0;
  x.forEach((v, i) => { const dx = v - meanX, dy = yy[i] - meanY; covariance += dx * dy; varianceX += dx * dx; varianceY += dy * dy; });
  return varianceX === 0 || varianceY === 0 ? null : Math.max(-1, Math.min(1, covariance / Math.sqrt(varianceX * varianceY)));
}
export function perturbWeights(weights: number[], index: number, delta: number): number[] {
  validateWeights(weights, weights.length);
  if (!Number.isFinite(delta) || Math.abs(delta) >= 1 || !Number.isInteger(index) || index < 0 || index >= weights.length) throw new Error('Perturbasi tidak valid.');
  const next = weights.map((w, i) => i === index ? w * (1 + delta) : w);
  const total = next.reduce((a, b) => a + b, 0);
  return next.map(w => w / total);
}
export function analyzeSensitivity(evaluation: Evaluation, delta = 0.2, ablateCsr = false): Result<SensitivityResult> {
  if (evaluation.status !== 'valid' || !evaluation.ahp || !evaluation.ranking.length) return { ok: false, issues: [{ path: 'sensitivity', message: 'Sensitivitas memerlukan ranking valid dengan kandidat layak.' }] };
  if (!Number.isFinite(delta) || delta < 0 || delta >= 1) return { ok: false, issues: [{ path: 'delta', message: 'Delta harus 0 ≤ delta < 1.' }] };
  const w = evaluation.ahp.weights;
  const inputs: { key: string; label: string; weights: number[] }[] = [{ key: 'baseline', label: 'Baseline', weights: [...w] }];
  evaluation.criteria.forEach((c, i) => {
    for (const sign of [-1, 1]) inputs.push({ key: `${c.id}:${sign < 0 ? 'minus' : 'plus'}`, label: `${c.id} ${sign < 0 ? '-' : '+'}${Number((delta * 100).toPrecision(12))}%`, weights: perturbWeights(w, i, sign * delta) });
  });
  inputs.push({ key: 'equal', label: 'Bobot setara', weights: w.map(() => 1 / w.length) });
  if (ablateCsr) for (const id of ['C6', 'C7']) {
    const index = evaluation.criteria.findIndex(c => c.id === id);
    if (index < 0 || w.length === 1 || w[index] >= 1) continue;
    const next = w.map((v, i) => i === index ? 0 : v), total = next.reduce((a, b) => a + b, 0);
    inputs.push({ key: `without:${id}`, label: `Tanpa ${id}`, weights: next.map(v => v / total) });
  }
  const baseRanks = new Map(evaluation.ranking.map(r => [r.id, r.rank]));
  const baseTop = new Set(evaluation.ranking.slice(0, 3).map(r => r.id));
  const scenarios: SensitivityScenario[] = inputs.map(input => {
    const ranking = rankRows(evaluation.ranking, input.weights), top3 = ranking.slice(0, 3).map(r => r.id);
    return { ...input, ranking, topId: ranking[0].id, top3, top3Overlap: top3.filter(id => baseTop.has(id)).length, maxRankShift: Math.max(...ranking.map(r => Math.abs(r.rank - baseRanks.get(r.id)!))), spearman: spearman(evaluation.ranking, ranking) };
  });
  return { ok: true, value: { projectId: evaluation.projectId, revision: evaluation.revision, inputSignature: evaluation.inputSignature, profileId: evaluation.profileId, delta, tieConvention: 'average-rank', scenarios } };
}
