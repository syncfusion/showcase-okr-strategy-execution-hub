export interface PanelPlace { id: string; row: number; col: number; sizeX: number; sizeY: number }
export const COLUMNS = 12;
export const DEFAULT_LAYOUT: PanelPlace[] = [
  { id: 'panel-trend', row: 0, col: 0, sizeX: 7, sizeY: 4 }, { id: 'panel-status', row: 0, col: 7, sizeX: 5, sizeY: 4 },
  { id: 'panel-pillars', row: 4, col: 0, sizeX: 5, sizeY: 4 }, { id: 'panel-attention', row: 4, col: 5, sizeX: 7, sizeY: 4 },
];
/** A saved layout, or the default when anything about it is off. */
export function readLayout(saved: unknown): PanelPlace[] {
  if (!Array.isArray(saved)) return DEFAULT_LAYOUT;
  const whole = (value: unknown, low: number, high: number) => Number.isInteger(value) && Number(value) >= low && Number(value) <= high;
  const good = (saved as PanelPlace[]).every(p => p && whole(p.row, 0, 100) && whole(p.sizeX, 4, COLUMNS) && whole(p.sizeY, 4, 20) && whole(p.col, 0, COLUMNS - p.sizeX));
  const ids = new Set((saved as PanelPlace[]).map(p => p?.id));
  return good && saved.length === DEFAULT_LAYOUT.length && DEFAULT_LAYOUT.every(p => ids.has(p.id)) ? (saved as PanelPlace[]) : DEFAULT_LAYOUT;
}
