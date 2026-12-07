import { expect, test } from '@playwright/test';
import { createResearchProject } from '../../src/lib/presets';
import { projectJson } from '../../src/lib/export';
import { createProject, stored, tab } from './helpers';

test('QA-01 modified research JSON cannot claim an original non-synthetic baseline', async ({ page }) => {
  const p = createResearchProject('Provenance Regression'); p.alternatives[0].raw!.kg = 4800; p.synthetic = false;
  await page.goto('/'); await page.getByRole('button', { name: 'Impor Proyek (JSON)', exact: true }).first().click();
  await page.getByRole('dialog').locator('textarea').fill(projectJson(p)); await page.getByRole('button', { name: 'Validasi & Impor', exact: true }).click();
  await expect(page.getByText('Telah Disesuaikan', { exact: true })).toBeVisible(); await expect(page.getByText('Data Simulasi', { exact: true })).toBeVisible();
  const data = JSON.parse((await stored(page))!); expect(data.projects[0].revision).toBe(1); expect(data.projects[0].synthetic).toBe(true);
  await page.getByRole('link', { name: 'Buka Proyek', exact: true }).click(); await tab(page, /Unduh Laporan/);
  await page.getByRole('button', { name: 'Pratinjau Laporan', exact: true }).click();
  const report = page.frameLocator('iframe[title="Pratinjau Laporan GreenDecision"]'); await expect(report.getByText(/DIMODIFIKASI.*Data SINTETIS/)).toBeVisible();
});

test('QA-03 incomplete research backup imports, persists and displays an unranked invalid candidate', async ({ page }) => {
  const p = createResearchProject('Draft Regression'); p.alternatives[0].raw!.kg = null;
  await page.goto('/'); await page.getByRole('button', { name: 'Impor Proyek (JSON)', exact: true }).first().click();
  await page.getByRole('dialog').locator('textarea').fill(projectJson(p)); await page.getByRole('button', { name: 'Validasi & Impor', exact: true }).click();
  await page.getByRole('link', { name: 'Buka Proyek', exact: true }).click(); await expect(page).toHaveURL(/\/projects\//);
  await page.reload(); await expect(page.getByRole('heading', { name: 'Draft Regression', exact: true })).toBeVisible(); await tab(page, /Proses Evaluasi/);
  await expect(page.getByText(/kg wajib diisi dengan angka berhingga/).first()).toBeVisible();
  const data = JSON.parse((await stored(page))!); expect(data.projects[0].alternatives[0].raw.kg).toBeNull();
  await tab(page, /Hasil Pemeringkatan/);
  const ranking = page.getByRole('table').filter({ has: page.getByRole('columnheader', { name: 'Peringkat', exact: true }) });
  await expect(ranking.getByRole('row').filter({ has: page.getByRole('cell', { name: 'A14', exact: true }) })).toBeVisible();
  await expect(ranking.getByRole('cell', { name: 'A01', exact: true })).toHaveCount(0);
  await expect(page.getByRole('row').filter({ has: page.getByRole('cell', { name: 'A01', exact: true }) })).toContainText('kg wajib diisi');
});

test('QA-05 overlong CSV text is rejected visibly before apply with no data changes or JavaScript errors', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await createProject(page, 'custom'); const before = await stored(page); await tab(page, /^Kandidat/);
  await page.getByRole('button', { name: 'Impor CSV', exact: true }).click();
  await page.getByRole('dialog').locator('textarea').fill('ID,label,K1,K2\nA,' + 'x'.repeat(20001) + ',50,100');
  await expect(page.getByText(/Teks maksimum 20000 karakter/)).toBeVisible(); await expect(page.getByRole('button', { name: 'Terapkan 1 Kandidat', exact: true })).toBeDisabled();
  expect(await stored(page)).toBe(before); expect(errors).toEqual([]);
});
