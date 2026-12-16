import boards from './data/weave.json' with { type: 'json' };
import { DAY, shuffle } from './game';

export { boards };
export const dailyIndex = (now = Date.now()) => Math.floor(now / DAY) % boards.length;
export const weaveNumber = (date: string) => Math.floor((Date.parse(date) - Date.UTC(2026, 11, 16)) / DAY) + 1;
export const anotherIndex = (current: number) =>
  (current + 1 + Math.floor(Math.random() * (boards.length - 1))) % boards.length;

export function start(index: number) {
  const groups = boards[index];
  const tiles = shuffle(groups.flatMap(group => group.ids));
  return {
    index, tiles, solved: [] as number[], selected: [] as string[],
    misses: [] as string[], message: 'Choose four services that share a thread.',
  };
}

export type Round = ReturnType<typeof start>;
export const finished = (round: Round) => !round.tiles.length || round.misses.length === 4;

export function readRound(raw: string | null, index: number): Round {
  try {
    const saved = JSON.parse(raw ?? 'null');
    if (saved?.index !== index) return start(index);
    const { solved, selected, misses, tiles } = saved;
    if (![solved, selected, misses, tiles].every(values => Array.isArray(values) && new Set(values).size === values.length)) return start(index);
    const groups = boards[index];
    if (solved.some((i: number) => !Number.isInteger(i) || !groups[i])) return start(index);
    const remaining = groups.flatMap((group, i) => solved.includes(i) ? [] : group.ids);
    if (tiles.length !== remaining.length || !remaining.every(id => tiles.includes(id)) || selected.length > 4
      || !selected.every((id: string) => remaining.includes(id)) || misses.length > 4 || (!tiles.length && misses.length === 4)) return start(index);
    const ids = groups.flatMap(group => group.ids);
    for (const key of misses) {
      const guess = key.split(',');
      if (guess.length !== 4 || new Set(guess).size !== 4 || guess.sort().join(',') !== key
        || !guess.every((id: string) => ids.includes(id)) || groups.some(group => group.ids.every(id => guess.includes(id)))) return start(index);
    }
    const message = !tiles.length ? 'All four threads woven. You win!' : misses.length === 4
      ? 'Out of tries. All threads revealed.' : `${selected.length} of 4 selected.`;
    return { index, solved, selected, misses, tiles, message };
  } catch { return start(index); }
}

export function toggle(round: Round, id: string): Round {
  if (finished(round) || !round.tiles.includes(id)) return round;
  const selected = round.selected.includes(id)
    ? round.selected.filter(item => item !== id)
    : [...round.selected, id];
  if (selected.length > 4) return { ...round, message: 'Unselect a service to swap it out.' };
  return { ...round, selected, message: `${selected.length} of 4 selected.` };
}

export function check(round: Round): Round {
  const { selected, misses } = round;
  if (finished(round) || selected.length !== 4) return round;
  const groups = boards[round.index];
  const counts = groups.map(group => selected.filter(id => group.ids.includes(id)).length);
  const match = counts.indexOf(4);
  if (match !== -1) {
    const tiles = round.tiles.filter(id => !selected.includes(id));
    return {
      ...round, tiles, solved: [...round.solved, match], selected: [],
      message: tiles.length ? `Found: ${groups[match].title}.` : 'All four threads woven. You win!',
    };
  }
  const key = [...selected].sort().join(',');
  if (misses.includes(key)) return { ...round, message: 'Already tried. No extra mistake.' };
  return {
    ...round, misses: [...misses, key],
    message: misses.length === 3 ? 'Out of tries. All threads revealed.'
      : counts.includes(3) ? 'Three belong together. Swap one.' : 'Mixed threads. Try another set.',
  };
}
