'use client';

import { useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2, Upload, Users } from 'lucide-react';
import type { Alternative, CsvPreview, Evaluation, LaundryInput, Project } from '@/types';
import { formatIdr } from '@/components/ui/Formatters';
import { Modal } from '@/components/ui/Modal';
import { RowStatusBadge } from '@/components/ui/StatusBadges';

interface AlternativesPanelProps {
  project: Project;
  evaluation: Evaluation | null;
  onUpdateAlternatives: (alternatives: Alternative[]) => void;
  onPreviewCsv?: (csvText: string) => CsvPreview;
  onExportCsv?: () => string;
  onDownloadFile?: (filename: string, text: string, mime: string) => void;
}

const SAMPLE_LAUNDRY_RAW: LaundryInput = {
  kg: 2000,
  e0: 0.24,
  e1: 0.15,
  w0: 20,
  w1: 12,
  invest: 12_000_000,
  own: 3_000_000,
  om: 60_000,
  cfads0: 1_500_000,
  existing: 300_000,
  flags: '1110',
  tech: 1,
};

const FLAG_LABELS = [
  'Pencatatan operasional rutin',
  'Kesiapan tim / staf',
  'Rencana perawatan alat',
  'Komitmen tertulis pemilik',
];

export function AlternativesPanel({
  project,
  evaluation,
  onUpdateAlternatives,
  onPreviewCsv,
  onExportCsv,
  onDownloadFile,
}: AlternativesPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [draftId, setDraftId] = useState('');
  const [draftLabel, setDraftLabel] = useState('');
  const [draftRaw, setDraftRaw] = useState<LaundryInput>(SAMPLE_LAUNDRY_RAW);
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvTextDraft, setCsvTextDraft] = useState('');
  const [csvPreview, setCsvPreview] = useState<CsvPreview | null>(null);

  const evalRowMap = new Map(evaluation?.rows.map((r) => [r.id, r]) ?? []);

  const filteredAlternatives = project.alternatives
    .map((alt, idx) => ({ alt, idx }))
    .filter(({ alt }) => {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return alt.id.toLowerCase().includes(q) || alt.label.toLowerCase().includes(q);
    });

  const openNewModal = () => {
    setEditingIndex(null);
    const nextIdx = project.alternatives.length + 1;
    const suggestedId =
      project.kind === 'laundry'
        ? `A${String(nextIdx).padStart(2, '0')}`
        : `KND-${String(nextIdx).padStart(2, '0')}`;
    setDraftId(suggestedId);
    setDraftLabel(
      project.kind === 'laundry' ? `Unit Laundry ${suggestedId}` : `Kandidat ${suggestedId}`,
    );
    setDraftRaw({ ...SAMPLE_LAUNDRY_RAW });
    setDraftValues(Object.fromEntries(project.criteria.map((c) => [c.id, ''])));
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (index: number) => {
    const alt = project.alternatives[index];
    setEditingIndex(index);
    setDraftId(alt.id);
    setDraftLabel(alt.label);
    setDraftRaw(alt.raw ? { ...alt.raw } : { ...SAMPLE_LAUNDRY_RAW });
    setDraftValues(
      Object.fromEntries(
        project.criteria.map((c) => [
          c.id,
          alt.values[c.id] === null || alt.values[c.id] === undefined
            ? ''
            : String(alt.values[c.id]),
        ]),
      ),
    );
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveAlternative = () => {
    const trimmedId = draftId.trim();
    const trimmedLabel = draftLabel.trim() || trimmedId;
    if (!trimmedId) {
      setFormError('ID Kandidat wajib diisi.');
      return;
    }
    const duplicate = project.alternatives.some(
      (a, idx) => a.id === trimmedId && idx !== editingIndex,
    );
    if (duplicate) {
      setFormError(`ID Kandidat "${trimmedId}" sudah digunakan oleh kandidat lain.`);
      return;
    }

    let nextAlt: Alternative;
    if (project.kind === 'laundry') {
      nextAlt = {
        id: trimmedId,
        label: trimmedLabel,
        values: {},
        raw: { ...draftRaw },
      };
    } else {
      const parsedValues: Record<string, number | null> = {};
      for (const c of project.criteria) {
        const rawStr = (draftValues[c.id] ?? '').trim();
        if (rawStr === '') {
          parsedValues[c.id] = null;
        } else {
          const num = Number(rawStr);
          if (!Number.isFinite(num)) {
            setFormError(
              `Nilai untuk ${c.label} (${c.id}) tidak valid. Gunakan angka dengan titik desimal atau kosongkan bila belum tersedia.`,
            );
            return;
          }
          parsedValues[c.id] = num;
        }
      }
      nextAlt = {
        id: trimmedId,
        label: trimmedLabel,
        values: parsedValues,
      };
    }

    const updated =
      editingIndex === null
        ? [...project.alternatives, nextAlt]
        : project.alternatives.map((a, idx) => (idx === editingIndex ? nextAlt : a));

    onUpdateAlternatives(updated);
    setModalOpen(false);
  };

  const handleDeleteAlternative = (index: number) => {
    onUpdateAlternatives(project.alternatives.filter((_, idx) => idx !== index));
  };

  const handleFileUpload = async (file: File) => {
    const text = await file.text();
    setCsvTextDraft(text);
    if (onPreviewCsv) {
      setCsvPreview(onPreviewCsv(text));
    }
  };

  const parseRawNumber = (val: string): number | null => {
    const trimmed = val.trim();
    if (trimmed === '') return null;
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : null;
  };

  const toggleFlagBit = (bitIndex: number) => {
    const padded = (draftRaw.flags || '0000').padEnd(4, '0').slice(0, 4).split('');
    padded[bitIndex] = padded[bitIndex] === '1' ? '0' : '1';
    setDraftRaw({ ...draftRaw, flags: padded.join('') });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[var(--gd-accent)]" aria-hidden="true" />
            <h2 className="text-xl font-bold text-slate-900 sm:text-[22px]">
              Daftar Kandidat ({project.alternatives.length})
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            {project.kind === 'laundry'
              ? 'Kelola data operasional dan pembiayaan tiap kandidat laundry. Nilai kriteria dihitung otomatis dari data mentah ini.'
              : 'Tambahkan atau ubah nilai setiap kandidat. Nilai yang dibiarkan kosong menandakan data belum lengkap dan kandidat tidak akan diperingkatkan.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onExportCsv && onDownloadFile && (
            <button
              type="button"
              onClick={() =>
                onDownloadFile(
                  `${project.id}-kandidat.csv`,
                  onExportCsv(),
                  'text/csv;charset=utf-8',
                )
              }
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:text-sm"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Unduh CSV Data
            </button>
          )}
          {onPreviewCsv && (
            <button
              type="button"
              onClick={() => {
                setCsvPreview(null);
                setCsvTextDraft('');
                setCsvModalOpen(true);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--gd-accent)] bg-white px-3.5 py-2 text-xs font-semibold text-[var(--gd-accent-deep)] hover:bg-[var(--gd-accent-soft)] sm:text-sm"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Impor CSV
            </button>
          )}
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--gd-accent)] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[var(--gd-accent-hover)] sm:text-sm"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah Kandidat
          </button>
        </div>
      </div>

      {project.alternatives.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari ID Kandidat atau Nama Kandidat..."
              aria-label="Cari kandidat"
              className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900"
            />
          </div>
          <p className="text-xs text-slate-500">
            Menampilkan {filteredAlternatives.length} dari {project.alternatives.length} kandidat
          </p>
        </div>
      )}

      {project.alternatives.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-base font-bold text-slate-900">Belum Ada Kandidat pada Proyek Ini</p>
          <p className="mt-1.5 text-sm text-slate-600">
            Tambahkan kandidat pertama Anda secara manual atau impor daftar kandidat dari berkas CSV.
          </p>
          <button
            type="button"
            onClick={openNewModal}
            className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--gd-accent)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--gd-accent-hover)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah Kandidat Pertama
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <table className="w-full min-w-[780px] border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left">
                <th scope="col" className="px-4 py-3 font-semibold text-slate-800">
                  ID Kandidat
                </th>
                <th scope="col" className="px-4 py-3 font-semibold text-slate-800">
                  Nama Kandidat
                </th>
                <th scope="col" className="px-4 py-3 font-semibold text-slate-800">
                  Status Kelayakan
                </th>
                {project.kind === 'laundry' ? (
                  <>
                    <th scope="col" className="px-4 py-3 text-right font-semibold text-slate-800">
                      Kapasitas (kg/bln)
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold text-slate-800">
                      Biaya Investasi
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold text-slate-800">
                      Modal Sendiri
                    </th>
                    <th scope="col" className="px-4 py-3 text-center font-semibold text-slate-800">
                      Kesiapan
                    </th>
                    <th scope="col" className="px-4 py-3 text-center font-semibold text-slate-800">
                      Teknis
                    </th>
                  </>
                ) : (
                  project.criteria.map((c) => (
                    <th key={c.id} scope="col" className="px-4 py-3 text-right font-semibold text-slate-800">
                      {c.label} ({c.unit})
                    </th>
                  ))
                )}
                <th scope="col" className="px-4 py-3 text-right font-semibold text-slate-800">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAlternatives.map(({ alt, idx }) => {
                const evalRow = evalRowMap.get(alt.id);
                return (
                  <tr key={`${alt.id}-${idx}`} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">{alt.id}</td>
                    <td className="px-4 py-3 text-slate-800">{alt.label}</td>
                    <td className="px-4 py-3">
                      {evalRow ? (
                        <div>
                          <RowStatusBadge status={evalRow.status} />
                          {evalRow.status !== 'eligible' && evalRow.reasons.length > 0 && (
                            <p className="mt-1 max-w-[280px] text-xs text-slate-600">
                              {evalRow.reasons.join('; ')}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    {project.kind === 'laundry' ? (
                      <>
                        <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                          {alt.raw?.kg ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                          {formatIdr(alt.raw?.invest)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                          {formatIdr(alt.raw?.own)}
                        </td>
                        <td className="px-4 py-3 text-center font-mono text-xs text-slate-700">
                          {alt.raw?.flags || '—'}
                        </td>
                        <td className="px-4 py-3 text-center tabular-nums text-slate-700">
                          {alt.raw?.tech === 1 ? 'Layak' : alt.raw?.tech === 0 ? 'Tidak Layak' : '—'}
                        </td>
                      </>
                    ) : (
                      project.criteria.map((c) => {
                        const val = alt.values[c.id];
                        return (
                          <td key={c.id} className="px-4 py-3 text-right tabular-nums text-slate-700">
                            {val === null || val === undefined ? (
                              <span className="inline-block rounded bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                                Belum diisi
                              </span>
                            ) : (
                              val
                            )}
                          </td>
                        );
                      })
                    )}
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(idx)}
                          aria-label={`Edit ${alt.id}`}
                          className="rounded-lg p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-[var(--gd-accent-deep)]"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAlternative(idx)}
                          aria-label={`Hapus ${alt.id}`}
                          className="rounded-lg p-2 text-[var(--gd-failure)] transition-colors hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Add/Edit Candidate Modal */}
      <Modal
        open={modalOpen}
        title={editingIndex === null ? 'Tambah Kandidat Baru' : `Ubah Data Kandidat ${draftId}`}
        description="Pastikan ID Kandidat unik dan isi nilai kriteria dengan angka desimal bertitik (misalnya 0.24)."
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSaveAlternative();
          }}
          className="space-y-5"
        >
          {formError && (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="alt-id" className="block text-sm font-semibold text-slate-800">
                ID Kandidat
              </label>
              <input
                id="alt-id"
                type="text"
                value={draftId}
                placeholder="Contoh: A21 atau KND-01"
                onChange={(e) => {
                  setDraftId(e.target.value);
                  if (formError) setFormError(null);
                }}
                className="min-h-[42px] w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="alt-label" className="block text-sm font-semibold text-slate-800">
                Nama Kandidat
              </label>
              <input
                id="alt-label"
                type="text"
                value={draftLabel}
                placeholder="Contoh: Laundry Bersih Sejahtera"
                onChange={(e) => setDraftLabel(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
          </div>

          {project.kind === 'laundry' ? (
            <div className="space-y-4">
              {editingIndex === null && (
                <p className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs leading-relaxed text-sky-900">
                  Angka bawaan pada formulir baru hanyalah contoh isian awal. Ubah seluruh angka sesuai profil kandidat yang ingin disimulasikan.
                </p>
              )}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {(
                  [
                    ['kg', 'Kapasitas Cucian (kg/bulan)', 'Contoh: 2400'],
                    ['e0', 'Listrik Awal e0 (kWh/kg)', 'Contoh: 0.24'],
                    ['e1', 'Listrik Sesudah e1 (kWh/kg)', 'Contoh: 0.15'],
                    ['w0', 'Air Awal w0 (L/kg)', 'Contoh: 19'],
                    ['w1', 'Air Sesudah w1 (L/kg)', 'Contoh: 12'],
                    ['invest', 'Biaya Investasi (IDR)', 'Contoh: 12000000'],
                    ['own', 'Modal Sendiri (IDR)', 'Contoh: 3000000'],
                    ['om', 'Biaya Perawatan / O&M (IDR/bln)', 'Contoh: 65000'],
                    ['cfads0', 'Arus Kas Awal / CFADS0 (IDR/bln)', 'Contoh: 1900000'],
                    ['existing', 'Cicilan Utang Berjalan (IDR/bln)', 'Contoh: 350000'],
                  ] as const
                ).map(([field, label, placeholder]) => (
                  <div key={field} className="space-y-1.5">
                    <label htmlFor={`raw-${field}`} className="block text-xs font-semibold text-slate-700">
                      {label}
                    </label>
                    <input
                      id={`raw-${field}`}
                      type="number"
                      step="any"
                      placeholder={placeholder}
                      value={draftRaw[field] ?? ''}
                      onChange={(e) =>
                        setDraftRaw({ ...draftRaw, [field]: parseRawNumber(e.target.value) })
                      }
                      className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3 py-1.5 text-sm tabular-nums text-slate-900"
                    />
                  </div>
                ))}
                <div className="space-y-1.5">
                  <label htmlFor="raw-tech" className="block text-xs font-semibold text-slate-700">
                    Kelayakan Teknis
                  </label>
                  <select
                    id="raw-tech"
                    value={draftRaw.tech ?? 1}
                    onChange={(e) => setDraftRaw({ ...draftRaw, tech: Number(e.target.value) })}
                    className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                  >
                    <option value={1}>Layak secara teknis (1)</option>
                    <option value={0}>Tidak layak secara teknis (0)</option>
                  </select>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-semibold text-slate-800">
                  Kesiapan Operasional — Pilih indikator yang terpenuhi (Kode:{' '}
                  <code className="font-mono">{draftRaw.flags}</code>)
                </p>
                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {FLAG_LABELS.map((lbl, bitIdx) => {
                    const checked = (draftRaw.flags?.[bitIdx] ?? '0') === '1';
                    return (
                      <label key={lbl} className="flex items-center gap-2 text-xs text-slate-700 sm:text-sm">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleFlagBit(bitIdx)}
                          className="h-4 w-4 rounded border-slate-300"
                        />
                        {lbl}
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {project.criteria.map((c) => (
                <div key={c.id} className="space-y-1.5">
                  <label htmlFor={`val-${c.id}`} className="block text-sm font-semibold text-slate-800">
                    {c.label} ({c.id})
                    <span className="ml-1 text-xs font-normal text-slate-500">
                      [{c.unit}, rentang {c.lower}–{c.upper}]
                    </span>
                  </label>
                  <input
                    id={`val-${c.id}`}
                    type="number"
                    step="any"
                    placeholder={`Contoh: ${c.lower}`}
                    value={draftValues[c.id] ?? ''}
                    onChange={(e) => {
                      setDraftValues({ ...draftValues, [c.id]: e.target.value });
                      if (formError) setFormError(null);
                    }}
                    className="min-h-[42px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums text-slate-900"
                  />
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-xl bg-[var(--gd-accent)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--gd-accent-hover)]"
            >
              Simpan Kandidat
            </button>
          </div>
        </form>
      </Modal>

      {/* CSV Import Preview Modal */}
      <Modal
        open={csvModalOpen}
        title="Impor Kandidat dari CSV"
        description="Gunakan titik (.) untuk desimal. Sistem akan memvalidasi seluruh baris terlebih dahulu sebelum mengganti daftar kandidat saat ini."
        onClose={() => setCsvModalOpen(false)}
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="csv-file-input" className="block text-sm font-semibold text-slate-800">
              Pilih Berkas .csv
            </label>
            <input
              id="csv-file-input"
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFileUpload(file);
              }}
              className="block w-full text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-[var(--gd-accent-soft)] file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-[var(--gd-accent-deep)]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="csv-raw-textarea" className="block text-sm font-semibold text-slate-800">
              Atau Tempel Isi CSV
            </label>
            <textarea
              id="csv-raw-textarea"
              rows={6}
              value={csvTextDraft}
              onChange={(e) => {
                const text = e.target.value;
                setCsvTextDraft(text);
                if (onPreviewCsv && text.trim()) {
                  setCsvPreview(onPreviewCsv(text));
                } else {
                  setCsvPreview(null);
                }
              }}
              placeholder="ID,label,..."
              className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs text-slate-900"
            />
          </div>

          {csvPreview && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-bold text-slate-900 sm:text-sm">
                Hasil Pemeriksaan: {csvPreview.rowCount} baris terbaca ·{' '}
                {csvPreview.issues.length === 0 ? (
                  <span className="text-[var(--gd-success)]">Siap diimpor tanpa kesalahan</span>
                ) : (
                  <span className="text-[var(--gd-failure)]">{csvPreview.issues.length} kesalahan ditemukan</span>
                )}
              </p>
              {csvPreview.issues.length > 0 && (
                <ul className="max-h-40 list-disc space-y-1 overflow-y-auto pl-5 text-xs text-[var(--gd-failure)]">
                  {csvPreview.issues.map((issue, i) => (
                    <li key={`${issue.path}-${i}`}>{issue.message}</li>
                  ))}
                </ul>
              )}
              {csvPreview.alternatives.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-100 text-left">
                        <th scope="col" className="px-3 py-2 font-semibold">ID Kandidat</th>
                        <th scope="col" className="px-3 py-2 font-semibold">Nama Kandidat</th>
                        {project.kind === 'laundry' ? (
                          <>
                            <th scope="col" className="px-3 py-2 text-right font-semibold">kg</th>
                            <th scope="col" className="px-3 py-2 text-right font-semibold">Investasi</th>
                            <th scope="col" className="px-3 py-2 text-center font-semibold">Kesiapan</th>
                          </>
                        ) : (
                          project.criteria.slice(0, 4).map((c) => (
                            <th key={c.id} scope="col" className="px-3 py-2 text-right font-semibold">
                              {c.id}
                            </th>
                          ))
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {csvPreview.alternatives.slice(0, 5).map((alt, rIdx) => (
                        <tr key={`${alt.id}-${rIdx}`}>
                          <td className="px-3 py-2 font-mono font-semibold">{alt.id}</td>
                          <td className="px-3 py-2">{alt.label}</td>
                          {project.kind === 'laundry' ? (
                            <>
                              <td className="px-3 py-2 text-right tabular-nums">{alt.raw?.kg ?? '—'}</td>
                              <td className="px-3 py-2 text-right tabular-nums">{formatIdr(alt.raw?.invest)}</td>
                              <td className="px-3 py-2 text-center font-mono">{alt.raw?.flags || '—'}</td>
                            </>
                          ) : (
                            project.criteria.slice(0, 4).map((c) => (
                              <td key={c.id} className="px-3 py-2 text-right tabular-nums">
                                {alt.values[c.id] ?? '—'}
                              </td>
                            ))
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {csvPreview.alternatives.length > 5 && (
                    <p className="border-t border-slate-100 px-3 py-1.5 text-xs text-slate-500">
                      Menampilkan 5 dari {csvPreview.alternatives.length} baris pratinjau.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setCsvModalOpen(false)}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={!csvPreview || csvPreview.alternatives.length === 0 || csvPreview.issues.length > 0}
              onClick={() => {
                if (csvPreview && csvPreview.issues.length === 0) {
                  onUpdateAlternatives(csvPreview.alternatives);
                  setCsvModalOpen(false);
                }
              }}
              className="min-h-[40px] rounded-xl bg-[var(--gd-accent)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--gd-accent-hover)] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
            >
              Terapkan {csvPreview?.alternatives.length ?? 0} Kandidat
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
