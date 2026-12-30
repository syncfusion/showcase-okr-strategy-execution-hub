import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Category, ChartComponent, ColumnSeries, DataLabel, Inject, Legend, LineSeries, SeriesCollectionDirective, SeriesDirective, StackingBarSeries, Tooltip, type IPointEventArgs, type ITextRenderEventArgs } from '@syncfusion/ej2-react-charts';
import { useQuarterView, useScope, useSession } from '../../app/session.tsx';
import { useTheme } from '../../app/theme.tsx';
import { TrendChart } from '../../components/TrendChart.tsx';
import { useMeasuredSize } from '../../components/ui.tsx';
import { STATUS_TONE, round2, type OkrStatus } from '../../domain/scoring.ts';
import { companyTrend } from '../../domain/view.ts';
import { chartTheme, palette } from '../../styles/palette.ts';

const animation = () => ({ enable: !matchMedia('(prefers-reduced-motion: reduce)').matches, duration: 500 });
const useView = () => { const data = useSession().data!, { quarter } = useScope(data); return useQuarterView(data, quarter); };

export function TrendPanel() {
  const view = useView(), points = useMemo(() => companyTrend(view), [view]), [ref, size] = useMeasuredSize<HTMLDivElement>();
  return <div ref={ref} className="panel-fill">{size.height > 0 && <TrendChart id="company-trend" points={points} height={size.height} label="Weekly company score against its expected pace" />}</div>;
}

export function StatusPanel() {
  const view = useView(), { theme } = useTheme(), colours = palette(theme), [ref, size] = useMeasuredSize<HTMLDivElement>();
  const statuses: OkrStatus[] = view.info.closed ? ['Delivered', 'Partial', 'Missed'] : ['On track', 'At risk', 'Off track'];
  const rows = [...view.pillars].reverse().map(p => ({ pillar: p.pillar.name, ...Object.fromEntries(statuses.map(s => [s, p.objectives.filter(o => o.status === s).length || null])) }));
  return (
    <div ref={ref} className="panel-fill">{size.width > 0 && (
      <ChartComponent key={theme} id="status-by-pillar" width={`${size.width}`} height={`${size.height}`} theme={chartTheme(theme)} background="transparent" chartArea={{ border: { width: 0 } }} description="Objectives in each status, by pillar"
        primaryXAxis={{ valueType: 'Category', majorGridLines: { width: 0 }, maximumLabelWidth: 110, enableWrap: true }} primaryYAxis={{ interval: 1, minimum: 0, maximum: 3, labelFormat: 'n0', majorGridLines: { width: 0 }, lineStyle: { width: 0 } }}
        tooltip={{ enable: true, header: '${point.x}', format: '${series.name}: ${point.y}' }} legendSettings={{ position: 'Bottom', padding: size.width < 320 ? 8 : 20, itemPadding: size.width < 320 ? 20 : 24, shapePadding: 6 }}>
        <Inject services={[Category, StackingBarSeries, Legend, Tooltip, DataLabel]} />
        <SeriesCollectionDirective>{statuses.map(s => <SeriesDirective key={s} dataSource={rows} xName="pillar" yName={s} name={s} type="StackingBar" columnWidth={0.55} fill={colours[STATUS_TONE[s]]} animation={animation()}
          marker={{ dataLabel: { visible: true, position: 'Middle', font: { color: theme === 'dark' ? 'black' : 'white', fontWeight: '600' } } }} />)}</SeriesCollectionDirective>
      </ChartComponent>)}</div>
  );
}

/** Horizontal, so the pillar names fit at every width. Each bar takes the tone of its own pace; choosing one opens that pillar's objectives. */
export function PillarPanel() {
  const view = useView(), navigate = useNavigate(), { theme } = useTheme(), colours = palette(theme), [ref, size] = useMeasuredSize<HTMLDivElement>();
  const rows = view.pillars.map(p => ({ id: p.pillar.id, pillar: p.pillar.name, score: round2(p.score), expected: round2(p.expected), tone: colours[STATUS_TONE[p.status]], tip: `${p.pillar.name}: ${round2(p.score).toFixed(2)}, ${p.status}`, expectedTip: `${p.pillar.name}: ${round2(p.expected).toFixed(2)} expected` }));
  const open = (args: IPointEventArgs) => { const row = rows[args.pointIndex]; if (row) void navigate(`/objectives?quarter=${view.info.quarter}&pillar=${row.id}`); };
  const onText = (args: ITextRenderEventArgs) => { args.text = Number(args.point.y).toFixed(2); };
  return (
    <div ref={ref} className="panel-fill">{size.width > 0 && (
      <ChartComponent key={theme} id="pillar-scores" width={`${size.width}`} height={`${size.height}`} theme={chartTheme(theme)} background="transparent" chartArea={{ border: { width: 0 } }} description="Average objective score of each pillar against its expected score" isTransposed margin={{ left: 4, right: 16, top: 8, bottom: 4 }}
        primaryXAxis={{ valueType: 'Category', isInversed: true, majorGridLines: { width: 0 }, maximumLabelWidth: 110, enableWrap: true }} primaryYAxis={{ minimum: 0, maximum: 1, interval: 0.25, labelFormat: 'n2', lineStyle: { width: 0 }, majorTickLines: { width: 0 } }}
        tooltip={{ enable: true, header: '', format: '${point.tooltip}' }} legendSettings={{ visible: false }} pointClick={open} textRender={onText}>
        <Inject services={[Category, ColumnSeries, LineSeries, Legend, Tooltip, DataLabel]} />
        <SeriesCollectionDirective>
          <SeriesDirective dataSource={rows} xName="pillar" yName="score" name="Score" type="Column" columnWidth={0.45} pointColorMapping="tone" tooltipMappingName="tip" cornerRadius={{ topRight: 4, bottomRight: 4 }} animation={animation()}
            marker={{ dataLabel: { visible: true, position: 'Middle', font: { color: theme === 'dark' ? 'black' : 'white', fontWeight: '600' } } }} />
          <SeriesDirective dataSource={rows} xName="pillar" yName="expected" name="Expected" type="Line" width={2} dashArray="5,4" fill={colours.reference} tooltipMappingName="expectedTip" animation={animation()} marker={{ visible: true, width: 7, height: 7 }} />
        </SeriesCollectionDirective>
      </ChartComponent>)}</div>
  );
}
