import type { Criterion, Project, ProjectStore, Result } from '@/types';
import { equalMatrix } from './ahp';
import { createResearchProject, newIdentity } from './presets';
import { validateProject } from './validation';

/** Immutable edit with a monotonic revision; no cached results are persisted. */
export function reviseProject(current: Project, update: (current: Project) => Project, now = new Date().toISOString()): Project {
  const next = update(structuredClone(current));
  return { ...next, id: current.id, schemaVersion: 1, createdAt: current.createdAt, revision: current.revision + 1, updatedAt: now, synthetic: current.kind === 'laundry' ? true : next.synthetic };
}
export function duplicateProjectData(project: Project, name = `${project.name} — salinan`): Project {
  const now = new Date().toISOString();
  return { ...structuredClone(project), id: newIdentity(), name, createdAt: now, updatedAt: now };
}
export function resetResearchProjectData(current: Project): Project {
  if (current.kind !== 'laundry') throw new Error('Reset preset hanya untuk proyek riset.');
  return { ...createResearchProject(current.name), id: current.id, createdAt: current.createdAt };
}
export function setProfileCriteria(project: Project, profileId: string, criterionIds: string[]): Project {
  if (new Set(criterionIds).size !== criterionIds.length || criterionIds.length < 1 || criterionIds.length > 10 || criterionIds.some(id => !project.criteria.some(c => c.id === id))) throw new Error('Kriteria aktif harus unik dan tersedia (1–10).');
  if (!project.profiles.some(p => p.id === profileId)) throw new Error('Profil tidak ditemukan.');
  return { ...project, profiles: project.profiles.map(p => p.id === profileId ? { ...p, criterionIds: [...criterionIds], matrix: equalMatrix(criterionIds.length), rules: p.rules.filter(r => criterionIds.includes(r.criterionId)) } : p) };
}
export function replaceCriteria(project: Project, criteria: Criterion[]): Project {
  if (project.kind !== 'custom') throw new Error('Set kriteria riset tetap C1–C7; buat proyek kustom untuk set lain.');
  if (criteria.length < 1 || criteria.length > 10 || new Set(criteria.map(c => c.id)).size !== criteria.length) throw new Error('Kriteria harus unik dan berjumlah 1–10.');
  const changed = criteria.map(c => c.id).join('\0') !== project.criteria.map(c => c.id).join('\0');
  let next = { ...project, criteria: structuredClone(criteria) };
  if (changed) for (const p of project.profiles) next = setProfileCriteria(next, p.id, criteria.map(c => c.id));
  return next;
}
export function parseStore(text: string): Result<ProjectStore> {
  let data: unknown;
  try { data = JSON.parse(text); } catch { return { ok: false, issues: [{ path: 'storage', message: 'Penyimpanan berisi JSON yang tidak valid.' }] }; }
  if (typeof data !== 'object' || data === null || !('schemaVersion' in data) || data.schemaVersion !== 1 || !('projects' in data) || !Array.isArray(data.projects)) return { ok: false, issues: [{ path: 'storage', message: 'Schema penyimpanan tidak didukung.' }] };
  const projects: Project[] = [];
  for (const item of data.projects) {
    const result = validateProject(item);
    if (!result.ok) return result;
    projects.push(result.value);
  }
  if (new Set(projects.map(p => p.id)).size !== projects.length) return { ok: false, issues: [{ path: 'storage.projects', message: 'ID proyek duplikat.' }] };
  return { ok: true, value: { schemaVersion: 1, projects } };
}
