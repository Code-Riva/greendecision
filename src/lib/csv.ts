import type { Alternative, CsvPreview, LaundryInput, Project, Result, ValidationIssue } from '@/types';
import { deriveLaundry, RAW_NUMERIC_FIELDS } from './laundry';
import { MAX_ALTERNATIVES, validateText } from './validation';

function needsFormulaProtection(text: string): boolean { return /^\s*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text); }
/** Injective header escaping; ordinary legacy K1/K2 columns remain unchanged. */
export function criterionCsvColumn(id: string): string {
  return id === 'ID' || id === 'label' || id.startsWith('criterion:') || needsFormulaProtection(id)
    ? `criterion:${JSON.stringify(id).slice(1, -1)}` : id;
}

/** Strict quoted CSV, including BOM, escaped quotes, commas and multiline fields. */
export function parseCsv(text: string): Result<Record<string, string>[]> {
  if (text.length > 20_000_000) return { ok: false, issues: [{ path: 'csv', message: 'Berkas CSV melebihi 20 MB.' }] };
  const input = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [], field = '', quoted = false, closed = false;
  const finishField = () => { row.push(field); field = ''; closed = false; };
  const finishRow = () => { finishField(); if (row.some(v => v !== '')) rows.push(row); row = []; };
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (quoted) {
      if (c === '"') { if (input[i + 1] === '"') { field += '"'; i++; } else { quoted = false; closed = true; } }
      else field += c;
    } else if (c === ',') finishField();
    else if (c === '\n' || c === '\r') { if (c === '\r' && input[i + 1] === '\n') i++; finishRow(); }
    else if (c === '"' && field === '' && !closed) quoted = true;
    else if (c === '"' || closed) return { ok: false, issues: [{ path: `csv.row${rows.length + 1}`, message: 'Tanda kutip atau karakter setelah penutup kutip tidak valid.' }] };
    else field += c;
  }
  if (quoted) return { ok: false, issues: [{ path: 'csv', message: 'Tanda kutip CSV tidak ditutup.' }] };
  if (field !== '' || row.length || closed) finishRow();
  const headers = rows.shift();
  if (!headers?.length || headers.some(h => !h.trim()) || new Set(headers).size !== headers.length) return { ok: false, issues: [{ path: 'csv.headers', message: 'Header CSV wajib unik dan tidak kosong.' }] };
  const issues: ValidationIssue[] = [];
  rows.forEach((r, i) => { if (r.length !== headers.length) issues.push({ path: `csv.row${i + 2}`, message: `Jumlah kolom ${r.length}; diharapkan ${headers.length}.` }); });
  if (issues.length) return { ok: false, issues };
  return { ok: true, value: rows.map(r => Object.fromEntries(headers.map((h, i) => [h, r[i]]))) };
}
export function csvText(rows: (string | number | null | boolean)[][]): string {
  const cell = (value: string | number | null | boolean) => {
    let text = value === null ? '' : String(value);
    // Protect untrusted text from spreadsheet formula execution; numeric negatives stay numeric.
    if (typeof value === 'string' && needsFormulaProtection(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  return '\uFEFF' + rows.map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
}
export function previewAlternativesCsv(text: string, project: Project): CsvPreview {
  const parsed = parseCsv(text);
  if (!parsed.ok) return { alternatives: [], issues: parsed.issues, rowCount: 0 };
  const rows = parsed.value, issues: ValidationIssue[] = [];
  if (!rows.length) issues.push({ path: 'csv', message: 'CSV tidak memiliki baris alternatif.' });
  if (rows.length > MAX_ALTERNATIVES) return { alternatives: [], issues: [{ path: 'csv', message: `Maksimum ${MAX_ALTERNATIVES} alternatif. Data tidak dipotong.` }], rowCount: rows.length };
  const ids = new Set<string>();
  const alternatives = rows.map((row, i): Alternative => {
    const path = `csv.row${i + 2}`, id = row.ID?.trim() ?? '', label = row.label?.trim() || id;
    issues.push(...validateText(id, `${path}.ID`), ...validateText(label, `${path}.label`));
    if (ids.has(id)) issues.push({ path: `${path}.ID`, message: 'ID duplikat.' });
    ids.add(id);
    const numeric = (key: string): number | null => {
      const value = row[key]?.trim();
      if (value === undefined || value === '') { issues.push({ path: `${path}.${key}`, message: 'Kolom/nilai angka wajib diisi.' }); return null; }
      const x = Number(value);
      if (!Number.isFinite(x)) { issues.push({ path: `${path}.${key}`, message: 'Gunakan angka berhingga dengan titik desimal.' }); return null; }
      return x;
    };
    if (project.kind === 'custom') return { id, label, values: Object.fromEntries(project.criteria.map(c => [c.id, numeric(criterionCsvColumn(c.id))])) };
    const raw: LaundryInput = { kg: numeric('kg'), e0: numeric('e0'), e1: numeric('e1'), w0: numeric('w0'), w1: numeric('w1'), invest: numeric('invest'), own: numeric('own'), om: numeric('om'), cfads0: numeric('cfads0'), existing: numeric('existing'), tech: /^(true|false)$/i.test(row.tech ?? '') ? (row.tech.toLowerCase() === 'true' ? 1 : 0) : numeric('tech'), flags: row.flags ?? '' };
    if (project.parameters) { const d = deriveLaundry(raw, project.parameters); if (!d.ok) issues.push(...d.issues.map(issue => ({ ...issue, path: `${path}.${issue.path}` }))); }
    return { id, label, values: {}, raw };
  });
  return { alternatives, issues, rowCount: rows.length };
}
export function alternativesCsv(project: Project): string {
  if (project.kind === 'laundry') return csvText([
    ['ID', 'label', ...RAW_NUMERIC_FIELDS, 'flags'],
    ...project.alternatives.map(a => [a.id, a.label, ...RAW_NUMERIC_FIELDS.map(k => a.raw?.[k] ?? null), a.raw?.flags ?? '']),
  ]);
  return csvText([['ID', 'label', ...project.criteria.map(c => criterionCsvColumn(c.id))], ...project.alternatives.map(a => [a.id, a.label, ...project.criteria.map(c => a.values[c.id] ?? null)])]);
}
