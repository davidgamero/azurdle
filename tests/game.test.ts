import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { byId, clueNames, clueText, dailyAnswer, EPOCH, DAY, getStats, guessFeedback, isFinished, isWon, makeAttempt, readGame, readRecords, resultTiles, searchServices, services, shareText, utcDate } from '../src/game';
import pool from '../src/data/daily-pool.json' with { type: 'json' };

test('daily schedule is UTC-based, deterministic, and does not repeat within a cycle', () => {
  const ids = Array.from({ length: pool.length }, (_, i) => dailyAnswer(utcDate(new Date(EPOCH + i * DAY))).id);
  assert.equal(new Set(ids).size, pool.length);
  assert.equal(dailyAnswer('2026-11-20').id, dailyAnswer(utcDate(new Date('2026-11-19T20:00:00-04:00'))).id);
  assert.notEqual(dailyAnswer('2026-11-20').id, dailyAnswer('2026-11-21').id);
  assert.ok(dailyAnswer('2026-11-01'));
});

test('catalog is complete, unique, and all referenced icons and daily services exist', () => {
  assert.ok(services.length >= 200);
  assert.equal(new Set(services.map((service) => service.id)).size, services.length);
  for (const service of services) {
    assert.ok(service.description.length > 10);
    assert.ok(service.categories.length);
    assert.ok(existsSync(`public/${service.icon}`), service.icon);
    assert.ok(service.url.startsWith('https://'));
    if (service.playable) assert.ok(service.iconSource);
  }
  for (const id of pool) assert.ok(byId.get(id)?.playable, id);
});

test('wrong guesses and skips consume attempts; duplicates and postgame attempts do not', () => {
  const answer = dailyAnswer('2026-11-20');
  const wrong = services.find((s) => s.id !== answer.id)!;
  let game = { answerId: answer.id, attempts: [] as { id: string | null }[] };
  game = makeAttempt(game, wrong.id);
  assert.equal(makeAttempt(game, wrong.id), game);
  assert.equal(makeAttempt(game, 'nonexistent-service'), game);
  for (let i = 0; i < 4; i++) game = makeAttempt(game, null);
  assert.equal(game.attempts.length, 5);
  assert.equal(isFinished(game), true);
  assert.equal(isWon(game), false);
  assert.equal(makeAttempt(game, answer.id), game);
});

test('correct guesses end the game immediately and saves are validated', () => {
  const answer = dailyAnswer('2026-11-20');
  const fresh = { answerId: answer.id, attempts: [] };
  const won = makeAttempt(fresh, answer.id);
  assert.equal(isWon(won), true);
  assert.equal(makeAttempt(won, null), won);
  assert.deepEqual(readGame(JSON.stringify(won), answer.id), won);
  assert.deepEqual(readGame('{bad json', answer.id), fresh);
  assert.deepEqual(readGame(JSON.stringify({ ...won, answerId: 'stale' }), answer.id), fresh);
  assert.deepEqual(readGame(JSON.stringify({ ...fresh, attempts: [{ id: 'invalid' }] }), answer.id), fresh);
  assert.deepEqual(readGame(JSON.stringify({ ...won, attempts: [...won.attempts, { id: null }] }), answer.id), fresh);
});

test('autocomplete supports abbreviations, aliases, flexible word order, and exclusions', () => {
  assert.equal(searchServices('AKS')[0].name, 'Azure Kubernetes Service (AKS)');
  assert.equal(searchServices('APIM')[0].name, 'API Management');
  assert.ok(searchServices('Form Recognizer').some((s) => s.name === 'Azure Document Intelligence in Foundry Tools'));
  assert.equal(searchServices('vault azure key')[0].name, 'Azure Key Vault');
  assert.equal(searchServices('Azure Batch')[0].name, 'Batch');
  const id = searchServices('AKS')[0].id;
  assert.ok(searchServices('AKS', [id]).every((s) => s.id !== id));
  assert.equal(searchServices('zzzz-unreal-service').length, 0);
  assert.equal(searchServices('funtcions')[0].name, 'Azure Functions');
  assert.equal(searchServices('key vualt')[0].name, 'Azure Key Vault');
  assert.equal(searchServices('contaner reg')[0].name, 'Azure Container Registry');
  assert.equal(searchServices('kubernets')[0].name, 'Azure Kubernetes Service (AKS)');
  assert.ok(searchServices('funtcions', ['azure-functions']).every((s) => s.id !== 'azure-functions'));
});

