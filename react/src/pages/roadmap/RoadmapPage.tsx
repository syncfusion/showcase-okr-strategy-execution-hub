import { Suspense, lazy, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { CalendarCog, Target } from 'lucide-react';
import { store, useNotify, useQuarterView, useScope, useSession } from '../../app/session.tsx';
import { LoadingState } from '../../components/LoadingState.tsx';
import { ScopeFilters } from '../../components/ScopeFilters.tsx';
import { Panel } from '../../components/ui.tsx';
import { slipLabel } from '../../domain/format.ts';
import type { ScheduleHealth } from '../../domain/scoring.ts';
import { NO_FILTERS, filterInitiatives } from '../../domain/tree.ts';
import { initiativeViews } from '../../domain/view.ts';
import { StageDialog } from './StageDialog.tsx';

const RoadmapGantt = lazy(() => import('../../components/RoadmapGantt.tsx'));
const HEALTHS: ScheduleHealth[] = ['On schedule', 'Slipping', 'Late', 'Blocked', 'Planned', 'Done'];
const LEGEND = <span className="legend">{[['plan', 'Original plan'], ['success', 'On schedule or done'], ['warning', 'Slipping'], ['danger', 'Late or blocked'], ['info', 'Planned']].map(([tone, label]) => <span key={tone} className="legend__item"><span className={`legend__swatch legend__swatch--${tone}`} />{label}</span>)}</span>;

export default function RoadmapPage() {
  const data = useSession().data!, scope = useScope(data), { quarter, filters, selectedId, change } = scope, view = useQuarterView(data, quarter), navigate = useNavigate(), notify = useNotify();
  const kr = view.keyResults.find(k => k.kr.id === selectedId) ?? null;
  const shown = useMemo(() => filterInitiatives(view, filters, kr?.kr.id), [view, filters, kr?.kr.id]);
  const [chosen, setChosen] = useState<string | null>(null), [editing, setEditing] = useState<string | null>(null), expansion = useRef(new Map<string, boolean>());
  const stage = data.stages.find(s => s.id === chosen) ?? null, initiative = shown.find(i => i.initiative.id === (stage?.initiativeId ?? chosen ?? filters.initiative)) ?? null;
  const open = data.stages.find(s => s.id === editing), focused = Boolean(kr || filters.initiative), done = initiative?.initiative.status === 'done';

  const report = (stageId: string) => {
    const next = store.getState().data!, id = next.stages.find(s => s.id === stageId)!.initiativeId, i = initiativeViews(next).find(x => x.initiative.id === id)!;
    notify(`Saved. ${i.initiative.name} is now ${i.health.toLowerCase()}${i.slip ? `, ${slipLabel(i.slip).toLowerCase()}` : ''}.`);
  };
  const edit = (id: string, next: { start: string; end: string; progress: number }) => {
    const before = data.stages.find(s => s.id === id);
    if (before && before.start === next.start && before.end === next.end && before.progress === next.progress) return;
    const result = store.updateStage({ id, ...next });
    if (result.ok) report(id); else notify(`Not moved. ${Object.values(result.errors)[0]}`);
  };
  const showServed = () => { const p = new URLSearchParams({ quarter }); if (initiative) p.set('initiative', initiative.initiative.id); else if (filters.pillar) p.set('pillar', filters.pillar); void navigate(`/objectives?${p}`); };
  return (
    <div className="page">
      <div className="page-header page-header--split"><div><h1>Execution Roadmap</h1><p>What slips, and what it affects. Drag a stage, or select it and choose Edit stage.</p></div>
        <div className="page-actions"><ButtonComponent cssClass="e-outline icon-button" onClick={showServed}><Target size={16} aria-hidden="true" />Show key results served</ButtonComponent>
          <ButtonComponent isPrimary cssClass="icon-button" disabled={!stage || done} onClick={() => setEditing(stage!.id)}><CalendarCog size={16} aria-hidden="true" />Edit stage</ButtonComponent></div></div>
      <ScopeFilters data={data} scope={scope} statuses={HEALTHS} searchHint="Name, ID or owner" onReset={() => expansion.current.clear()} chips={kr ? [{ label: 'Key result', value: kr.kr.title, onRemove: () => change({ selectedId: null }) }] : []} />
      <Panel title="Schedule" note={LEGEND} actions={<span className="selection-note" aria-live="polite">{initiative ? `${initiative.initiative.name}${stage ? `, ${stage.name}` : ''}${done ? ' (done, so its stages are final)' : ''}` : ''}</span>}>
        {shown.length ? (
          <Suspense fallback={<LoadingState label="Loading schedule…" />}>
            <RoadmapGantt key={`${quarter}${JSON.stringify(filters)}${kr?.kr.id ?? ''}`} data={data} shown={shown} isExpanded={(id, kind) => expansion.current.get(id) ?? (kind === 'pillar' || focused)} onExpansion={(id, isOpen) => expansion.current.set(id, isOpen)}
              onSelect={(id, kind) => setChosen(kind === 'pillar' ? null : id)} onOpen={id => { setChosen(id); const owner = data.initiatives.find(i => i.id === data.stages.find(s => s.id === id)?.initiativeId); if (owner?.status !== 'done') setEditing(id); }} onEdit={edit} />
          </Suspense>
        ) : <div className="app-empty"><h3>No initiative matches these filters</h3><p>{kr ? 'No initiative serves this key result yet.' : 'Try another quarter, owner or status.'}</p><ButtonComponent onClick={() => change({ ...NO_FILTERS, selectedId: null })}>Reset filters</ButtonComponent></div>}
      </Panel>
      {open && <StageDialog stage={open} initiative={data.initiatives.find(i => i.id === open.initiativeId)!.name} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); report(open.id); }} />}
    </div>
  );
}
