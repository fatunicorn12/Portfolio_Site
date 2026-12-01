/**
 * The desktop's icon grid ("Align to Grid") and where each icon sits on it.
 *
 * All values are 1x XP pixels inside the desktop (the area above the
 * taskbar). Icons are 75x75, like `.xp-desk-icon`.
 *
 * - Rows are 75px apart from a 2px top margin, as many as fit, so icons
 *   flowing down a column look exactly like the old flex layout.
 * - Columns start at the left edge and the last one sits 4px from the right
 *   edge; the ones in between are spread evenly (pitch >= 75px).
 * - The last column's bottom cell is pinned 4px above the taskbar: the
 *   Recycle Bin's corner, where it always was.
 */

export const CELL = 75;
const GRID_TOP = 2;
const EDGE_GAP = 4;

/** [column, row]. */
export type Cell = readonly [number, number];
/** Icon id -> cell. */
export type Layout = Record<string, Cell>;

export interface Grid {
  cols: number;
  /** Left edge of each column. */
  xs: number[];
  /** Top edge of each row, in every column but the last. */
  ys: number[];
  /** Top edge of each row in the last column; its bottom row is the corner. */
  lastYs: number[];
}

export function makeGrid(deskW: number, deskH: number): Grid {
  const cols = Math.max(1, Math.floor((deskW - EDGE_GAP) / CELL));
  const lastX = Math.max(0, deskW - EDGE_GAP - CELL);
  const pitchX = cols > 1 ? lastX / (cols - 1) : 0;
  const xs = Array.from({ length: cols }, (_, c) => Math.round(c * pitchX));
  const rows = Math.max(1, Math.floor((deskH - GRID_TOP) / CELL));
  const ys = Array.from({ length: rows }, (_, r) => GRID_TOP + r * CELL);
  // The corner cell must not overlap the row above it.
  const lastRows = Math.max(1, Math.floor((deskH - GRID_TOP - EDGE_GAP) / CELL));
  const lastYs = Array.from({ length: lastRows }, (_, r) =>
    r === lastRows - 1 ? Math.max(GRID_TOP + r * CELL, Math.round(deskH - EDGE_GAP - CELL)) : GRID_TOP + r * CELL,
  );
  return { cols, xs, ys, lastYs };
}

/** Row tops of a column. */
const rowsOf = (grid: Grid, col: number) => (col === grid.cols - 1 ? grid.lastYs : grid.ys);

/** Every cell with its top-left, column by column. */
function cells(grid: Grid) {
  const out: { cell: Cell; x: number; y: number }[] = [];
  for (let c = 0; c < grid.cols; c++) {
    rowsOf(grid, c).forEach((y, r) => out.push({ cell: [c, r], x: grid.xs[c], y }));
  }
  return out;
}

export const cellKey = (c: Cell) => `${c[0]},${c[1]}`;

export function inGrid(grid: Grid, c: Cell) {
  return c[0] >= 0 && c[0] < grid.cols && c[1] >= 0 && c[1] < rowsOf(grid, c[0]).length;
}

/** Top-left of a cell; cells off the grid are extrapolated. */
export function cellPos(grid: Grid, c: Cell) {
  const { cols, xs } = grid;
  const pitchX = cols > 1 ? xs[cols - 1] / (cols - 1) : CELL;
  const col = c[0];
  const row = c[1];
  const x = col < 0 ? col * pitchX : col >= cols ? xs[cols - 1] + (col - cols + 1) * pitchX : xs[col];
  const ys = rowsOf(grid, Math.max(0, Math.min(col, cols - 1)));
  const y = row < 0 ? GRID_TOP + row * CELL : row >= ys.length ? ys[ys.length - 1] + (row - ys.length + 1) * CELL : ys[row];
  return { x, y };
}

/** The free cell whose top-left is closest to (x, y). */
function closest(grid: Grid, x: number, y: number, taken?: Set<string>): Cell | null {
  let best: Cell | null = null;
  let bestD = Infinity;
  for (const c of cells(grid)) {
    if (taken?.has(cellKey(c.cell))) continue;
    const d = (c.x - x) ** 2 + (c.y - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = c.cell;
    }
  }
  return best;
}

