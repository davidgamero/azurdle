import first from './data/azconnect-a.json' with { type: 'json' };
import second from './data/azconnect-b.json' with { type: 'json' };
import infra from './data/azconnect-infra.json' with { type: 'json' };
import data from './data/azconnect-data.json' with { type: 'json' };
import dev from './data/azconnect-dev.json' with { type: 'json' };
import ai from './data/azconnect-ai.json' with { type: 'json' };
import ops from './data/azconnect-ops.json' with { type: 'json' };
import { DAY } from './game';

// Preserve existing practice numbers. Interleave the five collections so
// consecutive days don't all focus on the same part of Azure.
const expansion = infra.flatMap((board, i) => [board, data[i], dev[i], ai[i], ops[i]]);
export const boards = [...first, ...second, ...expansion];
export type Board = typeof boards[number];
// Only checks saved before hidden groups included a selected theme.
export type Check = { ids: string[]; theme?: number };
export const missLimit = 5;
export const connectNumber = (date: string) => Math.floor((Date.parse(date) - Date.UTC(2026, 11, 16)) / DAY) + 1;
export function dailyBoard(date: string) {
  return ((connectNumber(date) - 1) % boards.length + boards.length) % boards.length;
}

export function connectRoute() {
  const params = new URLSearchParams(location.search);
  const index = Number(params.get('board')) - 1;
  return { connect: params.get('game') === 'azconnect', board: Number.isInteger(index) && boards[index] ? index : null };
}

export function score(board: Board, checks: Check[]) {
  const solved = new Set<number>();
  let misses = 0;
  const matches = checks.map(({ theme, ids }) => {
    const overlaps = board.map(group => ids.filter(id => group.serviceIds.includes(id)).length);
    const count = theme === undefined ? Math.max(...overlaps) : overlaps[theme];
    if (count === 4) solved.add(overlaps.indexOf(4));
    else misses++;
    return count;
  });
  // The remaining route is determined once three have been connected.
  const won = solved.size === board.length - 1;
  const remaining = board.flatMap((group, i) => solved.has(i) ? [] : group.serviceIds);
  return { solved, misses, matches, won, remaining, finished: won || misses >= missLimit };
}

export function canCheck(board: Board, checks: Check[], { theme, ids }: Check) {
  const state = score(board, checks);
  if (state.finished || !Array.isArray(ids) || ids.length !== 4 || new Set(ids).size !== 4
    || !ids.every(id => state.remaining.includes(id))) return false;
  if (theme !== undefined && (!Number.isInteger(theme) || !board[theme] || state.solved.has(theme))) return false;
  // A legacy miss may be a valid group now that any theme is accepted.
  return !checks.some(check => check.theme === theme && check.ids.every(id => ids.includes(id)));
}

export function restoreChecks(board: Board, raw: string | null): Check[] {
  try {
    const data = JSON.parse(raw ?? '[]');
    const checks: Check[] = [];
    if (!Array.isArray(data)) return [];
    for (const check of data) {
      if (!canCheck(board, checks, check)) return [];
      checks.push(check);
    }
    return checks;
  } catch { return []; }
}
