import { useEffect, useLayoutEffect, useRef, type FocusEvent } from 'react';
import { ColumnDirective, ColumnsDirective, TreeGridComponent } from '@syncfusion/ej2-react-treegrid';
import type { RowDataBoundEventArgs, RowSelectEventArgs } from '@syncfusion/ej2-react-grids';
import { BriefcaseBusiness, Compass, KeyRound, Target } from 'lucide-react';
import { PaceBar, StatusBadge } from '../../components/ui.tsx';
import type { TreeRow } from '../../domain/tree.ts';

// Templates live at module level and read only fields on the row.
const KINDS = { pillar: [Compass, 'Pillar'], objective: [Target, 'Objective'], 'key-result': [KeyRound, 'Key result'], initiative: [BriefcaseBusiness, 'Initiative'] } as const;
const TitleCell = (row: TreeRow) => {
  const [Icon, kind] = KINDS[row.kind];
  return <span className="tree-title"><Icon size={15} role="img" aria-label={kind} className="tree-title__icon" /><span className="tree-title__text">{row.title}{row.type && <span className="type-badge">{row.type}</span>}</span></span>;
};
const ScoreCell = (row: TreeRow) => (
  <span className="score-cell"><PaceBar score={row.score ?? row.progress ?? 0} expected={row.expected} tone={row.tone} /><span className="score-cell__value">{row.scoreText}</span></span>
);
// A phone has no room for the score column, so the score sits under the status there.
const StatusCell = (row: TreeRow) => <span className="stacked-cell"><StatusBadge tone={row.tone} label={row.status} /><span className="phone-score">{row.scoreText}</span></span>;
const onRow = (args: RowDataBoundEventArgs) => { args.row?.classList.add(`tree-row--${(args.data as TreeRow).kind}`); };
type Expansion = { data?: object };

/** selectRow also focuses the cell, which would scroll the page and take the keyboard from the visitor. */
function selectQuietly(grid: TreeGridComponent, index: number) {
  const active = document.activeElement as HTMLElement | null, { scrollX, scrollY } = window;
  grid.selectRow(index);
  if (document.activeElement !== active) { (document.activeElement as HTMLElement | null)?.blur(); if (active && active !== document.body) active.focus({ preventScroll: true }); }
  window.scrollTo(scrollX, scrollY);
}

export interface StrategyTreeProps { rows: TreeRow[]; selectedId: string | null; onSelect: (id: string) => void; onExpansion: (rowId: string, expanded: boolean) => void }

export function StrategyTree({ rows, selectedId, onSelect, onExpansion }: StrategyTreeProps) {
  const tree = useRef<TreeGridComponent>(null), syncing = useRef(false), scroll = useRef(0);
  const latest = useRef({ selectedId, onSelect, onExpansion });
  latest.current = { selectedId, onSelect, onExpansion };

  // The address owns the selection; the tree only shows it.
  const showSelection = () => {
    const grid = tree.current;
    if (!grid?.element?.querySelector('.e-gridcontent')) return;
    const index = (grid.getCurrentViewRecords() as TreeRow[]).findIndex(r => r.rowId === latest.current.selectedId);
    syncing.current = true;
    if (index >= 0) { if (grid.getSelectedRowIndexes()[0] !== index) selectQuietly(grid, index); } else grid.clearSelection();
    syncing.current = false;
  };
  useEffect(showSelection, [selectedId]);

  const refreshed = useRef({ at: 0, x: 0, y: 0 }), markRefresh = () => { refreshed.current = { at: performance.now(), x: scrollX, y: scrollY }; };
  const content = () => tree.current?.element?.querySelector<HTMLElement>('.e-gridcontent .e-content');
  const onBound = () => { markRefresh(); showSelection(); const box = content(); if (box) box.scrollTop = scroll.current; };
  const onSelected = (args: RowSelectEventArgs) => {
    const row = args.data as TreeRow;
    if (syncing.current || !row) return;
    const id = row.keyResultId ?? row.objectiveId;
    if (id && id !== latest.current.selectedId) { scroll.current = content()?.scrollTop ?? 0; latest.current.onSelect(id); }
  };
  const remember = (args: Expansion, expanded: boolean) => { const row = args.data as TreeRow | undefined; if (row?.rowId) latest.current.onExpansion(row.rowId, expanded); };
  useEffect(() => { scroll.current = content()?.scrollTop ?? 0; });

  // After a data refresh the grid focuses its own cell. Hand focus straight back to where the visitor was.
  useLayoutEffect(markRefresh, [rows]);
  // In a window without focus the browser scrolls to that cell but fires no focus event, so watch the scroll too.
  // Any key, wheel or pointer action ends the guard: from then on the visitor is moving the page.
  useEffect(() => {
    const onScroll = () => {
      const { at, x, y } = refreshed.current;
      if (performance.now() - at > 400 || (scrollX === x && scrollY === y)) return;
      const active = document.activeElement as HTMLElement | null;
      if (active && tree.current?.element?.contains(active)) active.blur();
      window.scrollTo(x, y);
    };
    const release = () => { refreshed.current.at = -Infinity; }, actions = ['wheel', 'touchmove', 'pointerdown', 'keydown'];
    window.addEventListener('scroll', onScroll);
    actions.forEach(name => window.addEventListener(name, release, { passive: true, capture: true }));
    return () => { window.removeEventListener('scroll', onScroll); actions.forEach(name => window.removeEventListener(name, release, { capture: true })); };
  }, []);
  const keepFocus = (event: FocusEvent<HTMLDivElement>) => {
    const from = event.relatedTarget as HTMLElement | null;
    if (performance.now() - refreshed.current.at > 400 || event.currentTarget.contains(from)) return;
    if (from) from.focus({ preventScroll: true }); else (event.target as HTMLElement).blur();
    window.scrollTo(refreshed.current.x, refreshed.current.y); // the page has already scrolled to the cell by now
  };

  return (
    <div onFocus={keepFocus}><TreeGridComponent id="strategy-tree" ref={tree} dataSource={rows} idMapping="rowId" parentIdMapping="parentId" hasChildMapping="hasChildren" expandStateMapping="expanded" treeColumnIndex={1}
      height={600} allowTextWrap gridLines="Horizontal" selectionSettings={{ mode: 'Row', type: 'Single' }} rowDataBound={onRow} dataBound={onBound} rowSelected={onSelected}
      expanded={(args: Expansion) => remember(args, true)} collapsed={(args: Expansion) => remember(args, false)}>
      <ColumnsDirective>
        <ColumnDirective field="rowId" isPrimaryKey visible={false} />
        <ColumnDirective field="title" headerText="Strategy to execution" minWidth="150" template={TitleCell} />
        <ColumnDirective field="owner" headerText="Owner" width="120" hideAtMedia="(min-width: 1440px), (min-width: 768px) and (max-width: 1279px)" />
        <ColumnDirective field="scoreText" headerText="Score" width="120" hideAtMedia="(min-width: 768px)" template={ScoreCell} />
        <ColumnDirective field="paceText" headerText="Pace" width="64" textAlign="Right" hideAtMedia="(min-width: 768px)" />
        <ColumnDirective field="status" headerText="Status" width="122" template={StatusCell} />
      </ColumnsDirective>
    </TreeGridComponent></div>
  );
}
