'use client';

import { useState } from 'react';
import { Award, BarChart3, Calculator, Info, Lock, Trophy } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Evaluation, Profile, Project } from '@/types';
import { formatDecimalId } from '@/components/ui/Formatters';
import { EvaluationStatusBadge, RowStatusBadge } from '@/components/ui/StatusBadges';
import {
  PERSPECTIVE_THEMES,
  type PerspectiveThemeKey,
} from '@/components/ui/ThemeTokens';

const BASE_SERIES_COLORS = [
  '#334155',
  '#B45309',
  '#0284C7',
  '#B91C1C',
  '#64748B',
  '#0E7490',
  '#9A3412',
  '#475569',
  '#4338CA',
];

interface ResultsPanelProps {
  project: Project;
  activeProfile: Profile;
  activePerspective: PerspectiveThemeKey;
  evaluation: Evaluation | null;
  profileEvaluations?: Evaluation[];
  onNavigateTab?: (tabId: string) => void;
}

export function ResultsPanel({
  project,
  activeProfile,
  activePerspective,
  evaluation,
  profileEvaluations,
  onNavigateTab,
}: ResultsPanelProps) {
  const [fullPrecision, setFullPrecision] = useState(false);
  const themeMeta = PERSPECTIVE_THEMES[activePerspective];

  const seriesPalette = [
    themeMeta.primaryHex,
    ...BASE_SERIES_COLORS.filter((c) => c.toLowerCase() !== themeMeta.primaryHex.toLowerCase()),
  ];

  if (!evaluation) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
        Hasil pemeringkatan sedang diproses...
      </div>
    );
  }

  const excludedRows = evaluation.rows.filter((r) => r.status !== 'eligible');

  const chartData = evaluation.ranking.map((item) => {
    const entry: Record<string, string | number> = {
      id: item.id,
      total: Number(item.score.toFixed(6)),
    };
    evaluation.criteria.forEach((crit, idx) => {
      entry[crit.id] = Number((item.contributions[idx] ?? 0).toFixed(6));
    });
    return entry;
  });

  const describeTopDrivers = (contributions: number[]): string => {
    const pairs = evaluation.criteria.map((c, idx) => ({
      label: c.label,
      id: c.id,
      val: contributions[idx] ?? 0,
    }));
    pairs.sort((a, b) => b.val - a.val);
    const topTwo = pairs.slice(0, 2).map((p) => p.label);
    return topTwo.length > 0
      ? `Didorong terutama oleh ${topTwo.join(' dan ')}.`
      : '';
  };

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
        <div className="max-w-3xl space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <Trophy className="h-5 w-5 text-[var(--gd-accent)]" aria-hidden="true" />
            <h2 className="text-xl font-bold text-slate-900 sm:text-[22px]">
              Hasil Pemeringkatan — {activeProfile.label}
            </h2>
            <EvaluationStatusBadge status={evaluation.status} />
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            Peringkat ditentukan dari indeks prioritas SAW (rentang 0–1) berdasarkan bobot kriteria aktif. Indeks ini membantu membandingkan kandidat yang layak dan bukan merupakan angka probabilitas persetujuan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('calculations')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--gd-accent-border)] bg-[var(--gd-accent-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--gd-accent-deep)] hover:opacity-90"
            >
              <Calculator className="h-4 w-4" aria-hidden="true" />
              Lihat Perhitungan Detail
            </button>
          )}
          <button
            type="button"
            onClick={() => setFullPrecision((v) => !v)}
            className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {fullPrecision ? 'Ringkas (6 Desimal)' : 'Tampilkan Presisi Penuh'}
          </button>
        </div>
      </div>

      {/* Cross-profile summary comparison */}
      {project.profiles.length > 1 && (
        <div className="space-y-3 rounded-2xl border border-sky-200 bg-sky-50/70 p-4 text-xs text-sky-950 sm:p-5 sm:text-sm">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" aria-hidden="true" />
            <p className="leading-relaxed">
              <strong>Perbandingan Perspektif:</strong> Investor dan CSR menilai aspek serta syarat kelayakan yang berbeda. Gunakan ringkasan di bawah untuk melihat perbedaan prioritas tanpa menyamakan skor numerik antar perspektif.
            </p>
          </div>
          {profileEvaluations && profileEvaluations.length > 1 && (
            <div className="overflow-x-auto rounded-xl border border-sky-200 bg-white">
              <table className="w-full min-w-[540px] border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-sky-100 bg-sky-50/60 text-left">
                    <th scope="col" className="px-4 py-2.5 font-semibold text-sky-950">Perspektif</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold text-sky-950">Status</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-semibold text-sky-950">Memenuhi Syarat</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-semibold text-sky-950">CR</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold text-sky-950">Peringkat #1</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold text-sky-950">3 Teratas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {profileEvaluations.map((pe) => (
                    <tr key={pe.profileId}>
                      <td className="px-4 py-2.5 font-semibold text-slate-900">{pe.profileId}</td>
                      <td className="px-4 py-2.5">
                        <EvaluationStatusBadge status={pe.status} />
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-slate-700">
                        {pe.ranking.length} / {pe.rows.length}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-slate-700">
                        {pe.ahp ? formatDecimalId(pe.ahp.CR, 6) : '—'}
                      </td>
                      <td className="px-4 py-2.5 font-mono font-bold text-[var(--gd-accent-deep)]">
                        {pe.ranking[0]?.id ?? '—'}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-700">
                        {pe.ranking.slice(0, 3).map((r) => r.id).join(', ') || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {evaluation.status === 'blocked' && (
        <div
          role="alert"
          className="rounded-2xl border border-red-300 bg-red-50 p-5 text-sm text-[var(--gd-failure)]"
        >
          <div className="flex items-center gap-2 font-bold">
            <Lock className="h-5 w-5 text-[var(--gd-failure)]" aria-hidden="true" />
            Pemeringkatan Diblokir
          </div>
          <p className="mt-1 text-red-900">
            Selesaikan masalah berikut agar peringkat kandidat dapat ditampilkan:
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-red-900 sm:text-sm">
            {evaluation.issues.map((issue, idx) => (
              <li key={`${issue.path}-${idx}`}>{issue.message}</li>
            ))}
          </ul>
        </div>
      )}

      {evaluation.status === 'empty' && (
        <div
          role="status"
          className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950"
        >
          <p className="font-bold">Belum Ada Kandidat yang Memenuhi Syarat</p>
          <p className="mt-1 text-amber-900">
            Seluruh {evaluation.rows.length} kandidat pada perspektif {activeProfile.label} belum lolos syarat kelayakan atau datanya belum lengkap. Tinjau alasan pengecualian di bawah.
          </p>
        </div>
      )}

      {evaluation.status === 'valid' && (
        <>
          {/* Top 3 Highlight Cards */}
          <section aria-label="Kandidat Peringkat Teratas" className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {evaluation.ranking.slice(0, 3).map((item, idx) => (
              <div
                key={item.id}
                className={`rounded-2xl border p-5 shadow-2xs sm:p-6 ${
                  idx === 0
                    ? 'border-[var(--gd-accent-border)] bg-[var(--gd-accent-soft)]'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                      idx === 0
                        ? 'bg-[var(--gd-accent)] text-white'
                        : 'bg-slate-800 text-white'
                    }`}
                  >
                    <Award className="h-3.5 w-3.5" aria-hidden="true" />
                    Peringkat #{item.rank}
                  </span>
                  <span className="text-xs font-medium text-slate-600">
                    Indeks Prioritas
                  </span>
                </div>
                <p className="mt-3 text-lg font-bold text-slate-900">
                  {item.label === item.id ? item.id : `${item.id} — ${item.label}`}
                </p>
                <p
                  className={`mt-1 text-2xl font-extrabold tabular-nums ${
                    idx === 0 ? 'text-[var(--gd-accent-deep)]' : 'text-slate-900'
                  }`}
                >
                  {formatDecimalId(item.score, 6, fullPrecision)}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {describeTopDrivers(item.contributions)}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {evaluation.criteria.map((crit, cIdx) => (
                    <span
                      key={crit.id}
                      className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium tabular-nums text-slate-700 ring-1 ring-slate-200"
                    >
                      {crit.id}: {formatDecimalId(item.contributions[cIdx] ?? 0, 4)}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </section>

          {/* Stacked Contribution Chart */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
            <div className="mb-4 flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-[var(--gd-accent)]" aria-hidden="true" />
              <h3 className="text-base font-bold text-slate-900">
                Kontribusi Tiap Kriteria terhadap Skor Akhir
              </h3>
            </div>
            <div className="h-80 w-full min-w-0 overflow-hidden">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="id" tick={{ fontSize: 12, fill: '#0F172A' }} />
                  <YAxis domain={[0, 1]} tick={{ fontSize: 12, fill: '#64748B' }} />
                  <Tooltip
                    formatter={(value) =>
                      typeof value === 'number' ? formatDecimalId(value, 6) : String(value ?? '')
                    }
                  />
                  <Legend />
                  {evaluation.criteria.map((crit, idx) => (
                    <Bar
                      key={crit.id}
                      dataKey={crit.id}
                      name={`${crit.id} (${crit.label})`}
                      stackId="saw"
                      isAnimationActive={false}
                      fill={seriesPalette[idx % seriesPalette.length]}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Full Ranking Table */}
          <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <div className="border-b border-slate-200 bg-slate-50/70 px-4 py-3.5">
              <h3 className="text-sm font-bold text-slate-900 sm:text-base">
                Daftar Lengkap Peringkat Kandidat Layak ({evaluation.ranking.length})
              </h3>
            </div>
            <table className="w-full min-w-[760px] border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left">
                  <th scope="col" className="px-4 py-3 font-semibold text-slate-800">Peringkat</th>
                  <th scope="col" className="px-4 py-3 font-semibold text-slate-800">ID Kandidat</th>
                  <th scope="col" className="px-4 py-3 font-semibold text-slate-800">Nama Kandidat</th>
                  {evaluation.criteria.map((crit) => (
                    <th key={crit.id} scope="col" className="px-3 py-3 text-right font-semibold text-slate-800">
                      Kontribusi {crit.id}
                    </th>
                  ))}
                  <th scope="col" className="px-4 py-3 text-right font-semibold text-slate-800">
                    Skor Total SAW
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {evaluation.ranking.map((item) => (
                  <tr key={item.id} className="hover:bg-[var(--gd-accent-soft)]/50">
                    <td className="px-4 py-3 font-bold tabular-nums text-[var(--gd-accent-deep)]">
                      #{item.rank}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">{item.id}</td>
                    <td className="px-4 py-3 text-slate-800">{item.label}</td>
                    {evaluation.criteria.map((crit, idx) => (
                      <td key={crit.id} className="px-3 py-3 text-right tabular-nums text-slate-700">
                        {formatDecimalId(item.contributions[idx] ?? 0, 6, fullPrecision)}
                      </td>
                    ))}
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-900">
                      {formatDecimalId(item.score, 6, fullPrecision)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}

      {/* Excluded / Invalid Rows List */}
      {excludedRows.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
          <h3 className="text-base font-bold text-slate-900">
            Kandidat Tidak Diperingkatkan ({excludedRows.length})
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
            Kandidat berikut dikecualikan dari pemeringkatan karena belum memenuhi syarat kelayakan atau memiliki data masukan yang belum lengkap.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left">
                  <th scope="col" className="px-4 py-2.5 font-semibold text-slate-800">ID Kandidat</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold text-slate-800">Status</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold text-slate-800">Alasan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {excludedRows.map((row) => (
                  <tr key={row.id}>
                    <td className="px-4 py-2.5 font-mono font-semibold text-slate-900">{row.id}</td>
                    <td className="px-4 py-2.5">
                      <RowStatusBadge status={row.status} />
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">{row.reasons.join('; ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
