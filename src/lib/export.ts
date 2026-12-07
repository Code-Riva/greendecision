import type { Evaluation, Project, Result, SensitivityResult, ValidationIssue } from '@/types';
import { validateMatrix } from './ahp';
import { csvText } from './csv';
import { validateParameters } from './laundry';
import { validateProject } from './validation';
import { projectSignature } from './signature';
import { isResearchBaseline } from './presets';

export function projectJson(project: Project): string { return JSON.stringify(project, null, 2); }
export function parseProjectJson(text: string): Result<Project> {
  if (text.length > 20_000_000) return { ok: false, issues: [{ path: 'json', message: 'Berkas melebihi 20 MB.' }] };
  let input: unknown;
  try { input = JSON.parse(text); } catch { return { ok: false, issues: [{ path: 'json', message: 'JSON tidak valid; proyek saat ini tidak diubah.' }] }; }
  const result = validateProject(input);
  if (!result.ok) return result;
  const p = result.value, issues: ValidationIssue[] = [];
  for (const c of p.criteria) if (c.lower >= c.upper || !Number.isFinite(c.upper - c.lower)) issues.push({ path: `criteria.${c.id}`, message: 'Batas harus berhingga dengan L < U.' });
  for (const profile of p.profiles) issues.push(...validateMatrix(profile.matrix).map(i => ({ ...i, path: `profiles.${profile.id}.${i.path}` })));
  if (p.parameters) {
    issues.push(...validateParameters(p.parameters));
  }
  // Backups restore schema-valid drafts too. evaluateProject independently marks
  // invalid candidate inputs and never ranks them; no missing value becomes zero.
  return issues.length ? { ok: false, issues } : result;
}
function exportIssues(project: Project, e: Evaluation, allowEmpty = false): ValidationIssue[] {
  return project.id !== e.projectId || project.revision !== e.revision || projectSignature(project) !== e.inputSignature || (e.status !== 'valid' && !(allowEmpty && e.status === 'empty')) ? [{ path: 'export', message: 'Hasil terblokir, kosong, atau kedaluwarsa. Hitung ulang dari input saat ini.' }] : [];
}
const metadataHeader = ['Project_ID', 'Project_name', 'Revision', 'Profile', 'Updated_at', 'Math_version', 'Preset', 'Synthetic'];
const metadata = (p: Project, e: Evaluation) => [p.id, p.name, p.revision, e.profileId, p.updatedAt, e.configVersion, p.presetVersion ?? 'custom', p.kind === 'laundry' || p.synthetic];
export function rankingCsv(p: Project, e: Evaluation): Result<string> {
  const issues = exportIssues(p, e); if (issues.length) return { ok: false, issues };
  return { ok: true, value: csvText([
    [...metadataHeader, 'ID', 'Label', 'Score', 'Rank', ...e.criteria.flatMap(c => [`${c.id}_raw`, `${c.id}_normalized`, `${c.id}_weight`, `${c.id}_contribution`, `${c.id}_clipped`])],
    ...e.ranking.map(r => [...metadata(p, e), r.id, r.label, r.score, r.rank, ...e.criteria.flatMap((c, i) => [r.values[c.id], r.normalized[i], e.ahp!.weights[i], r.contributions[i], r.clipped[i]])]),
  ]) };
}
export function eligibilityCsv(p: Project, e: Evaluation): Result<string> {
  const issues = exportIssues(p, e, true); if (issues.length) return { ok: false, issues };
  return { ok: true, value: csvText([[...metadataHeader, 'ID', 'Label', 'Status', 'Reasons', 'Score', 'Rank'], ...e.rows.map(r => [...metadata(p, e), r.id, r.label, r.status, r.reasons.join('; ') || 'Layak', r.score, r.rank])]) };
}
function sensitivityIssues(p: Project, e: Evaluation, s: SensitivityResult): ValidationIssue[] {
  return [...exportIssues(p, e), ...(s.projectId !== p.id || s.revision !== p.revision || s.inputSignature !== e.inputSignature || s.profileId !== e.profileId || s.delta !== p.sensitivityDelta ? [{ path: 'sensitivity', message: 'Hasil sensitivitas tidak sesuai revisi/profil/delta saat ini.' }] : [])];
}
export function sensitivityCsv(p: Project, e: Evaluation, s: SensitivityResult): Result<string> {
  const issues = sensitivityIssues(p, e, s); if (issues.length) return { ok: false, issues };
  return { ok: true, value: csvText([[...metadataHeader, 'Scenario', ...e.criteria.map(c => `w_${c.id}`), 'Top1', 'Top3', 'Spearman', 'Top3_overlap', 'Max_rank_shift', 'Delta', 'Tie_convention'], ...s.scenarios.map(x => [...metadata(p, e), x.label, ...x.weights, x.topId, x.top3.join(','), x.spearman, x.top3Overlap, x.maxRankShift, s.delta, s.tieConvention])]) };
}
export function sensitivityDetailsCsv(p: Project, e: Evaluation, s: SensitivityResult): Result<string> {
  const issues = sensitivityIssues(p, e, s); if (issues.length) return { ok: false, issues };
  return { ok: true, value: csvText([[...metadataHeader, 'Scenario', 'ID', 'Score', 'Rank'], ...s.scenarios.flatMap(x => x.ranking.map(r => [...metadata(p, e), x.label, r.id, r.score, r.rank]))]) };
}
function escapeHtml(x: unknown): string { return String(x ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;'); }
export function reportHtml(p: Project, e: Evaluation, s?: SensitivityResult): Result<string> {
  const issues = s ? sensitivityIssues(p, e, s) : exportIssues(p, e, true); if (issues.length) return { ok: false, issues };
  const table = (headers: string[], rows: unknown[][]) => `<table><thead><tr>${headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(v => `<td>${escapeHtml(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GreenDecision — ${escapeHtml(p.name)}</title><style>body{font:14px Arial,sans-serif;color:#15382d;margin:32px}h1,h2{color:#047857}table{border-collapse:collapse;width:100%;font-size:11px;margin:16px 0}th,td{border:1px solid #bdcfc5;padding:7px;text-align:left;overflow-wrap:anywhere}th{background:#ecfdf5}thead{display:table-header-group}tr{break-inside:avoid}p{line-height:1.6;white-space:pre-wrap}button{padding:10px 20px}@media print{button{display:none}body{margin:8mm}table{font-size:9px}}</style></head><body>
  <button onclick="window.print()">Cetak / Simpan PDF</button><h1>GreenDecision</h1><h2>${escapeHtml(p.name)} — ${escapeHtml(e.profileId)}</h2>
  <p>Versi aplikasi 1.0.0 / ${e.configVersion}; proyek ${escapeHtml(p.id)}; revisi ${p.revision}; input diperbarui ${escapeHtml(p.updatedAt)}; laporan dibuat ${new Date().toISOString()}.</p>
  <p>${p.presetVersion ? `Preset ${escapeHtml(p.presetVersion)} — ${p.revision === 0 && isResearchBaseline(p) ? 'baseline' : 'DIMODIFIKASI'}` : 'Proyek kustom'}. Data ${p.kind === 'laundry' || p.synthetic ? 'SINTETIS' : 'pengguna'}. Asumsi hipotetis. Bukan observasi empiris, probabilitas, persetujuan pendanaan atau janji imbal hasil. Investor: pembiayaan berpengembalian. CSR: bantuan nonpengembalian. Kajian literatur masih sementara.</p>
  <h2>Asumsi dan parameter</h2><p>${escapeHtml(p.assumptions)}</p><p>${escapeHtml(JSON.stringify(p.parameters))}</p>
  <h2>Kriteria, batas tetap dan bobot</h2>${table(['ID', 'Kriteria', 'Satuan', 'Arah', 'L', 'U', 'Bobot'], e.criteria.map((c, i) => [c.id, c.label, c.unit, c.direction, c.lower, c.upper, e.ahp?.weights[i]]))}
  <p>λ maks: ${e.ahp?.lambdaMax}; CI: ${e.ahp?.CI}; CR: ${e.ahp?.CR}; ambang CR ≤ 0,10. Principal eigenvector; normalisasi linear dengan clipping. Peringkat kompetisi: epsilon 1e-12, skor menurun dan ID untuk skor persis sama.</p>
  <h2>Matriks AHP</h2>${table(['Kriteria', ...e.criteria.map(c => c.id)], (p.profiles.find(x => x.id === e.profileId)?.matrix ?? []).map((r, i) => [e.criteria[i]?.id, ...r]))}
  <h2>Aturan tambahan</h2><p>${escapeHtml(JSON.stringify(p.profiles.find(x => x.id === e.profileId)?.rules))}</p>
  <h2>Ranking</h2>${table(['Peringkat', 'ID', 'Alternatif', 'Skor'], e.ranking.map(r => [r.rank, r.id, r.label, r.score]))}
  <h2>Kelayakan seluruh alternatif</h2>${table(['ID', 'Status', 'Alasan'], e.rows.map(r => [r.id, r.status, r.reasons.join('; ') || 'Layak']))}
  <h2>Jejak perhitungan</h2>${table(['ID', 'Kriteria', 'Nilai asli', 'Normalisasi', 'Clipping', 'Kontribusi'], e.rows.flatMap(r => e.criteria.map((c, i) => [r.id, c.id, r.values[c.id], r.normalized[i], r.clipped[i] ? 'Ya' : 'Tidak', r.contributions?.[i] ?? '—'])))}
  ${s ? `<h2>Sensitivitas (delta relatif ${s.delta})</h2>${table(['Skenario', 'Top-1', 'Top-3', 'Spearman', 'Irisan top-3', 'Pergeseran maks.'], s.scenarios.map(x => [x.label, x.topId, x.top3.join(', '), x.spearman ?? 'Tidak terdefinisi', x.top3Overlap, x.maxRankShift]))}` : ''}
  <p>Skor antarperspektif tidak setara. Eligibility tetap pada analisis sensitivitas; ablation bukan kebijakan baru. Simulasi tidak membuktikan validitas empiris model.</p></body></html>`;
  return { ok: true, value: html };
}
