import type { LaundryDerived, LaundryInput, LaundryParameters, Result, ValidationIssue } from '@/types';

export const RAW_NUMERIC_FIELDS = ['kg', 'e0', 'e1', 'w0', 'w1', 'invest', 'own', 'om', 'cfads0', 'existing', 'tech'] as const;
export function validateParameters(p: LaundryParameters): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const [key, value] of Object.entries(p)) if (!Number.isFinite(value) || value < 0) issues.push({ path: `parameters.${key}`, message: 'Parameter harus berhingga dan tidak negatif.' });
  if (!Number.isInteger(p.loan_months) || p.loan_months < 1) issues.push({ path: 'parameters.loan_months', message: 'Tenor wajib bilangan bulat positif (bulan).' });
  if (!Number.isInteger(p.min_readiness) || p.min_readiness < 1 || p.min_readiness > 5) issues.push({ path: 'parameters.min_readiness', message: 'Ambang kesiapan wajib bilangan bulat 1–5.' });
  return issues;
}
export function deriveLaundry(raw: LaundryInput, p: LaundryParameters): Result<LaundryDerived> {
  const issues = validateParameters(p);
  for (const key of RAW_NUMERIC_FIELDS) {
    const value = raw[key];
    if (value === null || !Number.isFinite(value)) issues.push({ path: `raw.${key}`, message: `${key} wajib diisi dengan angka berhingga.` });
    else if (['kg', 'e0', 'w0', 'invest'].includes(key) ? value <= 0 : key !== 'cfads0' && value < 0) issues.push({ path: `raw.${key}`, message: `${key}: nilai di luar domain yang diizinkan.` });
  }
  if (typeof raw.flags !== 'string' || !/^[01]{4}$/.test(raw.flags)) issues.push({ path: 'raw.flags', message: 'Empat indikator kesiapan harus berupa tepat empat digit biner.' });
  if (raw.tech !== 0 && raw.tech !== 1) issues.push({ path: 'raw.tech', message: 'Kelayakan teknis harus 0 atau 1.' });
  if (issues.length) return { ok: false, issues };
  // Non-null assertions follow complete finite/domain validation above.
  const kg = raw.kg!, e0 = raw.e0!, e1 = raw.e1!, w0 = raw.w0!, w1 = raw.w1!, invest = raw.invest!;
  const energy_saved_kwh = kg * (e0 - e1), water_saved_l = kg * (w0 - w1);
  const net = energy_saved_kwh * p.electricity_rp_kwh + water_saved_l * p.water_rp_l - raw.om!;
  const gap = Math.max(0, invest - raw.own!), rate = p.loan_nominal_annual_rate / 12;
  const loan = gap === 0 ? 0 : rate > 0 ? gap * rate / -Math.expm1(-p.loan_months * Math.log1p(rate)) : gap / p.loan_months;
  const ds = raw.existing! + loan, cfads1 = raw.cfads0! + net;
  const values = { C1: 100 * (e0 - e1) / e0, C2: 100 * (w0 - w1) / w0, C3: 1 + [...raw.flags].reduce((s, bit) => s + Number(bit), 0), C4: 100 * 12 * net / invest, C5: ds > 0 ? cfads1 / ds : null, C6: 100 * gap / invest, C7: gap };
  const result: LaundryDerived = { energy_saved_kwh, water_saved_l, net, gap, loan, ds, cfads1, values };
  if ([energy_saved_kwh, water_saved_l, net, gap, loan, ds, cfads1, ...Object.values(values).filter(v => v !== null)].some(v => !Number.isFinite(v))) return { ok: false, issues: [{ path: 'raw', message: 'Perhitungan melampaui rentang angka berhingga.' }] };
  return { ok: true, value: result };
}
