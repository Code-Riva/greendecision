import { expect, type Page } from '@playwright/test';

export async function createProject(page: Page, kind: 'research' | 'custom', name?: string) {
  await page.goto('/');
  await page.getByRole('button', { name: kind === 'research' ? 'Coba Demo' : 'Buat Proyek Baru', exact: true }).first().click();
  const dialog = page.getByRole('dialog');
  if (name || kind === 'custom') await dialog.getByRole('textbox', { name: 'Nama Proyek', exact: true }).fill(name ?? 'Proyek Kustom Regresi');
  await dialog.getByRole('button', { name: kind === 'research' ? 'Buka Proyek Demo' : 'Buat Proyek', exact: true }).click();
  await expect(page).toHaveURL(/\/projects\//);
}
export async function tab(page: Page, name: RegExp) {
  await page.getByRole('navigation', { name: 'Menu Ruang Kerja', exact: true }).getByRole('button', { name }).click();
}
export async function assertTheme(page: Page, theme: 'dashboard' | 'investor' | 'csr') {
  const root = page.locator('[data-theme]');
  await expect(root).toHaveAttribute('data-theme', theme);
  const accent = await root.evaluate(el => getComputedStyle(el).getPropertyValue('--gd-accent').trim());
  expect(accent).toMatch(/^#[0-9a-f]{6}$/i);
  expect(accent.toLowerCase()).toBe({ dashboard: '#047857', investor: '#244b80', csr: '#705080' }[theme]);
}
export async function stored(page: Page) { return page.evaluate(() => localStorage.getItem('greendecision.projects.v1')); }
