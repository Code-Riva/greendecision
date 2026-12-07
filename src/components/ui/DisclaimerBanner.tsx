'use client';

import { useState } from 'react';
import { ChevronDown, ChevronUp, Info } from 'lucide-react';

interface DisclaimerBannerProps {
  context?: 'dashboard' | 'research' | 'custom';
}

export function DisclaimerBanner({ context = 'dashboard' }: DisclaimerBannerProps) {
  const [expanded, setExpanded] = useState(false);

  const summaryText =
    context === 'custom'
      ? 'Skor akhir merupakan indeks prioritas relatif pada skala 0–1 untuk mendukung pengambilan keputusan—bukan probabilitas keberhasilan atau jaminan pendanaan.'
      : 'Proyek demo menggunakan data simulasi untuk memperlihatkan penerapan metode AHP–SAW dalam menentukan prioritas pendanaan.';

  return (
    <aside
      aria-label="Informasi Data dan Metodologi"
      className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-700 shadow-2xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:items-center">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700 sm:mt-0" aria-hidden="true" />
          <p className="text-xs leading-relaxed text-slate-700 sm:text-[13px]">{summaryText}</p>
        </div>
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-sky-800 transition-colors hover:bg-sky-50"
        >
          Tentang Data dan Metodologi
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {expanded && (
        <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-600">
          {context !== 'custom' && (
            <p>
              <strong>Data Simulasi:</strong> Proyek demo menggunakan 20 kandidat UMKM laundry dengan data operasional dan finansial sintetis untuk keperluan demonstrasi.
            </p>
          )}
          <p>
            <strong>Metodologi:</strong> GreenDecision mengintegrasikan metode AHP untuk menentukan bobot kriteria dan SAW untuk mengevaluasi serta menentukan peringkat kandidat.
          </p>
          <p>
            <strong>Interpretasi Hasil:</strong> Skor akhir merupakan indeks prioritas relatif pada skala 0–1, bukan probabilitas keberhasilan atau jaminan pendanaan. Keputusan akhir tetap berada pada pengguna.
          </p>
          <p>
            <strong>Penyimpanan Data:</strong> Data proyek disimpan secara lokal pada browser dan tidak disinkronkan antarperangkat. Gunakan fitur ekspor JSON untuk menyimpan cadangan proyek.
          </p>
        </div>
      )}
    </aside>
  );
}
