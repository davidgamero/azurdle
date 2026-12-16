import { expect, test } from '@playwright/test';
import { byId, shortName } from '../../src/game';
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
