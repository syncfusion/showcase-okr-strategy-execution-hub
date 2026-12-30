// Score against expected pace. Actual is chart series 1; expected is the dashed neutral reference.
import { Category, ChartComponent, DataLabel, Inject, Legend, LineSeries, SeriesCollectionDirective, SeriesDirective, Tooltip, type ITextRenderEventArgs } from '@syncfusion/ej2-react-charts';
import { useTheme } from '../app/theme.tsx';
import { isoLabel, shortDay } from '../domain/format.ts';
import type { TrendPoint } from '../domain/view.ts';
import { chartTheme, palette } from '../styles/palette.ts';
import { useMeasuredWidth } from './ui.tsx';

const TREND_SERVICES = [Category, LineSeries, Legend, Tooltip, DataLabel];
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function TrendChart({ id, points, height = 230, describe, label }: { id: string; points: TrendPoint[]; height?: number; describe?: (value: number) => string; label: string }) {
  const { theme } = useTheme(), colours = palette(theme), [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const rows = points.map(p => ({ day: shortDay(p.date), score: p.score, expected: p.expected,
    scoreTip: `${isoLabel(p.date)}: score ${p.score.toFixed(2)}${p.value !== null && describe ? ` (${describe(p.value)})` : ''}`, expectedTip: `${isoLabel(p.date)}: expected ${p.expected.toFixed(2)}` }));
  // Only the latest point is labelled; the tooltip has the rest.
  const onText = (args: ITextRenderEventArgs) => { if (args.point.index !== rows.length - 1) args.cancel = true; else args.text = Number(args.point.y).toFixed(2); };
  const animation = { enable: !reduced(), duration: 500 };
  return (
    <div ref={ref} className="trend-box" style={{ minHeight: height }}>
      {width > 0 && (
        <ChartComponent key={theme} id={id} width={`${width}`} height={`${height}`} theme={chartTheme(theme)} background="transparent" description={label} margin={{ left: 4, right: 28, top: 20, bottom: 4 }}
          chartArea={{ border: { width: 0 } }} primaryXAxis={{ valueType: 'Category', interval: Math.max(1, Math.ceil((rows.length * 58) / (width - 80))), labelIntersectAction: 'Hide', majorGridLines: { width: 0 }, edgeLabelPlacement: 'Shift' }}
          primaryYAxis={{ minimum: 0, maximum: 1, interval: 0.25, labelFormat: 'n2', lineStyle: { width: 0 }, majorTickLines: { width: 0 } }}
          tooltip={{ enable: true, header: '', format: '${point.tooltip}' }} legendSettings={{ visible: true, position: 'Bottom', padding: 20, enableHighlight: false }} textRender={onText}>
          <Inject services={TREND_SERVICES} />
          <SeriesCollectionDirective>
            <SeriesDirective dataSource={rows} xName="day" yName="score" tooltipMappingName="scoreTip" name="Score" type="Line" width={2.5} fill={colours.series[0]} animation={animation}
              marker={{ visible: true, width: 7, height: 7, dataLabel: { visible: true, position: rows.length && rows.at(-1)!.score < rows.at(-1)!.expected ? 'Bottom' : 'Top' } }} />
            <SeriesDirective dataSource={rows} xName="day" yName="expected" tooltipMappingName="expectedTip" name="Expected pace" type="Line" width={2} dashArray="5,4" fill={colours.reference} animation={animation} />
          </SeriesCollectionDirective>
        </ChartComponent>
      )}
    </div>
  );
}