/** The grid cell whose top-left is closest to (x, y). */
export function nearestCell(grid: Grid, x: number, y: number): Cell {
  return closest(grid, x, y) ?? [0, 0];
}

/** The free cell closest to `want` (which may be off the grid). */
export function nearestFree(grid: Grid, want: Cell, taken: Set<string>): Cell | null {
  const p = cellPos(grid, want);
  return closest(grid, p.x, p.y, taken);
}

/** First free cell, top-to-bottom then left-to-right. */
export function firstFree(grid: Grid, taken: Set<string>): Cell | null {
  return cells(grid).find((c) => !taken.has(cellKey(c.cell)))?.cell ?? null;
}

export const cornerCell = (grid: Grid): Cell => [grid.cols - 1, grid.lastYs.length - 1];

/**
 * Where every icon is drawn on this grid. `saved` is the visitor's intent
 * and is never changed here:
 * 1. saved cells that exist on this grid are used as-is;
 * 2. the corner icon (Recycle Bin) with no saved cell takes the bottom-right cell;
 * 3. saved cells that are off this (smaller) grid are clamped onto it, moving
 *    to the nearest free cell if that one is taken;
 * 4. icons with no saved cell take the first free cell, in `ids` order.
 */
export function resolveLayout(ids: string[], saved: Layout, grid: Grid, cornerId: string): Layout {
  const out: Layout = {};
  const taken = new Set<string>();
  const place = (id: string, cell: Cell | null) => {
    const c = cell ?? [0, 0];
    out[id] = c;
    taken.add(cellKey(c));
  };

  for (const id of ids) {
    const s = saved[id];
    if (s && inGrid(grid, s) && !taken.has(cellKey(s))) place(id, s);
  }
  if (ids.includes(cornerId) && !saved[cornerId]) {
    place(cornerId, nearestFree(grid, cornerCell(grid), taken));
  }
  for (const id of ids) {
    const s = saved[id];
    if (out[id] || !s) continue;
    const col = Math.min(s[0], grid.cols - 1);
    const clamped: Cell = [col, Math.min(s[1], rowsOf(grid, col).length - 1)];
    place(id, nearestFree(grid, clamped, taken));
  }
  for (const id of ids) {
    if (!out[id]) place(id, firstFree(grid, taken));
  }
  return out;
}

/** Ids sorted in reading order for the desktop: down each column, then across. */
export function positionOrder(layout: Layout): string[] {
  return Object.keys(layout).sort((a, b) => layout[a][0] - layout[b][0] || layout[a][1] - layout[b][1]);
}

/**
 * Cells for a group of dragged icons, each shifted by (dCol, dRow) so the
 * group keeps its shape. An icon whose target is off the grid or taken by
 * an icon that is not being dragged goes to the nearest free cell instead.
 * `moving` lists the dragged ids, the one under the pointer first.
 */
export function dropCells(layout: Layout, grid: Grid, moving: string[], dCol: number, dRow: number): Layout {
  const movingSet = new Set(moving);
  const taken = new Set<string>();
  for (const id of Object.keys(layout)) {
    if (!movingSet.has(id)) taken.add(cellKey(layout[id]));
  }
  const want = (id: string): Cell => [layout[id][0] + dCol, layout[id][1] + dRow];
  const out: Layout = {};
  for (const id of moving) {
    const w = want(id);
    if (inGrid(grid, w) && !taken.has(cellKey(w))) {
      out[id] = w;
      taken.add(cellKey(w));
    }
  }
  for (const id of moving) {
    if (out[id]) continue;
    const c = nearestFree(grid, want(id), taken) ?? layout[id];
    out[id] = c;
    taken.add(cellKey(c));
  }
  return out;
}

/**
 * "Arrange Icons By > Name": every icon except the corner one, sorted by
 * label, flowing down the columns. The corner cell is left for the
 * Recycle Bin.
 */
export function arrangeByName(
  icons: { id: string; label: string }[],
  grid: Grid,
  cornerId: string,
): Layout {
  const taken = new Set([cellKey(cornerCell(grid))]);
  const out: Layout = {};
  const sorted = icons
    .filter((i) => i.id !== cornerId)
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
  for (const icon of sorted) {
    const c = firstFree(grid, taken) ?? [0, 0];
    out[icon.id] = c;
    taken.add(cellKey(c));
  }
  return out;
}
