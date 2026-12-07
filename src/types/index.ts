/** Shared interface v1. Numerical values use full precision; money uses IDR. */
export type Direction = 'benefit' | 'cost';
export interface Criterion {
  id: string;
  label: string;
  description: string;
  unit: string;
  direction: Direction;
  lower: number;
  upper: number;
}
export type RuleOperator = 'gt' | 'gte' | 'lt' | 'lte' | 'eq';
export interface EligibilityRule { id: string; criterionId: string; op: RuleOperator; threshold: number }
export interface Profile {
  id: string;
  label: string;
  kind: 'investor' | 'csr' | 'custom';
  criterionIds: string[];
  matrix: number[][];
  rules: EligibilityRule[];
}
export interface LaundryInput {
  kg: number | null;
  e0: number | null;
  e1: number | null;
  w0: number | null;
  w1: number | null;
  invest: number | null;
  own: number | null;
  om: number | null;
  cfads0: number | null;
  existing: number | null;
  flags: string;
  tech: number | null;
}
export interface Alternative {
  id: string;
  label: string;
  /** Only custom projects use values as inputs. Laundry derives these from raw. */
  values: Record<string, number | null>;
  raw?: LaundryInput;
}
export interface LaundryParameters {
  electricity_rp_kwh: number;
  water_rp_l: number;
  loan_nominal_annual_rate: number;
  loan_months: number;
  min_readiness: number;
  min_dscr: number;
  max_grant_rp: number;
}
export interface Project {
  schemaVersion: 1;
  id: string;
  name: string;
  kind: 'laundry' | 'custom';
  synthetic: boolean;
  /** Baseline is research-v1 at revision 0. Every input edit increments revision. */
  presetVersion: string | null;
  revision: number;
  createdAt: string;
  updatedAt: string;
  assumptions: string;
  criteria: Criterion[];
  alternatives: Alternative[];
  profiles: Profile[];
  parameters: LaundryParameters | null;
  sensitivityDelta: number;
}
export interface ValidationIssue { path: string; message: string }
export type Result<T> = { ok: true; value: T } | { ok: false; issues: ValidationIssue[] };
export interface AhpResult {
  weights: number[];
  lambdaMax: number;
  CI: number;
  CR: number;
  consistent: boolean;
  iterations: number;
  residual: number;
}
export interface LaundryDerived {
  energy_saved_kwh: number;
  water_saved_l: number;
  net: number;
  gap: number;
  loan: number;
  ds: number;
  cfads1: number;
  values: Record<string, number | null>;
}
export interface CalculationRow {
  id: string;
  label: string;
  status: 'invalid' | 'ineligible' | 'eligible';
  reasons: string[];
  values: Record<string, number | null>;
  derived: LaundryDerived | null;
  /** In profile.criterionIds order. null denotes missing active value. */
  normalized: (number | null)[];
  clipped: boolean[];
  contributions: number[] | null;
  score: number | null;
  rank: number | null;
}
export interface RankedAlternative extends CalculationRow { status: 'eligible'; score: number; rank: number; contributions: number[] }
export interface Evaluation {
  projectId: string;
  revision: number;
  inputSignature: string;
  profileId: string;
  configVersion: 'math-v1';
  status: 'blocked' | 'empty' | 'valid';
  issues: ValidationIssue[];
  criteria: Criterion[];
  ahp: AhpResult | null;
  rows: CalculationRow[];
  ranking: RankedAlternative[];
}
export interface SensitivityScenario {
  key: string;
  label: string;
  weights: number[];
  ranking: RankedAlternative[];
  topId: string;
  top3: string[];
  top3Overlap: number;
  maxRankShift: number;
  spearman: number | null;
}
export interface SensitivityResult {
  projectId: string;
  revision: number;
  inputSignature: string;
  profileId: string;
  delta: number;
  tieConvention: 'average-rank';
  scenarios: SensitivityScenario[];
}
export interface CsvPreview { alternatives: Alternative[]; issues: ValidationIssue[]; rowCount: number }
export interface ProjectStore { schemaVersion: 1; projects: Project[] }
export interface ProjectContextValue {
  projects: Project[];
  ready: boolean;
  storageError: string | null;
  addProject: (project: Project) => Result<Project>;
  updateProject: (id: string, update: (current: Project) => Project) => void;
  deleteProject: (id: string) => void;
  duplicateProject: (id: string) => string | null;
  resetResearchProject: (id: string) => void;
  importProject: (text: string) => Result<Project>;
}
