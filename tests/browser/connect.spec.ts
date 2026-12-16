import { test, expect } from '@playwright/test';
import { boards } from '../../src/connect';
import { byId, displayName } from '../../src/catalog';

test('AzConnect tab, feedback, daily win, persistence, stats and practice boards', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-16T12:00:00Z') });
  await page.goto('/');
  await page.getByRole('button', { name: "Let's do it" }).click();
  await page.getByRole('link', { name: 'AzConnect' }).click();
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
  await expect(page.getByText('One away')).toBeHidden();
  await expect(page.locator('.connection')).toHaveCount(0);
  await page.getByRole('button', { name: 'Clear' }).click();
  await pick(board[3].serviceIds);
  await expect(page.locator('.connection h2')).toContainText(board[3].label);
  await expect(page.locator('.connection-services span')).toHaveCount(4);
  expect(await page.locator('.connection-services span').first().evaluate(node => node.getAnimations().length)).toBeGreaterThan(0);
  await page.reload();
  await page.getByText('Why they connect').click();
  await expect(page.locator('.connection')).toContainText(board[3].explanation);
  await expect(page.locator('.connect-tiles button')).toHaveCount(12);
  await expect(page.getByText(board[0].label, { exact: true })).toHaveCount(0);
  await pick(board[1].serviceIds);
  await pick(board[2].serviceIds);
  await expect(page.locator('.connection')).toHaveCount(4);
  const colors = await page.locator('.connection').evaluateAll(rows => rows.map(row => getComputedStyle(row).backgroundColor));
  expect(new Set(colors).size).toBe(4);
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
  await page.getByRole('link', { name: 'Guess the Icon' }).click();
  await expect(page.locator('.icon-choice')).toHaveCount(16);
});
