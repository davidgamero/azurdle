import { expect, test } from '@playwright/test';
import { byId, shortName } from '../../src/catalog';
import { boards } from '../../src/weave';

test('weave works from the nested entry with keyboard controls', async ({ page }) => {
  await page.goto('/weave/');
  const header = page.getByRole('banner');
  const board = Number((await header.innerText()).split('Board ')[1]);
  const tiles = page.getByRole('group');
  await expect(tiles.getByRole('button')).toHaveCount(16);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  for (const group of boards[board - 1]) {
    for (const id of group.ids) {
      const tile = tiles.getByRole('button', { name: shortName(byId.get(id)!), exact: true });
      await tile.press('Space');
      await expect(tile).toHaveAttribute('aria-pressed', 'true');
    }
    await page.getByRole('button', { name: /Check thread/ }).press('Enter');
  }
  await expect(page.getByRole('status')).toContainText('You win');
  await page.getByRole('button', { name: 'Random board' }).click();
  await expect(header).not.toContainText(`Board ${board}`);
  await expect(tiles.getByRole('button')).toHaveCount(16);
});

test('Weave keeps practice separate while the daily board rolls over at midnight', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-16T23:59:30Z') });
  await page.goto('/');
  await page.getByRole('button', { name: "Let's do it" }).click();
  await page.getByRole('link', { name: 'Cloud Weave' }).click();
  const header = page.getByRole('banner');
  const before = await header.innerText();
  const first = page.locator('.weave-list button').first();
  await first.click();
  await page.getByRole('button', { name: 'Random board' }).click();
  await page.getByRole('button', { name: 'Back to daily' }).click();
  await expect(first).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Random board' }).click();
  await first.click();
  await page.clock.fastForward(35000);
  await expect(header).toContainText('Practice');
  await expect(first).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Back to daily' }).click();
  await expect(header).toContainText('Daily (UTC)');
  await expect(header).not.toHaveText(before);
  await expect(first).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('link', { name: 'AzConnect' }).click();
  await expect(page.locator('.connect-tiles button')).toHaveCount(16);
});
