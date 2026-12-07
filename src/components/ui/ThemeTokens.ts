import type { Profile } from '@/types';

export type PerspectiveThemeKey = 'investor' | 'csr';

export interface PerspectiveThemeMeta {
  key: PerspectiveThemeKey;
  primaryHex: string;
  deepHex: string;
  borderHex: string;
  softHex: string;
  shortLabel: string;
  description: string;
}

export const DASHBOARD_THEME = {
  key: 'dashboard' as const,
  primaryHex: '#047857',
  deepHex: '#064E3B',
  borderHex: '#A7F3D0',
  softHex: '#ECFDF5',
};

export const SEMANTIC_COLORS = {
  success: '#334155',
  failure: '#B91C1C',
  warning: '#B45309',
  inactive: '#64748B',
} as const;

export const PERSPECTIVE_THEMES: Record<PerspectiveThemeKey, PerspectiveThemeMeta> = {
  investor: {
    key: 'investor',
    primaryHex: '#244B80',
    deepHex: '#19365E',
    borderHex: '#C2D2E8',
    softHex: '#EDF2F9',
    shortLabel: 'Investor',
    description:
      'Perspektif Investor — Pembiayaan yang mengharapkan pengembalian, berfokus pada kelayakan finansial, imbal hasil (ROI), dan kemampuan bayar utang (DSCR).',
  },
  csr: {
    key: 'csr',
    primaryHex: '#705080',
    deepHex: '#50385D',
    borderHex: '#D8C8E0',
    softHex: '#F5EFF8',
    shortLabel: 'CSR',
    description:
      'Perspektif CSR — Bantuan tanpa pengembalian, berfokus pada dampak lingkungan, kesiapan pelaksanaan, serta ketepatan alokasi dana bantuan.',
  },
};

export function resolvePerspectiveKey(
  profile: Profile | undefined,
  override?: PerspectiveThemeKey | null,
): PerspectiveThemeKey {
  if (profile?.kind === 'investor') return 'investor';
  if (profile?.kind === 'csr') return 'csr';
  if (override) return override;
  if (profile && /\binvestor\b/i.test(profile.label)) return 'investor';
  return 'csr';
}

export function getPerspectiveTheme(
  profile: Profile | undefined,
  override?: PerspectiveThemeKey | null,
): PerspectiveThemeMeta {
  return PERSPECTIVE_THEMES[resolvePerspectiveKey(profile, override)];
}
