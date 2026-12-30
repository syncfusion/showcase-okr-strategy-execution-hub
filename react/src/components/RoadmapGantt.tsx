// The Gantt draws and edits; the store decides. Its own save is always cancelled and the new data drawn instead.
import { useMemo, useRef } from 'react';
import { ColumnDirective, ColumnsDirective, DayMarkers, Edit, EventMarkerDirective, EventMarkersDirective, GanttComponent, Inject, Selection, type IQueryTaskbarInfoEventArgs, type ITaskbarEditedEventArgs, type RowSelectEventArgs } from '@syncfusion/ej2-react-gantt';
import { useTheme } from '../app/theme.tsx';
import { isoLabel, slipLabel } from '../domain/format.ts';
import { HEALTH_TONE, type ScheduleHealth, type Tone } from '../domain/scoring.ts';
import type { StrategyData } from '../domain/types.ts';
import type { InitiativeView } from '../domain/view.ts';
import { palette } from '../styles/palette.ts';
import { isoOf, localDate } from './forms.tsx';
import { StatusBadge } from './ui.tsx';

export interface GanttRow {
  id: string; kind: 'pillar' | 'initiative' | 'stage'; name: string; start: Date; end: Date; baselineStart: Date | null; baselineEnd: Date | null; progress: number; parent: string | null; after: string;
  health: ScheduleHealth | ''; progressText: string; tone: Tone | null; expanded: boolean; owner: string; window: string; slip: string;
}
const WEEK = 60; // pixels
type Wrapped = { taskData: GanttRow };
const FIELDS = { id: 'id', name: 'name', startDate: 'start', endDate: 'end', baselineStartDate: 'baselineStart', baselineEndDate: 'baselineEnd', progress: 'progress', parentID: 'parent', dependency: 'after', expandState: 'expanded' };
const HealthCell = (row: Wrapped) => (row.taskData.health && row.taskData.kind === 'initiative' ? <StatusBadge tone={row.taskData.tone!} label={row.taskData.health} /> : <span>{row.taskData.kind === 'stage' ? row.taskData.progressText : ''}</span>);
const TaskTip = ({ taskData: t }: Wrapped) => <div className="gantt-tip"><strong>{t.name}</strong>{t.owner && <span>{t.owner}</span>}<span>{t.window}</span>{t.progressText && <span>{t.progressText} complete{t.slip && `, ${t.slip.toLowerCase()}`}</span>}</div>;
const day = localDate, shift = (iso: string, days: number) => { const d = day(iso); d.setDate(d.getDate() + days); return d; };
const early = (list: string[]) => list.reduce((a, b) => (a < b ? a : b)), late = (list: string[]) => list.reduce((a, b) => (a > b ? a : b));

export interface RoadmapGanttProps { data: StrategyData; shown: InitiativeView[]; isExpanded: (id: string, kind: 'pillar' | 'initiative') => boolean; onExpansion: (id: string, open: boolean) => void; onSelect: (id: string, kind: GanttRow['kind']) => void; onOpen: (stageId: string) => void; onEdit: (stageId: string, next: { start: string; end: string; progress: number }) => void }

