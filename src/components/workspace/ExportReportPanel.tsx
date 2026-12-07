'use client';

import { useState } from 'react';
import { Download, FileJson, FileSpreadsheet, Lock, Printer } from 'lucide-react';
import type { Evaluation, Project, Result, SensitivityResult } from '@/types';
import { Modal } from '@/components/ui/Modal';

interface ExportReportPanelProps {
  project: Project;
  evaluation: Evaluation | null;
  sensitivity: Result<SensitivityResult> | null;
  onExportRankingCsv?: () => Result<string>;
  onExportEligibilityCsv?: () => Result<string>;
  onExportSensitivityCsv?: () => Result<string>;
  onExportSensitivityDetailsCsv?: () => Result<string>;
  onExportProjectJson?: () => string;
  onGenerateReportHtml?: () => Result<string>;
  onDownloadFile?: (filename: string, text: string, mime: string) => void;
}

export function ExportReportPanel({
  project,
  evaluation,
  sensitivity,
  onExportRankingCsv,
  onExportEligibilityCsv,
  onExportSensitivityCsv,
  onExportSensitivityDetailsCsv,
  onExportProjectJson,
  onGenerateReportHtml,
  onDownloadFile,
}: ExportReportPanelProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reportPreviewHtml, setReportPreviewHtml] = useState<string | null>(null);

  const isStale = evaluation !== null && evaluation.revision !== project.revision;
  const isBlocked = !evaluation || evaluation.status === 'blocked' || isStale;
  const canExportSensitivity =
    !isBlocked && evaluation?.status === 'valid' && sensitivity?.ok === true;

  const slug = project.id.replace(/[^a-zA-Z0-9_-]/g, '_');

  const triggerResultExport = (
    exporter: (() => Result<string>) | undefined,
    filename: string,
    mime: string,
  ) => {
    setErrorMessage(null);
    if (!exporter || !onDownloadFile) {
      setErrorMessage('Ekspor belum dapat dilakukan untuk status evaluasi saat ini.');
      return;
    }
    const res = exporter();
    if (!res.ok) {
      setErrorMessage(res.issues.map((i) => i.message).join('; '));
      return;
    }
    onDownloadFile(filename, res.value, mime);
  };

  const handleExportJson = () => {
    setErrorMessage(null);
    const json = onExportProjectJson
      ? onExportProjectJson()
      : JSON.stringify(project, null, 2);
    if (onDownloadFile) {
      onDownloadFile(`${slug}-backup.json`, json, 'application/json;charset=utf-8');
    } else {
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${slug}-backup.json`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const handleOpenReport = () => {
    setErrorMessage(null);
    if (!onGenerateReportHtml) {
      setErrorMessage('Pratinjau laporan belum dapat dibuat untuk status evaluasi saat ini.');
      return;
    }
    const res = onGenerateReportHtml();
    if (!res.ok) {
      setErrorMessage(res.issues.map((i) => i.message).join('; '));
      return;
    }
    setReportPreviewHtml(res.value);
  };

  const handlePrintReport = () => {
    if (!reportPreviewHtml) return;
    const win = window.open('', '_blank', 'noopener,noreferrer');
    if (win) {
      win.document.open();
      win.document.write(reportPreviewHtml);
      win.document.close();
      win.focus();
      win.print();
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
        <div className="flex items-center gap-2">
          <Download className="h-5 w-5 text-[var(--gd-accent)]" aria-hidden="true" />
          <h2 className="text-xl font-bold text-slate-900 sm:text-[22px]">
            Unduh Laporan &amp; Cadangan Proyek
          </h2>
        </div>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">
          Unduh tabel hasil dalam format CSV (menggunakan titik desimal standar spreadsheet), laporan lengkap siap cetak, atau cadangan proyek JSON untuk disimpan dan dibuka kembali.
        </p>
      </div>

      {isBlocked && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-[var(--gd-failure)]"
        >
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[var(--gd-failure)]" aria-hidden="true" />
          <div>
            <p className="font-bold">Ekspor Hasil Saat Ini Ditahan</p>
            <p className="mt-0.5 text-red-900">
              {isStale
                ? 'Data proyek baru saja berubah dan hasil evaluasi sedang disinkronkan.'
                : 'Perbaiki konsistensi bobot kriteria atau masalah data proyek sebelum mengunduh laporan hasil.'}
            </p>
          </div>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-[var(--gd-failure)]"
        >
          {errorMessage}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Rankings CSV */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div>
            <div className="flex items-center gap-2 text-[var(--gd-accent-deep)]">
              <FileSpreadsheet className="h-5 w-5 text-[var(--gd-accent)]" aria-hidden="true" />
              <h3 className="text-base font-bold text-slate-900">Laporan Peringkat (CSV)</h3>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
              Berisi seluruh kandidat layak beserta kontribusi kriteria, skor presisi penuh, dan peringkat pada perspektif {evaluation?.profileId ?? '-'}.
            </p>
          </div>
          <button
            type="button"
            disabled={isBlocked || evaluation?.status !== 'valid' || !onExportRankingCsv}
            onClick={() =>
              triggerResultExport(
                onExportRankingCsv,
                `${slug}-${evaluation?.profileId}-peringkat.csv`,
                'text/csv;charset=utf-8',
              )
            }
            className="mt-4 inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-[var(--gd-accent)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--gd-accent-hover)] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Unduh CSV Peringkat
          </button>
        </div>

        {/* Eligibility CSV */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div>
            <div className="flex items-center gap-2 text-[var(--gd-accent-deep)]">
              <FileSpreadsheet className="h-5 w-5 text-[var(--gd-accent)]" aria-hidden="true" />
              <h3 className="text-base font-bold text-slate-900">Laporan Kelayakan (CSV)</h3>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
              Mencakup status kelayakan seluruh kandidat beserta alasan lengkap mengapa kandidat lolos atau ditolak.
            </p>
          </div>
          <button
            type="button"
            disabled={isBlocked || !onExportEligibilityCsv}
            onClick={() =>
              triggerResultExport(
                onExportEligibilityCsv,
                `${slug}-${evaluation?.profileId}-kelayakan.csv`,
                'text/csv;charset=utf-8',
              )
            }
            className="mt-4 inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-[var(--gd-accent)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--gd-accent-hover)] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Unduh CSV Kelayakan
          </button>
        </div>

        {/* Sensitivity CSV */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div>
            <div className="flex items-center gap-2 text-[var(--gd-accent-deep)]">
              <FileSpreadsheet className="h-5 w-5 text-[var(--gd-accent)]" aria-hidden="true" />
              <h3 className="text-base font-bold text-slate-900">Simulasi Bobot (CSV)</h3>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
              Unduh ringkasan kestabilan peringkat (korelasi Spearman &amp; pergeseran peringkat) atau rincian skor tiap skenario.
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!canExportSensitivity || !onExportSensitivityCsv}
              onClick={() =>
                triggerResultExport(
                  onExportSensitivityCsv,
                  `${slug}-${evaluation?.profileId}-sensitivitas.csv`,
                  'text/csv;charset=utf-8',
                )
              }
              className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--gd-accent)] px-3 py-2 text-xs font-semibold text-white hover:bg-[var(--gd-accent-hover)] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 sm:text-sm"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              CSV Ringkasan
            </button>
            <button
              type="button"
              disabled={!canExportSensitivity || !onExportSensitivityDetailsCsv}
              onClick={() =>
                triggerResultExport(
                  onExportSensitivityDetailsCsv,
                  `${slug}-${evaluation?.profileId}-sensitivitas-detail.csv`,
                  'text/csv;charset=utf-8',
                )
              }
              className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--gd-accent)] bg-white px-3 py-2 text-xs font-semibold text-[var(--gd-accent-deep)] hover:bg-[var(--gd-accent-soft)] disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400 sm:text-sm"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              CSV Rincian
            </button>
          </div>
        </div>

        {/* JSON Backup & Printable Report */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div>
            <div className="flex items-center gap-2 text-[var(--gd-accent-deep)]">
              <FileJson className="h-5 w-5 text-[var(--gd-accent)]" aria-hidden="true" />
              <h3 className="text-base font-bold text-slate-900">Cadangan Proyek &amp; Cetak Laporan</h3>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
              Ekspor JSON selalu tersedia untuk mencadangkan proyek Anda. Laporan siap cetak menyertakan asumsi, kriteria, bobot, Consistency Ratio, dan hasil lengkap.
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 sm:text-sm"
            >
              <FileJson className="h-4 w-4" aria-hidden="true" />
              Ekspor JSON
            </button>
            <button
              type="button"
              disabled={isBlocked || !onGenerateReportHtml}
              onClick={handleOpenReport}
              className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--gd-accent)] px-3 py-2 text-xs font-semibold text-white hover:bg-[var(--gd-accent-hover)] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 sm:text-sm"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              Pratinjau Laporan
            </button>
          </div>
        </div>
      </div>

      <Modal
        open={reportPreviewHtml !== null}
        title="Pratinjau Laporan Lengkap Siap Cetak"
        description="Laporan mencakup seluruh catatan metodologi, asumsi, kriteria, bobot AHP, Consistency Ratio, dan peringkat."
        onClose={() => setReportPreviewHtml(null)}
        maxWidthClass="max-w-4xl"
      >
        <div className="space-y-4">
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={handlePrintReport}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[var(--gd-accent)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--gd-accent-hover)]"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              Cetak / Simpan PDF
            </button>
          </div>
          {reportPreviewHtml && (
            <iframe
              title="Pratinjau Laporan GreenDecision"
              srcDoc={reportPreviewHtml}
              sandbox=""
              className="h-[60vh] w-full rounded-xl border border-slate-200 bg-white"
            />
          )}
        </div>
      </Modal>
    </div>
  );
}
