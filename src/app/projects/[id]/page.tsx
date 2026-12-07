'use client';

import { use, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import type { ValidationIssue } from '@/types';
import { useProjects } from '@/context/ProjectContext';
import { useProject } from '@/hooks/useProject';
import { SAATY_SCALE, equalMatrix, setComparison } from '@/lib/ahp';
import { alternativesCsv, previewAlternativesCsv } from '@/lib/csv';
import { downloadText } from '@/lib/download';
import { evaluateProject } from '@/lib/evaluate';
import {
  eligibilityCsv,
  projectJson,
  rankingCsv,
  reportHtml,
  sensitivityCsv,
  sensitivityDetailsCsv,
} from '@/lib/export';
import { replaceCriteria, setProfileCriteria } from '@/lib/projects';
import { AppShell } from '@/components/layout/AppShell';
import {
  resolvePerspectiveKey,
  type PerspectiveThemeKey,
} from '@/components/ui/ThemeTokens';
import { ProjectWorkspace } from '@/components/workspace/ProjectWorkspace';

export default function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const projectId = decodeURIComponent(id);

  const { projects, ready, storageError, updateProject } = useProjects();
  const [selectedProfileId, setSelectedProfileId] = useState<string>('');
  const [customPerspectiveOverride, setCustomPerspectiveOverride] =
    useState<PerspectiveThemeKey | null>(null);
  const [ahpError, setAhpError] = useState<string | null>(null);
  const [criteriaResetNotice, setCriteriaResetNotice] = useState(false);

  const rawProject = ready ? projects.find((p) => p.id === projectId) ?? null : null;
  const resolvedProfileId =
    rawProject && rawProject.profiles.some((p) => p.id === selectedProfileId)
      ? selectedProfileId
      : rawProject?.profiles[0]?.id ?? '';

  const { project, evaluation, sensitivity } = useProject(
    projectId,
    resolvedProfileId || undefined,
  );

  const profileEvaluations = useMemo(() => {
    if (!project || project.profiles.length <= 1) return undefined;
    return project.profiles.map((p) => evaluateProject(project, p.id));
  }, [project]);

  if (!ready) {
    return (
      <AppShell title="Memuat Proyek..." subtitle="Menyiapkan data proyek dari penyimpanan lokal">
        <div className="space-y-4" aria-busy="true">
          <div className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        </div>
      </AppShell>
    );
  }

  if (!project) {
    return (
      <AppShell
        title="Proyek Tidak Ditemukan"
        subtitle="Data proyek yang diminta tidak tersedia di browser ini"
      >
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-950">
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="h-5 w-5 text-amber-700" aria-hidden="true" />
            Proyek tidak ditemukan
          </div>
          <p className="mt-1 leading-relaxed text-amber-900">
            Proyek mungkin telah dihapus atau tersimpan di browser/perangkat yang berbeda.
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[var(--gd-accent)] px-4 py-2 text-xs font-semibold text-white no-underline hover:bg-[var(--gd-accent-hover)] sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Kembali ke Dashboard
          </Link>
        </div>
      </AppShell>
    );
  }

  const activeProfile =
    project.profiles.find((p) => p.id === resolvedProfileId) ?? project.profiles[0];

  const activePerspective = resolvePerspectiveKey(
    activeProfile,
    project.kind === 'custom' ? customPerspectiveOverride : null,
  );

  return (
    <ProjectWorkspace
      key={project.id}
      project={project}
      activeProfile={activeProfile}
      activePerspective={activePerspective}
      evaluation={evaluation}
      profileEvaluations={profileEvaluations}
      sensitivity={sensitivity}
      storageError={storageError}
      saatyScale={SAATY_SCALE}
      ahpError={ahpError}
      criteriaResetNotice={criteriaResetNotice}
      onSelectProfile={(profileId) => {
        setSelectedProfileId(profileId);
        setAhpError(null);
      }}
      onSelectCustomPerspective={(perspective) => {
        // Pure UI theme switch: preserves all custom criteria, weights, data, rules, and revision.
        setCustomPerspectiveOverride(perspective);
      }}
      onUpdateAlternatives={(alternatives) => {
        updateProject(project.id, (curr) => ({ ...curr, alternatives }));
      }}
      onSaveCriteria={(criteria, setChanged) => {
        if (project.kind === 'custom') {
          updateProject(project.id, (curr) => replaceCriteria(curr, criteria));
          if (setChanged) {
            setCriteriaResetNotice(true);
          }
        } else {
          updateProject(project.id, (curr) => ({ ...curr, criteria }));
        }
      }}
      onSetProfileCriteria={(profileId, criterionIds) => {
        updateProject(project.id, (curr) => setProfileCriteria(curr, profileId, criterionIds));
        setCriteriaResetNotice(true);
      }}
      onUpdateProfileRules={(profileId, rules) => {
        updateProject(project.id, (curr) => ({
          ...curr,
          profiles: curr.profiles.map((p) => (p.id === profileId ? { ...p, rules } : p)),
        }));
      }}
      onUpdateParameters={(parameters) => {
        updateProject(project.id, (curr) => ({ ...curr, parameters }));
      }}
      onUpdateAssumptions={(assumptions) => {
        updateProject(project.id, (curr) => ({ ...curr, assumptions }));
      }}
      onSetComparison={(profileId, row, col, value) => {
        const target = project.profiles.find((p) => p.id === profileId);
        if (!target) return;
        const next = setComparison(target.matrix, row, col, value);
        if (!next.ok) {
          setAhpError(next.issues.map((i: ValidationIssue) => i.message).join('; '));
          return;
        }
        setAhpError(null);
        setCriteriaResetNotice(false);
        updateProject(project.id, (curr) => ({
          ...curr,
          profiles: curr.profiles.map((p) =>
            p.id === profileId ? { ...p, matrix: next.value } : p,
          ),
        }));
      }}
      onResetAhpEqual={(profileId) => {
        setAhpError(null);
        setCriteriaResetNotice(false);
        updateProject(project.id, (curr) => ({
          ...curr,
          profiles: curr.profiles.map((p) =>
            p.id === profileId ? { ...p, matrix: equalMatrix(p.criterionIds.length) } : p,
          ),
        }));
      }}
      onChangeDelta={(delta) => {
        updateProject(project.id, (curr) => ({ ...curr, sensitivityDelta: delta }));
      }}
      onPreviewCsv={(text) => previewAlternativesCsv(text, project)}
      onExportAlternativesCsv={() => alternativesCsv(project)}
      onExportRankingCsv={() =>
        evaluation
          ? rankingCsv(project, evaluation)
          : { ok: false, issues: [{ path: 'evaluation', message: 'Evaluasi belum tersedia.' }] }
      }
      onExportEligibilityCsv={() =>
        evaluation
          ? eligibilityCsv(project, evaluation)
          : { ok: false, issues: [{ path: 'evaluation', message: 'Evaluasi belum tersedia.' }] }
      }
      onExportSensitivityCsv={() =>
        evaluation && sensitivity?.ok
          ? sensitivityCsv(project, evaluation, sensitivity.value)
          : {
              ok: false,
              issues: [{ path: 'sensitivity', message: 'Hasil sensitivitas belum tersedia.' }],
            }
      }
      onExportSensitivityDetailsCsv={() =>
        evaluation && sensitivity?.ok
          ? sensitivityDetailsCsv(project, evaluation, sensitivity.value)
          : {
              ok: false,
              issues: [{ path: 'sensitivity', message: 'Detail sensitivitas belum tersedia.' }],
            }
      }
      onExportProjectJson={() => projectJson(project)}
      onGenerateReportHtml={() =>
        evaluation
          ? reportHtml(project, evaluation, sensitivity?.ok ? sensitivity.value : undefined)
          : { ok: false, issues: [{ path: 'evaluation', message: 'Evaluasi belum tersedia.' }] }
      }
      onDownloadFile={(filename, text, mime) => downloadText(filename, text, mime)}
    />
  );
}
