import { byId, guessFeedback, iconKey, type Service } from './catalog';
import poolIds from './data/daily-pool.json' with { type: 'json' };
import { puzzleNumber, readGame } from './game';

export function newIconCode(): string {
  return `i1-${crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, '0')}`;
}

export function validIconCode(code: string | null): boolean {
  return typeof code === 'string' && /^i1-[0-9a-f]{8}$/.test(code);
}

function shuffle(pool: Service[], seed: number) {
  const items = [...pool];
  for (let i = items.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = Math.floor(seed / 2 ** 32 * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

// Keep the v1 seed-to-grid mapping stable across catalog additions and reordering.
const iconPool = poolIds.map(id => byId.get(id)!);
const dailyOrder = shuffle(iconPool, 0x1c0a);

export function iconRound(date: string, practice: string | null) {
  const day = puzzleNumber(date) - 1;
  const seed = practice ? parseInt(practice.slice(3), 16) : day ^ 0xa21c0a;
  const pool = shuffle(iconPool, seed);
  const answer = practice ? pool[0] : dailyOrder[((day % dailyOrder.length) + dailyOrder.length) % dailyOrder.length];
  const picks = new Map([[iconKey(answer), answer]]);
  // Include a same-category decoy when possible, then fill from the whole catalog.
  const close = pool.find(item => iconKey(item) !== iconKey(answer) && guessFeedback(answer.id, item.id).state === 'close');
  if (close) picks.set(iconKey(close), close);
  for (const item of pool) {
    if (!picks.has(iconKey(item))) picks.set(iconKey(item), item);
    if (picks.size === 16) break;
  }
  return { answer, choices: shuffle([...picks.values()], seed ^ 0x7f4a7c15) };
}

export function readIconGame(raw: string | null, { answer, choices }: ReturnType<typeof iconRound>) {
  const game = readGame(raw, answer.id);
  return game.attempts.every(attempt => choices.some(item => item.id === attempt.id))
    ? game : { answerId: answer.id, attempts: [] };
}
