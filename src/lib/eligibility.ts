import type { EligibilityRule, LaundryDerived, LaundryInput, LaundryParameters, Profile } from '@/types';

export function laundryEligibility(raw: LaundryInput, d: LaundryDerived, p: LaundryParameters, kind: Profile['kind']): string[] {
  const reasons: string[] = [];
  if (raw.tech !== 1) reasons.push('Teknis tidak layak');
  if (d.values.C3! < p.min_readiness) reasons.push(`Kesiapan <${p.min_readiness}`);
  if (d.gap <= 0) reasons.push('Tidak membutuhkan pendanaan');
  if (d.net <= 0) reasons.push('Manfaat finansial bersih <=0');
  if (d.values.C1! <= 0 || d.values.C2! <= 0) reasons.push('Tidak menghemat kedua sumber daya');
  if (kind === 'investor' && (d.values.C5 === null || !Number.isFinite(d.values.C5) || d.values.C5 < p.min_dscr)) reasons.push(`DSCR <${String(p.min_dscr).replace('.', ',')} atau tidak terdefinisi`);
  if (kind === 'csr' && d.gap > p.max_grant_rp) reasons.push('Melebihi batas bantuan');
  return reasons;
}
export function ruleFailures(values: Record<string, number | null>, rules: EligibilityRule[]): string[] {
  return rules.flatMap(rule => {
    const x = values[rule.criterionId], t = rule.threshold;
    if (x === null || !Number.isFinite(x)) return [`${rule.criterionId}: nilai untuk aturan ${rule.id} tidak tersedia`];
    const pass = rule.op === 'gt' ? x > t : rule.op === 'gte' ? x >= t : rule.op === 'lt' ? x < t : rule.op === 'lte' ? x <= t : x === t;
    return pass ? [] : [`${rule.criterionId} gagal aturan ${rule.op} ${t}`];
  });
}
