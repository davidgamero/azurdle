import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { buildShareData, byId, clueNames, clueText, createPracticePuzzle, dailyAnswer, EPOCH, DAY, getStats, guessFeedback, isFinished, isWon, makeAttempt, makePracticeCode, playable, practiceFromCode, practiceFromUrl, practiceUrl, readGame, readRecords, resultTiles, searchServices, services, shareText, utcDate } from '../src/game';
import pool from '../src/data/daily-pool.json' with { type: 'json' };
import { boards, canCheck, dailyBoard, restoreChecks, score, type Check } from '../src/connect';
import { iconKey, iconUrl } from '../src/catalog';
import { iconRound } from '../src/iconRound';

test('each daily AzConnect board has four distinct, solvable themes', () => {
  const groups = new Set<string>();
  const layouts = new Set<string>();
  const days = new Set<number>();
  const launch = Date.UTC(2026, 11, 16);
  assert.ok(boards.length >= 110);
  for (const [index, board] of boards.entries()) {
    const daily = dailyBoard(utcDate(new Date(launch + index * DAY)));
    if (index < 10) assert.equal(daily, index, 'keep the launch boards in order');
    days.add(daily);
    assert.equal(board.length, 4);
    assert.equal(new Set(board.map(g => g.label)).size, 4);
    const ids = board.flatMap(g => g.serviceIds);
    assert.equal(new Set(ids).size, 16, `Duplicate service on board ${index + 1}`);
    const layout = ids.sort().join(',');
    assert.ok(!layouts.has(layout), `Repeated board ${index + 1}`);
    layouts.add(layout);
    for (const group of board) {
      assert.ok(group.label && group.explanation);
      assert.equal(group.serviceIds.length, 4);
      for (const id of group.serviceIds) assert.ok(byId.has(id), id);
      const key = [...group.serviceIds].sort().join(',');
      assert.ok(!groups.has(key), `Repeated group on board ${index + 1}: ${group.label}`);
      groups.add(key);
    }
    const checks = board.slice(0, 3).reverse().map(g => ({ ids: g.serviceIds }));
    assert.ok(score(board, restoreChecks(board, JSON.stringify(checks))).won);
    assert.ok(!canCheck(board, checks, { ids: board[3].serviceIds }));
  }
  assert.equal(days.size, boards.length);
});

test('no board can be partitioned a second way using other published AzConnect groups', () => {
  const groups = boards.flat().map(group => group.serviceIds);
  for (const [index, board] of boards.entries()) {
    const ids = board.flatMap(group => group.serviceIds);
    const candidates = groups.filter(group => group.every(id => ids.includes(id)));
    // Always cover the first remaining service so each solution is counted once.
    function solutions(left: string[]): number {
      if (!left.length) return 1;
      return candidates.filter(group => group.includes(left[0]) && group.every(id => left.includes(id)))
        .reduce((count, group) => count + solutions(left.filter(id => !group.includes(id))), 0);
    }
    assert.equal(solutions(ids), 1, `Ambiguous board ${index + 1}`);
  }
});

test('AzConnect counts matches, rejects repeated checks and stops at five misses', () => {
  const board = boards[0];
  const checks: Check[] = [];
  for (const id of board.slice(1).flatMap(g => g.serviceIds).slice(0, 5)) {
    const ids = [...board[0].serviceIds.slice(0, 3), id];
    assert.ok(canCheck(board, checks, { ids }));
    checks.push({ ids });
    assert.ok(!canCheck(board, checks, { ids: [...ids].reverse() }));
  }
  const outcome = score(board, checks);
  assert.deepEqual(outcome.matches, [3,3,3,3,3]);
  assert.ok(outcome.finished && !outcome.won);
  assert.deepEqual(restoreChecks(board, JSON.stringify([...checks, checks[0]])), []);
});

test('AzConnect can solve a previously mistargeted group after upgrading a saved round', () => {
  const board = boards[0];
  const ids = board[2].serviceIds;
  const old = [{ theme: 0, ids }, { theme: 1, ids: board[1].serviceIds }];
  const checks = restoreChecks(board, JSON.stringify(old));
  assert.deepEqual(score(board, checks).matches, [0, 4]);
  assert.ok(canCheck(board, checks, { ids }));
  assert.deepEqual(score(board, [...checks, { ids }]).solved, new Set([1, 2]));
});

