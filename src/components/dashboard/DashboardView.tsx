'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Copy,
  Download,
  FlaskConical,
  FolderOpen,
  Layers,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Project, Result, ValidationIssue } from '@/types';
import { AppShell } from '@/components/layout/AppShell';
import { DisclaimerBanner } from '@/components/ui/DisclaimerBanner';
import { formatDateTimeId } from '@/components/ui/Formatters';
import { Modal } from '@/components/ui/Modal';
import {
  PresetRevisionBadge,
  ProjectKindBadge,
  SyntheticBadge,
} from '@/components/ui/StatusBadges';
import {
  PERSPECTIVE_THEMES,
  resolvePerspectiveKey,
  type PerspectiveThemeKey,
} from '@/components/ui/ThemeTokens';

interface DashboardViewProps {
  projects: Project[];
  ready: boolean;
  storageError: string | null;
  onCreateResearch: (name?: string) => void;
  onCreateCustom: (name?: string, perspective?: PerspectiveThemeKey) => void;
  onRenameProject: (id: string, nextName: string) => void;
  onDuplicateProject: (id: string) => void;
  onResetResearchProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onImportProjectJson: (text: string) => Result<Project>;
  onExportProjectJson: (project: Project) => void;
}

export function DashboardView({
  projects,
  ready,
  storageError,
  onCreateResearch,
  onCreateCustom,
  onRenameProject,
  onDuplicateProject,
  onResetResearchProject,
  onDeleteProject,
  onImportProjectJson,
  onExportProjectJson,
}: DashboardViewProps) {
  const [createModalKind, setCreateModalKind] = useState<'laundry' | 'custom' | null>(null);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectPerspective, setNewProjectPerspective] =
    useState<PerspectiveThemeKey>('investor');
  const [createError, setCreateError] = useState<string | null>(null);

  const [renameTarget, setRenameTarget] = useState<Project | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [resetTarget, setResetTarget] = useState<Project | null>(null);

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');
  const [importIssues, setImportIssues] = useState<ValidationIssue[]>([]);

  const handleOpenCreateModal = (kind: 'laundry' | 'custom') => {
    setCreateError(null);
    setNewProjectName(kind === 'laundry' ? 'Studi Kasus Pendanaan Laundry Hijau' : '');
    setNewProjectPerspective('investor');
    setCreateModalKind(kind);
  };

  const handleConfirmCreate = () => {
    const trimmed = newProjectName.trim();
    if (!trimmed) {
      setCreateError('Nama proyek wajib diisi sebelum melanjutkan.');
      return;
    }
    if (createModalKind === 'laundry') {
      onCreateResearch(trimmed);
    } else if (createModalKind === 'custom') {
      onCreateCustom(trimmed, newProjectPerspective);
    }
    setCreateModalKind(null);
    setNewProjectName('');
    setCreateError(null);
  };

  const handleConfirmImport = () => {
    setImportIssues([]);
    const res = onImportProjectJson(importJsonText);
    if (!res.ok) {
      setImportIssues(res.issues);
      return;
    }
    setImportModalOpen(false);
    setImportJsonText('');
  };

  return (
    <AppShell
      theme="dashboard"
      title="Dashboard GreenDecision"
      subtitle="Platform pendukung keputusan bagi investor dan tim CSR untuk mengevaluasi kelayakan dan menentukan prioritas pendanaan secara objektif dan transparan."
      headerActions={
        <>
          <button
            type="button"
            onClick={() => {
              setImportIssues([]);
              setImportJsonText('');
              setImportModalOpen(true);
            }}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:text-sm"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Impor Proyek (JSON)
          </button>
          <button
            type="button"
            onClick={() => handleOpenCreateModal('custom')}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--gd-accent)] bg-white px-4 py-2 text-xs font-semibold text-[var(--gd-accent-deep)] transition-colors hover:bg-[var(--gd-accent-soft)] sm:text-sm"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Buat Proyek Baru
          </button>
          <button
            type="button"
            onClick={() => handleOpenCreateModal('laundry')}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[var(--gd-accent)] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[var(--gd-accent-hover)] sm:text-sm"
          >
            <FlaskConical className="h-4 w-4" aria-hidden="true" />
            Coba Demo
          </button>
        </>
      }
      sidebarFooter={
        <div className="space-y-1.5">
          <p className="font-semibold text-slate-900">Privasi &amp; Penyimpanan Lokal</p>
          <p>
            Seluruh evaluasi bobot dan peringkat dijalankan langsung di perangkat Anda tanpa mengirimkan data proyek ke server.
          </p>
        </div>
      }
    >
      <div className="space-y-6 sm:space-y-8">
        <DisclaimerBanner context="dashboard" />

        {storageError && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-red-300 bg-red-50 p-4 text-sm text-[var(--gd-failure)]"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--gd-failure)]" aria-hidden="true" />
            <div>
              <p className="font-bold">Gagal Menyimpan Perubahan ke Penyimpanan Lokal</p>
              <p className="mt-0.5 text-red-900">
                {storageError} Anda tetap dapat bekerja di sesi ini dan mengunduh cadangan proyek dalam format JSON.
              </p>
            </div>
          </div>
        )}

        {!ready ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2" aria-busy="true">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-52 animate-pulse rounded-2xl border border-slate-200 bg-white p-6"
              />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <section
            aria-label="Mulai Proyek Pertama"
            className="rounded-2xl border border-dashed border-[var(--gd-accent-border)] bg-white p-8 text-center shadow-2xs sm:p-12"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--gd-accent-soft)] text-[var(--gd-accent)]">
              <Layers className="h-7 w-7" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-xl font-bold text-slate-900 sm:text-2xl">
              Mulai Evaluasi Pendanaan
            </h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-[15px]">
              Evaluasi kandidat, tentukan bobot kriteria, dan susun prioritas pendanaan sesuai kebutuhan Anda menggunakan metode AHP–SAW.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => onCreateResearch()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--gd-accent)] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[var(--gd-accent-hover)]"
              >
                <FlaskConical className="h-4 w-4" aria-hidden="true" />
                Coba Demo (20 Preset Laundry)
              </button>
              <button
                type="button"
                onClick={() => handleOpenCreateModal('custom')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--gd-accent)] bg-white px-5 py-2.5 text-sm font-semibold text-[var(--gd-accent-deep)] transition-colors hover:bg-[var(--gd-accent-soft)]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Buat Proyek Baru
              </button>
              <button
                type="button"
                onClick={() => {
                  setImportIssues([]);
                  setImportJsonText('');
                  setImportModalOpen(true);
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                Impor Proyek (JSON)
              </button>
            </div>
          </section>
        ) : (
          <section aria-label="Daftar Proyek Tersimpan" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                Daftar Proyek ({projects.length})
              </h2>
              <p className="text-xs text-slate-600 sm:text-[13px]">
                Pilih proyek untuk meninjau kandidat, mengatur bobot kriteria, atau mengunduh laporan.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {projects.map((project) => {
                const primaryPerspective = resolvePerspectiveKey(project.profiles[0]);
                const pTheme = PERSPECTIVE_THEMES[primaryPerspective];
                return (
                  <article
                    key={project.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition-all hover:border-[var(--gd-accent-border)] hover:shadow-md focus-within:border-[var(--gd-accent-border)] sm:p-6"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <ProjectKindBadge project={project} />
                        {project.kind === 'custom' && (
                          <span
                            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold"
                            style={{
                              borderColor: pTheme.borderHex,
                              backgroundColor: pTheme.softHex,
                              color: pTheme.deepHex,
                            }}
                          >
                            Perspektif {pTheme.shortLabel}
                          </span>
                        )}
                        <PresetRevisionBadge project={project} />
                        <SyntheticBadge synthetic={project.synthetic} kind={project.kind} />
                      </div>

                      <h3 className="mt-3 text-lg font-bold leading-snug text-slate-900">
                        {project.name}
                      </h3>
                      <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-600">
                        {project.assumptions}
                      </p>

                      <dl className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-3.5 text-xs">
                        <div>
                          <dt className="font-medium text-slate-500">Kandidat</dt>
                          <dd className="mt-1 text-base font-bold tabular-nums text-slate-900">
                            {project.alternatives.length}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-medium text-slate-500">Kriteria</dt>
                          <dd className="mt-1 text-base font-bold tabular-nums text-slate-900">
                            {project.criteria.length}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-medium text-slate-500">Perspektif</dt>
                          <dd className="mt-1 truncate text-sm font-bold text-slate-900">
                            {project.profiles.map((p) => p.label).join(' · ')}
                          </dd>
                        </div>
                      </dl>
                      <p className="mt-3 text-xs text-slate-500">
                        Terakhir diperbarui: {formatDateTimeId(project.updatedAt)}
                      </p>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                      <Link
                        href={`/projects/${encodeURIComponent(project.id)}`}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[var(--gd-accent)] px-4 py-2 text-xs font-semibold text-white no-underline shadow-xs transition-colors hover:bg-[var(--gd-accent-hover)] sm:text-sm"
                      >
                        <FolderOpen className="h-4 w-4" aria-hidden="true" />
                        Buka Proyek
                      </Link>

                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setRenameTarget(project);
                            setRenameDraft(project.name);
                          }}
                          title="Ubah nama proyek"
                          aria-label={`Ubah nama ${project.name}`}
                          className="rounded-lg p-2 text-slate-600 transition-colors hover:bg-[var(--gd-accent-soft)] hover:text-slate-800"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateProject(project.id)}
                          title="Duplikasi proyek"
                          aria-label={`Duplikasi ${project.name}`}
                          className="rounded-lg p-2 text-slate-600 transition-colors hover:bg-[var(--gd-accent-soft)] hover:text-slate-800"
                        >
                          <Copy className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onExportProjectJson(project)}
                          title="Unduh cadangan JSON"
                          aria-label={`Unduh cadangan JSON ${project.name}`}
                          className="rounded-lg p-2 text-slate-600 transition-colors hover:bg-[var(--gd-accent-soft)] hover:text-slate-800"
                        >
                          <Download className="h-4 w-4" aria-hidden="true" />
                        </button>
                        {project.kind === 'laundry' && (
                          <button
                            type="button"
                            onClick={() => setResetTarget(project)}
                            title="Pulihkan konfigurasi awal proyek demo"
                            aria-label={`Pulihkan konfigurasi awal ${project.name}`}
                            className="rounded-lg p-2 text-[var(--gd-warning)] transition-colors hover:bg-amber-50"
                          >
                            <RotateCcw className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(project)}
                          title="Hapus proyek"
                          aria-label={`Hapus ${project.name}`}
                          className="rounded-lg p-2 text-[var(--gd-failure)] transition-colors hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Create Project Modal */}
      <Modal
        open={createModalKind !== null}
        title={
          createModalKind === 'laundry'
            ? 'Coba Demo — Studi Kasus Laundry Hijau'
            : 'Buat Proyek Baru'
        }
        description={
          createModalKind === 'laundry'
            ? 'Memuat 20 kandidat simulasi beserta profil Investor dan CSR yang siap dievaluasi.'
            : 'Tentukan tujuan pendanaan dan sesuaikan kriteria penilaian berdasarkan kebutuhan Anda.'
        }
        onClose={() => setCreateModalKind(null)}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleConfirmCreate();
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <label htmlFor="new-project-name" className="block text-sm font-semibold text-slate-800">
              Nama Proyek
            </label>
            <input
              id="new-project-name"
              type="text"
              value={newProjectName}
              placeholder={
                createModalKind === 'laundry'
                  ? 'Studi Kasus Pendanaan Laundry Hijau'
                  : 'UMKM Jatinangor 2026'
              }
              onChange={(e) => {
                setNewProjectName(e.target.value);
                if (createError) setCreateError(null);
              }}
              className="min-h-[42px] w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
            />
            {createError && (
              <p role="alert" className="text-xs font-medium text-[var(--gd-failure)]">
                {createError}
              </p>
            )}
          </div>

          {createModalKind === 'custom' && (
            <fieldset className="space-y-2">
              <legend className="block text-sm font-semibold text-slate-800">
                Perspektif Pendanaan
              </legend>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(['investor', 'csr'] as const).map((key) => {
                  const meta = PERSPECTIVE_THEMES[key];
                  const selected = newProjectPerspective === key;
                  return (
                    <label
                      key={key}
                      className="flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 transition-colors focus-within:ring-2 focus-within:ring-offset-1"
                      style={
                        selected
                          ? {
                              borderColor: meta.primaryHex,
                              backgroundColor: meta.softHex,
                              boxShadow: `0 0 0 1px ${meta.borderHex}`,
                            }
                          : { borderColor: '#E2E8F0', backgroundColor: '#FFFFFF' }
                      }
                    >
                      <input
                        type="radio"
                        name="custom-perspective"
                        value={key}
                        checked={selected}
                        onChange={() => setNewProjectPerspective(key)}
                        className="mt-1 h-4 w-4"
                        style={{ accentColor: meta.primaryHex }}
                      />
                      <span className="space-y-0.5">
                        <span
                          className="block text-sm font-bold"
                          style={{ color: selected ? meta.deepHex : '#0F172A' }}
                        >
                          {meta.shortLabel}
                        </span>
                        <span className="block text-xs leading-snug text-slate-600">
                          {key === 'investor'
                            ? 'Evaluasi kelayakan finansial, potensi imbal hasil, dan kemampuan pengembalian pembiayaan.'
                            : 'Penentuan prioritas bantuan berdasarkan kebutuhan pendanaan dan dampak lingkungan.'}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setCreateModalKind(null)}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-xl px-5 py-2 text-sm font-semibold text-white transition-colors"
              style={{
                backgroundColor:
                  createModalKind === 'custom'
                    ? PERSPECTIVE_THEMES[newProjectPerspective].primaryHex
                    : 'var(--gd-accent)',
              }}
            >
              {createModalKind === 'laundry' ? 'Buka Proyek Demo' : 'Buat Proyek'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Rename Modal */}
      <Modal
        open={renameTarget !== null}
        title="Ubah Nama Proyek"
        onClose={() => setRenameTarget(null)}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (renameTarget && renameDraft.trim()) {
              onRenameProject(renameTarget.id, renameDraft.trim());
              setRenameTarget(null);
            }
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <label htmlFor="rename-project-input" className="block text-sm font-semibold text-slate-800">
              Nama Proyek Baru
            </label>
            <input
              id="rename-project-input"
              type="text"
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
            />
          </div>
          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setRenameTarget(null)}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={!renameDraft.trim()}
              className="min-h-[40px] rounded-xl bg-[var(--gd-accent)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--gd-accent-hover)] disabled:opacity-50"
            >
              Simpan Perubahan
            </button>
          </div>
        </form>
      </Modal>

      {/* Reset Confirmation Modal */}
      <Modal
        open={resetTarget !== null}
        title="Pulihkan Konfigurasi Awal Proyek Demo?"
        description="Seluruh perubahan pada kandidat, bobot kriteria, dan parameter akan dikembalikan ke data awal studi kasus demo."
        onClose={() => setResetTarget(null)}
      >
        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => setResetTarget(null)}
            className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => {
              if (resetTarget) {
                onResetResearchProject(resetTarget.id);
                setResetTarget(null);
              }
            }}
            className="min-h-[40px] rounded-xl bg-[var(--gd-warning)] px-4 py-2 text-sm font-semibold text-white hover:bg-amber-800"
          >
            Pulihkan Konfigurasi Awal
          </button>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={deleteTarget !== null}
        title="Hapus Proyek Secara Permanen?"
        description={`Proyek "${deleteTarget?.name ?? ''}" akan dihapus dari penyimpanan lokal browser ini dan tidak dapat dikembalikan kecuali Anda memiliki file cadangan JSON.`}
        onClose={() => setDeleteTarget(null)}
      >
        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => setDeleteTarget(null)}
            className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => {
              if (deleteTarget) {
                onDeleteProject(deleteTarget.id);
                setDeleteTarget(null);
              }
            }}
            className="min-h-[40px] rounded-xl bg-[var(--gd-failure)] px-4 py-2 text-sm font-semibold text-white hover:bg-red-800"
          >
            Hapus Proyek
          </button>
        </div>
      </Modal>

      {/* Import JSON Modal */}
      <Modal
        open={importModalOpen}
        title="Impor Proyek dari Cadangan JSON"
        description="Pilih file .json atau tempel isi cadangan proyek. Sistem akan memvalidasi format data sebelum menambahkannya ke dashboard."
        onClose={() => setImportModalOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="json-file-input" className="block text-sm font-semibold text-slate-800">
              Pilih Berkas Cadangan (.json)
            </label>
            <input
              id="json-file-input"
              type="file"
              accept=".json,application/json"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setImportJsonText(await file.text());
                  setImportIssues([]);
                }
              }}
              className="block w-full text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-[var(--gd-accent-soft)] file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-[var(--gd-accent-deep)]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="json-textarea-input" className="block text-sm font-semibold text-slate-800">
              Atau Tempel Data JSON Proyek
            </label>
            <textarea
              id="json-textarea-input"
              rows={7}
              value={importJsonText}
              onChange={(e) => {
                setImportJsonText(e.target.value);
                if (importIssues.length > 0) setImportIssues([]);
              }}
              placeholder='{"schemaVersion": 1, ...}'
              className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs text-slate-900"
            />
          </div>

          {importIssues.length > 0 && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-[var(--gd-failure)]">
              <p className="font-bold">Berkas JSON belum dapat diimpor:</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4">
                {importIssues.map((i, idx) => (
                  <li key={idx}>{i.message}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setImportModalOpen(false)}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={!importJsonText.trim()}
              onClick={handleConfirmImport}
              className="min-h-[40px] rounded-xl bg-[var(--gd-accent)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--gd-accent-hover)] disabled:opacity-50"
            >
              Validasi &amp; Impor
            </button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
