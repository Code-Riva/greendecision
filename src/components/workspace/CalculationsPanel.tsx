'use client';

import { useState } from 'react';
import { Calculator, Filter } from 'lucide-react';
import type { CalculationRow, Evaluation, Profile, Project } from '@/types';
import {
  formatCriterionValue,
  formatDecimalId,
  formatIdr,
} from '@/components/ui/Formatters';
import { ClippedBadge, EvaluationStatusBadge, RowStatusBadge } from '@/components/ui/StatusBadges';

interface CalculationsPanelProps {
  project: Project;
  activeProfile: Profile;
  evaluation: Evaluation | null;
}

export function CalculationsPanel({
  project,
  activeProfile,
  evaluation,
}: CalculationsPanelProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | CalculationRow['status']>('all');
  const [fullPrecision, setFullPrecision] = useState(false);

  if (!evaluation) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
        Proses evaluasi sedang disiapkan.
      </div>
    );
  }

  const eligibleCount = evaluation.rows.filter((r) => r.status === 'eligible').length;
  const ineligibleCount = evaluation.rows.filter((r) => r.status === 'ineligible').length;
  const invalidCount = evaluation.rows.filter((r) => r.status === 'invalid').length;

  const filteredRows =
    statusFilter === 'all'
      ? evaluation.rows
      : evaluation.rows.filter((r) => r.status === statusFilter);

  const anyClipped = evaluation.rows.some((row) => row.clipped.some(Boolean));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
        <div className="max-w-3xl space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <Calculator className="h-5 w-5 text-[var(--gd-accent)]" aria-hidden="true" />
            <h2 className="text-xl font-bold text-slate-900 sm:text-[22px]">
              Proses Evaluasi &amp; Rincian Perhitungan SAW — {activeProfile.label}
            </h2>
            <EvaluationStatusBadge status={evaluation.status} />
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            Menampilkan pemeriksaan syarat kelayakan sebelum pemeringkatan, nilai asli/turunan, normalisasi rentang tetap [Batas Bawah, Batas Atas], hingga kontribusi tertimbang SAW.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setFullPrecision((v) => !v)}
          className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          {fullPrecision ? 'Tampilkan 4 Desimal' : 'Tampilkan Presisi Penuh'}
        </button>
      </div>

      {/* Status Summary Cards (Consistent Semantic Colors) */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">Total Kandidat</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
            {evaluation.rows.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-300 bg-slate-100 p-4 shadow-2xs">
          <p className="text-xs font-medium text-[var(--gd-success)]">Memenuhi Syarat</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--gd-success)]">{eligibleCount}</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-2xs">
          <p className="text-xs font-medium text-[var(--gd-warning)]">Tidak Lolos Syarat</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--gd-warning)]">{ineligibleCount}</p>
        </div>
        <div className="rounded-2xl border border-red-200 bg-red-50/70 p-4 shadow-2xs">
          <p className="text-xs font-medium text-[var(--gd-failure)]">Data Perlu Diperbaiki</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--gd-failure)]">{invalidCount}</p>
        </div>
      </div>

      {anyClipped && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-950 sm:text-sm"
        >
          <strong>Catatan Pembatasan Skala (Clipping):</strong> Nilai kriteria yang melampaui rentang referensi [L, U] (misalnya DSCR atau ROI pada beberapa kandidat) dibatasi ke rentang 0–1 saat normalisasi SAW. Uji syarat kelayakan tetap memakai nilai asli tanpa pembatasan.
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
          <Filter className="h-4 w-4" aria-hidden="true" />
          Saring Status:
        </span>
        {(
          [
            { id: 'all', label: `Semua (${evaluation.rows.length})` },
            { id: 'eligible', label: `Memenuhi Syarat (${eligibleCount})` },
            { id: 'ineligible', label: `Tidak Lolos Syarat (${ineligibleCount})` },
            { id: 'invalid', label: `Perlu Diperbaiki (${invalidCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`min-h-[34px] rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
              statusFilter === tab.id
                ? 'bg-[var(--gd-accent)] text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Eligibility & Reasons Table */}
      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-200 bg-slate-50/70 px-4 py-3.5">
          <h3 className="text-sm font-bold text-slate-900 sm:text-base">
            1. Pemeriksaan Kelayakan &amp; Nilai Kriteria Asli
          </h3>
        </div>
        <table className="w-full min-w-[820px] border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left">
              <th scope="col" className="px-4 py-3 font-semibold text-slate-800">ID Kandidat</th>
              <th scope="col" className="px-4 py-3 font-semibold text-slate-800">Status</th>
              {evaluation.criteria.map((c) => (
                <th
                  key={c.id}
                  scope="col"
                  title={c.description || c.label}
                  className="px-4 py-3 text-right font-semibold text-slate-800"
                >
                  {c.id} ({c.unit})
                </th>
              ))}
              <th scope="col" className="px-4 py-3 font-semibold text-slate-800">Keterangan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredRows.map((row) => (
              <tr key={row.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-mono font-semibold text-slate-900">{row.id}</td>
                <td className="px-4 py-3">
                  <RowStatusBadge status={row.status} />
                </td>
                {evaluation.criteria.map((c) => (
                  <td key={c.id} className="px-4 py-3 text-right tabular-nums text-slate-700">
                    {formatCriterionValue(row.values[c.id], c.unit, fullPrecision)}
                  </td>
                ))}
                <td className="px-4 py-3 text-slate-700">
                  {row.reasons.length > 0 ? row.reasons.join('; ') : 'Layak'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Derived Financial Metrics for Laundry */}
      {project.kind === 'laundry' && (
        <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="border-b border-slate-200 bg-slate-50/70 px-4 py-3.5">
            <h3 className="text-sm font-bold text-slate-900 sm:text-base">
              2. Variabel Turunan Finansial &amp; Sumber Daya Bulanan
            </h3>
          </div>
          <table className="w-full min-w-[860px] border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left">
                <th scope="col" className="px-4 py-3 font-semibold text-slate-800">ID Kandidat</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold text-slate-800">Hemat Listrik (kWh)</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold text-slate-800">Hemat Air (L)</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold text-slate-800">Manfaat Bersih</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold text-slate-800">Kebutuhan Dana</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold text-slate-800">Angsuran Baru</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold text-slate-800">Total Beban Utang</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold text-slate-800">CFADS Pasca-Proyek</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono font-semibold text-slate-900">{row.id}</td>
                  {row.derived ? (
                    <>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                        {formatDecimalId(row.derived.energy_saved_kwh, 2, fullPrecision)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                        {formatDecimalId(row.derived.water_saved_l, 2, fullPrecision)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                        {formatIdr(row.derived.net)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                        {formatIdr(row.derived.gap)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                        {formatIdr(row.derived.loan)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                        {formatIdr(row.derived.ds)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                        {formatIdr(row.derived.cfads1)}
                      </td>
                    </>
                  ) : (
                    <td colSpan={7} className="px-4 py-3 text-slate-500">
                      Perhitungan turunan belum dapat dilakukan karena data masukan belum lengkap atau tidak valid.
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* Normalized Matrix & Contributions */}
      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-200 bg-slate-50/70 px-4 py-3.5">
          <h3 className="text-sm font-bold text-slate-900 sm:text-base">
            {project.kind === 'laundry' ? '3.' : '2.'} Normalisasi Nilai (Skala 0–1), Kontribusi Bobot &amp; Skor Akhir SAW
          </h3>
        </div>
        <table className="w-full min-w-[820px] border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left">
              <th scope="col" className="px-4 py-3 font-semibold text-slate-800">ID Kandidat</th>
              {evaluation.criteria.map((c, idx) => (
                <th key={c.id} scope="col" className="px-4 py-3 text-right font-semibold text-slate-800">
                  <div>{c.id}</div>
                  <div className="text-[11px] font-normal text-slate-500">
                    Bobot: {evaluation.ahp ? formatDecimalId(evaluation.ahp.weights[idx], 4) : '—'}
                  </div>
                </th>
              ))}
              <th scope="col" className="px-4 py-3 text-right font-semibold text-slate-800">Skor Total SAW</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold text-slate-800">Peringkat</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredRows.map((row) => (
              <tr key={row.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-mono font-semibold text-slate-900">{row.id}</td>
                {evaluation.criteria.map((c, idx) => {
                  const normVal = row.normalized[idx];
                  const contribVal = row.contributions?.[idx] ?? null;
                  const isClipped = row.clipped[idx] ?? false;
                  return (
                    <td key={c.id} className="px-4 py-3 text-right tabular-nums text-slate-700">
                      {normVal === null ? (
                        <span className="text-slate-400" title="Nilai tidak tersedia">
                          —
                        </span>
                      ) : (
                        <div>
                          <div>
                            {formatDecimalId(normVal, 4, fullPrecision)}
                            {isClipped && <ClippedBadge />}
                          </div>
                          {contribVal !== null && (
                            <div className="text-[11px] font-medium text-[var(--gd-accent-deep)]">
                              +{formatDecimalId(contribVal, 4, fullPrecision)}
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                  );
                })}
                <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                  {row.score !== null ? (
                    formatDecimalId(row.score, 6, fullPrecision)
                  ) : (
                    <span className="text-slate-400" title="Tidak diperingkatkan karena belum memenuhi syarat">
                      —
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-right font-bold tabular-nums text-[var(--gd-accent-deep)]">
                  {row.rank !== null ? `#${row.rank}` : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
