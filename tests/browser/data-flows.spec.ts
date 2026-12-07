import { expect, test } from '@playwright/test';
import { createResearchProject } from '../../src/lib/presets';
import { projectJson } from '../../src/lib/export';
import { createProject, stored, tab } from './helpers';


test('CSV preview rejects invalid data atomically and imports quoted custom values', async ({ page }) => {
  await createProject(page, 'custom');
  await tab(page, /^Kandidat/); await page.getByRole('button', { name: 'Impor CSV', exact: true }).click();
  const before = await stored(page);
  await page.locator('#csv-raw-textarea').fill('ID,label,K1,K2\nA,Alpha,,100');
  await expect(page.getByRole('button', { name: 'Terapkan 1 Kandidat', exact: true })).toBeDisabled(); expect(await stored(page)).toBe(before);
  await page.locator('#csv-raw-textarea').fill('\uFEFFID,label,K1,K2\nA,"Nama, Laundry",80,2000000\nB,Beta,100,8000000\nC,Gamma,50,1000000');
  await expect(page.getByText('Siap diimpor tanpa kesalahan', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Terapkan 3 Kandidat', exact: true }).click();
  await expect(page.getByText('Nama, Laundry', { exact: true })).toBeVisible();
  await tab(page, /Hasil Pemeringkatan/); await expect(page.getByText('0,800000', { exact: true }).first()).toBeVisible();
});

test('criterion addition/removal resets AHP with stable criterion IDs', async ({ page }) => {
  await createProject(page, 'custom');
  await tab(page, /Bobot Kriteria/); await page.getByRole('combobox', { name: 'Perbandingan K1 terhadap K2', exact: true }).selectOption('3');
  await tab(page, /Kriteria Penilaian/); await page.getByRole('button', { name: /Tambah Kriteria/, exact: true }).click();
  await page.getByRole('button', { name: 'Simpan Konfigurasi Kriteria', exact: true }).click();
  const data = JSON.parse((await stored(page))!); const profile = data.projects[0].profiles[0];
  expect(profile.criterionIds).toEqual(['K1', 'K2', 'K3']); expect(profile.matrix).toEqual([[1, 1, 1], [1, 1, 1], [1, 1, 1]]);
  await tab(page, /Bobot Kriteria/); await expect(page.getByText(/kriteria.*(berubah|reset|diperbarui)|perbandingan.*(direset|diatur ulang)/i).first()).toBeVisible();
  await tab(page, /Kriteria Penilaian/); await page.getByRole('button', { name: 'Hapus K3', exact: true }).click();
  await page.getByRole('button', { name: 'Simpan Konfigurasi Kriteria', exact: true }).click();
  const restored = JSON.parse((await stored(page))!); expect(restored.projects[0].profiles[0].criterionIds).toEqual(['K1', 'K2']); expect(restored.projects[0].profiles[0].matrix).toEqual([[1, 1], [1, 1]]);
});

test('JSON import is atomic; zero debt renders safe exclusions, no-eligible sensitivity and printable report', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('/'); await page.getByRole('button', { name: 'Impor Proyek (JSON)', exact: true }).first().click();
  const before = await stored(page); await page.locator('textarea').fill('{"schemaVersion":2}');
  await page.getByRole('button', { name: 'Validasi & Impor', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Berkas JSON belum dapat diimpor:' })).toBeVisible(); expect(await stored(page)).toBe(before);
  const project = createResearchProject('Tanpa Kandidat Layak');
  project.alternatives = project.alternatives.slice(0, 1); project.alternatives[0].raw!.own = project.alternatives[0].raw!.invest!; project.alternatives[0].raw!.existing = 0; project.revision = 1;
  await page.locator('textarea').fill(projectJson(project)); await page.getByRole('button', { name: 'Validasi & Impor', exact: true }).click();
  await page.getByRole('link', { name: /Buka Proyek/, exact: true }).click();
  await tab(page, /Proses Evaluasi/); await expect(page.getByText(/Tidak membutuhkan pendanaan/).first()).toBeVisible();
  expect(await page.getByRole('main').innerText()).not.toMatch(/\bNaN\b|\bInfinity\b/);
  await tab(page, /Simulasi Bobot/); await expect(page.getByText(/Simulasi.*Tidak Tersedia|Analisis Sensitivitas Tidak Tersedia/, { exact: true })).toBeVisible();
  await tab(page, /Unduh Laporan/); await page.getByRole('button', { name: 'Pratinjau Laporan', exact: true }).click();
  const preview = page.frameLocator('iframe[title="Pratinjau Laporan GreenDecision"]');
  await expect(preview.getByRole('heading', { name: 'GreenDecision', exact: true })).toBeVisible();
  await expect(preview.getByText(/CR:/)).toBeVisible(); expect(errors).toEqual([]);
});

test('storage quota errors stay visible in workspace while JSON backup remains available', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException('quota exhausted', 'QuotaExceededError'); };
  });
  await createProject(page, 'research');
  await expect(page).toHaveURL(/\/projects\//);
  await expect(page.getByText(/Gagal menyimpan di browser/).first()).toBeVisible();
  await tab(page, /Unduh Laporan/);
  const download = page.waitForEvent('download'); await page.getByRole('button', { name: 'Ekspor JSON', exact: true }).click();
  expect((await download).suggestedFilename()).toMatch(/\.json$/);
});
