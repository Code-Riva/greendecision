'use client';
import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import type { ProjectContextValue } from '@/types';
import { ProjectRepository } from '@/lib/storage';

const ProjectContext = createContext<ProjectContextValue | null>(null);
export function ProjectProvider({ children }: { children: React.ReactNode }) {
  const [repository] = useState(() => new ProjectRepository());
  const snapshot = useSyncExternalStore(repository.subscribe, repository.getSnapshot, repository.getServerSnapshot);
  useEffect(() => {
    try { repository.hydrate(window.localStorage); }
    catch { repository.hydrate(null, 'Penyimpanan browser tidak tersedia. Gunakan ekspor JSON sebelum menutup.'); }
  }, [repository]);
  const value: ProjectContextValue = {
    ...snapshot, addProject: repository.addProject, updateProject: repository.updateProject,
    deleteProject: repository.deleteProject, duplicateProject: repository.duplicateProject,
    resetResearchProject: repository.resetResearchProject, importProject: repository.importProject,
  };
  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}
export function useProjects(): ProjectContextValue {
  const context = useContext(ProjectContext);
  if (!context) throw new Error('useProjects harus berada di dalam ProjectProvider.');
  return context;
}
