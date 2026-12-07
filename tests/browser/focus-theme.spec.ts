import { expect, test } from '@playwright/test';
import { assertTheme, createProject, stored, tab } from './helpers';
import { evaluateProject } from '../../src/lib/evaluate';

test('create modal retains focus through continuous and middle editing, traps Tab, restores trigger on Escape', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Buat Proyek Baru', exact: true }).first();
  await trigger.click(); const dialog = page.getByRole('dialog'); const input = dialog.getByRole('textbox', { name: 'Nama Proyek', exact: true });
  await expect(input).toBeFocused(); await input.fill(''); await input.pressSequentially('Modal Fokus Stabil', { delay: 15 });
  await expect(input).toHaveValue('Modal Fokus Stabil'); await expect(input).toBeFocused();
  await input.evaluate((el: HTMLInputElement) => el.setSelectionRange(6, 6)); await input.pressSequentially('XYZ', { delay: 15 });
  await expect(input).toHaveValue('Modal XYZFokus Stabil'); await input.press('Backspace'); await input.press('Delete');
  await expect(input).toHaveValue('Modal XYokus Stabil'); await expect(input).toBeFocused();
  await input.press('Shift+Tab'); await expect(dialog.getByRole('button', { name: 'Tutup dialog', exact: true })).toBeFocused();
  await page.keyboard.press('Shift+Tab'); await expect(dialog.getByRole('button', { name: 'Buat Proyek', exact: true })).toBeFocused();
  await page.keyboard.press('Tab'); await expect(dialog.getByRole('button', { name: 'Tutup dialog', exact: true })).toBeFocused();
  await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0); await expect(trigger).toBeFocused();
  await trigger.click(); await page.getByRole('dialog').getByRole('textbox', { name: 'Nama Proyek', exact: true }).fill('Fokus Demo');
  await page.getByRole('dialog').getByRole('button', { name: 'Buat Proyek', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Fokus Demo', exact: true })).toBeVisible(); expect(errors).toEqual([]);
});

