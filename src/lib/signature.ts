import type { Project } from '@/types';

/** Deterministic canonical input snapshot; no clocks, hashing dependencies or browser APIs. */
export function canonicalJson(input: unknown): string {
  return JSON.stringify(input, (_key: string, value: unknown) => {
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
    return value;
  });
}
export function projectSignature(project: Project): string { return canonicalJson(project); }
