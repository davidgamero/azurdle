import { expect, test, type Page } from '@playwright/test';
import { byId, shortName } from '../../src/catalog';
import { boards, dailyIndex } from '../../src/weave';

async function choose(page: Page, menu: string, name: string) {
  const toggle = page.getByRole('button', { name: 'Open navigation' });
  if (await toggle.isVisible()) await toggle.click();
  await page.getByRole('menuitem', { name: menu, exact: true }).click();
  const radio = menu === 'Game' && name !== 'New practice';
  await page.getByRole(radio ? 'menuitemradio' : 'menuitem', { name, exact: true }).click();
}

test('shuffle moves every unsolved tile between fades and preserves selections', async ({ page }) => {
  await page.goto('/weave/');
  const grid = page.locator('.weave-list');
  const tiles = grid.getByRole('button');
  const order = () => tiles.evaluateAll(nodes => nodes.map(node => node.getAttribute('data-service')));
  await expect(tiles).toHaveCount(16);
  await tiles.first().click();
  const before = await order();
  await grid.evaluate(node => {
    node.addEventListener('animationend', () => {
      node.dataset.fades = (node.dataset.fades ?? '') + getComputedStyle(node).opacity;
    });
  });
  const shuffle = page.getByRole('button', { name: 'Shuffle' });
  await shuffle.click();
  await expect(grid).toHaveAttribute('data-fades', '01');
  await expect(shuffle).toBeEnabled();
  const after = await order();
  expect([...after].sort()).toEqual([...before].sort());
  expect(after.every((id, i) => id !== before[i])).toBe(true);
  await expect(grid.locator('[aria-pressed=true]')).toHaveAttribute('data-service', before[0]!);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await shuffle.click();
  await expect(grid).not.toHaveAttribute('data-fade', /.+/);
  expect(await order()).not.toEqual(after);
});

test('all six Cloud Weave boards show four columns, loaded icons and complete wordplay labels', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 700 });
  for (let i = 0; i < boards.length; i++) {
    await page.clock.setFixedTime(new Date((boards.length * 3500 + i) * 86400000));
    await page.goto('/weave/');
    const tiles = page.locator('.weave-list button');
    await expect(tiles).toHaveCount(16);
    const labels = boards[i].flatMap(g => g.ids.map(id => shortName(byId.get(id)!)));
    const layout = await tiles.evaluateAll(async nodes => Promise.all(nodes.map(async node => {
      const img = node.querySelector('img');
      if (img) await img.decode();
      const tile = node.getBoundingClientRect();
      return { x: tile.x, y: tile.y, label: node.lastElementChild!.textContent,
        fits: node.firstElementChild!.getBoundingClientRect().top >= tile.top && node.lastElementChild!.getBoundingClientRect().bottom <= tile.bottom };
    })));
    expect(layout.map(t => t.label).sort()).toEqual(labels.sort());
    expect(new Set(layout.map(t => t.x)).size).toBe(4);
    expect(new Set(layout.map(t => t.y)).size).toBe(4);
    expect(layout.filter(t => !t.fits)).toEqual([]);
  }
});

test('Cloud Weave is second and New clears only after the first checked thread', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: "Let's do it" }).click();
  const links = page.getByRole('navigation', { name: 'Games' }).getByRole('link');
  await expect(links).toHaveText(['Azurdle', /Cloud Weave.*New/, 'AzIcon']);
  await links.nth(1).click();
  await expect(links.nth(1)).toHaveAttribute('aria-current', 'page');
  await choose(page, 'Game', 'New practice');
  for (let i = 0; i < 4; i++) await page.locator('.weave-list button').nth(i).click();
  await expect(links.nth(1).locator('.new-game-badge')).toBeVisible();
  await page.getByRole('button', { name: /Check thread/ }).click();
  await expect(links).toHaveText(['Azurdle', 'Cloud Weave', 'AzIcon']);
  await links.last().click();
  await expect(links).toHaveText(['Azurdle', 'Cloud Weave', 'AzIcon']);
  await page.reload();
  await expect(links.nth(1)).toHaveText('Cloud Weave');
});

