import type { Cell, Layout } from './grid';

/** Saved desktop icon cells, per browser. Written only on user actions. */
const STORAGE_KEY = 'xp-desktop-icons-v1';

const isIndex = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 1000;

export function loadLayout(): Layout | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    const out: Layout = {};
    for (const [id, cell] of Object.entries(data as Record<string, unknown>)) {
      if (Array.isArray(cell) && cell.length === 2 && isIndex(cell[0]) && isIndex(cell[1])) {
        out[id] = [cell[0], cell[1]] as Cell;
      }
    }
    return out;
  } catch {
    return null;
  }
}

export function saveLayout(layout: Layout | null) {
  try {
    if (layout) localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage blocked or full: the layout just won't survive a reload.
  }
}