export default function RoadmapGantt({ data, shown, isExpanded, onExpansion, onSelect, onOpen, onEdit }: RoadmapGanttProps) {
  const { theme } = useTheme(), colours = palette(theme), gantt = useRef<GanttComponent>(null), scroll = useRef<{ left: number; top: number } | null>(null);
  const latest = useRef({ data, onExpansion, onSelect, onOpen, onEdit });
  latest.current = { data, onExpansion, onSelect, onOpen, onEdit };
  const box = () => gantt.current?.element?.querySelector<HTMLElement>('.e-chart-scroll-container');

  const rows = useMemo(() => {
    if (box()) scroll.current = { left: box()!.scrollLeft, top: box()!.scrollTop }; // new data redraws the chart; keep the place
    return data.pillars.flatMap((pillar): GanttRow[] => {
      const own = shown.filter(i => i.initiative.pillarId === pillar.id);
      if (!own.length) return [];
      const start = early(own.map(i => i.start)), end = late(own.map(i => i.end));
      return [{ id: pillar.id, kind: 'pillar', name: pillar.name, start: day(start), end: day(end), baselineStart: null, baselineEnd: null, progress: 0, parent: null, after: '', health: '', progressText: '', tone: null, expanded: isExpanded(pillar.id, 'pillar'), owner: '', window: `${isoLabel(start)} to ${isoLabel(end)}`, slip: '' },
        ...own.flatMap((i): GanttRow[] => {
          const tone = HEALTH_TONE[i.health];
          return [{ id: i.initiative.id, kind: 'initiative', name: i.initiative.name, start: day(i.start), end: day(i.end), baselineStart: day(early(i.stages.map(s => s.baselineStart))), baselineEnd: day(late(i.stages.map(s => s.baselineEnd))), progress: Math.round(i.progress * 100), parent: pillar.id, after: '',
            health: i.health, progressText: `${(i.progress * 100).toFixed(1)}%`, tone, expanded: isExpanded(i.initiative.id, 'initiative'), owner: i.owner.name, window: `${isoLabel(i.start)} to ${isoLabel(i.end)}`, slip: slipLabel(i.slip) },
            ...i.stages.map((s): GanttRow => ({ id: s.id, kind: 'stage', name: s.name, start: day(s.start), end: day(s.end), baselineStart: day(s.baselineStart), baselineEnd: day(s.baselineEnd), progress: s.progress, parent: i.initiative.id, after: s.dependsOn ? `${s.dependsOn}FS` : '',
              health: i.health, progressText: `${s.progress}%`, tone, expanded: false, owner: i.owner.name, window: `${isoLabel(s.start)} to ${isoLabel(s.end)}`, slip: '' }))];
        })];
    });
    // Expanding a row must not rebuild the data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, shown]);
  // After a cancelled edit the control keeps drawing its old rows, so changed data gets a fresh chart.
  const version = useRef({ rows, count: 0 });
  if (version.current.rows !== rows) version.current = { rows, count: version.current.count + 1 };
  const first = early(shown.map(i => i.start)), last = late(shown.map(i => i.end));

  const paint = (args: IQueryTaskbarInfoEventArgs) => {
    const { tone } = (args.data as unknown as Wrapped).taskData, colour = tone ? colours[tone] : colours.neutral;
    args.taskbarBgColor = args.taskbarBorderColor = `${colour}55`; args.progressBarBgColor = colour;
  };
  const place = () => { // the first draw opens on the running quarter, later ones where the visitor was
    if (scroll.current) { const { left, top } = scroll.current; scroll.current = null; const b = box(); if (b) { b.scrollTop = top; b.scrollLeft = left; } } else if (!placed.current) { placed.current = true; gantt.current?.scrollToDate(shift(latest.current.data.demoToday, -Math.round(((box()?.clientWidth ?? 300) * (innerWidth < 768 ? 0.3 : 0.55) * 7) / WEEK))); }
  };
  const placed = useRef(false);
  const rowOf = (args: { data?: unknown }) => (args.data as Wrapped | undefined)?.taskData;
  const guard = (args: ITaskbarEditedEventArgs) => {
    const row = rowOf(args), initiative = latest.current.data.initiatives.find(i => i.id === row?.parent);
    if (row?.kind !== 'stage' || initiative?.status === 'done' || /Connector|Parent/.test(args.taskBarEditAction ?? '')) args.cancel = true;
  };
  const pending = useRef<{ id: string; start: string; end: string; progress: number } | null>(null);
  const beforeAction = (args: { requestType?: string; cancel?: boolean; data?: unknown }) => {
    if (args.requestType !== 'beforeSave') return;
    const record = args.data as { ganttProperties: { taskId: string; startDate: Date; endDate: Date; progress: number } };
    args.cancel = true;
    pending.current = { id: String(record.ganttProperties.taskId), start: isoOf(record.ganttProperties.startDate)!, end: isoOf(record.ganttProperties.endDate)!, progress: Math.round(record.ganttProperties.progress) };
    window.setTimeout(() => { const next = pending.current; pending.current = null; if (next) latest.current.onEdit(next.id, next); }, 0); // after the control has put its own copy back
  };
  const toggled = (args: { data?: unknown }, open: boolean) => { const row = rowOf(args); if (row) latest.current.onExpansion(row.id, open); };
  return (
    <GanttComponent key={`${theme}${version.current.count}`} ref={gantt} id="roadmap-gantt" dataSource={rows as unknown as object[]} taskFields={FIELDS} height="600px" rowHeight={42} taskbarHeight={18} enablePredecessorValidation={false} renderBaseline baselineColor={colours.reference} workWeek={['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']}
      projectStartDate={shift(first, -7)} projectEndDate={shift(last, 28)} treeColumnIndex={1} splitterSettings={{ position: innerWidth < 768 ? '150px' : '370px' }} timelineSettings={{ topTier: { unit: 'Month', format: 'MMM yyyy' }, bottomTier: { unit: 'Week', format: 'MMM d' }, timelineUnitSize: WEEK }}
      labelSettings={{ rightLabel: 'progressText' }} editSettings={{ allowTaskbarEditing: true }} tooltipSettings={{ showTooltip: true, taskbar: TaskTip as unknown as string }} queryTaskbarInfo={paint} dataBound={place} taskbarEditing={guard} actionBegin={beforeAction}
      expanded={(e: object) => toggled(e, true)} collapsed={(e: object) => toggled(e, false)} rowSelected={(e: RowSelectEventArgs) => { const row = rowOf(e); if (row) latest.current.onSelect(row.id, row.kind); }}
      recordDoubleClick={(e: object) => { const row = rowOf({ data: (e as { rowData?: unknown }).rowData }); if (row?.kind === 'stage') latest.current.onOpen(row.id); }}>
      <ColumnsDirective><ColumnDirective field="id" visible={false} /><ColumnDirective field="name" headerText="Initiative and stage" width={innerWidth < 768 ? 140 : 240} clipMode="EllipsisWithTooltip" /><ColumnDirective field="health" headerText="Status" width="128" template={HealthCell} /><ColumnDirective field="progressText" headerText="Progress" visible={false} /></ColumnsDirective>
      <EventMarkersDirective><EventMarkerDirective day={day(data.demoToday)} label="Today" /></EventMarkersDirective>
      <Inject services={[DayMarkers, Edit, Selection]} />
    </GanttComponent>
  );
}
