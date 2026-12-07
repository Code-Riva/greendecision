import type { CalculationRow, Evaluation, Project } from '@/types';
import { calculateAhp } from './ahp';
import { laundryEligibility, ruleFailures } from './eligibility';
import { deriveLaundry, validateParameters } from './laundry';
import { normalize, rankRows } from './saw';
import { validateProject } from './validation';
import { projectSignature } from './signature';

export function evaluateProject(project: Project, profileId: string): Evaluation {
  const output: Evaluation = { projectId: project.id, revision: project.revision, inputSignature: projectSignature(project), profileId, configVersion: 'math-v1', status: 'blocked', issues: [], criteria: [], ahp: null, rows: [], ranking: [] };
  const parsed = validateProject(project);
  if (!parsed.ok) return { ...output, issues: parsed.issues };
  // Evaluate the canonical parsed input; stored derived data is never trusted.
  const p = parsed.value;
  const profile = p.profiles.find(p => p.id === profileId);
  if (!profile) return { ...output, issues: [{ path: 'profileId', message: 'Profil tidak ditemukan.' }] };
  const criteria = profile.criterionIds.map(id => p.criteria.find(c => c.id === id)!);
  output.criteria = criteria;
  for (const c of criteria) if (c.lower >= c.upper || !Number.isFinite(c.upper - c.lower)) output.issues.push({ path: `criteria.${c.id}`, message: 'Batas tetap wajib L < U dengan rentang berhingga.' });
  if (p.parameters) output.issues.push(...validateParameters(p.parameters));
  const ahp = calculateAhp(profile.matrix);
  if (ahp.ok) { output.ahp = ahp.value; if (!ahp.value.consistent) output.issues.push({ path: 'matrix.CR', message: 'CR > 0,10. Revisi preferensi sebelum pemeringkatan.' }); }
  else output.issues.push(...ahp.issues);
  // Invalid configuration blocks evaluation, but invalid candidate data stays row-local.
  if (output.issues.length) return output;
  output.rows = p.alternatives.map(a => {
    const row: CalculationRow = { id: a.id, label: a.label, status: 'eligible', reasons: [], values: a.values, derived: null, normalized: [], clipped: [], contributions: null, score: null, rank: null };
    if (p.kind === 'laundry') {
      if (!a.raw || !p.parameters) return { ...row, status: 'invalid', reasons: ['Input laundry atau parameter tidak tersedia.'] };
      const d = deriveLaundry(a.raw, p.parameters);
      if (!d.ok) return { ...row, values: {}, status: 'invalid', reasons: d.issues.map(i => `${i.path}: ${i.message}`) };
      row.values = d.value.values;
      row.derived = d.value;
      row.reasons.push(...laundryEligibility(a.raw, d.value, p.parameters, profile.kind));
    }
    for (const c of criteria) {
      const x = row.values[c.id];
      if (x === null || !Number.isFinite(x)) {
        row.normalized.push(null); row.clipped.push(false);
        row.reasons.push(`${c.id}: nilai aktif tidak tersedia atau tidak valid`);
        // Undefined C5 with ds=0 is an investor policy exclusion, not an invented zero.
        if (!(p.kind === 'laundry' && c.id === 'C5' && x === null)) row.status = 'invalid';
      } else { const r = normalize(x, c); row.normalized.push(r.value); row.clipped.push(r.clipped); }
    }
    row.reasons.push(...ruleFailures(row.values, profile.rules));
    if (row.status !== 'invalid' && row.reasons.length) row.status = 'ineligible';
    return row;
  });
  output.ranking = rankRows(output.rows, output.ahp!.weights);
  const ranked = new Map(output.ranking.map(r => [r.id, r]));
  output.rows = output.rows.map(r => ranked.get(r.id) ?? r);
  output.status = output.ranking.length ? 'valid' : 'empty';
  return output;
}
