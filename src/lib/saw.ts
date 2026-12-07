import type { CalculationRow, Criterion, RankedAlternative } from '@/types';
export const RANK_EPSILON = 1e-12;
export function normalize(value: number, criterion: Criterion): { value: number; clipped: boolean } {
  const { lower, upper, direction } = criterion;
  if (![value, lower, upper, upper - lower].every(Number.isFinite) || lower >= upper || !['benefit', 'cost'].includes(direction)) throw new Error(`Batas/nilai ${criterion.id} tidak valid; wajib L < U dan rentang berhingga.`);
  const z = direction === 'benefit' ? (value - lower) / (upper - lower) : (upper - value) / (upper - lower);
  return { value: Math.min(1, Math.max(0, z)), clipped: value < lower || value > upper };
}
export function validateWeights(weights: number[], size: number): void {
  if (!size || weights.length !== size || weights.some(w => !Number.isFinite(w) || w < 0) || Math.abs(weights.reduce((a, b) => a + b, 0) - 1) > 1e-12) throw new Error('Bobot harus berhingga, nonnegatif, sesuai kriteria, dan berjumlah 1.');
}
export function rankRows(rows: CalculationRow[], weights: number[]): RankedAlternative[] {
  validateWeights(weights, weights.length);
  if (new Set(rows.map(r => r.id)).size !== rows.length) throw new Error('ID alternatif duplikat.');
  const scored: RankedAlternative[] = rows.filter(r => r.status === 'eligible').map(row => {
    if (row.normalized.length !== weights.length || row.normalized.some(v => v === null || !Number.isFinite(v) || v < 0 || v > 1)) throw new Error(`Normalisasi ${row.id} tidak lengkap/valid.`);
    const contributions = row.normalized.map((v, i) => v! * weights[i]), score = contributions.reduce((a, b) => a + b, 0);
    return { ...row, status: 'eligible', score, rank: 0, contributions };
  });
  scored.sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  // Equivalent to counting all scores greater than current+epsilon, in O(m log m).
  return scored.map(row => {
    let lo = 0, hi = scored.length;
    while (lo < hi) { const mid = (lo + hi) >>> 1; if (scored[mid].score > row.score + RANK_EPSILON) lo = mid + 1; else hi = mid; }
    return { ...row, rank: lo + 1 };
  });
}
