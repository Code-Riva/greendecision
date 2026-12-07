'use client';

import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Info,
  Lock,
  PencilLine,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import type { CalculationRow, Evaluation, Project } from '@/types';

export function ProjectKindBadge({ project }: { project: Project }) {
  if (project.kind === 'laundry') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
        <FlaskConical className="h-3.5 w-3.5 shrink-0 text-[var(--gd-accent)]" aria-hidden="true" />
        Proyek Demo
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
      <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-[var(--gd-accent)]" aria-hidden="true" />
      Proyek Kustom
    </span>
  );
}

export function PresetRevisionBadge({ project }: { project: Project }) {
  if (!project.presetVersion) {
    return null;
  }

  if (project.revision === 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-[var(--gd-success)]">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--gd-success)]" aria-hidden="true" />
        Konfigurasi Awal
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-[var(--gd-warning)]">
      <PencilLine className="h-3.5 w-3.5 shrink-0 text-[var(--gd-warning)]" aria-hidden="true" />
      Telah Disesuaikan
    </span>
  );
}

export function SyntheticBadge({ synthetic, kind }: { synthetic: boolean; kind?: Project['kind'] }) {
  if (!synthetic || kind === 'custom') return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-[var(--gd-inactive)]">
      <Info className="h-3.5 w-3.5 shrink-0 text-[var(--gd-inactive)]" aria-hidden="true" />
      Data Simulasi
    </span>
  );
}

export function RowStatusBadge({ status }: { status: CalculationRow['status'] }) {
  if (status === 'eligible') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-[var(--gd-success)]">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--gd-success)]" aria-hidden="true" />
        Memenuhi Syarat
      </span>
    );
  }
  if (status === 'ineligible') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-[var(--gd-warning)]">
        <XCircle className="h-3.5 w-3.5 shrink-0 text-[var(--gd-warning)]" aria-hidden="true" />
        Tidak Lolos Syarat
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-[var(--gd-failure)]">
      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--gd-failure)]" aria-hidden="true" />
      Data Belum Lengkap / Tidak Valid
    </span>
  );
}

export function EvaluationStatusBadge({ status }: { status: Evaluation['status'] }) {
  if (status === 'valid') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-slate-100 px-3 py-1 text-xs font-semibold text-[var(--gd-success)]">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--gd-success)]" aria-hidden="true" />
        Siap Ditinjau
      </span>
    );
  }
  if (status === 'empty') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-[var(--gd-warning)]">
        <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--gd-warning)]" aria-hidden="true" />
        Belum Ada Kandidat Layak
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-[var(--gd-failure)]">
      <Lock className="h-4 w-4 shrink-0 text-[var(--gd-failure)]" aria-hidden="true" />
      Perlu Perbaikan
    </span>
  );
}

export function ClippedBadge() {
  return (
    <span
      title="Nilai berada di luar batas referensi [Batas Bawah, Batas Atas] sehingga dibatasi ke rentang 0–1 saat normalisasi."
      className="ml-1.5 inline-flex items-center rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--gd-warning)]"
    >
      Dibatasi
    </span>
  );
}
