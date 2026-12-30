import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { ColumnDirective, ColumnsDirective, GridComponent, Inject, Page, Sort } from '@syncfusion/ej2-react-grids';
import { Map as MapIcon, Pencil, Plus } from 'lucide-react';
import { store, useNotify, useQuarterView, useScope, useSession } from '../../app/session.tsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { ScopeFilters } from '../../components/ScopeFilters.tsx';
import { Panel, StatusBadge } from '../../components/ui.tsx';
import { STATUS_NAMES } from '../../domain/commands.ts';
import { count, slipLabel } from '../../domain/format.ts';
import { HEALTH_TONE, type ScheduleHealth, type Tone } from '../../domain/scoring.ts';
import { NO_FILTERS, filterInitiatives, servedCounts } from '../../domain/tree.ts';
import { InitiativeDialog } from './InitiativeDialog.tsx';

export const HEALTHS: ScheduleHealth[] = ['On schedule', 'Slipping', 'Late', 'Blocked', 'Planned', 'Done'];
const URGENCY: Record<ScheduleHealth, number> = { Blocked: 0, Late: 1, Slipping: 2, 'On schedule': 3, Planned: 4, Done: 5 };
interface Row { id: string; name: string; owner: string; pillar: string; served: number; status: string; health: ScheduleHealth; urgency: number; slip: string; tone: Tone; progress: number; budget: number; spent: number; over: boolean }

const NameCell = (row: Row) => <span className="stacked-cell"><strong>{row.name}</strong><small>{row.owner}</small></span>;
const HealthCell = (row: Row) => <span className="stacked-cell"><StatusBadge tone={row.tone} label={row.health} /><small>{row.slip}</small></span>;
const SpentCell = (row: Row) => <span className="stacked-cell stacked-cell--end"><span>{`$${count(row.spent)}`}</span>{row.over && <small>Over budget</small>}</span>;