test('icon grids have 16 distinct assets, include the answer, and resolve under subpaths', () => {
  const answers = new Set<string>();
  for (let day = 0; day < pool.length; day++) {
    const { choices, answer } = iconRound(utcDate(new Date(EPOCH + DAY * day)), null);
    assert.equal(new Set(choices.map(iconKey)).size, 16);
    assert.ok(choices.includes(answer));
    assert.equal(iconUrl(answer, '/games'), `/games/${answer.icon}`);
    answers.add(answer.id);
  }
  assert.deepEqual(answers, new Set(pool));
});

const dailyShare = { mode: 'daily' as const, date: '2026-11-20' };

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

test('every catalog name, display label, alias, and eligible transposition typo remains searchable', () => {
  const failures: { service: string; query: string; kind: string }[] = [];
  for (const service of services) {
    const queries = [
      { kind: 'name', query: service.name },
      { kind: 'display label', query: service.name.replace(/^Azure\s+/i, '') },
      ...service.aliases.map((query) => ({ kind: 'alias', query })),
    ];
    const unbranded = service.name.replace(/^(Azure|Microsoft)\s+/i, '');
    const word = unbranded.match(/[A-Za-z]{4,}/)?.[0];
    if (word) {
      const index = Math.floor(word.length / 2) - 1;
      const typo = word.slice(0, index) + word[index + 1] + word[index] + word.slice(index + 2);
      if (typo !== word) queries.push({ kind: 'typo', query: unbranded.replace(word, typo) });
    }
    for (const { query, kind } of queries) {
      const matches = searchServices(query);
      const found = matches.some(({ id }) => id === service.id);
      const correctExactRank = kind === 'alias' || kind === 'typo' || matches[0]?.id === service.id;
      if (!found || !correctExactRank) failures.push({ service: service.name, query, kind });
    }
  }
  assert.deepEqual(failures, []);
  assert.equal(searchServices('').length, services.length);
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
  assert.equal(shareText(game, 'https://example.com', dailyShare), 'Azurdle #1 2/5\n🟨🟩\nhttps://example.com');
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
  const text = shareText({ answerId: answer.id, attempts: [{ id: null }, { id: answer.id }] }, 'https://example.com/azurdle/', dailyShare);
  assert.equal(text, 'Azurdle #1 2/5\n⬜🟩\nhttps://example.com/azurdle/');
  assert.equal(shareText({ answerId: answer.id, attempts: [{ id: answer.id }] }, 'https://example.com', dailyShare), 'Azurdle #1 1/5\n🟩\nhttps://example.com');
  assert.ok(!text.includes(answer.name));
  const mixed = { answerId: answer.id, attempts: [{ id: 'batch' }, { id: null }, { id: answer.id }] };
  assert.deepEqual(resultTiles(mixed).map((tile) => tile.state), ['wrong', 'skipped', 'correct', 'unused', 'unused']);
  const loss = { answerId: answer.id, attempts: Array.from({ length: 5 }, () => ({ id: null })) };
  assert.equal(shareText(loss, 'https://example.com', dailyShare), 'Azurdle #1 X/5\n⬜⬜⬜⬜⬜\nhttps://example.com');
});

