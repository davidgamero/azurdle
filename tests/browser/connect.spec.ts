import { test, expect } from '@playwright/test';
import { boards } from '../../src/connect';
import { byId, displayName } from '../../src/catalog';

test('New badge distinguishes existing guesses from an unopened practice round', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: "Let's do it" }).click();
  await page.evaluate(() => localStorage.setItem('azconnect:v1:practice:0', '[]'));
  await page.reload();
  await expect(page.locator('.new-game-badge')).toBeVisible();
  await page.evaluate(ids => localStorage.setItem('azconnect:v1:practice:0', JSON.stringify([{ ids }])), boards[0][0].serviceIds);
  await page.reload();
  await expect(page.getByRole('link', { name: 'AzConnect', exact: true })).toBeVisible();
  await expect(page.locator('.new-game-badge')).toHaveCount(0);
});

test('every practice board starts with four rows of four square service tiles', async ({ page, isMobile }) => {
  test.setTimeout(60000);
  if (isMobile) await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/?game=azconnect&board=1');
  await page.getByRole('button', { name: "Let's do it" }).click();
  for (const [index, board] of boards.entries()) {
    await page.getByLabel('Practice board').selectOption(String(index));
    const tiles = page.locator('.connect-tiles button');
    const withIcons = board.flatMap(group => group.serviceIds).filter(id => byId.get(id)!.playable);
    await expect(tiles.locator('img')).toHaveCount(withIcons.length);
    await expect(tiles.locator('.connect-monogram')).toHaveCount(16 - withIcons.length);
    const layout = await tiles.evaluateAll(nodes => nodes.map(n => {
      const { x, y, width, height } = n.getBoundingClientRect();
      return { x, y, square: Math.abs(width - height) < 1, overflow: n.scrollHeight > n.clientHeight + 1 || n.scrollWidth > n.clientWidth + 1, name: n.getAttribute('aria-label') };
    }));
    expect(new Set(layout.map(t => t.x)).size).toBe(4);
    expect(new Set(layout.map(t => t.y)).size).toBe(4);
    expect(layout.filter(t => !t.square || t.overflow)).toEqual([]);
  }
});

test('AzConnect tab, feedback, daily win, persistence, stats and practice boards', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-16T12:00:00Z') });
  await page.goto('/');
  await page.getByRole('button', { name: "Let's do it" }).click();
  await expect(page.getByText('New', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'AzConnect' }).click();
  await expect(page.locator('.chance-dots .available')).toHaveCount(5);
  const board = boards[0];
  const pick = async (ids: string[]) => {
    for (const id of ids) await page.getByRole('button', { name: displayName(byId.get(id)!), exact: true }).click();
    await page.getByRole('button', { name: 'Check 4/4' }).click();
  };
  for (const group of board) {
    await expect(page.getByText(group.label, { exact: true })).toHaveCount(0);
    await expect(page.getByLabel(group.label, { exact: true })).toHaveCount(0);
  }
  await pick([...board[3].serviceIds.slice(0, 3), board[1].serviceIds[0]]);
  await expect(page.getByRole('status').filter({ hasText: 'One away' })).toBeVisible();
  await expect(page.locator('.new-game-badge')).toHaveCount(0);
  await expect(page.locator('.chance-dots .available')).toHaveCount(4);
  await expect(page.getByText('One away')).toBeHidden();
  await expect(page.locator('.connection')).toHaveCount(0);
  await page.getByRole('button', { name: 'Clear' }).click();
  const gridWidth = await page.locator('.connect-tiles').evaluate(grid => grid.clientWidth);
  await pick(board[3].serviceIds);
  await expect(page.locator('.connection h2')).toHaveText(board[3].label);
  const solvedTiles = page.locator('.connection-services > [data-service]');
  await expect(solvedTiles).toHaveCount(4);
  expect(await solvedTiles.first().evaluate(node => node.getAnimations().length)).toBeGreaterThan(0);
  const firstColor = await page.locator('.connection').evaluate(bar => getComputedStyle(bar).backgroundColor);
  await page.reload();
  await expect(page.locator('.new-game-badge')).toHaveCount(0);
  await expect(page.getByRole('img', { name: 'Misses left: 4 of 5' })).toBeVisible();
  await page.getByText('Why they connect').click();
  await expect(page.locator('.connection')).toContainText(board[3].explanation);
  await expect(page.locator('.connect-tiles button')).toHaveCount(12);
  await expect(page.getByText(board[0].label, { exact: true })).toHaveCount(0);
  await pick(board[1].serviceIds);
  await pick(board[2].serviceIds);
  await expect(page.locator('.connection')).toHaveCount(4);
  await expect(solvedTiles.locator('img')).toHaveCount(16);
  await solvedTiles.evaluateAll(tiles => Promise.all(tiles.flatMap(tile => tile.getAnimations().map(animation => animation.finished))));
  const rows = await page.locator('.connection').evaluateAll(groups => groups.map(group => ({
    color: getComputedStyle(group).backgroundColor, width: group.clientWidth,
    entries: group.querySelectorAll('[data-service]').length, overflow: group.scrollWidth > group.clientWidth,
  })));
  expect(rows[0].color).toBe(firstColor);
  expect(new Set(rows.map(row => row.color)).size).toBe(4);
  for (const row of rows) {
    expect(row.width).toBe(gridWidth);
    expect(row.entries).toBe(4);
    expect(row.color).toMatch(/^rgb\(/);
    expect(row.overflow).toBe(false);
  }
  await expect(page.getByText('All themes connected!')).toBeVisible();
  const toggle = page.getByRole('button', { name: 'Open navigation' });
  if (await toggle.isVisible()) await toggle.click();
  await page.getByRole('menuitem', { name: 'View' }).click();
  await page.getByRole('menuitem', { name: 'Statistics' }).click();
  await expect(page.locator('.stats-grid strong').first()).toHaveText('1');
  await page.getByRole('button', { name: 'OK' }).click();
  await page.getByRole('button', { name: /Try practice/ }).click();
  await page.getByLabel('Practice board').selectOption('9');
  await expect(page).toHaveURL(/game=azconnect&board=10/);
  await expect(page.locator('.connect-tiles button')).toHaveCount(16);
  await page.getByRole('link', { name: 'AzIcon' }).click();
  await expect(page.locator('.icon-choice')).toHaveCount(16);
});