test('close guesses share official categories but still use an attempt without winning', () => {
  const answerId = 'azure-container-apps';
  const closeId = 'azure-functions';
  assert.deepEqual(guessFeedback(answerId, closeId), { state: 'close', sharedCategories: ['Compute', 'Containers'] });
  assert.equal(guessFeedback(answerId, answerId).state, 'correct');
  assert.equal(guessFeedback(answerId, 'azure-key-vault').state, 'wrong');
  assert.equal(guessFeedback(answerId, null).state, 'skipped');
  let game = makeAttempt({ answerId, attempts: [] }, closeId);
  assert.equal(isWon(game), false);
  assert.equal(game.attempts.length, 1);
  game = makeAttempt(game, answerId);
  assert.equal(shareText(game, 'https://example.com'), 'I beat Azurdle in 2 guesses!\n🟨\n🟩\nhttps://example.com');
});

test('clues end with one first letter after the description and share text is spoiler-free', () => {
  const answer = byId.get('azure-key-vault')!;
  assert.deepEqual(clueNames, ['Icon', 'Category', 'Preview', 'Description', 'First letter']);
  assert.equal(clueText(answer, 4), 'K');
  assert.equal(clueText(searchServices('AKS')[0], 4), 'K');
  assert.equal(clueText({ ...answer, name: 'Microsoft Defender for Cloud' }, 4), 'D');
  assert.equal(clueText({ ...answer, name: '.NET' }, 4), 'N');
  for (const service of services) assert.match(clueText(service, 4), /^[A-Z]$/);
  assert.ok(clueText(answer, 3).length > 0);
  assert.ok(clueText(answer, 2).endsWith(' …'));
  const text = shareText({ answerId: answer.id, attempts: [{ id: null }, { id: answer.id }] }, 'https://example.com/azurdle/');
  assert.equal(text, 'I beat Azurdle in 2 guesses!\n⬜\n🟩\nhttps://example.com/azurdle/');
  assert.equal(shareText({ answerId: answer.id, attempts: [{ id: answer.id }] }, 'https://example.com'), 'I beat Azurdle in 1 guess!\n🟩\nhttps://example.com');
  assert.ok(!text.includes(answer.name));
  const mixed = { answerId: answer.id, attempts: [{ id: 'batch' }, { id: null }, { id: answer.id }] };
  assert.deepEqual(resultTiles(mixed).map((tile) => tile.state), ['wrong', 'skipped', 'correct', 'unused', 'unused']);
  const loss = { answerId: answer.id, attempts: Array.from({ length: 5 }, () => ({ id: null })) };
  assert.equal(shareText(loss, 'https://example.com'), "I couldn't beat Azurdle in 5 guesses!\n⬜\n⬜\n⬜\n⬜\n⬜\nhttps://example.com");
});

test('text clues hide answer words without exposing case, acronyms, or hyphenated matches', () => {
  const service = { ...byId.get('azure-key-vault')!, description: 'Key Vault keeps secrets safe across your organization.' };
  assert.equal(clueText(service, 2), '[hidden] [hidden] keeps secrets …');
  assert.equal(clueText(service, 3), '[hidden] [hidden] keeps secrets safe across your organization.');
  assert.equal(clueText({ ...service, description: 'Azure KEY vault protects keys; keyboard vaults stay readable. Key-vault works.' }, 3), '[hidden] [hidden] [hidden] protects keys; keyboard vaults stay readable. [hidden]-[hidden] works.');
  assert.equal(clueText({ ...service, name: 'Azure Kubernetes Service (AKS)', description: 'AKS runs kubernetes. Services are available on Azure.' }, 3), '[hidden] runs [hidden]. Services are available on [hidden].');
  assert.equal(clueText({ ...service, name: '.NET', description: 'Use .NET on the internet.' }, 3), 'Use .[hidden] on the internet.');
  assert.equal(service.description, 'Key Vault keeps secrets safe across your organization.');
});

test('streaks respect missed days, losses, and unfinished today; duplicate records are idempotent', () => {
  const records = readRecords(JSON.stringify([
    { date: '2026-11-20', won: true, attempts: 2 },
    { date: '2026-11-21', won: true, attempts: 3 },
    { date: '2026-11-21', won: true, attempts: 3 },
  ]));
  assert.equal(getStats(records, '2026-11-22').streak, 2);
  assert.equal(getStats(records, '2026-11-23').streak, 0);
  assert.equal(getStats(records, '2026-11-22').played, 2);
  const lost = [...records, { date: '2026-11-22', won: false, attempts: 5 }];
  assert.equal(getStats(lost, '2026-11-22').streak, 0);
  assert.equal(getStats(lost, '2026-11-22').best, 2);
  assert.deepEqual(readRecords('{'), []);
  assert.equal(getStats(records, '2026-11-22').distribution.length, 5);
});
