'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Calculator,
  Compass,
  Download,
  Scale,
  Sliders,
  Trophy,
  Users,
} from 'lucide-react';
import type {
  Alternative,
  Criterion,
  CsvPreview,
  EligibilityRule,
  Evaluation,
  LaundryParameters,
  Profile,
  Project,
  Result,
  SensitivityResult,
} from '@/types';
import { AppShell, type NavItem } from '@/components/layout/AppShell';
import { formatDateTimeId } from '@/components/ui/Formatters';
import {
  EvaluationStatusBadge,
  PresetRevisionBadge,
  ProjectKindBadge,
  SyntheticBadge,
} from '@/components/ui/StatusBadges';
import {
  PERSPECTIVE_THEMES,
  type PerspectiveThemeKey,
} from '@/components/ui/ThemeTokens';
import { AhpEditorPanel } from '@/components/workspace/AhpEditorPanel';
import { AlternativesPanel } from '@/components/workspace/AlternativesPanel';
import { CalculationsPanel } from '@/components/workspace/CalculationsPanel';
import { CriteriaPolicyPanel } from '@/components/workspace/CriteriaPolicyPanel';
import { ExportReportPanel } from '@/components/workspace/ExportReportPanel';
import { OverviewPanel } from '@/components/workspace/OverviewPanel';
import { ResultsPanel } from '@/components/workspace/ResultsPanel';
import { SensitivityPanel } from '@/components/workspace/SensitivityPanel';

export type WorkspaceTabId =
  | 'overview'
  | 'alternatives'
  | 'criteria'
  | 'ahp'
  | 'calculations'
  | 'results'
  | 'sensitivity'
  | 'export';

interface ProjectWorkspaceProps {
  project: Project;
  activeProfile: Profile;
  activePerspective: PerspectiveThemeKey;
  evaluation: Evaluation | null;
  profileEvaluations?: Evaluation[];
  sensitivity: Result<SensitivityResult> | null;
  storageError?: string | null;
  saatyScale?: number[];
  ahpError?: string | null;
  criteriaResetNotice?: boolean;
  onSelectProfile: (profileId: string) => void;
  onSelectCustomPerspective?: (perspective: PerspectiveThemeKey) => void;
  onUpdateAlternatives: (alternatives: Alternative[]) => void;
  onSaveCriteria: (criteria: Criterion[], setChanged: boolean) => void;
  onSetProfileCriteria: (profileId: string, criterionIds: string[]) => void;
  onUpdateProfileRules: (profileId: string, rules: EligibilityRule[]) => void;
  onUpdateParameters: (parameters: LaundryParameters) => void;
  onUpdateAssumptions: (assumptions: string) => void;
  onSetComparison: (profileId: string, row: number, col: number, value: number) => void;
  onResetAhpEqual: (profileId: string) => void;
  onChangeDelta: (delta: number) => void;
  onPreviewCsv?: (text: string) => CsvPreview;
  onExportAlternativesCsv?: () => string;
  onExportRankingCsv?: () => Result<string>;
  onExportEligibilityCsv?: () => Result<string>;
  onExportSensitivityCsv?: () => Result<string>;
  onExportSensitivityDetailsCsv?: () => Result<string>;
  onExportProjectJson?: () => string;
  onGenerateReportHtml?: () => Result<string>;
  onDownloadFile?: (filename: string, text: string, mime: string) => void;
}

