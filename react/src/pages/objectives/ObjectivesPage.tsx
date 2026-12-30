import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { store, useNotify, useQuarterView, useScope, useSession } from '../../app/session.tsx';
import type { FilterChip } from '../../components/FilterBar.tsx';
import { ScopeFilters, runningQuarter } from '../../components/ScopeFilters.tsx';
import { PaceBar, Panel, StatusBadge } from '../../components/ui.tsx';
import { STATUS_TONE, round2 } from '../../domain/scoring.ts';
import { NO_FILTERS, treeRows } from '../../domain/tree.ts';
import { quarterView } from '../../domain/view.ts';
import { CheckInDialog, LinkDialog } from './dialogs.tsx';
import { StrategyTree } from './StrategyTree.tsx';
import { TracePanel } from './TracePanel.tsx';

const two = (value: number) => round2(value).toFixed(2);

export default function ObjectivesPage() {
  const session = useSession(), data = session.data!, baseline = session.baseline!, navigate = useNavigate(), notify = useNotify();
  const scope = useScope(data), { quarter, filters, selectedId, change } = scope, view = useQuarterView(data, quarter);
  const [dialog, setDialog] = useState<'check-in' | 'link' | null>(null);

  // Nothing chosen yet: open on the shipped key result that is furthest behind, so the page starts with a story.
  const opening = useMemo(() => {
    const shipped = quarterView(baseline, quarter), anchor = shipped.objectives.find(o => o.status === 'At risk' || o.status === 'Partial') ?? shipped.objectives[0];
    return anchor ? [...anchor.keyResults].sort((a, b) => a.pace - b.pace)[0].kr.id : null;
  }, [baseline, quarter]);
  const selected = selectedId ?? opening;
  const objective = view.objectives.find(o => o.objective.id === selected || o.keyResults.some(k => k.kr.id === selected)) ?? null;
  const item = objective?.keyResults.find(k => k.kr.id === selected) ?? null;

  const expansion = useRef(new Map<string, boolean>());
  const searching = Boolean(filters.search || filters.owner || filters.unlinked || filters.initiative);
  const rows = useMemo(() => treeRows(view, filters, id => expansion.current.get(id) ?? (id.startsWith('PIL-') || searching || id === objective?.objective.id || id === item?.kr.id)),
    // Selecting another row must not rebuild the tree, so the selection is read here but does not trigger it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [view, filters, searching]);

  const statuses = view.info.closed ? ['Delivered', 'Partial', 'Missed'] : ['On track', 'At risk', 'Off track'];
  const chips: FilterChip[] = filters.unlinked ? [{ label: 'Key results', value: 'Without an initiative', onRemove: () => change({ unlinked: false }) }] : [];
  const reset = () => { expansion.current.clear(); change({ quarter: runningQuarter(data), ...NO_FILTERS, selectedId: null }); };
  const onTrack = view.objectives.filter(o => STATUS_TONE[o.status] === 'success').length;

  function say(what: string) {
    const o = quarterView(store.getState().data!, quarter).objectives.find(x => x.objective.id === objective!.objective.id)!;
    notify(`${what} Objective is ${o.status}, score ${two(o.score)}.`);
  }
  const unlink = (initiativeId: string, name: string) => { if (item && store.unlinkInitiative({ keyResultId: item.kr.id, initiativeId }).ok) notify(`${name} is no longer linked.`); };
  const linked = new Set(item?.initiatives.map(i => i.initiative.id));

  return (
    <div className="page">
      <div className="page-header"><h1>Objectives &amp; Key Results</h1><p>Follow each objective to the key results, projects and people behind it.</p></div>
      <section className="company-line" aria-label="Company result">
        <span className="company-line__score">{two(view.score)}</span>
        <div className="company-line__bar"><PaceBar score={view.score} expected={view.expected} tone={STATUS_TONE[view.status]} /><span>Company score, {two(view.expected)} {view.info.closed ? 'was the goal' : 'expected by today'}</span></div>
        <StatusBadge tone={STATUS_TONE[view.status]} label={view.status} />
        <span>{onTrack} of {view.objectives.length} objectives {view.info.closed ? 'delivered' : 'on track'}</span>
        <button type="button" className="text-link" aria-pressed={filters.unlinked} onClick={() => change({ unlinked: !filters.unlinked })}>{view.unlinked.length} key results without an initiative</button>
      </section>
      <ScopeFilters data={data} scope={scope} statuses={statuses} searchHint="Title, ID or owner" chips={chips} onReset={() => expansion.current.clear()} onQuarter={() => expansion.current.clear()} />
      <div className="trace-layout">
        <Panel title="Strategy tree" note={view.info.closed ? 'Final scores for the quarter' : <span className="wide-only">The mark on each bar shows where the score should be today</span>}>
          {rows.length ? <StrategyTree rows={rows} selectedId={selected} onSelect={id => change({ selectedId: id })} onExpansion={(id, open) => expansion.current.set(id, open)} />
            : <div className="app-empty"><h3>Nothing matches these filters</h3><p>Try another owner, status or search.</p><ButtonComponent onClick={reset}>Reset filters</ButtonComponent></div>}
        </Panel>
        {objective && <TracePanel view={view} objective={objective} item={item} pillarName={data.pillars.find(p => p.id === objective.objective.pillarId)!.name}
          onSelect={id => change({ selectedId: id })} onCheckIn={() => setDialog('check-in')} onLink={() => setDialog('link')} onUnlink={unlink}
          onRoadmap={() => void navigate(`/roadmap?quarter=${quarter}${item ? `&kr=${item.kr.id}` : ''}`)} />}
      </div>
      {dialog === 'check-in' && item && <CheckInDialog item={item} onClose={() => setDialog(null)} onSaved={() => { setDialog(null); say('Check-in saved.'); }} />}
      {dialog === 'link' && item && <LinkDialog item={item} options={view.initiatives.filter(i => !linked.has(i.initiative.id))} onClose={() => setDialog(null)} onSaved={name => { setDialog(null); notify(`${name} is linked to this key result.`); }} />}
    </div>
  );
}
