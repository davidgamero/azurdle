// Keep the previous six-attempt saves intact and separate from the new rules.
export const STORAGE = 'azurdle:v2:';
export function load(key: string) { try { return localStorage.getItem(STORAGE + key); } catch { return null; } }
export function save(key: string, value: unknown) { try { localStorage.setItem(STORAGE + key, JSON.stringify(value)); return true; } catch { return false; } }
