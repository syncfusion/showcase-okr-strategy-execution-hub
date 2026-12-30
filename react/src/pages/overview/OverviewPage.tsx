import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { ClipboardList, Gauge, LayoutGrid, Target, Unlink, type LucideIcon } from 'lucide-react';
import { store, useNotify, useQuarterView, useScope, useSession } from '../../app/session.tsx';
import { FilterBar } from '../../components/FilterBar.tsx';
import { QuarterField, runningQuarter } from '../../components/ScopeFilters.tsx';
import { PaceBar } from '../../components/ui.tsx';
import { STATUS_TONE, round2, type Tone } from '../../domain/scoring.ts';
import { isDefaultLayout, PanelBoard } from './PanelBoard.tsx';

const two = (value: number) => round2(value).toFixed(2);

function KpiCard({ label, value, note, icon: Icon, tone, to, action }: { label: string; value: string; note: ReactNode; icon: LucideIcon; tone: Tone; to?: string; action?: string }) {
  const body = <><span className={`kpi-card__icon kpi-card__icon--${tone}`}><Icon size={18} aria-hidden="true" /></span><span className="kpi-card__label">{label}</span><span className="kpi-card__value">{value}</span><span className="kpi-card__note">{note}</span></>;
  return to ? <Link to={to} className="e-card kpi-card kpi-card--link" aria-label={`${action}: ${value}`}>{body}</Link> : <div className="e-card kpi-card">{body}</div>;
}

export default function OverviewPage() {
  const session = useSession(), data = session.data!, scope = useScope(data), view = useQuarterView(data, scope.quarter), notify = useNotify();
  const good = view.info.closed ? 'Delivered' : 'On track', onTrack = view.objectives.filter(o => o.status === good).length, total = view.objectives.length;
  const late = view.initiatives.filter(i => i.health === 'Late' || i.health === 'Blocked').length, gaps = view.unlinked.length, running = runningQuarter(data), q = `quarter=${view.info.quarter}`;
  return (
    <div className="page">
      <div className="page-header page-header--split">
        <div><h1>Executive Overview</h1><p>{view.info.closed ? `Final results for ${view.info.label}.` : 'Are we on pace, and what needs attention?'}</p></div>
        <ButtonComponent cssClass="e-outline icon-button" disabled={isDefaultLayout(session.layout)} onClick={() => { store.saveLayout(null); notify('Panels are back in their default places.'); }}><LayoutGrid size={16} aria-hidden="true" />Reset layout</ButtonComponent>
      </div>
      <FilterBar title="Show" canReset={scope.quarter !== running} onReset={() => scope.change({ quarter: running })}><QuarterField data={data} scope={scope} /></FilterBar>
      <div className="kpi-grid">
        <KpiCard label="Company OKR score" value={two(view.score)} icon={Gauge} tone={STATUS_TONE[view.status]} note={<><PaceBar score={view.score} expected={view.expected} tone={STATUS_TONE[view.status]} />{view.status}, {two(view.expected)} {view.info.closed ? 'was the goal' : 'expected today'}</>} />
        <KpiCard label={view.info.closed ? 'Objectives delivered' : 'Objectives on track'} value={`${onTrack} of ${total}`} icon={Target} tone={onTrack === total ? 'success' : 'warning'} note={`${total - onTrack} ${view.info.closed ? 'fell short' : 'need attention'}`} to={`/objectives?${q}&status=${encodeURIComponent(good)}`} action="Review objectives on track" />
        <KpiCard label="Key results without an initiative" value={String(gaps)} icon={Unlink} tone={gaps ? 'warning' : 'success'} note={`Of ${view.keyResults.length} key results`} to={`/objectives?${q}&trace=unlinked`} action="Find key results without an initiative" />
        <KpiCard label="Initiatives late or blocked" value={String(late)} icon={ClipboardList} tone={late ? 'danger' : 'success'} note={`Of ${view.initiatives.length} initiatives (projects) in the quarter`} to={`/initiatives?${q}&status=Late,Blocked`} action="Review late or blocked initiatives" />
      </div>
      <PanelBoard key={session.layout === null ? 'default' : 'mine'} />
    </div>
  );
}
