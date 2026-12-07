/** Helper pemformatan tampilan (khusus UI; tidak membulatkan perhitungan internal). */

const IDR_FORMATTER = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const NUMBER_FORMATTER_CACHE = new Map<number, Intl.NumberFormat>();

function getDecimalFormatter(decimals: number): Intl.NumberFormat {
  let fmt = NUMBER_FORMATTER_CACHE.get(decimals);
  if (!fmt) {
    fmt = new Intl.NumberFormat('id-ID', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    NUMBER_FORMATTER_CACHE.set(decimals, fmt);
  }
  return fmt;
}

export function formatIdr(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return IDR_FORMATTER.format(value);
}

export function formatDecimalId(
  value: number | null | undefined,
  decimals = 4,
  fullPrecision = false,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  if (fullPrecision) {
    return String(value).replace('.', ',');
  }
  return getDecimalFormatter(decimals).format(value);
}

export function formatPercentId(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return `${getDecimalFormatter(decimals).format(value)}%`;
}

export function formatDateTimeId(isoString: string): string {
  const ts = Date.parse(isoString);
  if (!Number.isFinite(ts)) {
    return isoString;
  }
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(ts));
}

export function formatCriterionValue(
  value: number | null | undefined,
  unit: string,
  fullPrecision = false,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'Tidak terdefinisi';
  }
  if (fullPrecision) {
    return `${String(value).replace('.', ',')} ${unit === 'IDR' ? 'IDR' : unit}`.trim();
  }
  const normalizedUnit = unit.trim().toLowerCase();
  if (normalizedUnit === 'idr' || normalizedUnit === 'rp') {
    return formatIdr(value);
  }
  if (normalizedUnit === '%') {
    return formatPercentId(value, 2);
  }
  if (normalizedUnit === 'score' || normalizedUnit === 'skor') {
    return formatDecimalId(value, 0);
  }
  return formatDecimalId(value, 3);
}

/** Label skala Saaty 1/9..9 untuk dropdown & tooltip matriks berpasangan AHP. */
export function formatSaatyFraction(value: number): string {
  if (Math.abs(value - 1) <= 1e-9) return '1';
  if (value > 1) {
    return String(Math.round(value));
  }
  const inv = Math.round(1 / value);
  return `1/${inv}`;
}

export function saatyIntensityText(value: number): string {
  if (Math.abs(value - 1) <= 1e-9) return '1 — Sama penting';
  const rounded = value >= 1 ? Math.round(value) : Math.round(1 / value);
  const descriptions: Record<number, string> = {
    2: 'Sedikit lebih penting (antara 1 & 3)',
    3: 'Cukup lebih penting',
    4: 'Antara cukup dan sangat penting',
    5: 'Lebih penting',
    6: 'Antara lebih dan jauh lebih penting',
    7: 'Sangat lebih penting',
    8: 'Antara sangat dan mutlak lebih penting',
    9: 'Mutlak lebih penting',
  };
  const label = descriptions[rounded] ?? `Skala ${rounded}`;
  return value >= 1 ? `${rounded} — ${label}` : `1/${rounded} — Kebalikan (${label})`;
}
