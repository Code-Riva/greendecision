import type { Project, ProjectContextValue, Result } from '@/types';
import { parseProjectJson } from './export';
import { duplicateProjectData, parseStore, resetResearchProjectData, reviseProject } from './projects';
import { validateProject } from './validation';

export const STORAGE_KEY = 'greendecision.projects.v1';
export interface StoragePort { getItem(key: string): string | null; setItem(key: string, value: string): void }
export interface ProjectSnapshot { projects: Project[]; ready: boolean; storageError: string | null }
/** External store behind React Context; no browser access at module import. */
export class ProjectRepository {
  private snapshot: ProjectSnapshot = { projects: [], ready: false, storageError: null };
  private readonly initial = this.snapshot;
  private listeners = new Set<() => void>();
  private storage: StoragePort | null = null;
  private canPersist = true;
  getSnapshot = (): ProjectSnapshot => this.snapshot;
  getServerSnapshot = (): ProjectSnapshot => this.initial;
  subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => this.listeners.delete(listener); };
  private publish(next: ProjectSnapshot): void { this.snapshot = next; for (const listener of this.listeners) listener(); }
  hydrate(storage: StoragePort | null, initialError: string | null = null): void {
    if (this.snapshot.ready) return;
    this.storage = storage;
    let projects: Project[] = [], storageError = initialError;
    try {
      const text = storage?.getItem(STORAGE_KEY);
      if (text !== null && text !== undefined) {
        const parsed = parseStore(text);
        if (!parsed.ok) { this.canPersist = false; storageError = parsed.issues.map(i => `${i.path}: ${i.message}`).join(' '); }
        else projects = parsed.value.projects;
      }
    } catch { this.canPersist = false; storageError = 'Penyimpanan lokal tidak dapat dibaca. Gunakan ekspor JSON untuk cadangan.'; }
    this.publish({ projects, ready: true, storageError });
  }
  private save(projects: Project[]): void {
    let storageError = this.snapshot.storageError;
    if (this.canPersist && this.storage) {
      try { this.storage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 1, projects })); storageError = null; }
      catch { storageError = 'Gagal menyimpan di browser (akses/kuota). Perubahan hanya di memori; ekspor JSON sebelum menutup.'; }
    }
    this.publish({ projects, ready: true, storageError });
  }
  addProject: ProjectContextValue['addProject'] = project => {
    if (!this.snapshot.ready) return { ok: false, issues: [{ path: 'storage', message: 'Tunggu pemuatan penyimpanan selesai.' }] };
    const parsed = validateProject(project);
    if (!parsed.ok) return parsed;
    if (this.snapshot.projects.some(p => p.id === parsed.value.id)) return { ok: false, issues: [{ path: 'id', message: 'ID proyek sudah tersedia.' }] };
    this.save([...this.snapshot.projects, parsed.value]);
    return parsed;
  };
  updateProject: ProjectContextValue['updateProject'] = (id, update) => {
    const current = this.snapshot.projects.find(p => p.id === id);
    if (!current) throw new Error('Proyek tidak ditemukan.');
    const parsed = validateProject(reviseProject(current, update));
    if (!parsed.ok) throw new Error(parsed.issues.map(i => `${i.path}: ${i.message}`).join(' '));
    this.save(this.snapshot.projects.map(p => p.id === id ? parsed.value : p));
  };
  deleteProject: ProjectContextValue['deleteProject'] = id => { this.save(this.snapshot.projects.filter(p => p.id !== id)); };
  duplicateProject: ProjectContextValue['duplicateProject'] = id => {
    const p = this.snapshot.projects.find(p => p.id === id);
    if (!p) return null;
    const copy = duplicateProjectData(p), result = this.addProject(copy);
    return result.ok ? result.value.id : null;
  };
  resetResearchProject: ProjectContextValue['resetResearchProject'] = id => {
    const current = this.snapshot.projects.find(p => p.id === id);
    if (!current) throw new Error('Proyek tidak ditemukan.');
    this.save(this.snapshot.projects.map(p => p.id === id ? resetResearchProjectData(current) : p));
  };
  importProject: ProjectContextValue['importProject'] = text => {
    const parsed = parseProjectJson(text);
    if (!parsed.ok) return parsed;
    return this.addProject(duplicateProjectData(parsed.value, parsed.value.name));
  };
}
export function validateStoreText(text: string): Result<{ schemaVersion: 1; projects: Project[] }> { return parseStore(text); }
