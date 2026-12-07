import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { stored, tab } from './helpers';

test('the shipped six-candidate JSON imports through the app as modified synthetic data and shows both perspectives', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('/'); await page.getByRole('button', { name: 'Impor Proyek (JSON)', exact: true }).first().click();
  await page.getByLabel('Pilih Berkas Cadangan (.json)', { exact: true }).setInputFiles('Demo_GreenDecision.json');
  // HTML textareas normalize Windows CRLF to LF; compare the complete JSON text.
  await expect(page.getByRole('dialog').getByRole('textbox')).toHaveValue(readFileSync('Demo_GreenDecision.json', 'utf8').replace(/\r\n?/g, '\n'));
  await page.getByRole('button', { name: 'Validasi & Impor', exact: true }).click();
  await expect(page.getByText('Seleksi Pendanaan UMKM Laundry Bandung', { exact: true })).toBeVisible();
  await expect(page.getByText('Telah Disesuaikan', { exact: true })).toBeVisible();
  await expect(page.getByText('Data Simulasi', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Buka Proyek', exact: true }).click(); await tab(page, /Hasil Pemeringkatan/);
  await expect(page.getByText('0,970514', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'CSR', exact: true }).first().click();
  await expect(page.getByText('0,873685', { exact: true }).first()).toBeVisible();
  const p = JSON.parse((await stored(page))!).projects[0]; expect(p.alternatives).toHaveLength(6); expect(p.synthetic).toBe(true); expect(p.revision).toBe(1);
  await page.reload(); await expect(page.getByRole('heading', { name: p.name, exact: true })).toBeVisible(); expect(errors).toEqual([]);
});