export function ProjectWorkspace({
  project,
  activeProfile,
  activePerspective,
  evaluation,
  profileEvaluations,
  sensitivity,
  storageError,
  saatyScale,
  ahpError,
  criteriaResetNotice,
  onSelectProfile,
  onSelectCustomPerspective,
  onUpdateAlternatives,
  onSaveCriteria,
  onSetProfileCriteria,
  onUpdateProfileRules,
  onUpdateParameters,
  onUpdateAssumptions,
  onSetComparison,
  onResetAhpEqual,
  onChangeDelta,
  onPreviewCsv,
  onExportAlternativesCsv,
  onExportRankingCsv,
  onExportEligibilityCsv,
  onExportSensitivityCsv,
  onExportSensitivityDetailsCsv,
  onExportProjectJson,
  onGenerateReportHtml,
  onDownloadFile,
}: ProjectWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<WorkspaceTabId>('overview');

  const themeMeta = PERSPECTIVE_THEMES[activePerspective];

  const activeCriteria = activeProfile.criterionIds
    .map((id) => project.criteria.find((c) => c.id === id))
    .filter((c): c is Criterion => Boolean(c));

  const crBadge = (() => {
    if (!evaluation?.ahp) return undefined;
    return evaluation.ahp.consistent ? 'Konsisten' : 'Perlu Revisi';
  })();

  const navItems: NavItem[] = [
    {
      id: 'overview',
      label: 'Ringkasan',
      icon: <Compass className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: 'alternatives',
      label: 'Kandidat',
      icon: <Users className="h-4 w-4" aria-hidden="true" />,
      badge: String(project.alternatives.length),
      badgeTone: 'slate',
    },
    {
      id: 'criteria',
      label: 'Kriteria Penilaian',
      icon: <Sliders className="h-4 w-4" aria-hidden="true" />,
      badge: String(project.criteria.length),
      badgeTone: 'slate',
    },
    {
      id: 'ahp',
      label: 'Bobot Kriteria',
      icon: <Scale className="h-4 w-4" aria-hidden="true" />,
      badge: crBadge,
      badgeTone: evaluation?.ahp?.consistent ? 'slate' : 'rose',
    },
    {
      id: 'calculations',
      label: 'Proses Evaluasi',
      icon: <Calculator className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: 'results',
      label: 'Hasil Pemeringkatan',
      icon: <Trophy className="h-4 w-4" aria-hidden="true" />,
      badge: evaluation?.status === 'valid' ? String(evaluation.ranking.length) : undefined,
      badgeTone: 'accent',
    },
    {
      id: 'sensitivity',
      label: 'Simulasi Bobot',
      icon: <Activity className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: 'export',
      label: 'Unduh Laporan',
      icon: <Download className="h-4 w-4" aria-hidden="true" />,
    },
  ];

  return (
    <AppShell
      theme={activePerspective}
      title={project.name}
      subtitle={`Perspektif: ${themeMeta.shortLabel} · Diperbarui ${formatDateTimeId(project.updatedAt)}`}
      headerMeta={
        <>
          <ProjectKindBadge project={project} />
          <PresetRevisionBadge project={project} />
          <SyntheticBadge synthetic={project.synthetic} kind={project.kind} />
          {evaluation && <EvaluationStatusBadge status={evaluation.status} />}
        </>
      }
      headerActions={
        <div className="flex flex-wrap items-center gap-2.5">
          {project.profiles.length > 1 ? (
            <div
              role="group"
              aria-label="Pilih Perspektif Keputusan"
              className="inline-flex rounded-xl border border-slate-200 bg-slate-100/70 p-1"
            >
              {project.profiles.map((prof) => {
                const selected = prof.id === activeProfile.id;
                return (
                  <button
                    key={prof.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onSelectProfile(prof.id)}
                    className={`min-h-[32px] rounded-lg px-3.5 py-1 text-xs font-semibold transition-colors ${
                      selected
                        ? 'bg-[var(--gd-accent)] text-white shadow-2xs'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    {prof.label}
                  </button>
                );
              })}
            </div>
          ) : (
            onSelectCustomPerspective && (
              <div
                role="group"
                aria-label="Pilih Tema Perspektif"
                className="inline-flex rounded-xl border border-slate-200 bg-slate-100/70 p-1"
              >
                {(['investor', 'csr'] as const).map((key) => {
                  const selected = activePerspective === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onSelectCustomPerspective(key)}
                      className={`min-h-[32px] rounded-lg px-3.5 py-1 text-xs font-semibold transition-colors ${
                        selected
                          ? 'bg-[var(--gd-accent)] text-white shadow-2xs'
                          : 'text-slate-700 hover:text-slate-900'
                      }`}
                    >
                      {PERSPECTIVE_THEMES[key].shortLabel}
                    </button>
                  );
                })}
              </div>
            )
          )}
          <Link
            href="/"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 no-underline transition-colors hover:bg-slate-50 sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Kembali ke Dashboard
          </Link>
        </div>
      }
      navItems={navItems}
      activeNavId={activeTab}
      onSelectNav={(id) => setActiveTab(id as WorkspaceTabId)}
      sidebarFooter={
        <div className="space-y-1.5">
          <p className="font-semibold text-[var(--gd-accent-deep)]">
            Perspektif {themeMeta.shortLabel}
          </p>
          <p>
            Setiap perubahan data kandidat, batas kriteria, atau bobot langsung memperbarui kelayakan dan peringkat secara otomatis.
          </p>
        </div>
      }
    >
      {storageError && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-2xl border border-red-300 bg-red-50 p-4 text-sm text-[var(--gd-failure)]"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--gd-failure)]" aria-hidden="true" />
          <div>
            <p className="font-bold">Gagal Menyimpan ke Penyimpanan Lokal</p>
            <p className="mt-0.5 text-red-900">
              {storageError} Perubahan tetap aktif selama halaman terbuka; unduh cadangan JSON pada menu Unduh Laporan sebelum menutup browser.
            </p>
          </div>
        </div>
      )}

      {activeTab === 'overview' && (
        <OverviewPanel
          project={project}
          activeProfile={activeProfile}
          activePerspective={activePerspective}
          evaluation={evaluation}
          onNavigateTab={(tab) => setActiveTab(tab as WorkspaceTabId)}
        />
      )}

      {activeTab === 'alternatives' && (
        <AlternativesPanel
          project={project}
          evaluation={evaluation}
          onUpdateAlternatives={onUpdateAlternatives}
          onPreviewCsv={onPreviewCsv}
          onExportCsv={onExportAlternativesCsv}
          onDownloadFile={onDownloadFile}
        />
      )}

      {activeTab === 'criteria' && (
        <CriteriaPolicyPanel
          key={`${project.id}-${project.revision}-${activeProfile.id}`}
          project={project}
          activeProfile={activeProfile}
          onSaveCriteria={onSaveCriteria}
          onSetProfileCriteria={onSetProfileCriteria}
          onUpdateProfileRules={onUpdateProfileRules}
          onUpdateParameters={onUpdateParameters}
          onUpdateAssumptions={onUpdateAssumptions}
        />
      )}

      {activeTab === 'ahp' && (
        <AhpEditorPanel
          profile={activeProfile}
          criteria={activeCriteria}
          ahp={evaluation?.ahp ?? null}
          saatyScale={saatyScale}
          criteriaResetNotice={criteriaResetNotice}
          errorMessage={ahpError}
          onSetComparison={(row, col, val) => onSetComparison(activeProfile.id, row, col, val)}
          onResetEqual={() => onResetAhpEqual(activeProfile.id)}
        />
      )}

      {activeTab === 'calculations' && (
        <CalculationsPanel
          project={project}
          activeProfile={activeProfile}
          evaluation={evaluation}
        />
      )}

      {activeTab === 'results' && (
        <ResultsPanel
          project={project}
          activeProfile={activeProfile}
          activePerspective={activePerspective}
          evaluation={evaluation}
          profileEvaluations={profileEvaluations}
          onNavigateTab={(tab) => setActiveTab(tab as WorkspaceTabId)}
        />
      )}

      {activeTab === 'sensitivity' && (
        <SensitivityPanel
          key={`${project.id}-${project.sensitivityDelta}`}
          project={project}
          activeProfile={activeProfile}
          activePerspective={activePerspective}
          evaluation={evaluation}
          sensitivity={sensitivity}
          onChangeDelta={onChangeDelta}
        />
      )}

      {activeTab === 'export' && (
        <ExportReportPanel
          project={project}
          evaluation={evaluation}
          sensitivity={sensitivity}
          onExportRankingCsv={onExportRankingCsv}
          onExportEligibilityCsv={onExportEligibilityCsv}
          onExportSensitivityCsv={onExportSensitivityCsv}
          onExportSensitivityDetailsCsv={onExportSensitivityDetailsCsv}
          onExportProjectJson={onExportProjectJson}
          onGenerateReportHtml={onGenerateReportHtml}
          onDownloadFile={onDownloadFile}
        />
      )}
    </AppShell>
  );
}