for (const perspective of ['investor', 'csr'] as const) {
  test(`custom ${perspective}: initial perspective persists; visual switching preserves inputs, weights, rules, results and revision`, async ({ page }) => {
    const label = perspective === 'investor' ? 'Investor' : 'CSR';
    const other = perspective === 'investor' ? 'csr' : 'investor';
    await page.goto('/');
    await page.getByRole('button', { name: 'Buat Proyek Baru', exact: true }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Nama Proyek', exact: true }).fill(`Custom ${label}`);
    await dialog.getByRole('radio', { name: new RegExp(`^${label}\\b`) }).check();
    await dialog.getByRole('button', { name: 'Buat Proyek', exact: true }).click();
    await expect(page).toHaveURL(/\/projects\//); await assertTheme(page, perspective);
    await page.reload(); await assertTheme(page, perspective);
    await tab(page, /^Kandidat/); await page.getByRole('button', { name: 'Impor CSV', exact: true }).click();
    await page.getByRole('dialog').getByRole('textbox').fill('ID,label,K1,K2\nA,Alpha,80,2000000\nB,Beta,100,8000000\nC,Gamma,50,1000000');
    await page.getByRole('button', { name: 'Terapkan 3 Kandidat', exact: true }).click();
    await tab(page, /Kriteria Penilaian/);
    await page.getByRole('combobox', { name: 'Kriteria', exact: true }).selectOption('K1');
    await page.getByRole('combobox', { name: 'Kondisi', exact: true }).selectOption('gte');
    await page.getByRole('spinbutton', { name: 'Nilai Batas', exact: true }).fill('60');
    await page.getByRole('button', { name: 'Tambah Syarat', exact: true }).click();
    await tab(page, /Bobot Kriteria/);
    await page.getByRole('combobox', { name: 'Perbandingan K1 terhadap K2', exact: true }).selectOption('9');
    await tab(page, /Hasil Pemeringkatan/);
    const ranking = page.getByRole('table').filter({ has: page.getByRole('columnheader', { name: 'Peringkat', exact: true }) });
    await expect(ranking.getByRole('cell', { name: '0,920000', exact: true })).toBeVisible();
    const before = (await stored(page))!; const project = JSON.parse(before).projects[0];
    expect(project.kind).toBe('custom'); expect(project.profiles[0].kind).toBe('custom'); expect(project.profiles[0].label).toBe(label);
    expect(project.profiles[0].rules).toHaveLength(1); expect(project.profiles[0].matrix).toEqual([[1, 9], [1 / 9, 1]]);
    const result = evaluateProject(project, 'custom'); expect(result.ranking.map(r => r.id)).toEqual(['B', 'A']);
    const tableBefore = await ranking.innerText();
    await page.getByRole('button', { name: other === 'investor' ? 'Investor' : 'CSR', exact: true }).first().click();
    await assertTheme(page, other); expect(await stored(page)).toBe(before);
    expect(evaluateProject(JSON.parse((await stored(page))!).projects[0], 'custom')).toEqual(result);
    await expect(ranking).toHaveText(tableBefore, { useInnerText: true });
    // A later visual override is session UI state; reload restores the persisted initial choice.
    await page.reload(); await assertTheme(page, perspective); expect(await stored(page)).toBe(before);
    await tab(page, /Hasil Pemeringkatan/); await expect(ranking).toHaveText(tableBefore, { useInnerText: true });
  });
}

test('candidate, rename, CSV and JSON modals keep typing focus and restore it when dismissed', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await createProject(page, 'custom', 'Fokus Kandidat'); await tab(page, /^Kandidat/);
  const add = page.getByRole('button', { name: 'Tambah Kandidat', exact: true }); await add.click();
  let dialog = page.getByRole('dialog'); const id = dialog.getByRole('textbox', { name: 'ID Kandidat', exact: true });
  await id.fill(''); await id.pressSequentially('CANDIDATE01', { delay: 15 }); await expect(id).toHaveValue('CANDIDATE01'); await expect(id).toBeFocused();
  const name = dialog.getByRole('textbox', { name: 'Nama Kandidat', exact: true }); await name.fill(''); await name.pressSequentially('Nama Kandidat Lengkap', { delay: 15 }); await expect(name).toHaveValue('Nama Kandidat Lengkap'); await expect(name).toBeFocused();
  await page.keyboard.press('Escape'); await expect(add).toBeFocused();
  const csv = page.getByRole('button', { name: 'Impor CSV', exact: true }); await csv.click(); dialog = page.getByRole('dialog');
  const area = dialog.locator('textarea'); await area.pressSequentially('ID,label,K1,K2', { delay: 15 }); await expect(area).toHaveValue('ID,label,K1,K2'); await expect(area).toBeFocused();
  await page.keyboard.press('Escape'); await expect(csv).toBeFocused();
  await page.goto('/'); const rename = page.getByRole('button', { name: 'Ubah nama Fokus Kandidat', exact: true }); await rename.click();
  dialog = page.getByRole('dialog'); const renameInput = dialog.getByRole('textbox', { name: 'Nama Proyek Baru', exact: true }); await renameInput.fill(''); await renameInput.pressSequentially('Nama Baru Stabil', { delay: 15 }); await expect(renameInput).toHaveValue('Nama Baru Stabil'); await expect(renameInput).toBeFocused();
  await page.keyboard.press('Escape'); await expect(rename).toBeFocused();
  const json = page.getByRole('button', { name: 'Impor Proyek (JSON)', exact: true }).first(); await json.click(); const jsonInput = page.getByRole('dialog').locator('textarea');
  await jsonInput.pressSequentially('{"schemaVersion":1}', { delay: 15 }); await expect(jsonInput).toHaveValue('{"schemaVersion":1}'); await expect(jsonInput).toBeFocused();
  await page.keyboard.press('Escape'); await expect(json).toBeFocused(); expect(errors).toEqual([]);
});

test('criterion IDs can be typed and edited without replacing the input DOM node', async ({ page }) => {
  await createProject(page, 'custom'); await tab(page, /Kriteria Penilaian/);
  const input = page.getByRole('textbox', { name: 'Kode kriteria baris 1', exact: true }); const handle = await input.elementHandle();
  await input.fill(''); await input.pressSequentially('BENEFIT', { delay: 20 }); await expect(input).toHaveValue('BENEFIT'); await expect(input).toBeFocused();
  expect(await handle!.evaluate(el => el.isConnected && document.activeElement === el)).toBe(true);
  await input.press('Home'); await input.press('ArrowRight'); await input.pressSequentially('X'); await input.press('Backspace');
  await expect(input).toHaveValue('BENEFIT'); expect(await handle!.evaluate(el => el.isConnected && document.activeElement === el)).toBe(true);
  await page.getByRole('button', { name: 'Simpan Konfigurasi Kriteria', exact: true }).click();
  await tab(page, /Bobot Kriteria/); await expect(page.getByRole('combobox', { name: 'Perbandingan BENEFIT terhadap K2', exact: true })).toBeVisible();
});

test('Dashboard emerald, Investor sapphire and CSR plum preserve data and selected workspace tab', async ({ page }) => {
  await page.goto('/'); await expect(page.getByRole('heading', { name: 'Dashboard GreenDecision', exact: true })).toBeVisible(); await assertTheme(page, 'dashboard');
  await createProject(page, 'research'); const initial = await stored(page); await assertTheme(page, 'investor'); await tab(page, /Hasil Pemeringkatan/);
  await page.getByRole('button', { name: 'CSR', exact: true }).first().click(); await assertTheme(page, 'csr');
  await expect(page.getByRole('heading', { name: /Peringkat|Pemeringkatan/ }).first()).toBeVisible(); expect(await stored(page)).toBe(initial);
  await page.screenshot({ path: 'test-results/csr-results-desktop.png', fullPage: true });
  await page.getByRole('button', { name: 'Investor', exact: true }).first().click(); await assertTheme(page, 'investor'); expect(await stored(page)).toBe(initial);
  await page.screenshot({ path: 'test-results/investor-results-desktop.png', fullPage: true });
});
