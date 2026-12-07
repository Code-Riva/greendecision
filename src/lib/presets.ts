import type { Alternative, Project } from '@/types';
import inputRows from './data/laundry-inputs.json';
import preset from './data/research-preset.json';
import { equalMatrix } from './ahp';
import { canonicalJson } from './signature';

export function newIdentity(): string { return crypto.randomUUID(); }
/** Pure input definition: provenance checks must never create clocks or identities. */
function researchDefinition(): Pick<Project, 'assumptions' | 'criteria' | 'alternatives' | 'profiles' | 'parameters' | 'sensitivityDelta'> {
  const { sensitivity_delta, ...parameters } = preset.parameters;
  const alternatives: Alternative[] = structuredClone(inputRows);
  return {
    assumptions: '20 alternatif sintetis, bukan observasi lapangan. Tarif, pembiayaan, ambang kebijakan, batas normalisasi dan preferensi bersifat hipotetis. Investor: pembiayaan berpengembalian; CSR: bantuan nonpengembalian. Kajian literatur sementara (36 studi; 51 teks penuh belum diperoleh).',
    criteria: preset.criteria.map(c => ({ ...c, description: '', direction: c.direction === 'cost' ? 'cost' : 'benefit' })),
    alternatives,
    profiles: preset.profiles.map(p => ({ ...structuredClone(p), label: p.id, kind: p.id === 'Investor' ? 'investor' : 'csr', rules: [] })),
    parameters, sensitivityDelta: sensitivity_delta,
  };
}
const baselineDefinition = canonicalJson(researchDefinition());
export function isResearchBaseline(project: Project): boolean {
  if (project.kind !== 'laundry' || project.presetVersion !== 'research-v1') return false;
  const { assumptions, criteria, alternatives, profiles, parameters, sensitivityDelta } = project;
  // Laundry values are derived outputs, never provenance inputs.
  return canonicalJson({ assumptions, criteria, alternatives: alternatives.map(a => ({ id: a.id, label: a.label, raw: a.raw, values: {} })), profiles, parameters, sensitivityDelta }) === baselineDefinition;
}
export function normalizeResearchProvenance(project: Project): Project {
  if (project.kind !== 'laundry') return project;
  return { ...project, synthetic: true, revision: isResearchBaseline(project) ? project.revision : Math.max(1, project.revision) };
}
export function createResearchProject(name = 'Prioritas Pendanaan Laundry'): Project {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1, id: newIdentity(), name, kind: 'laundry', synthetic: true,
    presetVersion: 'research-v1', revision: 0, createdAt: now, updatedAt: now,
    ...researchDefinition(),
  };
}
export function createCustomProject(name = 'Proyek Keputusan Baru'): Project {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1, id: newIdentity(), name, kind: 'custom', synthetic: true, presetVersion: null,
    revision: 0, createdAt: now, updatedAt: now,
    assumptions: 'Proyek demonstrasi dengan asumsi hipotetis. Preferensi awal setara; isi data dan konfigurasi sesuai kebutuhan.',
    criteria: [
      { id: 'K1', label: 'Manfaat', description: '', unit: 'poin', direction: 'benefit', lower: 0, upper: 100 },
      { id: 'K2', label: 'Biaya', description: '', unit: 'IDR', direction: 'cost', lower: 0, upper: 10000000 },
    ],
    alternatives: [],
    profiles: [{ id: 'custom', label: 'Kustom', kind: 'custom', criterionIds: ['K1', 'K2'], matrix: equalMatrix(2), rules: [] }],
    parameters: null, sensitivityDelta: 0.2,
  };
}
