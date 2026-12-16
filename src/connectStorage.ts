export const savePrefix = 'azconnect:v1:';
export const connectPlayedKey = 'azconnect:played';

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
