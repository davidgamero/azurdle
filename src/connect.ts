import first from './data/azconnect-a.json' with { type: 'json' };
import second from './data/azconnect-b.json' with { type: 'json' };
import { DAY } from './game';

export const boards = [...first, ...second];
export type Board = typeof boards[number];
export type Check = { theme: number; ids: string[] };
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
    const count = ids.filter(id => board[theme].serviceIds.includes(id)).length;
    if (count === 4) solved.add(theme);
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
  return !state.finished && Number.isInteger(theme) && !!board[theme] && !state.solved.has(theme)
    && Array.isArray(ids) && ids.length === 4 && new Set(ids).size === 4 && ids.every(id => state.remaining.includes(id))
    && !checks.some(check => check.theme === theme && check.ids.every(id => ids.includes(id)));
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
