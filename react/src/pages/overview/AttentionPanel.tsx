import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ColumnDirective, ColumnsDirective, GridComponent } from '@syncfusion/ej2-react-grids';
import { useQuarterView, useScope, useSession } from '../../app/session.tsx';
import { PaceBar, StatusBadge, useMeasuredSize } from '../../components/ui.tsx';
import { STATUS_TONE, round2, type Tone } from '../../domain/scoring.ts';

interface Row { id: string; title: string; owner: string; to: string; score: number; scoreText: string; expected: number; status: string; tone: Tone }
const TitleCell = (row: Row) => <span className="stacked-cell"><Link className="text-link" to={row.to}>{row.title}</Link><small>{row.owner}</small></span>;
const ScoreCell = (row: Row) => <span className="score-cell"><PaceBar score={row.score} expected={row.expected} tone={row.tone} /><span className="score-cell__value">{row.scoreText}</span></span>;
const StatusCell = (row: Row) => <StatusBadge tone={row.tone} label={row.status} />;

/** Every objective that is behind, furthest first. */
export function AttentionPanel() {
  const data = useSession().data!, { quarter } = useScope(data), view = useQuarterView(data, quarter), [ref, size] = useMeasuredSize<HTMLDivElement>();
  const rows = useMemo(() => view.objectives.filter(o => STATUS_TONE[o.status] !== 'success').sort((a, b) => a.pace - b.pace)
    .map((o): Row => ({ id: o.objective.id, title: o.objective.title, owner: o.owner.name, to: `/objectives?quarter=${quarter}&objective=${o.objective.id}`, score: o.score, scoreText: round2(o.score).toFixed(2), expected: o.expected, status: o.status, tone: STATUS_TONE[o.status] })), [view, quarter]);
  return (
    <div ref={ref} className="panel-fill">
      {!rows.length ? <p className="trace-meta">No objective is behind.</p> : size.height > 0 && (
        <GridComponent id="needs-attention" dataSource={rows} height={Math.max(80, size.height - 44)} allowSelection={false} allowTextWrap gridLines="Horizontal">
          <ColumnsDirective>
            <ColumnDirective field="id" isPrimaryKey visible={false} />
            <ColumnDirective field="title" headerText="Objective" minWidth="120" template={TitleCell} />
            <ColumnDirective field="score" headerText="Score" width="130" template={ScoreCell} hideAtMedia="(min-width: 1200px)" />
            <ColumnDirective field="status" headerText="Status" width="118" template={StatusCell} />
          </ColumnsDirective>
        </GridComponent>
      )}
    </div>
  );
}
