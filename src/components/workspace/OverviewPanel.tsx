'use client';

import { ArrowRight, CheckCircle2, Compass, Layers, ShieldCheck, Trophy, Users } from 'lucide-react';
import type { Evaluation, Profile, Project } from '@/types';
import { DisclaimerBanner } from '@/components/ui/DisclaimerBanner';
import { formatDecimalId } from '@/components/ui/Formatters';
import { EvaluationStatusBadge } from '@/components/ui/StatusBadges';
import {
  PERSPECTIVE_THEMES,
  type PerspectiveThemeKey,
} from '@/components/ui/ThemeTokens';

interface OverviewPanelProps {
  project: Project;
  activeProfile: Profile;
  activePerspective: PerspectiveThemeKey;
  evaluation: Evaluation | null;
  onNavigateTab: (tabId: string) => void;
}

export function OverviewPanel({
  project,
  activeProfile,
  activePerspective,
  evaluation,
  onNavigateTab,
}: OverviewPanelProps) {
  const themeMeta = PERSPECTIVE_THEMES[activePerspective];
  const eligibleCount = evaluation?.rows.filter((r) => r.status === 'eligible').length ?? 0;
  const topCandidate = evaluation?.ranking[0] ?? null;

  const nextStep = (() => {
    if (project.alternatives.length === 0) {
      return {
        label: 'Tambahkan Kandidat Penilaian',
        tab: 'alternatives',
        buttonText: 'Kelola Kandidat',
        detail: 'Belum ada kandidat di dalam proyek ini. Tambahkan secara manual atau impor berkas CSV.',
      };
    }
    if (evaluation?.status === 'blocked') {
      return {
        label: 'Perbaiki Konsistensi Bobot atau Data Konfigurasi',
        tab: 'ahp',
        buttonText: 'Periksa Bobot Kriteria',
        detail:
          evaluation.issues[0]?.message ??
          'Beberapa pengaturan perlu disesuaikan sebelum peringkat dapat ditampilkan.',
      };
    }
    if (evaluation?.status === 'empty') {
      return {
        label: 'Tinjau Alasan Kandidat Belum Memenuhi Syarat',
        tab: 'calculations',
        buttonText: 'Lihat Perhitungan Detail',
        detail:
          'Saat ini belum ada kandidat yang lolos seluruh syarat kelayakan pada perspektif aktif.',
      };
    }
    return {
      label: 'Tinjau Hasil Pemeringkatan & Simulasi Bobot',
      tab: 'results',
      buttonText: 'Lihat Hasil Pemeringkatan',
      detail:
        'Evaluasi siap ditinjau. Anda dapat memeriksa kontribusi tiap kriteria atau menguji ketahanan peringkat.',
    };
  })();

  return (
    <div className="space-y-6 sm:space-y-8">
      <DisclaimerBanner context={project.kind === 'laundry' ? 'research' : 'custom'} />

      {/* Primary KPI Summary Row */}
      <section aria-label="Ringkasan Utama Proyek" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wide">Total Kandidat</span>
            <Users className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-slate-900">
            {project.alternatives.length}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {project.criteria.length} kriteria penilaian terdaftar
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wide">Memenuhi Syarat</span>
            <ShieldCheck className="h-4 w-4 text-[var(--gd-accent)]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-slate-900">
            {eligibleCount}{' '}
            <span className="text-base font-normal text-slate-500">
              / {project.alternatives.length}
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Lolos seluruh aturan kelayakan {activeProfile.label}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--gd-accent-border)] bg-[var(--gd-accent-soft)] p-5 shadow-2xs">
          <div className="flex items-center justify-between text-[var(--gd-accent-deep)]">
            <span className="text-xs font-semibold uppercase tracking-wide">Peringkat #1 Saat Ini</span>
            <Trophy className="h-4 w-4 text-[var(--gd-accent)]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[var(--gd-accent-deep)]">
            {topCandidate ? (
              <>
                <span className="font-mono">{topCandidate.id}</span>{' '}
                <span className="text-base font-semibold tabular-nums">
                  ({formatDecimalId(topCandidate.score, 4)})
                </span>
              </>
            ) : (
              '—'
            )}
          </p>
          <p className="mt-1 text-xs text-slate-700">
            {topCandidate
              ? 'Indeks prioritas relatif (bukan probabilitas)'
              : 'Belum ada peringkat yang dapat ditampilkan'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Status Evaluasi
          </span>
          <div className="mt-3">
            {evaluation ? (
              <EvaluationStatusBadge status={evaluation.status} />
            ) : (
              <span className="text-sm font-semibold text-slate-600">Memproses...</span>
            )}
          </div>
          <p className="mt-2 text-xs text-slate-600">
            {evaluation?.ahp
              ? `Consistency Ratio: ${formatDecimalId(evaluation.ahp.CR, 4)}`
              : 'Menunggu perhitungan bobot'}
          </p>
        </div>
      </section>

      {/* Next Step Guidance */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--gd-accent-border)] bg-white p-5 shadow-2xs sm:p-6">
        <div className="flex items-start gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--gd-accent-soft)] text-[var(--gd-accent)]">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--gd-accent-deep)]">
              Rekomendasi Langkah Berikutnya
            </p>
            <h2 className="mt-0.5 text-lg font-bold text-slate-900">{nextStep.label}</h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">{nextStep.detail}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigateTab('calculations')}
            className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:text-sm"
          >
            Lihat Perhitungan Detail
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab(nextStep.tab)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[var(--gd-accent)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--gd-accent-hover)] sm:text-sm"
          >
            {nextStep.buttonText}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Active Perspective Description Card (no duplicated toggle) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center rounded-full border border-[var(--gd-accent-border)] bg-[var(--gd-accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--gd-accent-deep)]">
              Perspektif Aktif: {activeProfile.label}
            </span>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">{themeMeta.description}</p>
          </div>
          {project.profiles.length > 1 && (
            <p className="text-xs text-slate-500">
              Gunakan pemilih perspektif di bilah atas untuk berpindah antar perspektif tanpa mengubah data.
            </p>
          )}
        </div>
      </section>

      {/* 3-Step Workflow Guide */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
        <div className="mb-4 flex items-center gap-2">
          <Layers className="h-5 w-5 text-[var(--gd-accent)]" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-900 sm:text-lg">
            Alur Penilaian Keputusan
          </h2>
        </div>
        <ol className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              step: '1. Data Kandidat & Kriteria',
              tab: 'alternatives',
              done: project.alternatives.length > 0 && project.criteria.length > 0,
              desc: `${project.alternatives.length} kandidat dan ${project.criteria.length} kriteria siap diuji kelayakannya.`,
            },
            {
              step: '2. Bobot Kriteria (AHP)',
              tab: 'ahp',
              done: Boolean(evaluation?.ahp?.consistent),
              desc: evaluation?.ahp
                ? evaluation.ahp.consistent
                  ? `Matriks perbandingan konsisten (CR ${formatDecimalId(evaluation.ahp.CR, 4)}).`
                  : `Perlu penyesuaian konsistensi (CR ${formatDecimalId(evaluation.ahp.CR, 4)} > 0,10).`
                : 'Atur tingkat kepentingan antar kriteria.',
            },
            {
              step: '3. Pemeringkatan & Simulasi',
              tab: 'results',
              done: evaluation?.status === 'valid',
              desc:
                evaluation?.status === 'valid'
                  ? `${evaluation.ranking.length} kandidat layak telah diperingkatkan.`
                  : 'Tinjau daftar kelayakan, hasil peringkat, dan simulasi bobot.',
            },
          ].map((item) => (
            <li key={item.step}>
              <button
                type="button"
                onClick={() => onNavigateTab(item.tab)}
                className="flex h-full w-full flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-left transition-colors hover:border-[var(--gd-accent-border)] hover:bg-[var(--gd-accent-soft)]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900">{item.step}</span>
                    <CheckCircle2
                      className={`h-4 w-4 shrink-0 ${
                        item.done ? 'text-slate-700' : 'text-slate-300'
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.desc}</p>
                </div>
              </button>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
