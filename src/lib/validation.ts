import type { Alternative, Criterion, EligibilityRule, LaundryInput, LaundryParameters, Profile, Project, Result, RuleOperator, ValidationIssue } from '@/types';
import { RAW_NUMERIC_FIELDS } from './laundry';
import { normalizeResearchProvenance } from './presets';

export const MAX_ALTERNATIVES = 1000;
export const MAX_TEXT_LENGTH = 20000;
export function validateText(value: unknown, path: string, blank = false): ValidationIssue[] {
  if (typeof value !== 'string' || (!blank && value.trim().length === 0)) return [{ path, message: 'Teks tidak valid atau kosong.' }];
  return value.length > MAX_TEXT_LENGTH ? [{ path, message: `Teks maksimum ${MAX_TEXT_LENGTH} karakter.` }] : [];
}
function isRecord(x: unknown): x is Record<string, unknown> { return typeof x === 'object' && x !== null && !Array.isArray(x); }
/** Boundary parser rebuilds known fields, discarding untrusted computed/unknown properties. */
export function validateProject(input: unknown): Result<Project> {
  const issues: ValidationIssue[] = [];
  const object = (x: unknown, path: string): Record<string, unknown> => { if (isRecord(x)) return x; issues.push({ path, message: 'Objek wajib diisi.' }); return {}; };
  const text = (x: unknown, path: string, blank = false): string => { const errors = validateText(x, path, blank); issues.push(...errors); return typeof x === 'string' && !errors.length ? x : ''; };
  const number = (x: unknown, path: string): number => { if (typeof x === 'number' && Number.isFinite(x)) return x; issues.push({ path, message: 'Angka berhingga wajib diisi.' }); return NaN; };
  const nullable = (x: unknown, path: string): number | null => x === null ? null : number(x, path);
  const array = (x: unknown, path: string): unknown[] => { if (Array.isArray(x)) return x; issues.push({ path, message: 'Array wajib diisi.' }); return []; };
  const unique = (ids: string[], path: string) => { if (new Set(ids).size !== ids.length) issues.push({ path, message: 'ID wajib unik.' }); };
  const root = object(input, 'project');
  if (root.schemaVersion !== 1) issues.push({ path: 'schemaVersion', message: 'Versi schema tidak didukung; hanya versi 1.' });
  const kind = root.kind === 'laundry' ? 'laundry' : 'custom';
  if (root.kind !== 'laundry' && root.kind !== 'custom') issues.push({ path: 'kind', message: 'Jenis proyek tidak valid.' });
  if (typeof root.synthetic !== 'boolean') issues.push({ path: 'synthetic', message: 'Status data sintetis wajib boolean.' });
  if (kind === 'laundry' ? root.presetVersion !== 'research-v1' : root.presetVersion !== null) issues.push({ path: 'presetVersion', message: 'Preset tidak didukung: proyek riset memakai research-v1, proyek kustom memakai null.' });
  const criteria: Criterion[] = array(root.criteria, 'criteria').map((item, i) => {
    const c = object(item, `criteria.${i}`), path = `criteria.${i}`;
    if (c.direction !== 'benefit' && c.direction !== 'cost') issues.push({ path: `${path}.direction`, message: 'Arah harus benefit atau cost.' });
    return { id: text(c.id, `${path}.id`), label: text(c.label, `${path}.label`), description: text(c.description, `${path}.description`, true), unit: text(c.unit, `${path}.unit`, true), direction: c.direction === 'cost' ? 'cost' : 'benefit', lower: number(c.lower, `${path}.lower`), upper: number(c.upper, `${path}.upper`) };
  });
  if (criteria.length < 1 || criteria.length > 10) issues.push({ path: 'criteria', message: 'Gunakan 1–10 kriteria.' });
  unique(criteria.map(c => c.id), 'criteria');
  const alternatives: Alternative[] = array(root.alternatives, 'alternatives').map((item, i) => {
    const a = object(item, `alternatives.${i}`), path = `alternatives.${i}`;
    const valueObject = object(a.values, `${path}.values`);
    const values = Object.fromEntries(Object.entries(valueObject).map(([key, value]) => [key, nullable(value, `${path}.values.${key}`)]));
    let raw: LaundryInput | undefined;
    if (kind === 'laundry') {
      const r = object(a.raw, `${path}.raw`);
      raw = {
        kg: nullable(r.kg, `${path}.raw.kg`), e0: nullable(r.e0, `${path}.raw.e0`), e1: nullable(r.e1, `${path}.raw.e1`),
        w0: nullable(r.w0, `${path}.raw.w0`), w1: nullable(r.w1, `${path}.raw.w1`), invest: nullable(r.invest, `${path}.raw.invest`),
        own: nullable(r.own, `${path}.raw.own`), om: nullable(r.om, `${path}.raw.om`), cfads0: nullable(r.cfads0, `${path}.raw.cfads0`),
        existing: nullable(r.existing, `${path}.raw.existing`), tech: nullable(r.tech, `${path}.raw.tech`), flags: text(r.flags, `${path}.raw.flags`, true),
      };
    }
    return { id: text(a.id, `${path}.id`), label: text(a.label, `${path}.label`), values: kind === 'laundry' ? {} : values, ...(raw ? { raw } : {}) };
  });
  if (alternatives.length > MAX_ALTERNATIVES) issues.push({ path: 'alternatives', message: `Maksimum ${MAX_ALTERNATIVES} alternatif; data tidak dipotong.` });
  unique(alternatives.map(a => a.id), 'alternatives');
  const profiles: Profile[] = array(root.profiles, 'profiles').map((item, i) => {
    const p = object(item, `profiles.${i}`), path = `profiles.${i}`;
    const criterionIds = array(p.criterionIds, `${path}.criterionIds`).map((id, j) => text(id, `${path}.criterionIds.${j}`));
    unique(criterionIds, `${path}.criterionIds`);
    if (!criterionIds.length || criterionIds.length > 10 || criterionIds.some(id => !criteria.some(c => c.id === id))) issues.push({ path: `${path}.criterionIds`, message: 'Kriteria aktif tidak valid atau tidak ditemukan.' });
    const matrix = array(p.matrix, `${path}.matrix`).map((row, j) => array(row, `${path}.matrix.${j}`).map((v, k) => number(v, `${path}.matrix.${j}.${k}`)));
    if (matrix.length !== criterionIds.length || matrix.some(r => r.length !== criterionIds.length)) issues.push({ path: `${path}.matrix`, message: 'Ukuran matriks tidak sesuai kriteria aktif.' });
    const rules: EligibilityRule[] = array(p.rules, `${path}.rules`).map((r, j) => {
      const rule = object(r, `${path}.rules.${j}`), rp = `${path}.rules.${j}`;
      const criterionId = text(rule.criterionId, `${rp}.criterionId`);
      if (!criterionIds.includes(criterionId)) issues.push({ path: `${rp}.criterionId`, message: 'Aturan harus merujuk kriteria aktif.' });
      const op = rule.op;
      if (op !== 'gt' && op !== 'gte' && op !== 'lt' && op !== 'lte' && op !== 'eq') issues.push({ path: `${rp}.op`, message: 'Operator aturan tidak valid.' });
      return { id: text(rule.id, `${rp}.id`), criterionId, op: (op === 'gt' || op === 'gte' || op === 'lt' || op === 'lte' || op === 'eq' ? op : 'eq') satisfies RuleOperator, threshold: number(rule.threshold, `${rp}.threshold`) };
    });
    unique(rules.map(r => r.id), `${path}.rules`);
    const profileKind = p.kind === 'investor' || p.kind === 'csr' ? p.kind : 'custom';
    if (!['investor', 'csr', 'custom'].includes(String(p.kind)) || (kind === 'custom' && profileKind !== 'custom') || (kind === 'laundry' && profileKind === 'custom')) issues.push({ path: `${path}.kind`, message: 'Jenis profil tidak sesuai proyek.' });
    return { id: text(p.id, `${path}.id`), label: text(p.label, `${path}.label`), kind: profileKind, criterionIds, matrix, rules };
  });
  if (!profiles.length || profiles.length > 10) issues.push({ path: 'profiles', message: 'Gunakan 1–10 profil.' });
  unique(profiles.map(p => p.id), 'profiles');
  let parameters: LaundryParameters | null = null;
  if (kind === 'laundry') {
    const p = object(root.parameters, 'parameters');
    parameters = { electricity_rp_kwh: number(p.electricity_rp_kwh, 'parameters.electricity_rp_kwh'), water_rp_l: number(p.water_rp_l, 'parameters.water_rp_l'), loan_nominal_annual_rate: number(p.loan_nominal_annual_rate, 'parameters.loan_nominal_annual_rate'), loan_months: number(p.loan_months, 'parameters.loan_months'), min_readiness: number(p.min_readiness, 'parameters.min_readiness'), min_dscr: number(p.min_dscr, 'parameters.min_dscr'), max_grant_rp: number(p.max_grant_rp, 'parameters.max_grant_rp') };
  } else if (root.parameters !== null) issues.push({ path: 'parameters', message: 'Parameter laundry harus null untuk proyek kustom.' });
  const revision = number(root.revision, 'revision');
  if (!Number.isSafeInteger(revision) || revision < 0) issues.push({ path: 'revision', message: 'Revisi wajib bilangan bulat nonnegatif.' });
  const sensitivityDelta = number(root.sensitivityDelta, 'sensitivityDelta');
  if (sensitivityDelta < 0 || sensitivityDelta >= 1) issues.push({ path: 'sensitivityDelta', message: 'Delta harus 0 ≤ delta < 1.' });
  const createdAt = text(root.createdAt, 'createdAt'), updatedAt = text(root.updatedAt, 'updatedAt');
  if (!Number.isFinite(Date.parse(createdAt)) || !Number.isFinite(Date.parse(updatedAt))) issues.push({ path: 'timestamps', message: 'Waktu proyek tidak valid.' });
  const project: Project = { schemaVersion: 1, id: text(root.id, 'id'), name: text(root.name, 'name'), kind, synthetic: root.synthetic === true, presetVersion: root.presetVersion === null ? null : text(root.presetVersion, 'presetVersion'), revision, createdAt, updatedAt, assumptions: text(root.assumptions, 'assumptions', true), criteria, alternatives, profiles, parameters, sensitivityDelta };
  return issues.length ? { ok: false, issues } : { ok: true, value: normalizeResearchProvenance(project) };
}
export { RAW_NUMERIC_FIELDS };
