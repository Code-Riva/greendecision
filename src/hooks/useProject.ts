'use client';
import { useMemo } from 'react';
import { useProjects } from '@/context/ProjectContext';
import { evaluateProject } from '@/lib/evaluate';
import { analyzeSensitivity } from '@/lib/sensitivity';

export function useProject(projectId: string, profileId?: string) {
  const { projects, ready } = useProjects();
  const project = ready ? projects.find(p => p.id === projectId) ?? null : null;
  const evaluation = useMemo(() => project ? evaluateProject(project, profileId ?? project.profiles[0]?.id ?? '') : null, [project, profileId]);
  const sensitivity = useMemo(() => project && evaluation?.status === 'valid' ? analyzeSensitivity(evaluation, project.sensitivityDelta, project.profiles.find(p => p.id === evaluation.profileId)?.kind === 'csr') : null, [project, evaluation]);
  return { project, evaluation, sensitivity };
}
