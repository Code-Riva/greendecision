import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { parseCsv } from '../../src/lib/csv';
import { assertTheme, createProject, tab } from './helpers';

async function research(page: Page) {
  await createProject(page, 'research');
  await expect(page.getByText(/^A14\b/).first()).toBeVisible();
}
function consoleErrors(page: Page): string[] { const errors: string[] = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', e => { if (e.type() === 'error') errors.push(e.text()); }); return errors; }
async function store(page: Page) { return page.evaluate(() => JSON.parse(localStorage.getItem('greendecision.projects.v1') ?? '{}')); }

test('research workflow: both profiles, trace, persistence and exact exported results', async ({ page }) => {
  const errors = consoleErrors(page);
  await research(page);
  await page.screenshot({ path: 'test-results/research-desktop.png', fullPage: true });
  await assertTheme(page, 'investor');
  await tab(page, /Hasil Pemeringkatan/);
  await expect(page.getByText('0,977912', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'CSR', exact: true }).first().click();
  await assertTheme(page, 'csr'); expect((await store(page)).projects[0].revision).toBe(0);
  await expect(page.getByText('0,849879', { exact: true }).first()).toBeVisible();
  await tab(page, /Proses Evaluasi/);
  await expect(page.getByText('Melebihi batas bantuan', { exact: false }).first()).toBeVisible();
  await tab(page, /Simulasi Bobot/);
  await expect(page.getByText('Tanpa C6', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Tanpa C7', { exact: true }).first()).toBeVisible();
  await tab(page, /Unduh Laporan/);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Unduh.*Peringkat|Ekspor.*Peringkat|Download.*Peringkat/i }).click();
  const download = await downloadPromise;
  const parsed = parseCsv(readFileSync((await download.path())!, 'utf8'));
  expect(parsed.ok).toBe(true);
  if (!parsed.ok) throw new Error('CSV export failed');
  expect(parsed.value).toHaveLength(15); expect(parsed.value[0].ID).toBe('A02'); expect(Number(parsed.value[0].Score)).toBeCloseTo(.8498787682434105, 12);
  await page.reload();
  await expect(page.getByText(/^A14\b/).first()).toBeVisible();
  expect((await store(page)).projects[0].alternatives).toHaveLength(20);
  expect(errors).toEqual([]);
});

test('inconsistent AHP blocks ranking and export; restoring equal preferences recovers', async ({ page }) => {
  const errors = consoleErrors(page);
  await research(page); await tab(page, /Bobot Kriteria/);
  await page.getByRole('combobox', { name: 'Perbandingan C1 terhadap C2', exact: true }).selectOption('9');
  await page.getByRole('combobox', { name: 'Perbandingan C2 terhadap C3', exact: true }).selectOption('9');
  await page.getByRole('combobox', { name: 'Perbandingan C1 terhadap C3', exact: true }).selectOption(String(1 / 9));
  await expect(page.getByText('Tidak Konsisten (CR > 0,10)', { exact: true })).toBeVisible();
  const matrix = (await store(page)).projects[0].profiles[0].matrix;
  expect(matrix[1][0]).toBe(1 / 9); expect(matrix[2][1]).toBe(1 / 9);
  await tab(page, /Hasil Pemeringkatan/); await expect(page.getByText('Pemeringkatan Diblokir', { exact: true })).toBeVisible();
  await tab(page, /Unduh Laporan/); await expect(page.getByRole('button', { name: /Unduh.*Peringkat|Ekspor.*Peringkat|Download.*Peringkat/i })).toBeDisabled();
  await tab(page, /Bobot Kriteria/); await page.getByRole('button', { name: /Setara|Bobot Sama|Reset/i }).click();
  await expect(page.getByText('Konsisten (CR ≤ 0,10)', { exact: true })).toBeVisible();
  await tab(page, /Hasil Pemeringkatan/); await expect(page.getByText('A14', { exact: true }).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('custom project: editable benefit/cost data, reciprocal preferences and recalculation survive reload', async ({ page }) => {
  const errors = consoleErrors(page);
  await createProject(page, 'custom'); await tab(page, /^Kandidat/);
  for (const [id, benefit, cost] of [['A', '80', '2000000'], ['B', '100', '8000000'], ['C', '50', '1000000']]) {
    await page.getByRole('button', { name: 'Tambah Kandidat', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'ID Kandidat', exact: true }).fill(id); await dialog.getByRole('textbox', { name: 'Nama Kandidat', exact: true }).fill(`Kandidat ${id}`);
    await dialog.getByRole('spinbutton', { name: /K1/ }).fill(benefit); await dialog.getByRole('spinbutton', { name: /K2/ }).fill(cost);
    await dialog.getByRole('button', { name: 'Simpan Kandidat', exact: true }).click();
  }
  await tab(page, /Hasil Pemeringkatan/); await expect(page.getByText('0,800000', { exact: true }).first()).toBeVisible();
  await tab(page, /Bobot Kriteria/); await page.getByRole('combobox', { name: 'Perbandingan K1 terhadap K2', exact: true }).selectOption('9');
  await tab(page, /Hasil Pemeringkatan/); await expect(page.getByText('0,920000', { exact: true }).first()).toBeVisible();
  await tab(page, /^Kandidat/); await page.getByRole('button', { name: 'Edit B', exact: true }).click();
  await page.getByRole('dialog').getByRole('spinbutton', { name: /K1/ }).fill('0'); await page.getByRole('button', { name: 'Simpan Kandidat', exact: true }).click();
  await tab(page, /Hasil Pemeringkatan/); await expect(page.getByText('0,800000', { exact: true }).first()).toBeVisible();
  await page.reload(); const data = await store(page); expect(data.projects[0].alternatives.find((a: { id: string }) => a.id === 'B').values.K1).toBe(0);
  await expect(page.getByText(/^A \(0,8000\)$/)).toBeVisible(); expect(errors).toEqual([]);
});

for (const viewport of [{ width: 768, height: 1024 }, { width: 390, height: 844 }]) {
  test(`dashboard responsive, keyboard and persistence at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    const errors = consoleErrors(page);
    await page.setViewportSize(viewport); await page.goto('/');
    await page.keyboard.press('Tab'); await expect(page.locator(':focus')).toHaveText(/Lewati|konten/i);
    await page.getByRole('button', { name: 'Coba Demo', exact: true }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Buka Proyek Demo', exact: true }).click();
    await expect(page).toHaveURL(/\/projects\//); await expect(page.getByText(/^A14\b/).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `test-results/research-${viewport.width}.png`, fullPage: true });
    await page.reload(); await expect(page.getByText(/^A14\b/).first()).toBeVisible(); expect(errors).toEqual([]);
  });
}
