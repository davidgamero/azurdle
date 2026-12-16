import boards from './data/weave.json' with { type: 'json' };
import { DAY } from './game';

export { boards };
export const dailyIndex = (now = Date.now()) => Math.floor(now / DAY) % boards.length;
export const anotherIndex = (current: number) =>
  (current + 1 + Math.floor(Math.random() * (boards.length - 1))) % boards.length;

export function start(index: number) {
  const groups = boards[index];
  const tiles = groups.flatMap(group => group.ids);
  for (let i = tiles.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  return {
    index, tiles, solved: [] as number[], selected: [] as string[],
    misses: [] as string[], message: 'Choose four services that share a thread.',
  };
}

type Round = ReturnType<typeof start>;
export const finished = (round: Round) => !round.tiles.length || round.misses.length === 4;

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
    message: misses.length === 3 ? 'Out of tries. Remaining threads revealed below.'
      : counts.includes(3) ? 'Three belong together. Swap one.' : 'Mixed threads. Try another set.',
  };
}
