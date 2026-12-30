import { useMemo, useRef } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { ColumnDirective, ColumnsDirective, GridComponent } from '@syncfusion/ej2-react-grids';
import { ChevronRight, ClipboardCheck, Link2, Map as MapIcon, Unlink } from 'lucide-react';
import { TrendChart } from '../../components/TrendChart.tsx';
import { PaceBar, Panel, StatusBadge } from '../../components/ui.tsx';
import { isoLabel, unitValue } from '../../domain/format.ts';
import { HEALTH_TONE, STATUS_TONE, round2, type Tone } from '../../domain/scoring.ts';
import { keyResultTrend, type KeyResultView, type Measured, type ObjectiveView, type QuarterView } from '../../domain/view.ts';

const two = (value: number) => round2(value).toFixed(2);

function Standing({ item, caption }: { item: Measured; caption: string }) {
  const tone = STATUS_TONE[item.status];
  return (
    <div className="standing">
      <div className="standing__line"><span className="standing__score">{two(item.score)}</span><StatusBadge tone={tone} label={item.status} /></div>
      <PaceBar score={item.score} expected={item.expected} tone={tone} />
      <p className="standing__caption">{caption}</p>
    </div>
  );
}

interface InitiativeRow { id: string; name: string; owner: string; health: string; tone: Tone; progress: string }
const NameCell = (row: InitiativeRow) => <span className="stacked-cell"><strong>{row.name}</strong><small>{row.owner}</small></span>;
const HealthCell = (row: InitiativeRow) => <span className="stacked-cell"><StatusBadge tone={row.tone} label={row.health} /><small>{row.progress} complete</small></span>;

export interface TracePanelProps {
  view: QuarterView; objective: ObjectiveView; item: KeyResultView | null; pillarName: string;
  onSelect: (id: string) => void; onCheckIn: () => void; onLink: () => void; onUnlink: (initiativeId: string, name: string) => void; onRoadmap: () => void;
}
export function TracePanel({ view, objective, item, pillarName, onSelect, onCheckIn, onLink, onUnlink, onRoadmap }: TracePanelProps) {
  const closed = view.info.closed, asOf = closed ? 'at the close' : 'expected by today';
  return (
    <Panel title={item ? 'Key result' : 'Objective'} className="trace-panel">
      <nav className="trace-path" aria-label="Strategy trace">
        <span>{pillarName}</span><ChevronRight size={14} aria-hidden="true" />
        {item ? <button type="button" className="text-link" onClick={() => onSelect(objective.objective.id)}>{objective.objective.title}</button> : <strong>{objective.objective.title}</strong>}
      </nav>
      {item ? <>
        <h3 className="trace-title">{item.kr.title}</h3>
        <p className="trace-meta">{item.owner.name}, {item.owner.role}</p>
        <Standing item={item} caption={`${two(item.expected)} ${asOf}. Pace ${two(item.pace)}.`} />
        <dl className="facts"><div><dt>Baseline</dt><dd>{unitValue(item.kr.baseline, item.kr.unit)}</dd></div><div><dt>Current</dt><dd>{unitValue(item.current, item.kr.unit)}</dd></div><div><dt>Target</dt><dd>{unitValue(item.kr.target, item.kr.unit)}</dd></div></dl>
        <LastNote item={item} />
        {closed ? <p className="trace-meta">{view.info.label} is closed, so its results are final.</p>
          : <ButtonComponent isPrimary cssClass="icon-button" onClick={onCheckIn}><ClipboardCheck size={16} aria-hidden="true" />Check in</ButtonComponent>}
        <h4 className="trace-heading">Weekly progress</h4>
        <TrendChart key={item.kr.id} id="key-result-trend" points={keyResultTrend(view, item, objective.objective.type)} describe={v => unitValue(v, item.kr.unit)} label={`Weekly score of ${item.kr.title} against its expected pace`} />
        <div className="trace-row"><h4 className="trace-heading">Initiatives behind it</h4>{!closed && <ButtonComponent cssClass="e-outline e-small icon-button" onClick={onLink}><Link2 size={14} aria-hidden="true" />Link initiative</ButtonComponent>}</div>
        {item.initiatives.length ? <>
          <InitiativeGrid key={item.kr.id} item={item} readOnly={closed} onUnlink={onUnlink} />
          <ButtonComponent cssClass="e-flat e-small icon-button" onClick={onRoadmap}><MapIcon size={14} aria-hidden="true" />Open in roadmap</ButtonComponent>
        </> : <p className="trace-gap">No initiative serves this key result yet.</p>}
      </> : <>
        <p className="trace-meta">{objective.owner.name}, {objective.owner.role}. {objective.objective.type === 'committed' ? 'Committed: the goal is 1.00.' : 'Aspirational: the goal is 0.70.'}</p>
        <Standing item={objective} caption={`${two(objective.expected)} ${asOf}. Pace ${two(objective.pace)}.`} />
        <h4 className="trace-heading">How the score is made</h4>
        <p className="trace-meta">The average of its key results: ({objective.keyResults.map(k => two(k.score)).join(' + ')}) ÷ {objective.keyResults.length} = {two(objective.score)}</p>
        <ul className="kr-list">{objective.keyResults.map(k => (
          <li key={k.kr.id}><button type="button" className="kr-list__item" onClick={() => onSelect(k.kr.id)}><span>{k.kr.title}</span><span className="kr-list__score">{two(k.score)} <StatusBadge tone={STATUS_TONE[k.status]} label={k.status} /></span></button></li>
        ))}</ul>
      </>}
    </Panel>
  );
}

function LastNote({ item }: { item: KeyResultView }) {
  const last = item.checkIns.at(-1);
  if (!last) return <p className="trace-meta">No check-in yet.</p>;
  return <p className="trace-meta">Last check-in {isoLabel(last.date)}{last.note ? `: ${last.note}` : '.'}</p>;
}

function InitiativeGrid({ item, readOnly, onUnlink }: { item: KeyResultView; readOnly: boolean; onUnlink: (initiativeId: string, name: string) => void }) {
  const unlink = useRef(onUnlink);
  unlink.current = onUnlink;
  const rows = useMemo(() => item.initiatives.map((i): InitiativeRow => ({ id: i.initiative.id, name: i.initiative.name, owner: i.owner.name, health: i.health, tone: HEALTH_TONE[i.health], progress: `${(i.progress * 100).toFixed(1)}%` })), [item]);
  const ActionCell = useMemo(() => (row: InitiativeRow) => <button type="button" className="app-shell-icon-button" title={`Unlink ${row.name}`} aria-label={`Unlink ${row.name}`} onClick={() => unlink.current(row.id, row.name)}><Unlink size={16} aria-hidden="true" /></button>, []);
  return (
    <GridComponent id="linked-initiatives" dataSource={rows} allowSelection={false} allowTextWrap gridLines="Horizontal">
      <ColumnsDirective>
        <ColumnDirective field="id" isPrimaryKey visible={false} />
        <ColumnDirective field="name" headerText="Initiative" minWidth="120" template={NameCell} />
        <ColumnDirective field="health" headerText="Schedule" width="130" template={HealthCell} />
        <ColumnDirective headerText="" width="64" visible={!readOnly} template={ActionCell} textAlign="Center" />
      </ColumnsDirective>
    </GridComponent>
  );
}
