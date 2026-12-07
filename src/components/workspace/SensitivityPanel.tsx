'use client';

import { useState } from 'react';
import { Activity, AlertTriangle } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Evaluation, Profile, Project, Result, SensitivityResult } from '@/types';
import { formatDecimalId, formatPercentId } from '@/components/ui/Formatters';
import {
  PERSPECTIVE_THEMES,
  type PerspectiveThemeKey,
} from '@/components/ui/ThemeTokens';

interface SensitivityPanelProps {
  project: Project;
  activeProfile: Profile;
  activePerspective: PerspectiveThemeKey;
  evaluation: Evaluation | null;
  sensitivity: Result<SensitivityResult> | null;
  onChangeDelta: (delta: number) => void;
}

export function SensitivityPanel({
  project,
  activeProfile,
  activePerspective,
  evaluation,
  sensitivity,
  onChangeDelta,
}: SensitivityPanelProps) {
  const [selectedScenarioKey, setSelectedScenarioKey] = useState<string>('baseline');
  const [deltaDraft, setDeltaDraft] = useState<string>(
    String(Math.round(project.sensitivityDelta * 100)),
  );
  const [deltaError, setDeltaError] = useState<string | null>(null);
  const themeMeta = PERSPECTIVE_THEMES[activePerspective];

  const handleApplyDelta = () => {
    const pct = Number(deltaDraft);
    if (deltaDraft.trim() === '' || !Number.isFinite(pct) || pct < 0 || pct >= 100) {
      setDeltaError('Masukkan persentase perubahan bobot antara 0% hingga 99%.');
      return;
    }
    setDeltaError(null);
    onChangeDelta(pct / 100);
  };

  if (!evaluation || evaluation.status !== 'valid') {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-950">
        <div className="flex items-center gap-2 font-bold">
          <AlertTriangle className="h-5 w-5 text-amber-700" aria-hidden="true" />
          Analisis Sensitivitas Tidak Tersedia
        </div>
        <p className="mt-1 leading-relaxed text-amber-900">
          {evaluation?.status === 'blocked'
            ? 'Evaluasi saat ini perlu diperbaiki (misalnya bobot kriteria belum konsisten) sebelum simulasi perubahan bobot dapat dijalankan.'
            : 'Belum ada kandidat yang memenuhi syarat pada perspektif ini sehingga simulasi bobot belum dapat dijalankan.'}
        </p>
      </div>
    );
  }

  if (!sensitivity) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
        Simulasi bobot sedang disiapkan...
      </div>
    );
  }

  if (!sensitivity.ok) {
    return (
      <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900">
        {sensitivity.issues.map((i) => i.message).join('; ')}
      </div>
    );
  }

  const data = sensitivity.value;
  const activeScenario =
    data.scenarios.find((s) => s.key === selectedScenarioKey) ?? data.scenarios[0];

  const chartData = data.scenarios.map((s) => ({
    label: s.label,
    maxShift: s.maxRankShift,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
        <div className="max-w-3xl space-y-1.5">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-[var(--gd-accent)]" aria-hidden="true" />
            <h2 className="text-xl font-bold text-slate-900 sm:text-[22px]">
              Simulasi Perubahan Bobot (Sensitivitas) — {activeProfile.label}
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            Menguji apakah peringkat kandidat tetap stabil ketika bobot tiap kriteria diubah sebesar ±{Math.round(data.delta * 100)}%, disetarakan, atau saat kriteria tertentu dinonaktifkan (khusus CSR). Daftar kandidat layak dijaga tetap selama simulasi.
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-end gap-2">
            <div>
              <label htmlFor="delta-pct-input" className="block text-xs font-semibold text-slate-700">
                Persentase Perubahan (%)
              </label>
              <input
                id="delta-pct-input"
                type="number"
                min={0}
                max={99}
                step={1}
                value={deltaDraft}
                onChange={(e) => {
                  setDeltaDraft(e.target.value);
                  if (deltaError) setDeltaError(null);
                }}
                className="mt-1 min-h-[40px] w-24 rounded-xl border border-slate-300 px-3 py-1.5 text-sm tabular-nums text-slate-900"
              />
            </div>
            <button
              type="button"
              onClick={handleApplyDelta}
              className="min-h-[40px] rounded-xl bg-[var(--gd-accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--gd-accent-hover)] sm:text-sm"
            >
              Terapkan
            </button>
          </div>
          {deltaError && (
            <p role="alert" className="text-xs font-medium text-[var(--gd-failure)]">
              {deltaError}
            </p>
          )}
        </div>
      </div>

      {/* Max Rank Shift Chart */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
        <h3 className="mb-3 text-base font-bold text-slate-900">
          Pergeseran Peringkat Maksimum per Skenario
        </h3>
        <div className="h-64 w-full min-w-0 overflow-hidden">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 30 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis
                dataKey="label"
                angle={-25}
                textAnchor="end"
                height={60}
                tick={{ fontSize: 11, fill: '#334155' }}
              />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} />
              <Tooltip />
              <Bar
                dataKey="maxShift"
                name="Pergeseran Peringkat Maksimum"
                isAnimationActive={false}
                fill={themeMeta.primaryHex}
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Scenarios Summary Table */}
      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <table className="w-full min-w-[820px] border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left">
              <th scope="col" className="px-4 py-3 font-semibold text-slate-800">Skenario</th>
              {evaluation.criteria.map((c) => (
                <th key={c.id} scope="col" className="px-3 py-3 text-right font-semibold text-slate-800">
                  Bobot {c.id}
                </th>
              ))}
              <th scope="col" className="px-4 py-3 font-semibold text-slate-800">Peringkat #1</th>
              <th scope="col" className="px-4 py-3 font-semibold text-slate-800">3 Teratas</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold text-slate-800">Kesamaan Top-3</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold text-slate-800">Geser Maks.</th>
              <th
                scope="col"
                title="Korelasi urutan peringkat Spearman terhadap skenario dasar (1,0 = urutan identik)"
                className="px-4 py-3 text-right font-semibold text-slate-800"
              >
                Korelasi Spearman
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.scenarios.map((scen) => {
              const selected = scen.key === activeScenario?.key;
              return (
                <tr
                  key={scen.key}
                  onClick={() => setSelectedScenarioKey(scen.key)}
                  className={`cursor-pointer transition-colors ${
                    selected ? 'bg-[var(--gd-accent-soft)]' : 'hover:bg-slate-50/70'
                  }`}
                >
                  <td className="px-4 py-3 font-semibold text-slate-900">{scen.label}</td>
                  {scen.weights.map((w, idx) => (
                    <td key={idx} className="px-3 py-3 text-right tabular-nums text-slate-700">
                      {formatPercentId(w * 100, 2)}
                    </td>
                  ))}
                  <td className="px-4 py-3 font-mono font-bold text-[var(--gd-accent-deep)]">
                    {scen.topId}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">
                    {scen.top3.join(', ')}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-800">
                    {scen.top3Overlap}/{Math.min(3, evaluation.ranking.length)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-800">
                    {scen.maxRankShift}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                    {scen.spearman === null ? 'Tidak terdefinisi' : formatDecimalId(scen.spearman, 6)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {/* Selected Scenario Detail Ranking */}
      {activeScenario && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900">
              Rincian Peringkat pada Skenario: {activeScenario.label}
            </h3>
            <span className="text-xs text-slate-500">
              Klik baris skenario di atas untuk meninjau pergeseran peringkat
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left">
                  <th scope="col" className="px-4 py-2.5 font-semibold text-slate-800">Peringkat</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold text-slate-800">ID Kandidat</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold text-slate-800">Nama Kandidat</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-semibold text-slate-800">Skor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeScenario.ranking.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2.5 font-bold tabular-nums text-[var(--gd-accent-deep)]">
                      #{r.rank}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-slate-900">{r.id}</td>
                    <td className="px-4 py-2.5 text-slate-700">{r.label}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-900">
                      {formatDecimalId(r.score, 6)}
                    </td>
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