test('weave works from the nested entry with keyboard controls', async ({ page }) => {
  const now = Date.parse('2026-12-16T12:00:00Z');
  await page.clock.install({ time: new Date(now) });
  await page.goto('/weave/');
  await expect(page.locator('.menu-status')).toHaveText('Daily #1');
  const tiles = page.getByRole('group');
  await expect(tiles.getByRole('button')).toHaveCount(16);
  const side = await tiles.getByRole('button').first().evaluate(tile => tile.getBoundingClientRect().height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  for (const group of boards[dailyIndex(now)]) {
    for (const id of group.ids) {
      const tile = tiles.getByRole('button', { name: shortName(byId.get(id)!), exact: true });
      await tile.press('Space');
      await expect(tile).toHaveAttribute('aria-pressed', 'true');
    }
    await page.getByRole('button', { name: /Check thread/ }).press('Enter');
  }
  await expect(page.getByRole('status')).toContainText('You win');
  await expect(page.locator('.connection')).toHaveCount(4);
  const heights = await page.locator('.connection').evaluateAll(rows => rows.map(row => row.getBoundingClientRect().height));
  for (const height of heights) expect(Math.abs(height - side)).toBeLessThan(0.5);
  await expect(page.locator('.connection-services > [data-service]')).toHaveCount(16);
  await page.reload();
  await expect(page.getByRole('status')).toContainText('You win');
  await choose(page, 'View', 'Statistics');
  await expect(page.getByRole('dialog', { name: 'Cloud Weave statistics' })).toBeVisible();
  await expect(page.locator('.stats-grid strong')).toHaveText(['1', '100%', '1', '1']);
  await page.getByRole('button', { name: 'OK' }).click();
  await choose(page, 'Game', 'New practice');
  await expect(page.locator('.menu-status')).toHaveText('Practice');
  await expect(tiles.getByRole('button')).toHaveCount(16);
});

test('Weave keeps practice separate while the daily board rolls over at midnight', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-16T23:59:30Z') });
  await page.goto('/');
  await page.getByRole('button', { name: "Let's do it" }).click();
  await page.getByRole('link', { name: 'Cloud Weave' }).click();
  const header = page.locator('.menu-status');
  await expect(header).toHaveText('Daily #1');
  const first = page.locator('.weave-list button').first();
  await first.click();
  await choose(page, 'Game', 'New practice');
  const practiceLink = page.url();
  await choose(page, 'Game', 'Daily');
  await expect(first).toHaveAttribute('aria-pressed', 'true');
  await choose(page, 'Game', 'Practice');
  await expect(page).toHaveURL(practiceLink);
  await first.click();
  await page.reload();
  await page.clock.fastForward(35000);
  await expect(header).toContainText('Practice');
  await expect(first).toHaveAttribute('aria-pressed', 'true');
  await choose(page, 'Game', 'Daily');
  await expect(header).toHaveText('Daily #2');
  await expect(first).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('link', { name: 'AzIcon' }).click();
  await expect(page.locator('.icon-choice')).toHaveCount(16);
});

test('compact Weave menus expose the shared directory, instructions and credits', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.goto('/weave/');
  await choose(page, 'Help', 'How to play');
  await expect(page.getByRole('dialog')).toContainText('Find four hidden threads');
  await page.getByRole('button', { name: 'OK' }).click();
  await choose(page, 'Help', 'About Azurdle');
  await expect(page.getByRole('dialog')).toContainText('Scott Hanselman');
  await page.getByRole('button', { name: 'OK' }).click();
  await choose(page, 'View', 'Service directory');
  await page.getByLabel('Search directory').fill('AKS');
  await expect(page.locator('.directory-service').first()).toContainText('Kubernetes');
});