test('text clues hide answer words without exposing case, acronyms, or hyphenated matches', () => {
  const service = { ...byId.get('azure-key-vault')!, description: 'Key Vault keeps secrets safe across your organization.' };
  assert.equal(clueText(service, 2), '[hidden] [hidden] keeps secrets …');
  assert.equal(clueText(service, 3), '[hidden] [hidden] keeps secrets safe across your organization.');
  assert.equal(clueText(service, 2, true), 'Key Vault keeps secrets …');
  assert.equal(clueText(service, 3, true), service.description);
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

test('versioned practice hashes round-trip every eligible service without exposing names', () => {
  assert.equal(makePracticeCode('azure-key-vault', 'cafebabe'), 'p1-1k69htu-cafebabe');
  const hashes = new Set<string>();
  for (const service of playable) {
    const code = makePracticeCode(service.id, '1234abcd');
    assert.match(code, /^p1-[a-z0-9]{7}-[0-9a-f]{8}$/);
    assert.ok(!code.includes(service.id));
    assert.deepEqual(practiceFromCode(code), { code, answerId: service.id });
    assert.deepEqual(practiceFromCode(code.toUpperCase()), { code, answerId: service.id });
    hashes.add(code);
  }
  assert.equal(hashes.size, playable.length);
  assert.notEqual(makePracticeCode('azure-key-vault', '00000001'), makePracticeCode('azure-key-vault', '00000002'));
  const next = createPracticePuzzle('azure-key-vault');
  assert.notEqual(next.answerId, 'azure-key-vault');
  assert.deepEqual(practiceFromCode(next.code), next);
});

test('practice URLs preserve deployment paths and reject malformed or ambiguous codes', () => {
  const code = makePracticeCode('azure-key-vault', 'cafebabe');
  const url = practiceUrl('https://example.com/azurdle/?practice=old#game', code);
  assert.equal(url, `https://example.com/azurdle/?practice=${code}`);
  assert.deepEqual(practiceFromUrl(url), { puzzle: { code, answerId: 'azure-key-vault' }, invalid: false });
  assert.deepEqual(practiceFromUrl('https://example.com/azurdle/'), { puzzle: null, invalid: false });
  for (const value of ['', 'bad', 'p2-1k69htu-cafebabe', 'p1-zzzzzzz-12345678', 'p1-1k69htu-not-a-nonce', '<script>']) {
    assert.equal(practiceFromCode(value), null);
    assert.equal(practiceFromUrl(`https://example.com/?practice=${encodeURIComponent(value)}`).invalid, true);
  }
  assert.equal(practiceFromUrl(`${url}&practice=${code}`).invalid, true);
  assert.throws(() => makePracticeCode('unknown-service'));
  assert.throws(() => makePracticeCode('azure-key-vault', 'invalid'));
  assert.throws(() => practiceUrl('https://example.com/', 'bad'));
});

test('practice share text identifies the code and links back to the same puzzle', () => {
  const code = makePracticeCode('azure-key-vault', 'cafebabe');
  const game = { answerId: 'azure-key-vault', attempts: [{ id: null }, { id: 'azure-key-vault' }] };
  const text = shareText(game, 'https://example.com/azurdle/', { mode: 'practice', code });
  assert.equal(text, `Azurdle practice ${code} 2/5\n⬜🟩\nhttps://example.com/azurdle/?practice=${code}`);
  assert.ok(!text.includes('Key Vault'));
  assert.ok(!text.includes('azure-key-vault'));
  const loss = { answerId: 'azure-key-vault', attempts: Array.from({ length: 5 }, () => ({ id: null })) };
  assert.ok(shareText(loss, 'https://example.com/', { mode: 'practice', code }).startsWith(`Azurdle practice ${code} X/5\n`));
  assert.throws(() => shareText(game, 'https://example.com/', { mode: 'practice', code: makePracticeCode('azure-functions', 'cafebabe') }));
});

test('daily share numbers use the round date and native share data contains the URL only once', () => {
  const game = { answerId: 'azure-key-vault', attempts: [{ id: null }, { id: 'azure-key-vault' }] };
  const context = { mode: 'daily' as const, date: '2026-12-09' };
  const data = buildShareData(game, 'https://azurdle.cloud/', context);
  assert.deepEqual(data, { title: 'Azurdle #20', text: 'Azurdle #20 2/5\n⬜🟩', url: 'https://azurdle.cloud/' });
  assert.equal(shareText(game, data.url, context), `${data.text}\n${data.url}`);
  assert.ok(!data.text.includes('https://'));
  assert.ok(!data.text.includes('Key Vault'));
  assert.throws(() => buildShareData(game, data.url, { mode: 'daily', date: 'invalid' }));
});
