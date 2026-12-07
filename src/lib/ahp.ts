import type { AhpResult, Result, ValidationIssue } from '@/types';

export const SAATY_SCALE = [1 / 9, 1 / 8, 1 / 7, 1 / 6, 1 / 5, 1 / 4, 1 / 3, 1 / 2, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const RI = [0, 0, 0.58, 0.90, 1.12, 1.24, 1.32, 1.41, 1.45, 1.49];
export function equalMatrix(size: number): number[][] {
  if (!Number.isInteger(size) || size < 1 || size > 10) throw new Error('Jumlah kriteria harus 1–10.');
  return Array.from({ length: size }, () => Array<number>(size).fill(1));
}
export function validateMatrix(matrix: number[][]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const n = matrix.length;
  if (n < 1 || n > 10 || matrix.some(row => !Array.isArray(row) || row.length !== n)) return [{ path: 'matrix', message: 'Matriks harus persegi, lengkap, berukuran 1–10.' }];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const a = matrix[i][j];
    if (!Number.isFinite(a) || !SAATY_SCALE.some(s => Math.abs(s - a) < 1e-12)) issues.push({ path: `matrix[${i}][${j}]`, message: 'Gunakan skala Saaty positif 1–9 atau kebalikannya.' });
    if (i === j && a !== 1) issues.push({ path: `matrix[${i}][${j}]`, message: 'Diagonal harus 1.' });
    if (Math.abs(a * matrix[j][i] - 1) > 1e-10) issues.push({ path: `matrix[${i}][${j}]`, message: 'Perbandingan harus resiprokal.' });
  }
  return issues;
}
export function setComparison(matrix: number[][], row: number, column: number, value: number): Result<number[][]> {
  const issues = validateMatrix(matrix);
  if (!Number.isInteger(row) || !Number.isInteger(column) || row < 0 || column <= row || column >= matrix.length || !SAATY_SCALE.some(s => Math.abs(s - value) < 1e-12)) issues.push({ path: 'comparison', message: 'Edit hanya segitiga atas dengan skala Saaty.' });
  if (issues.length) return { ok: false, issues };
  const next = matrix.map(r => [...r]);
  next[row][column] = value;
  next[column][row] = 1 / value;
  return { ok: true, value: next };
}
/** Principal right eigenvector by converged power iteration, never column averaging. */
export function calculateAhp(matrix: number[][]): Result<AhpResult> {
  const issues = validateMatrix(matrix);
  if (issues.length) return { ok: false, issues };
  const n = matrix.length;
  let w = Array<number>(n).fill(1 / n);
  const multiply = (v: number[]) => matrix.map(row => row.reduce((sum, a, j) => sum + a * v[j], 0));
  for (let iterations = 1; iterations <= 10000; iterations++) {
    const y = multiply(w), total = y.reduce((a, b) => a + b, 0), next = y.map(a => a / total);
    const difference = Math.max(...next.map((a, i) => Math.abs(a - w[i])));
    w = next;
    const aw = multiply(w), lambdaMax = aw.reduce((sum, a, i) => sum + a / w[i], 0) / n;
    const residual = Math.max(...aw.map((a, i) => Math.abs(a - lambdaMax * w[i])));
    if (difference <= 1e-13 && residual <= 1e-10) {
      if (lambdaMax < n - 1e-10 || w.some(a => !Number.isFinite(a) || a <= 0) || Math.abs(w.reduce((a, b) => a + b, 0) - 1) > 1e-12) break;
      const CI = n <= 2 ? 0 : Math.max(0, (lambdaMax - n) / (n - 1)), CR = n <= 2 ? 0 : CI / RI[n - 1];
      return { ok: true, value: { weights: w, lambdaMax, CI, CR, consistent: CR <= 0.10, iterations, residual } };
    }
  }
  return { ok: false, issues: [{ path: 'matrix', message: 'Vektor eigen tidak konvergen dalam 10.000 iterasi atau hasil tidak valid.' }] };
}
