import { test, expect, type Page } from '@playwright/test';
import { byId, makePracticeCode, practiceFromCode, services } from '../../src/game';
import { boards as weaveBoards } from '../../src/weave';
import { iconRound } from '../../src/iconRound';

const code = makePracticeCode('azure-key-vault', 'cafebabe');

test('game tabs resume practice guesses, drafts, shuffled boards and selected tiles', async ({ page }) => {
  const tab = (name: string) => page.getByRole('navigation', { name: 'Games' }).getByRole('link', { name });
  await page.goto(`/?practice=${code}`);
  const input = page.getByRole('combobox');
  await input.fill('Functions');
  await input.press('Enter');
  await input.fill('key va');
  await tab('Cloud Weave').click();
  await openMenu(page, 'Game');
  await page.getByRole('menuitem', { name: 'New practice' }).click();
  const weaveLink = page.url();
  const [first, second, third] = weaveBoards[Number(new URL(weaveLink).searchParams.get('board')) - 1];
  const pick = async (ids: string[]) => {
    for (const id of ids) await page.locator(`button[data-service="${id}"]`).click();
    await page.getByRole('button', { name: /Check thread/ }).click();
  };
  await pick(first.ids);
  await pick([...second.ids.slice(0, 3), third.ids[0]]);
  await page.locator(`button[data-service="${third.ids[0]}"]`).click();
  const shuffle = page.getByRole('button', { name: 'Shuffle' });
  await shuffle.click();
  await expect(shuffle).toBeEnabled();
  const layout = () => page.locator('.weave-list button').evaluateAll(tiles => tiles.map(t => t.getAttribute('data-service')));
  const order = await layout();
  await tab('AzIcon').click();
  await openMenu(page, 'Game');
  await page.getByRole('menuitem', { name: 'New practice' }).click();
  const iconLink = page.url();
  const icons = iconRound('2026-11-20', new URL(iconLink).searchParams.get('round'));
  await page.locator('.icon-choice').nth(icons.choices.findIndex(s => s !== icons.answer)).click();
  await tab('Azurdle').click();
  await expect(page).toHaveURL(`/?practice=${code}`);
  await expect(page.locator('.hint-guess')).toContainText('Functions');
  await expect(input).toHaveValue('key va');
  await tab('Cloud Weave').click();
  await expect(page).toHaveURL(weaveLink);
  await page.reload();
  await expect(page.locator('.connection h2')).toHaveText(first.title);
  await expect(page.locator('.chance-dots .available')).toHaveCount(3);
  await expect(page.locator('.weave-list [aria-pressed=true]')).toHaveCount(3);
  expect(await layout()).toEqual(order);
  await tab('AzIcon').click();
  await expect(page).toHaveURL(iconLink);
  await expect(page.locator('.icon-history li')).toHaveCount(1);
  await openMenu(page, 'Game');
  await page.getByRole('menuitemradio', { name: 'Daily' }).click();
  await tab('Azurdle').click();
  await tab('AzIcon').click();
  await expect(page).toHaveURL('/?game=icons');
});
async function openMenu(page: Page, name: string) {
  await expect(page.getByRole('navigation', { name: 'Application menu' })).toBeVisible();
  const toggle = page.getByRole('button', { name: 'Open navigation' });
  if (await toggle.isVisible() && await toggle.getAttribute('aria-expanded') === 'false') await toggle.click();
  await page.getByRole('menuitem', { name, exact: true }).click();
}
test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-20T12:00:00Z') });
  await page.goto('/');
  await page.getByRole('button', { name: "Let's do it", exact: true }).click();
});

