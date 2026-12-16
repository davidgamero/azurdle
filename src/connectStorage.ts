import { shuffle } from './game';
import { load } from './storage';

export const savePrefix = 'azconnect:v1:';
export const connectPlayedKey = 'azconnect:played';

export function readLayout(key: string, remaining: string[]): { order: string[]; picked: string[] } {
  try {
    const layout = JSON.parse(load(`layout:${key}`) ?? 'null');
    if (Array.isArray(layout?.order) && layout.order.length === remaining.length && remaining.every(id => layout.order.includes(id))
      && Array.isArray(layout.picked) && layout.picked.length <= 4 && new Set(layout.picked).size === layout.picked.length
      && layout.picked.every((id: string) => remaining.includes(id))) return layout;
  } catch { /* Older rounds only stored submitted checks. */ }
  return { order: shuffle(remaining), picked: [] };
}

export function hasPlayedConnect() {
  try {
    if (localStorage.getItem(connectPlayedKey)) return true;
    // Earlier versions saved an empty array even when someone only opened a board.
    return Object.keys(localStorage).some(key => {
      if (!key.startsWith(savePrefix)) return false;
      try {
        const history = JSON.parse(localStorage.getItem(key) ?? 'null');
        return Array.isArray(history) && history.length > 0;
      } catch { return false; }
    });
  } catch { return false; }
}
