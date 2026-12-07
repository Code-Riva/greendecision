'use client';

import { AlertTriangle, CheckCircle2, RotateCcw, Scale } from 'lucide-react';
import type { AhpResult, Criterion, Profile } from '@/types';
import {
  formatDecimalId,
  formatPercentId,
  formatSaatyFraction,
  saatyIntensityText,
} from '@/components/ui/Formatters';

const DEFAULT_SAATY_SCALE = [
  1 / 9,
  1 / 8,
  1 / 7,
  1 / 6,
  1 / 5,
  1 / 4,
  1 / 3,
  1 / 2,
  1,
  2,
  3,
  4,
  5,
  6,
  7,
  8,
  9,
];

interface AhpEditorPanelProps {
  profile: Profile;
  criteria: Criterion[];
  ahp: AhpResult | null;
  saatyScale?: number[];
  criteriaResetNotice?: boolean;
  onSetComparison: (row: number, column: number, value: number) => void;
  onResetEqual: () => void;
  errorMessage?: string | null;
}

export function AhpEditorPanel({
  profile,
  criteria,
  ahp,
  saatyScale = DEFAULT_SAATY_SCALE,
  criteriaResetNotice = false,
  onSetComparison,
  onResetEqual,
  errorMessage,
}: AhpEditorPanelProps) {
  const n = criteria.length;

  const findNearestScaleValue = (val: number): string => {
    let best = saatyScale[0] ?? 1;
    let bestDiff = Math.abs(val - best);
    for (const s of saatyScale) {
      const diff = Math.abs(val - s);
      if (diff < bestDiff) {
        best = s;
        bestDiff = diff;
      }
    }
    return String(best);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
        <div className="max-w-3xl space-y-1.5">
          <div className="flex items-center gap-2">
            <Scale className="h-5 w-5 text-[var(--gd-accent)]" aria-hidden="true" />
            <h2 className="text-xl font-bold text-slate-900 sm:text-[22px]">
              Bobot Kriteria (Matriks Perbandingan AHP) — {profile.label}
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            Tentukan seberapa penting satu kriteria dibanding kriteria lainnya pada sel segitiga atas. Nilai kebalikan (segitiga bawah) terisi otomatis oleh sistem.
          </p>
          <p className="text-xs font-medium text-[var(--gd-accent-deep)]">
            Panduan skala Saaty: 1 = sama penting · 3 = cukup lebih penting · 5 = lebih penting · 7 = sangat lebih penting · 9 = mutlak lebih penting · pecahan (1/2–1/9) = kriteria kolom lebih diutamakan.
          </p>
        </div>

        <button
          type="button"
          onClick={onResetEqual}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:text-sm"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Setel Bobot Setara (Semua 1)
        </button>
      </div>

      {criteriaResetNotice && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
          <div>
            <p className="font-semibold">Preferensi bobot dikembalikan ke nilai setara</p>
            <p className="mt-0.5 text-xs text-amber-900 sm:text-sm">
              Susunan kriteria berubah sehingga perbandingan berpasangan direset menjadi semua 1 agar bobot tidak tertukar antar kriteria.
            </p>
          </div>
        </div>
      )}

      {n > 7 && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
          <p>
            Perspektif ini menggunakan {n} kriteria ({(n * (n - 1)) / 2} pasangan perbandingan). Pantau nilai Consistency Ratio agar tetap di bawah 0,10.
          </p>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
        >
          {errorMessage}
        </div>
      )}

      {/* Consistency Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div
          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
          title="Nilai eigen utama matriks perbandingan berpasangan AHP"
        >
          <p className="text-xs font-medium text-slate-500">Eigenvalue Maksimum (λ_maks)</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            {ahp ? formatDecimalId(ahp.lambdaMax, 6) : '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Jumlah kriteria aktif: {n}</p>
        </div>

        <div
          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
          title="Consistency Index = (λ_maks - n) / (n - 1)"
        >
          <p className="text-xs font-medium text-slate-500">Consistency Index (CI)</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            {ahp ? formatDecimalId(ahp.CI, 6) : '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {ahp ? `Konvergen dalam ${ahp.iterations} iterasi` : 'Menunggu perhitungan'}
          </p>
        </div>

        <div
          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
          title="Rasio konsistensi penilaian berpasangan; diterima bila <= 0,10"
        >
          <p className="text-xs font-medium text-slate-500">Consistency Ratio (CR)</p>
          <p
            className={`mt-1 text-xl font-bold tabular-nums ${
              !ahp
                ? 'text-[var(--gd-inactive)]'
                : ahp.consistent
                  ? 'text-[var(--gd-success)]'
                  : 'text-[var(--gd-failure)]'
            }`}
          >
            {ahp ? formatDecimalId(ahp.CR, 6) : '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Batas diterima: CR ≤ 0,10</p>
        </div>

        <div
          className={`rounded-2xl border p-4 shadow-2xs ${
            !ahp
              ? 'border-slate-200 bg-slate-50'
              : ahp.consistent
                ? 'border-slate-300 bg-slate-100'
                : 'border-red-300 bg-red-50'
          }`}
        >
          <p className="text-xs font-medium text-slate-600">Status Konsistensi</p>
          <div className="mt-1.5 flex items-center gap-2">
            {ahp?.consistent ? (
              <>
                <CheckCircle2 className="h-5 w-5 text-[var(--gd-success)]" aria-hidden="true" />
                <span className="text-sm font-bold text-[var(--gd-success)]">Konsisten (CR ≤ 0,10)</span>
              </>
            ) : ahp ? (
              <>
                <AlertTriangle className="h-5 w-5 text-[var(--gd-failure)]" aria-hidden="true" />
                <span className="text-sm font-bold text-[var(--gd-failure)]">Tidak Konsisten (CR &gt; 0,10)</span>
              </>
            ) : (
              <span className="text-sm font-semibold text-[var(--gd-inactive)]">Menunggu</span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-600">
            {ahp && !ahp.consistent
              ? 'Peringkat dan ekspor ditahan hingga perbandingan diperbaiki.'
              : 'Menunjukkan konsistensi logis pilihan Anda.'}
          </p>
        </div>
      </div>

      {ahp && !ahp.consistent && (
        <div
          role="alert"
          className="rounded-2xl border border-red-300 bg-red-50 p-4 text-sm text-[var(--gd-failure)] sm:p-5"
        >
          <p className="font-bold">
            Perbandingan Belum Konsisten (Consistency Ratio = {formatDecimalId(ahp.CR, 6)} &gt; 0,10)
          </p>
          <p className="mt-1 leading-relaxed text-red-900">
            Sistem tidak mengubah pilihan Anda secara otomatis dan menahan hasil pemeringkatan sampai penilaian selaras. Periksa kembali perbandingan berpasangan—misalnya bila Kriteria A lebih penting dari B dan B lebih penting dari C, pastikan A tidak dinilai lebih rendah daripada C.
          </p>
        </div>
      )}

      {/* Interactive Matrix Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left">
              <th scope="col" className="px-4 py-3 font-semibold text-slate-900">
                Baris vs Kolom
              </th>
              {criteria.map((colCrit) => (
                <th
                  key={colCrit.id}
                  scope="col"
                  className="px-3 py-3 text-center font-semibold text-slate-900"
                  title={colCrit.label}
                >
                  <div>{colCrit.id}</div>
                  <div className="mx-auto max-w-[130px] truncate text-xs font-normal text-slate-500">
                    {colCrit.label}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {criteria.map((rowCrit, rIdx) => (
              <tr key={rowCrit.id} className="hover:bg-slate-50/50">
                <th
                  scope="row"
                  className="bg-slate-50/70 px-4 py-3 text-left font-semibold text-slate-900"
                >
                  <div>{rowCrit.id}</div>
                  <div className="max-w-[160px] truncate text-xs font-normal text-slate-500">
                    {rowCrit.label}
                  </div>
                </th>
                {criteria.map((colCrit, cIdx) => {
                  const rawValue = profile.matrix[rIdx]?.[cIdx] ?? 1;
                  if (rIdx === cIdx) {
                    return (
                      <td
                        key={colCrit.id}
                        className="bg-[var(--gd-accent-soft)] px-3 py-3 text-center font-bold tabular-nums text-[var(--gd-accent-deep)]"
                      >
                        1
                      </td>
                    );
                  }
                  if (rIdx > cIdx) {
                    return (
                      <td
                        key={colCrit.id}
                        className="bg-slate-50/60 px-3 py-3 text-center tabular-nums text-slate-600"
                        title={`Kebalikan otomatis dari (${colCrit.id} vs ${rowCrit.id})`}
                      >
                        <span className="inline-block rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                          {formatSaatyFraction(rawValue)}
                        </span>
                      </td>
                    );
                  }

                  const selectedScale = findNearestScaleValue(rawValue);
                  const rowPreferred = rawValue > 1 + 1e-9;
                  const colPreferred = rawValue < 1 - 1e-9;
                  return (
                    <td key={colCrit.id} className="px-2.5 py-2.5 text-center">
                      <label className="sr-only" htmlFor={`ahp-${rIdx}-${cIdx}`}>
                        Perbandingan {rowCrit.id} terhadap {colCrit.id}
                      </label>
                      <select
                        id={`ahp-${rIdx}-${cIdx}`}
                        value={selectedScale}
                        onChange={(e) => onSetComparison(rIdx, cIdx, Number(e.target.value))}
                        title={saatyIntensityText(rawValue)}
                        className="min-h-[38px] w-full min-w-[96px] rounded-xl border border-[var(--gd-accent-border)] bg-white px-2.5 py-1.5 text-xs font-semibold tabular-nums text-slate-900 shadow-2xs transition-colors hover:border-[var(--gd-accent)]"
                      >
                        {saatyScale.map((val) => (
                          <option key={val} value={String(val)}>
                            {formatSaatyFraction(val)}
                          </option>
                        ))}
                      </select>
                      <div className="mt-1 text-[11px] text-slate-500">
                        {rowPreferred
                          ? `${rowCrit.id} lebih penting`
                          : colPreferred
                            ? `${colCrit.id} lebih penting`
                            : 'Sama penting'}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Eigenvector Weights Summary */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
        <h3 className="text-base font-bold text-slate-900">
          Hasil Bobot Kriteria ({profile.criterionIds.join(', ')})
        </h3>
        <p className="mt-0.5 text-xs text-slate-600">
          Dihitung dengan metode eigenvector utama AHP (total bobot 100%).
        </p>
        {!ahp ? (
          <p className="mt-3 text-sm text-slate-600">Bobot sedang diproses...</p>
        ) : (
          <div className="mt-4 space-y-3.5">
            {criteria.map((c, idx) => {
              const weight = ahp.weights[idx] ?? 0;
              return (
                <div key={c.id} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-medium text-slate-800">
                      <span className="font-bold text-[var(--gd-accent-deep)]">{c.id}</span> — {c.label}{' '}
                      <span className="text-xs text-slate-500">
                        ({c.direction === 'benefit' ? 'Benefit' : 'Cost'}, {c.unit})
                      </span>
                    </span>
                    <span className="font-semibold tabular-nums text-slate-900">
                      {formatDecimalId(weight, 6)} ({formatPercentId(weight * 100, 2)})
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[var(--gd-accent)]"
                      style={{ width: `${Math.min(100, Math.max(0, weight * 100))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
