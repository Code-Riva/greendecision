'use client';

import { useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, Plus, Sliders, Trash2 } from 'lucide-react';
import type {
  Criterion,
  Direction,
  EligibilityRule,
  LaundryParameters,
  Profile,
  Project,
  RuleOperator,
} from '@/types';

interface CriteriaPolicyPanelProps {
  project: Project;
  activeProfile: Profile;
  onSaveCriteria: (criteria: Criterion[], setChanged: boolean) => void;
  onSetProfileCriteria: (profileId: string, criterionIds: string[]) => void;
  onUpdateProfileRules: (profileId: string, rules: EligibilityRule[]) => void;
  onUpdateParameters: (parameters: LaundryParameters) => void;
  onUpdateAssumptions: (assumptions: string) => void;
}

type DraftCriterion = Criterion & { _uid: string };

const RULE_OP_LABELS: Record<RuleOperator, string> = {
  gt: 'Lebih dari (>)',
  gte: 'Minimal (≥)',
  lt: 'Kurang dari (<)',
  lte: 'Maksimal (≤)',
  eq: 'Sama dengan (=)',
};

export function CriteriaPolicyPanel({
  project,
  activeProfile,
  onSaveCriteria,
  onSetProfileCriteria,
  onUpdateProfileRules,
  onUpdateParameters,
  onUpdateAssumptions,
}: CriteriaPolicyPanelProps) {
  const [criteriaDraft, setCriteriaDraft] = useState<DraftCriterion[]>(() =>
    project.criteria.map((c, idx) => ({ ...c, _uid: `${c.id}-${idx}` })),
  );
  const [paramsDraft, setParamsDraft] = useState<LaundryParameters | null>(() =>
    project.parameters ? { ...project.parameters } : null,
  );
  const [assumptionsDraft, setAssumptionsDraft] = useState(project.assumptions);
  const [criteriaError, setCriteriaError] = useState<string | null>(null);
  const [paramsError, setParamsError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const [newRuleCrit, setNewRuleCrit] = useState<string>(activeProfile.criterionIds[0] ?? '');
  const [newRuleOp, setNewRuleOp] = useState<RuleOperator>('gte');
  const [newRuleThreshold, setNewRuleThreshold] = useState<string>('0');
  const [ruleError, setRuleError] = useState<string | null>(null);

  const isCustom = project.kind === 'custom';

  const criteriaIdsChanged =
    criteriaDraft.map((c) => c.id.trim()).join('\0') !== project.criteria.map((c) => c.id).join('\0');

  const handleAddCriterion = () => {
    if (!isCustom || criteriaDraft.length >= 10) return;
    let idx = criteriaDraft.length + 1;
    while (criteriaDraft.some((c) => c.id === `K${idx}`)) {
      idx += 1;
    }
    setCriteriaDraft((prev) => [
      ...prev,
      {
        _uid: `new-${Date.now()}-${idx}`,
        id: `K${idx}`,
        label: `Kriteria ${idx}`,
        description: '',
        unit: 'poin',
        direction: 'benefit',
        lower: 0,
        upper: 100,
      },
    ]);
  };

  const handleMoveCriterion = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= criteriaDraft.length) return;
    const next = [...criteriaDraft];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setCriteriaDraft(next);
  };

  const handleRemoveCriterion = (index: number) => {
    if (!isCustom || criteriaDraft.length <= 1) return;
    setCriteriaDraft((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSaveCriteria = () => {
    setCriteriaError(null);
    setSavedBanner(null);

    if (criteriaDraft.length < 1 || criteriaDraft.length > 10) {
      setCriteriaError('Jumlah kriteria penilaian harus antara 1 sampai 10.');
      return;
    }
    const ids = new Set<string>();
    for (const c of criteriaDraft) {
      const id = c.id.trim();
      if (!id) {
        setCriteriaError('Setiap kriteria penilaian wajib memiliki kode ID.');
        return;
      }
      if (ids.has(id)) {
        setCriteriaError(`Kode ID kriteria "${id}" tercatat ganda. Gunakan kode yang unik.`);
        return;
      }
      ids.add(id);
      if (!c.label.trim()) {
        setCriteriaError(`Nama kriteria untuk ${id} belum diisi.`);
        return;
      }
      if (!Number.isFinite(c.lower) || !Number.isFinite(c.upper) || c.lower >= c.upper) {
        setCriteriaError(
          `Rentang penilaian untuk ${c.label} (${id}) tidak valid: Batas Bawah harus lebih kecil daripada Batas Atas.`,
        );
        return;
      }
    }

    onSaveCriteria(
      criteriaDraft.map(({ _uid: _unused, ...c }) => {
        void _unused;
        return { ...c, id: c.id.trim(), label: c.label.trim() };
      }),
      criteriaIdsChanged,
    );
    setSavedBanner(
      criteriaIdsChanged
        ? 'Daftar kriteria diperbarui dan perbandingan bobot dikembalikan ke nilai setara.'
        : 'Kriteria penilaian dan rentang batas referensi berhasil disimpan.',
    );
  };

  const handleSaveParams = () => {
    if (!paramsDraft) return;
    setParamsError(null);
    setSavedBanner(null);

    if (
      !Number.isFinite(paramsDraft.electricity_rp_kwh) ||
      paramsDraft.electricity_rp_kwh < 0 ||
      !Number.isFinite(paramsDraft.water_rp_l) ||
      paramsDraft.water_rp_l < 0 ||
      !Number.isFinite(paramsDraft.loan_nominal_annual_rate) ||
      paramsDraft.loan_nominal_annual_rate < 0 ||
      !Number.isInteger(paramsDraft.loan_months) ||
      paramsDraft.loan_months <= 0 ||
      !Number.isFinite(paramsDraft.min_readiness) ||
      paramsDraft.min_readiness < 1 ||
      paramsDraft.min_readiness > 5 ||
      !Number.isFinite(paramsDraft.min_dscr) ||
      paramsDraft.min_dscr < 0 ||
      !Number.isFinite(paramsDraft.max_grant_rp) ||
      paramsDraft.max_grant_rp < 0
    ) {
      setParamsError(
        'Periksa kembali angka parameter kebijakan: seluruh nilai wajib valid dan tidak negatif (tenor pinjaman bulat > 0, kesiapan minimum 1–5).',
      );
      return;
    }

    onUpdateParameters(paramsDraft);
    setSavedBanner('Parameter tarif, pinjaman, dan ambang kebijakan berhasil disimpan.');
  };

  const handleToggleProfileCriterion = (criterionId: string) => {
    const exists = activeProfile.criterionIds.includes(criterionId);
    let nextIds: string[];
    if (exists) {
      if (activeProfile.criterionIds.length <= 1) return;
      nextIds = activeProfile.criterionIds.filter((id) => id !== criterionId);
    } else {
      if (activeProfile.criterionIds.length >= 10) return;
      nextIds = [...activeProfile.criterionIds, criterionId];
    }
    onSetProfileCriteria(activeProfile.id, nextIds);
  };

  const handleAddRule = () => {
    setRuleError(null);
    const threshold = Number(newRuleThreshold);
    if (!newRuleCrit || newRuleThreshold.trim() === '' || !Number.isFinite(threshold)) {
      setRuleError('Isi angka ambang batas yang valid untuk menambahkan syarat kelayakan.');
      return;
    }
    const rule: EligibilityRule = {
      id: `R-${Date.now().toString(36)}`,
      criterionId: newRuleCrit,
      op: newRuleOp,
      threshold,
    };
    onUpdateProfileRules(activeProfile.id, [...activeProfile.rules, rule]);
    setSavedBanner('Syarat kelayakan tambahan berhasil diterapkan.');
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
        <div className="flex items-center gap-2">
          <Sliders className="h-5 w-5 text-[var(--gd-accent)]" aria-hidden="true" />
          <h2 className="text-xl font-bold text-slate-900 sm:text-[22px]">
            Kriteria Penilaian &amp; Kebijakan Kelayakan
          </h2>
        </div>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">
          {isCustom
            ? 'Atur hingga 10 kriteria penilaian, rentang nilai acuan tetap, serta syarat kelayakan khusus bagi tiap kandidat.'
            : 'Proyek demo menggunakan 7 kriteria standar studi kasus (C1–C7). Anda tetap dapat menyesuaikan rentang batas normalisasi, tarif dasar, serta syarat batas kelayakan.'}
        </p>
      </div>

      {savedBanner && (
        <div
          role="status"
          className="rounded-xl border border-slate-300 bg-slate-100 p-4 text-sm font-medium text-slate-900"
        >
          {savedBanner}
        </div>
      )}

      {/* Criteria Editor */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 sm:text-lg">
              Daftar Kriteria Penilaian ({criteriaDraft.length}/10)
            </h3>
            <p className="mt-0.5 text-xs text-slate-600 sm:text-[13px]">
              Menyesuaikan Batas Bawah dan Batas Atas tidak akan menghapus bobot prioritas yang sudah Anda susun.
            </p>
          </div>
          {isCustom && (
            <button
              type="button"
              disabled={criteriaDraft.length >= 10}
              onClick={handleAddCriterion}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--gd-accent)] bg-white px-3.5 py-1.5 text-xs font-semibold text-[var(--gd-accent-deep)] hover:bg-[var(--gd-accent-soft)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah Kriteria
            </button>
          )}
        </div>

        {criteriaIdsChanged && (
          <div
            role="status"
            className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>
              Mengubah kode atau urutan kriteria akan mengembalikan matriks bobot kriteria ke preferensi setara agar bobot tetap selaras dengan struktur baru.
            </span>
          </div>
        )}

        {criteriaError && (
          <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900">
            {criteriaError}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left">
                <th scope="col" className="px-3 py-3 font-semibold text-slate-800">Kode</th>
                <th scope="col" className="px-3 py-3 font-semibold text-slate-800">Nama Kriteria</th>
                <th scope="col" className="px-3 py-3 font-semibold text-slate-800">Satuan</th>
                <th scope="col" className="px-3 py-3 font-semibold text-slate-800">Sifat</th>
                <th scope="col" className="px-3 py-3 font-semibold text-slate-800">Batas Bawah (L)</th>
                <th scope="col" className="px-3 py-3 font-semibold text-slate-800">Batas Atas (U)</th>
                {isCustom && (
                  <th scope="col" className="px-3 py-3 text-right font-semibold text-slate-800">Aksi</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {criteriaDraft.map((c, idx) => (
                <tr key={c._uid}>
                  <td className="px-3 py-2.5">
                    <input
                      type="text"
                      value={c.id}
                      disabled={!isCustom}
                      aria-label={`Kode kriteria baris ${idx + 1}`}
                      onChange={(e) =>
                        setCriteriaDraft((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, id: e.target.value } : item)),
                        )
                      }
                      className="min-h-[38px] w-20 rounded-lg border border-slate-300 px-2.5 py-1 font-mono text-xs disabled:bg-slate-100"
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <input
                      type="text"
                      value={c.label}
                      aria-label={`Nama kriteria ${c.id}`}
                      onChange={(e) =>
                        setCriteriaDraft((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item)),
                        )
                      }
                      className="min-h-[38px] w-full min-w-[170px] rounded-lg border border-slate-300 px-3 py-1 text-xs sm:text-sm"
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <input
                      type="text"
                      value={c.unit}
                      aria-label={`Satuan kriteria ${c.id}`}
                      onChange={(e) =>
                        setCriteriaDraft((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, unit: e.target.value } : item)),
                        )
                      }
                      className="min-h-[38px] w-20 rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <select
                      value={c.direction}
                      disabled={!isCustom}
                      aria-label={`Sifat kriteria ${c.id}`}
                      onChange={(e) =>
                        setCriteriaDraft((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, direction: e.target.value as Direction } : item,
                          ),
                        )
                      }
                      className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs disabled:bg-slate-100"
                    >
                      <option value="benefit">Makin tinggi makin baik (Benefit)</option>
                      <option value="cost">Makin rendah makin baik (Cost)</option>
                    </select>
                  </td>
                  <td className="px-3 py-2.5">
                    <input
                      type="number"
                      step="any"
                      value={Number.isFinite(c.lower) ? c.lower : ''}
                      aria-label={`Batas bawah kriteria ${c.id}`}
                      onChange={(e) =>
                        setCriteriaDraft((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, lower: Number(e.target.value) } : item,
                          ),
                        )
                      }
                      className="min-h-[38px] w-28 rounded-lg border border-slate-300 px-2.5 py-1 text-right tabular-nums text-xs"
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <input
                      type="number"
                      step="any"
                      value={Number.isFinite(c.upper) ? c.upper : ''}
                      aria-label={`Batas atas kriteria ${c.id}`}
                      onChange={(e) =>
                        setCriteriaDraft((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, upper: Number(e.target.value) } : item,
                          ),
                        )
                      }
                      className="min-h-[38px] w-32 rounded-lg border border-slate-300 px-2.5 py-1 text-right tabular-nums text-xs"
                    />
                  </td>
                  {isCustom && (
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleMoveCriterion(idx, -1)}
                          disabled={idx === 0}
                          aria-label={`Naikkan ${c.id}`}
                          className="rounded p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveCriterion(idx, 1)}
                          disabled={idx === criteriaDraft.length - 1}
                          aria-label={`Turunkan ${c.id}`}
                          className="rounded p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveCriterion(idx)}
                          disabled={criteriaDraft.length <= 1}
                          aria-label={`Hapus ${c.id}`}
                          className="rounded p-1.5 text-[var(--gd-failure)] hover:bg-red-50 disabled:opacity-30"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={handleSaveCriteria}
            className="min-h-[40px] rounded-xl bg-[var(--gd-accent)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--gd-accent-hover)]"
          >
            Simpan Konfigurasi Kriteria
          </button>
        </div>
      </section>

      {/* Active Profile Criteria Toggle (for Custom) */}
      {isCustom && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
          <h3 className="text-base font-bold text-slate-900">
            Kriteria Aktif untuk Perspektif &ldquo;{activeProfile.label}&rdquo;
          </h3>
          <p className="mt-1 text-xs text-slate-600 sm:text-[13px]">
            Mengaktifkan atau menonaktifkan kriteria pada perspektif ini akan mengatur ulang bobot perbandingan ke nilai setara.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {project.criteria.map((c) => {
              const active = activeProfile.criterionIds.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleToggleProfileCriterion(c.id)}
                  className={`min-h-[36px] rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[var(--gd-accent-border)] bg-[var(--gd-accent-soft)] text-[var(--gd-accent-deep)]'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {active ? '✓ ' : '+ '}
                  {c.id} ({c.label})
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Laundry Parameters */}
      {project.kind === 'laundry' && paramsDraft && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
          <h3 className="text-base font-bold text-slate-900 sm:text-lg">
            Parameter Tarif, Pembiayaan &amp; Syarat Batas
          </h3>
          <p className="mt-1 text-xs text-slate-600 sm:text-[13px]">
            Menyesuaikan angka di bawah akan menghitung ulang penghematan, ROI, DSCR, serta kelayakan seluruh kandidat.
          </p>

          {paramsError && (
            <div role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900">
              {paramsError}
            </div>
          )}

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <label htmlFor="p-elec" className="block text-xs font-semibold text-slate-700">
                Tarif Listrik (IDR/kWh)
              </label>
              <input
                id="p-elec"
                type="number"
                value={paramsDraft.electricity_rp_kwh}
                onChange={(e) =>
                  setParamsDraft({ ...paramsDraft, electricity_rp_kwh: Number(e.target.value) })
                }
                className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3 py-1.5 text-sm tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="p-water" className="block text-xs font-semibold text-slate-700">
                Tarif Air (IDR/L)
              </label>
              <input
                id="p-water"
                type="number"
                value={paramsDraft.water_rp_l}
                onChange={(e) =>
                  setParamsDraft({ ...paramsDraft, water_rp_l: Number(e.target.value) })
                }
                className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3 py-1.5 text-sm tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="p-rate" className="block text-xs font-semibold text-slate-700">
                Bunga Tahunan (fraksi, 0.10 = 10%)
              </label>
              <input
                id="p-rate"
                type="number"
                step="0.01"
                value={paramsDraft.loan_nominal_annual_rate}
                onChange={(e) =>
                  setParamsDraft({ ...paramsDraft, loan_nominal_annual_rate: Number(e.target.value) })
                }
                className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3 py-1.5 text-sm tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="p-months" className="block text-xs font-semibold text-slate-700">
                Tenor Pinjaman (bulan)
              </label>
              <input
                id="p-months"
                type="number"
                step="1"
                value={paramsDraft.loan_months}
                onChange={(e) =>
                  setParamsDraft({ ...paramsDraft, loan_months: Number(e.target.value) })
                }
                className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3 py-1.5 text-sm tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="p-readiness" className="block text-xs font-semibold text-slate-700">
                Kesiapan Minimum (1–5)
              </label>
              <input
                id="p-readiness"
                type="number"
                step="1"
                value={paramsDraft.min_readiness}
                onChange={(e) =>
                  setParamsDraft({ ...paramsDraft, min_readiness: Number(e.target.value) })
                }
                className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3 py-1.5 text-sm tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="p-dscr" className="block text-xs font-semibold text-slate-700">
                DSCR Minimum Investor
              </label>
              <input
                id="p-dscr"
                type="number"
                step="0.05"
                value={paramsDraft.min_dscr}
                onChange={(e) =>
                  setParamsDraft({ ...paramsDraft, min_dscr: Number(e.target.value) })
                }
                className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3 py-1.5 text-sm tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="p-grant" className="block text-xs font-semibold text-slate-700">
                Batas Bantuan CSR Maks. (IDR)
              </label>
              <input
                id="p-grant"
                type="number"
                step="100000"
                value={paramsDraft.max_grant_rp}
                onChange={(e) =>
                  setParamsDraft({ ...paramsDraft, max_grant_rp: Number(e.target.value) })
                }
                className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3 py-1.5 text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={handleSaveParams}
              className="min-h-[40px] rounded-xl bg-[var(--gd-accent)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--gd-accent-hover)]"
            >
              Simpan Parameter Kebijakan
            </button>
          </div>
        </section>
      )}

      {/* Custom Eligibility Rules */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
        <h3 className="text-base font-bold text-slate-900 sm:text-lg">
          Syarat Kelayakan Tambahan — {activeProfile.label}
        </h3>
        <p className="mt-1 text-xs text-slate-600 sm:text-[13px]">
          Kandidat yang tidak memenuhi syarat di bawah ini tidak akan diikutsertakan dalam pemeringkatan.
        </p>

        {activeProfile.rules.length > 0 ? (
          <ul className="mt-3 space-y-2">
            {activeProfile.rules.map((rule) => (
              <li
                key={rule.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
              >
                <span>
                  <span className="font-mono font-bold text-[var(--gd-accent-deep)]">
                    {rule.criterionId}
                  </span>{' '}
                  {RULE_OP_LABELS[rule.op]}{' '}
                  <span className="font-semibold tabular-nums">{rule.threshold}</span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProfileRules(
                      activeProfile.id,
                      activeProfile.rules.filter((r) => r.id !== rule.id),
                    )
                  }
                  aria-label={`Hapus syarat ${rule.criterionId}`}
                  className="rounded p-1.5 text-[var(--gd-failure)] hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-xs text-slate-500">
            Belum ada syarat tambahan khusus pada perspektif ini.
          </p>
        )}

        {ruleError && (
          <p role="alert" className="mt-3 text-xs font-medium text-[var(--gd-failure)]">
            {ruleError}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <label htmlFor="rule-crit" className="block text-xs font-semibold text-slate-700">
              Kriteria
            </label>
            <select
              id="rule-crit"
              value={newRuleCrit}
              onChange={(e) => setNewRuleCrit(e.target.value)}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
            >
              {activeProfile.criterionIds.map((cid) => (
                <option key={cid} value={cid}>
                  {cid}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="rule-op" className="block text-xs font-semibold text-slate-700">
              Kondisi
            </label>
            <select
              id="rule-op"
              value={newRuleOp}
              onChange={(e) => setNewRuleOp(e.target.value as RuleOperator)}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
            >
              {Object.entries(RULE_OP_LABELS).map(([op, label]) => (
                <option key={op} value={op}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="rule-thresh" className="block text-xs font-semibold text-slate-700">
              Nilai Batas
            </label>
            <input
              id="rule-thresh"
              type="number"
              step="any"
              value={newRuleThreshold}
              onChange={(e) => {
                setNewRuleThreshold(e.target.value);
                if (ruleError) setRuleError(null);
              }}
              className="min-h-[40px] w-32 rounded-xl border border-slate-300 px-3 py-1.5 text-sm tabular-nums"
            />
          </div>
          <button
            type="button"
            onClick={handleAddRule}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--gd-accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--gd-accent-hover)] sm:text-sm"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah Syarat
          </button>
        </div>
      </section>

      {/* Assumptions Editor */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
        <label htmlFor="assumptions-text" className="block text-base font-bold text-slate-900">
          Catatan Asumsi &amp; Konteks Proyek
        </label>
        <p className="mt-0.5 text-xs text-slate-600">
          Catatan ini akan disertakan pada laporan cetak proyek.
        </p>
        <textarea
          id="assumptions-text"
          rows={3}
          value={assumptionsDraft}
          onChange={(e) => setAssumptionsDraft(e.target.value)}
          className="mt-2.5 w-full rounded-xl border border-slate-300 p-3 text-sm leading-relaxed text-slate-800"
        />
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={() => {
              onUpdateAssumptions(assumptionsDraft);
              setSavedBanner('Catatan asumsi proyek berhasil disimpan.');
            }}
            className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:text-sm"
          >
            Simpan Catatan
          </button>
        </div>
      </section>
    </div>
  );
}