export default function InitiativesPage() {
  const data = useSession().data!, scope = useScope(data), { quarter, filters, change } = scope, view = useQuarterView(data, quarter), navigate = useNavigate(), notify = useNotify();
  const [editing, setEditing] = useState<string | 'new' | null>(null), [deleting, setDeleting] = useState<string | null>(null);
  const rows = useMemo(() => {
    const served = servedCounts(view), pillars = new Map(data.pillars.map(p => [p.id, p.name]));
    return filterInitiatives(view, filters).map((i): Row => ({ id: i.initiative.id, name: i.initiative.name, owner: i.owner.name, pillar: pillars.get(i.initiative.pillarId)!, served: served.get(i.initiative.id) ?? 0, status: STATUS_NAMES[i.initiative.status],
      health: i.health, urgency: URGENCY[i.health], slip: slipLabel(i.slip), tone: HEALTH_TONE[i.health], progress: i.progress, budget: i.initiative.budgetUsd, spent: i.initiative.spentUsd, over: i.initiative.spentUsd > i.initiative.budgetUsd }))
      .sort((a, b) => a.urgency - b.urgency || a.name.localeCompare(b.name));
  }, [view, filters, data.pillars]);
  const act = useRef((_id: string, _what: 'edit' | 'roadmap') => {});
  act.current = (id, what) => (what === 'edit' ? setEditing(id) : void navigate(`/roadmap?quarter=${quarter}&initiative=${id}`));
  const ActionCell = useMemo(() => (row: Row) => <span className="row-actions">
    <button type="button" className="app-shell-icon-button" title={`Edit ${row.name}`} aria-label={`Edit ${row.name}`} onClick={() => act.current(row.id, 'edit')}><Pencil size={16} aria-hidden="true" /></button>
    <button type="button" className="app-shell-icon-button" title={`Show ${row.name} on the roadmap`} aria-label={`Show ${row.name} on the roadmap`} onClick={() => act.current(row.id, 'roadmap')}><MapIcon size={16} aria-hidden="true" /></button></span>, []);
  const onRoadmap = () => { const p = new URLSearchParams(location.search); void navigate(`/roadmap?${p}`); };
  const narrow = innerWidth < 768;
  const doomed = data.initiatives.find(i => i.id === deleting), serves = view.keyResults.filter(k => k.initiatives.some(i => i.initiative.id === deleting)).length;
  return (
    <div className="page">
      <div className="page-header page-header--split"><div><h1>Initiatives</h1><p>The projects that move the key results, most urgent first.</p></div>
        <div className="page-actions"><ButtonComponent cssClass="e-outline icon-button" onClick={onRoadmap}><MapIcon size={16} aria-hidden="true" />View on roadmap</ButtonComponent><ButtonComponent isPrimary cssClass="icon-button" onClick={() => setEditing('new')}><Plus size={16} aria-hidden="true" />New initiative</ButtonComponent></div></div>
      <ScopeFilters data={data} scope={scope} statuses={HEALTHS} searchHint="Name, ID or owner" />
      <Panel title="Portfolio" note={`${rows.length} of ${view.initiatives.length} initiatives (projects) active in ${view.info.label}`}>
        {rows.length ? (
          <GridComponent id="initiative-grid" dataSource={rows} allowPaging pageSettings={{ pageSize: 12 }} allowSorting allowSelection={false} allowTextWrap gridLines="Horizontal">
            <ColumnsDirective>
              <ColumnDirective field="id" isPrimaryKey visible={false} />
              <ColumnDirective field="name" headerText="Initiative" minWidth="110" template={NameCell} />
              <ColumnDirective field="pillar" headerText="Pillar" width="150" hideAtMedia="(min-width: 1366px)" />
              <ColumnDirective field="served" headerText="Key results" width="92" format="N0" textAlign="Right" hideAtMedia="(min-width: 1200px)" />
              <ColumnDirective field="status" headerText="Status" width="106" hideAtMedia="(min-width: 1200px)" />
              <ColumnDirective field="urgency" headerText="Schedule" width="132" template={HealthCell} />
              <ColumnDirective field="progress" headerText="Progress" width="96" format="P1" textAlign="Right" hideAtMedia="(min-width: 768px)" />
              <ColumnDirective field="budget" headerText="Budget" width="108" format="C0" textAlign="Right" hideAtMedia="(min-width: 1024px)" />
              <ColumnDirective field="spent" headerText="Spent" width="108" textAlign="Right" template={SpentCell} hideAtMedia="(min-width: 1024px)" />
              <ColumnDirective headerText="Actions" width={narrow ? 76 : 100} template={ActionCell} allowSorting={false} textAlign="Center" />
            </ColumnsDirective>
            <Inject services={[Page, Sort]} />
          </GridComponent>
        ) : <div className="app-empty"><h3>No initiative matches these filters</h3><p>Try another quarter, owner or status.</p><ButtonComponent onClick={() => change({ ...NO_FILTERS })}>Reset filters</ButtonComponent></div>}
      </Panel>
      {editing && !deleting && <InitiativeDialog key={editing} data={data} initiative={data.initiatives.find(i => i.id === editing) ?? null} onClose={() => setEditing(null)} onDelete={() => setDeleting(editing)}
        onSaved={name => { const created = editing === 'new'; setEditing(null); notify(created ? `${name} created.` : `${name} saved.`); }} />}
      <ConfirmDialog open={!!doomed} title="Delete this initiative?" confirmLabel="Delete initiative" onCancel={() => setDeleting(null)} onConfirm={() => { const name = doomed!.name; store.deleteInitiative(doomed!.id); setDeleting(null); setEditing(null); notify(`${name} deleted.`); }}>
        {doomed?.name} and its stages are removed{serves ? `, and ${serves} key ${serves === 1 ? 'result loses' : 'results lose'} its support` : ''}. Reset to demo data brings the original back.
      </ConfirmDialog>
    </div>
  );
}
