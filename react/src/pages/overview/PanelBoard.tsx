// The movable half of the overview. Every drag has a menu command, so the layout works from the keyboard too.
import { useRef, useState } from 'react';
import { DashboardLayoutComponent, PanelDirective, PanelsDirective } from '@syncfusion/ej2-react-layouts';
import { DropDownButtonComponent, type MenuEventArgs } from '@syncfusion/ej2-react-splitbuttons';
import { store, useNotify } from '../../app/session.tsx';
import { Panel, useMeasuredWidth } from '../../components/ui.tsx';
import { AttentionPanel } from './AttentionPanel.tsx';
import { PillarPanel, StatusPanel, TrendPanel } from './charts.tsx';
import { COLUMNS, DEFAULT_LAYOUT, readLayout, type PanelPlace } from './layout.ts';

const PANELS = { 'panel-trend': ['Score against expected pace', TrendPanel], 'panel-status': ['Objective status by pillar', StatusPanel], 'panel-pillars': ['Pillar scores', PillarPanel], 'panel-attention': ['Needs attention', AttentionPanel] } as const;
type PanelId = keyof typeof PANELS;
const NOTES: Partial<Record<PanelId, string>> = { 'panel-pillars': 'Dashed line: expected score' };
const GAP = 16, ROW = 76;
const MOVES = [{ text: 'Move up' }, { text: 'Move down' }, { text: 'Wider' }, { text: 'Narrower' }];

export function PanelBoard() {
  // The control measures itself only when the window resizes, so a new width (the sidebar moved) builds a new board.
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  return (
    <div ref={ref} className="panel-board">
      {width > 0 && (width < 700
        ? <div className="panel-stack">{(Object.keys(PANELS) as PanelId[]).map(id => { const [title, Content] = PANELS[id]; return <Panel key={id} title={title} note={NOTES[id]}><div className="panel-stack__box"><Content /></div></Panel>; })}</div>
        : <MovablePanels key={width} width={width} />)}
    </div>
  );
}

function MovablePanels({ width }: { width: number }) {
  const board = useRef<DashboardLayoutComponent>(null), notify = useNotify();
  const [start] = useState(() => readLayout(store.getState().layout)); // read once: the control owns the layout from here on
  const places = () => (board.current?.serialize() ?? []).map((p): PanelPlace => ({ id: p.id!, row: p.row!, col: p.col!, sizeX: p.sizeX!, sizeY: p.sizeY! }));
  const save = () => window.setTimeout(() => { if (board.current) store.saveLayout(places()); }, 0);

  const arrange = useRef((_id: PanelId, _move: string) => {});
  arrange.current = (id, move) => {
    const all = places(), me = all.find(p => p.id === id)!, title = PANELS[id][0];
    const beside = (p: PanelPlace) => p.id !== id && p.col < me.col + me.sizeX && me.col < p.col + p.sizeX;
    let done = false;
    if (move === 'Move up') { const above = all.filter(p => beside(p) && p.row < me.row).sort((a, b) => b.row - a.row)[0]; if (above) { board.current!.movePanel(id, above.row, me.col); done = true; } }
    else if (move === 'Move down') { const below = all.filter(p => beside(p) && p.row > me.row).sort((a, b) => a.row - b.row)[0]; if (below) { board.current!.movePanel(below.id, me.row, below.col); done = true; } }
    else {
      const size = me.sizeX + (move === 'Wider' ? 1 : -1);
      if (size >= 4 && size <= COLUMNS) { if (me.col + size > COLUMNS) board.current!.movePanel(id, me.row, COLUMNS - size); board.current!.resizePanel(id, size, me.sizeY); done = true; }
    }
    if (done) save();
    notify(done ? `${title} ${move.startsWith('Move') ? `moved ${move.slice(5)}` : `is now ${move.toLowerCase()}`}.` : `${title} cannot go further that way.`);
  };
  const [parts] = useState(() => Object.fromEntries((Object.keys(PANELS) as PanelId[]).map(id => {
    const [title, Content] = PANELS[id];
    const header = () => <div className="board-header"><div><h2>{title}</h2>{NOTES[id] && <p>{NOTES[id]}</p>}</div><DropDownButtonComponent cssClass="e-flat e-small e-caret-hide board-menu" iconCss="e-icons e-more-vertical-1" items={MOVES} created={() => document.querySelector(`#${id} .board-menu`)?.setAttribute('aria-label', `Arrange ${title}`)} select={(e: MenuEventArgs) => arrange.current(id, e.item.text!)} /></div>;
    return [id, { header, content: () => <Content /> }];
  })) as Record<PanelId, { header: () => React.JSX.Element; content: () => React.JSX.Element }>);

  return (
    <DashboardLayoutComponent id="overview-layout" ref={board} columns={COLUMNS} cellSpacing={[GAP, GAP]} cellAspectRatio={(width - GAP * (COLUMNS - 1)) / COLUMNS / ROW} mediaQuery="max-width: 1px"
      allowDragging allowResizing draggableHandle=".board-header" dragStop={save} resizeStop={save}>
      <PanelsDirective>
        {start.map(p => <PanelDirective key={p.id} id={p.id} row={p.row} col={p.col} sizeX={p.sizeX} sizeY={p.sizeY} minSizeX={4} minSizeY={4} header={parts[p.id as PanelId].header as unknown as string} content={parts[p.id as PanelId].content as unknown as string} />)}
      </PanelsDirective>
    </DashboardLayoutComponent>
  );
}
export const isDefaultLayout = (saved: unknown): boolean => JSON.stringify(sorted(readLayout(saved))) === JSON.stringify(sorted(DEFAULT_LAYOUT));
const sorted = (list: PanelPlace[]) => [...list].sort((a, b) => a.id.localeCompare(b.id));
