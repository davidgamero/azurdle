// Keep the previous six-attempt saves intact and separate from the new rules.
export const STORAGE = 'azurdle:v2:';
export function load(key: string) { try { return localStorage.getItem(STORAGE + key); } catch { return null; } }
export function loadString(key: string): string {
  try {
    const value: unknown = JSON.parse(load(key) ?? 'null');
    return typeof value === 'string' ? value : '';
  } catch { return ''; }
}
export function remove(key: string) { try { localStorage.removeItem(STORAGE + key); } catch { /* Storage unavailable. */ } }
export function save(key: string, value: unknown) { try { localStorage.setItem(STORAGE + key, JSON.stringify(value)); return true; } catch { return false; } }
