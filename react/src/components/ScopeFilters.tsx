// The filters the objectives, initiatives and roadmap pages share. All of them live in the address.
import { useMemo } from 'react';
import { DropDownListComponent, MultiSelectComponent } from '@syncfusion/ej2-react-dropdowns';
import { TextBoxComponent } from '@syncfusion/ej2-react-inputs';
import { quarterOptions, type ScopeControls } from '../app/session.tsx';
import { quarterInfo } from '../domain/scoring.ts';
import { NO_FILTERS } from '../domain/tree.ts';
import type { StrategyData } from '../domain/types.ts';
import { FilterBar, FilterField, type FilterChip } from './FilterBar.tsx';

const ALL = 'all';
type Options = { [key: string]: object }[];
export const runningQuarter = (data: StrategyData): string => {
  const quarters = quarterOptions(data);
  return (quarters.find(q => !quarterInfo(data, q.value).closed) ?? quarters[0]).value;
};

export function QuarterField({ data, scope, onQuarter }: { data: StrategyData; scope: ScopeControls; onQuarter?: () => void }) {
  const quarters = useMemo(() => quarterOptions(data), [data]);
  return (
    <FilterField label="Quarter" size="period" htmlFor="filter-quarter"><DropDownListComponent id="filter-quarter" dataSource={quarters as unknown as Options} fields={{ text: 'text', value: 'value' }} value={scope.quarter} htmlAttributes={{ 'aria-label': 'Quarter' }}
      change={e => { if (e.isInteracted) { onQuarter?.(); scope.change({ quarter: String(e.value) }); } }} /></FilterField>
  );
}

export function ScopeFilters({ data, scope, statuses, searchHint, chips = [], onReset, onQuarter }: { data: StrategyData; scope: ScopeControls; statuses: string[]; searchHint: string; chips?: FilterChip[]; onReset?: () => void; onQuarter?: () => void }) {
  const { filters, change } = scope;
  const people = useMemo(() => [{ id: ALL, name: 'All owners' }, ...[...data.people].sort((a, b) => a.name.localeCompare(b.name))], [data.people]);
  const pillars = useMemo(() => [{ id: ALL, name: 'All pillars' }, ...data.pillars], [data.pillars]);
  const initiative = data.initiatives.find(i => i.id === filters.initiative);
  const shown: FilterChip[] = [...chips, ...(initiative ? [{ label: 'Initiative', value: initiative.name, onRemove: () => change({ initiative: null }) }] : [])];
  const running = runningQuarter(data), changed = scope.quarter !== running || shown.length > 0 || JSON.stringify(filters) !== JSON.stringify(NO_FILTERS);
  return (
    <FilterBar title="Show" chips={shown} canReset={changed} onReset={() => { onReset?.(); change({ quarter: running, ...NO_FILTERS, selectedId: null }); }}>
      <QuarterField data={data} scope={scope} onQuarter={onQuarter} />
      <FilterField label="Pillar" htmlFor="filter-pillar"><DropDownListComponent id="filter-pillar" dataSource={pillars as unknown as Options} fields={{ text: 'name', value: 'id' }} value={filters.pillar ?? ALL} popupWidth="260px" htmlAttributes={{ 'aria-label': 'Pillar' }}
        change={e => { if (e.isInteracted) change({ pillar: e.value === ALL ? null : String(e.value) }); }} /></FilterField>
      <FilterField label="Owner" htmlFor="filter-owner"><DropDownListComponent id="filter-owner" dataSource={people as unknown as Options} fields={{ text: 'name', value: 'id' }} value={filters.owner ?? ALL} allowFiltering filterBarPlaceholder="Search owners" htmlAttributes={{ 'aria-label': 'Owner' }}
        change={e => { if (e.isInteracted) change({ owner: e.value === ALL ? null : String(e.value) }); }} /></FilterField>
      <FilterField label="Status" htmlFor="filter-status"><MultiSelectComponent key={statuses.join()} id="filter-status" dataSource={statuses} value={filters.statuses} mode="Delimiter" placeholder="All statuses" htmlAttributes={{ 'aria-label': 'Status' }}
        change={e => { if (e.isInteracted) change({ statuses: (e.value as string[]) ?? [] }); }} /></FilterField>
      <FilterField label="Search" htmlFor="filter-search"><TextBoxComponent id="filter-search" value={filters.search} placeholder={searchHint} showClearButton htmlAttributes={{ 'aria-label': 'Search' }} change={e => { if (e.isInteracted) change({ search: e.value ?? '' }, true); }} /></FilterField>
    </FilterBar>
  );
}