test('a practice link opens the same service for a fresh recipient and shares its code', async ({ page, context, browser }) => {
  await page.goto(`/?practice=${code}`);
  await expect(page.getByRole('heading', { name: 'Azure service practice' })).toBeVisible();
  await expect(page.getByLabel('Practice code', { exact: true })).toHaveText(code);
  await expect(page.getByRole('img', { name: 'Mystery Azure service icon' })).toHaveAttribute('src', /azure-key-vault\.svg$/);
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Copy link', exact: true }).click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(new URL(link).searchParams.get('practice')).toBe(code);
  expect(link).not.toContain('key-vault');

  const recipient = await browser.newContext({ viewport: page.viewportSize()! });
  try {
    const other = await recipient.newPage();
    await other.goto(link);
    await expect(other.getByRole('dialog')).toContainText('Guess this shared Azure service puzzle');
    await other.getByRole('button', { name: "Let's do it", exact: true }).click();
    await expect(other.getByRole('img', { name: 'Mystery Azure service icon' })).toHaveAttribute('src', /azure-key-vault\.svg$/);
    await expect(other.getByLabel('5 attempts remaining', { exact: true })).toBeVisible();
    await expect(other.locator('.hint-guess')).toHaveCount(0);
  } finally { await recipient.close(); }

  await page.reload();
  await expect(page.getByLabel('4 attempts remaining', { exact: true })).toBeVisible();
  await page.getByRole('combobox').fill('Azure Key Vault');
  await page.getByRole('combobox').press('Enter');
  await expect(page.locator('.hint-row.locked')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Description hint' }).locator('.hint-content')).toHaveText(byId.get('azure-key-vault')!.description);
  await page.getByRole('button', { name: 'Copy result', exact: true }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`Azurdle practice ${code} 2/5\n⬜🟩\n${link}`);
  expect(await page.evaluate(() => localStorage.getItem('azurdle:v2:records'))).toBeNull();
  await openMenu(page, 'View');
  await page.getByRole('menuitem', { name: 'Service directory', exact: true }).click();
  await expect(page.locator('.directory-list img')).toHaveCount(0);
  await expect(page.getByRole('dialog')).toContainText('Finish today’s daily puzzle to reveal service icons.');
});

test('new practice, daily switching, and browser history keep separate progress and URLs', async ({ page }) => {
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await openMenu(page, 'Game');
  await page.getByRole('menuitem', { name: 'New practice', exact: true }).click();
  const firstCode = new URL(page.url()).searchParams.get('practice')!;
  expect(practiceFromCode(firstCode)).not.toBeNull();
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await openMenu(page, 'Game');
  await page.getByRole('menuitem', { name: 'New practice', exact: true }).click();
  const secondCode = new URL(page.url()).searchParams.get('practice')!;
  expect(secondCode).not.toBe(firstCode);
  expect(practiceFromCode(secondCode)!.answerId).not.toBe(practiceFromCode(firstCode)!.answerId);
  await expect(page.getByLabel('5 attempts remaining', { exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel('Practice code', { exact: true })).toHaveText(firstCode);
  await expect(page.getByLabel('4 attempts remaining', { exact: true })).toBeVisible();
  await page.goForward();
  await expect(page.getByLabel('Practice code', { exact: true })).toHaveText(secondCode);
  await expect(page.getByLabel('5 attempts remaining', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Azurdle home' }).click();
  expect(new URL(page.url()).searchParams.has('practice')).toBe(false);
  await expect(page.getByLabel('4 attempts remaining', { exact: true })).toBeVisible();
  await openMenu(page, 'Game');
  await page.getByRole('menuitemradio', { name: 'Practice', exact: true }).click();
  await expect(page.getByLabel('Practice code', { exact: true })).toHaveText(secondCode);
  expect(new URL(page.url()).searchParams.get('practice')).toBe(secondCode);
});

test('different codes for the same answer do not share attempts', async ({ page }) => {
  const secondCode = makePracticeCode('azure-key-vault', '01234567');
  await page.goto(`/?practice=${code}`);
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await page.goto(`/?practice=${secondCode}`);
  await expect(page.getByLabel('5 attempts remaining', { exact: true })).toBeVisible();
  await page.goto(`/?practice=${code}`);
  await expect(page.getByLabel('4 attempts remaining', { exact: true })).toBeVisible();
});

test('invalid practice codes show a clear fallback without resetting the daily game', async ({ page }) => {
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await page.goto('/?practice=invalid-code');
  await expect(page.getByText('That practice code is not valid. Showing the daily puzzle.')).toBeVisible();
  await expect(page.getByText('Daily #1', { exact: true })).toBeVisible();
  await expect(page.getByLabel('4 attempts remaining', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Azurdle home' }).click();
  expect(new URL(page.url()).searchParams.has('practice')).toBe(false);
  await expect(page.locator('.practice-notice')).toHaveCount(0);
});

test('the original practice save migrates to a code without losing guesses', async ({ page }) => {
  const legacy = { answerId: 'azure-key-vault', attempts: [{ id: null }] };
  await page.evaluate((saved) => localStorage.setItem('azurdle:v2:practice', JSON.stringify(saved)), legacy);
  await page.reload();
  await openMenu(page, 'Game');
  await page.getByRole('menuitemradio', { name: 'Practice', exact: true }).click();
  const migratedCode = makePracticeCode('azure-key-vault', '00000000');
  await expect(page.getByLabel('Practice code', { exact: true })).toHaveText(migratedCode);
  await expect(page.getByLabel('4 attempts remaining', { exact: true })).toBeVisible();
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), `azurdle:v2:practice:${migratedCode}`)).toEqual(legacy);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('azurdle:v2:practice')!))).toEqual(legacy);
  await page.reload();
  await expect(page.getByLabel('4 attempts remaining', { exact: true })).toBeVisible();
});

test('copyable practice links and results remain available when clipboard access fails', async ({ page }) => {
  await page.goto(`/?practice=${code}`);
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('Denied'); } } }));
  await page.getByRole('button', { name: 'Copy link', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Practice puzzle link' })).toHaveValue(page.url());
  await page.getByRole('combobox').fill('Azure Key Vault');
  await page.getByRole('combobox').press('Enter');
  await page.getByRole('button', { name: 'Copy result', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Shareable result' })).toHaveValue(`Azurdle practice ${code} 1/5\n🟩\n${page.url()}`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('five incorrect practice guesses reveal and focus the answer, including after reload', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto(`/?practice=${code}`);
  const answer = byId.get('azure-key-vault')!;
  const guesses = services.filter((service) => service.id !== answer.id).slice(0, 5);
  for (const service of guesses) {
    await expect(page.getByRole('region', { name: 'Game result' })).toHaveCount(0);
    await page.getByRole('combobox').fill(service.name);
    await page.getByRole('combobox').press('Enter');
  }
  const result = page.getByRole('region', { name: 'Game result' });
  await expect(result).toContainText('The answer was');
  await expect(result.getByRole('heading', { name: answer.name, exact: true })).toBeInViewport();
  await expect(result.locator('.answer-description')).toHaveText(answer.description);
  await expect(result).toBeFocused();
  await expect(page.getByRole('region', { name: 'Description hint' }).locator('.hint-content')).toHaveText(answer.description);
  await expect(page.locator('.hint-row.locked')).toHaveCount(0);
  await expect(page.getByRole('combobox')).toHaveCount(0);
  await page.reload();
  await expect(result.getByRole('heading', { name: answer.name, exact: true })).toBeInViewport();
  await expect(result.locator('.answer-description')).toHaveText(answer.description);
});
