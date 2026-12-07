'use client';

import { useRouter } from 'next/navigation';
import { useProjects } from '@/context/ProjectContext';
import { downloadText } from '@/lib/download';
import { projectJson } from '@/lib/export';
import { createCustomProject, createResearchProject } from '@/lib/presets';
import { DashboardView } from '@/components/dashboard/DashboardView';
import type { PerspectiveThemeKey } from '@/components/ui/ThemeTokens';

export default function HomePage() {
  const router = useRouter();
  const {
    projects,
    ready,
    storageError,
    addProject,
    updateProject,
    deleteProject,
    duplicateProject,
    resetResearchProject,
    importProject,
  } = useProjects();

  return (
    <DashboardView
      projects={projects}
      ready={ready}
      storageError={storageError}
      onCreateResearch={(name) => {
        const created = createResearchProject(name);
        const res = addProject(created);
        if (res.ok) {
          router.push(`/projects/${encodeURIComponent(res.value.id)}`);
        }
      }}
      onCreateCustom={(name, perspective: PerspectiveThemeKey = 'investor') => {
        const created = createCustomProject(name);
        // Keep custom profile kind intact for schema/validation compatibility,
        // while recording the user's chosen perspective label ('Investor' or 'CSR').
        if (created.profiles[0]) {
          created.profiles[0] = {
            ...created.profiles[0],
            label: perspective === 'investor' ? 'Investor' : 'CSR',
          };
        }
        const res = addProject(created);
        if (res.ok) {
          router.push(`/projects/${encodeURIComponent(res.value.id)}`);
        }
      }}
      onRenameProject={(id, nextName) => {
        updateProject(id, (current) => ({ ...current, name: nextName }));
      }}
      onDuplicateProject={(id) => {
        duplicateProject(id);
      }}
      onResetResearchProject={(id) => {
        resetResearchProject(id);
      }}
      onDeleteProject={(id) => {
        deleteProject(id);
      }}
      onImportProjectJson={(text) => importProject(text)}
      onExportProjectJson={(project) => {
        const slug = project.id.replace(/[^a-zA-Z0-9_-]/g, '_');
        downloadText(`${slug}-backup.json`, projectJson(project), 'application/json;charset=utf-8');
      }}
    />
  );
}
