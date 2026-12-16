import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { guessFeedback, iconKey, playable } from '../../src/catalog';
import { iconRound } from '../../src/iconRound';

const date = '2026-11-20';

test('icon identities correspond to actual SVG contents across the playable catalog', () => {
  const keys = new Map<string, string>();
  const contents = new Map<string, string>();
  for (const item of playable) {
    const svg = readFileSync(`public/${item.icon}`, 'utf8');
    const key = iconKey(item);
    if (keys.has(svg)) expect(keys.get(svg)).toBe(key);
    if (contents.has(key)) expect(contents.get(key)).toBe(svg);
    keys.set(svg, key);
    contents.set(key, svg);
  }
});

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date(`${date}T12:00:00Z`) });
  await page.addInitScript(() => {
    localStorage.setItem('azurdle:v2:welcomeSeen', 'true');
    Object.defineProperty(navigator, 'share', { value: undefined });
    Object.defineProperty(navigator, 'clipboard', { value: undefined });
  });
});

test('daily grid reveals guesses, persists feedback and shares without names', async ({ page }) => {
  await page.goto('/?game=icons');
  const { answer, choices } = iconRound(date, null);
  const grid = page.getByRole('group', { name: 'Icon choices' });
  const buttons = grid.getByRole('button');
  await expect(buttons).toHaveCount(16);
  await expect(page.locator('.icon-prompt')).toContainText(answer.name);
  expect(new Set(choices.map(iconKey)).size).toBe(16);
  const index = (state: string) => choices.findIndex(item => guessFeedback(answer.id, item.id).state === state);
  const close = index('close'), wrong = index('wrong');
  await buttons.nth(close).press('Enter');
  await expect(page.locator('.icon-history .close')).toContainText(choices[close].name);
  await page.reload();
  await expect(buttons.nth(close)).toBeDisabled();
  await buttons.nth(wrong).click();
  await expect(page.locator('.icon-history .wrong')).toContainText(choices[wrong].name);
  await buttons.nth(index('correct')).click();
  await expect(page.locator('.icon-history .correct')).toContainText(answer.name);
  await page.getByRole('button', { name: 'Share result' }).click();
  const value = await page.getByLabel('Shareable result').inputValue();
  expect(value).toContain('#1 3/5\n🟨🟥🟩\n');
  expect(value).not.toContain(answer.name);
  expect(value).toMatch(/\?game=icons$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test('practice link reproduces the grid and five misses end only that round', async ({ page }) => {
  const code = 'i1-1234abcd';
  await page.goto(`/?game=icons&round=${code}`);
  const { answer, choices } = iconRound(date, code);
  const icons = page.locator('.icon-choice img');
  const sources = () => icons.evaluateAll(images => images.map(image => image.getAttribute('src')));
  await expect(icons).toHaveCount(16);
  const original = await sources();
  await page.getByRole('button', { name: 'Copy link' }).click();
  const link = await page.getByLabel('Practice puzzle link').inputValue();
  expect(link).toBe(page.url());
  const misses = choices.map((_, i) => i).filter(i => choices[i].id !== answer.id).slice(0, 5);
  for (const i of misses) await page.locator('.icon-choice').nth(i).click();
  await expect(page.getByText('Out of guesses')).toBeVisible();
  await expect(page.locator('.icon-choice:disabled')).toHaveCount(16);
  await expect(page.locator('.icon-choice.correct')).toHaveAccessibleName(/Correct icon/);
  await page.getByRole('button', { name: 'Copy result' }).click();
  const result = await page.getByLabel('Shareable result').inputValue();
  expect(result).toContain('X/5');
  expect(result).toContain(link);
  expect(result).not.toContain(answer.name);
  await page.getByRole('button', { name: 'Play again' }).click();
  await expect(page.getByRole('img', { name: 'Guesses left: 5 of 5' })).toBeVisible();
  await page.goto(link);
  await expect(page.getByText('Out of guesses')).toBeVisible();
  expect(await sources()).toEqual(original);
});
