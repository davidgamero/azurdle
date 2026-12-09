import { test, expect, type Page } from '@playwright/test';
import { dailyAnswer, makePracticeCode } from '../../src/game';

const date = '2026-11-20';
async function finishDaily(page: Page) {
  await page.getByRole('combobox').fill(dailyAnswer(date).name);
  await page.getByRole('combobox').press('Enter');
  await expect(page.getByRole('region', { name: 'Game result' })).toBeVisible();
}
test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date(`${date}T12:00:00Z`) });
  await page.goto('/');
  await page.getByRole('button', { name: "Let's do it", exact: true }).click();
});

test('Share result invokes native sharing from the click gesture with the daily number and one tile row', async ({ page }) => {
  await finishDaily(page);
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(navigator, 'share', { configurable: true, value: (data: ShareData) => {
      document.body.dataset.shared = JSON.stringify(data);
      document.body.dataset.userActivation = String(navigator.userActivation.isActive);
      return new Promise<void>((resolve) => { (window as Window & { completeShare?: () => void }).completeShare = resolve; });
    } });
  });
  await page.getByRole('button', { name: 'Share result', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Sharing…', exact: true })).toBeDisabled();
  expect(await page.evaluate(() => JSON.parse(document.body.dataset.shared!))).toEqual({ title: 'Azurdle #1', text: 'Azurdle #1 1/5\n🟩', url: new URL('./', page.url()).href });
  expect(await page.evaluate(() => document.body.dataset.userActivation)).toBe('true');
  await page.evaluate(() => (window as Window & { completeShare?: () => void }).completeShare!());
  await expect(page.getByText('Shared!', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Share result', exact: true })).toBeEnabled();
});

test('native practice shares retain the practice code and playable query URL', async ({ page }) => {
  const code = makePracticeCode('azure-key-vault', '1234abcd');
  await page.goto(`/?practice=${code}`);
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await page.getByRole('combobox').fill('Azure Key Vault');
  await page.getByRole('combobox').press('Enter');
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(navigator, 'share', { configurable: true, value: async (data: ShareData) => { document.body.dataset.shared = JSON.stringify(data); } });
  });
  await page.getByRole('button', { name: 'Share result', exact: true }).click();
  expect(await page.evaluate(() => JSON.parse(document.body.dataset.shared!))).toEqual({ title: `Azurdle practice ${code}`, text: `Azurdle practice ${code} 2/5\n⬜🟩`, url: page.url() });
});

test('canceling the native sheet does not copy or show an error', async ({ page }) => {
  await finishDaily(page);
  await page.evaluate(() => {
    document.body.dataset.copies = '0';
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(navigator, 'share', { configurable: true, value: async () => { throw new DOMException('Canceled', 'AbortError'); } });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { document.body.dataset.copies = '1'; } } });
  });
  await page.getByRole('button', { name: 'Share result', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Share result', exact: true })).toBeEnabled();
  expect(await page.evaluate(() => document.body.dataset.copies)).toBe('0');
  await expect(page.locator('.share-status')).toHaveText('');
  await expect(page.getByRole('textbox', { name: 'Shareable result' })).toHaveCount(0);
});

for (const kind of ['missing API', 'unsupported payload', 'native failure']) {
  test(`sharing falls back to copying for ${kind}`, async ({ page, context }) => {
    await finishDaily(page);
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.evaluate((failure) => {
      document.body.dataset.nativeCalls = '0';
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => failure !== 'unsupported payload' });
      Object.defineProperty(navigator, 'share', { configurable: true, value: failure === 'missing API' ? undefined : async () => {
        document.body.dataset.nativeCalls = '1';
        throw new DOMException('Unavailable', 'NotAllowedError');
      } });
    }, kind);
    await page.getByRole('button', { name: 'Share result', exact: true }).click();
    await expect(page.locator('.share-status')).toContainText('copied instead');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`Azurdle #1 1/5\n🟩\n${new URL('./', page.url()).href}`);
    expect(await page.evaluate(() => document.body.dataset.nativeCalls)).toBe(kind === 'native failure' ? '1' : '0');
  });
}

test('sharing still exposes selectable text when both native share and clipboard are unavailable', async ({ page }) => {
  await finishDaily(page);
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('Denied'); } } });
  });
  await page.getByRole('button', { name: 'Share result', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Shareable result' })).toHaveValue(`Azurdle #1 1/5\n🟩\n${new URL('./', page.url()).href}`);
});
