// Composition: which repository, storage and assistant this build uses, and the hooks pages read them with.
import { createContext, use, useCallback, useMemo, useSyncExternalStore } from 'react';
import { useSearchParams } from 'react-router-dom';
import { JsonStrategyRepository, WebStoragePersistence, localClock } from '../adapters/browserAdapters.ts';
import { SampleAssistant } from '../adapters/sampleAssistant.ts';
import type { AssistantProvider } from '../application/ports.ts';
import { StrategyStore, type SessionState } from '../application/store.ts';
import { quarterChoice } from '../domain/format.ts';
import { quarterInfo } from '../domain/scoring.ts';
import { NO_FILTERS, type TreeFilters } from '../domain/tree.ts';
import { SanitizeHtmlHelper } from '@syncfusion/ej2-base'; // transitive: never add ej2-base to package.json
import type { StrategyData } from '../domain/types.ts';
import { quarterView, type QuarterView } from '../domain/view.ts';

const customer = import.meta.env.VITE_APP_PROFILE === 'customer';
export const store = new StrategyStore(new JsonStrategyRepository(`${import.meta.env.BASE_URL}data/strategy.json`), new WebStoragePersistence(() => (customer ? localStorage : sessionStorage)), localClock, html => SanitizeHtmlHelper.sanitize(html));
export const assistant: AssistantProvider = new SampleAssistant();
export const KEPT_WHERE = customer ? 'Your changes stay in this browser.' : 'Your changes stay in this tab.';

export const useSession = (): SessionState => useSyncExternalStore(store.subscribe, store.getState);

export const NotifyContext = createContext<(message: string) => void>(() => {});
export const useNotify = () => use(NotifyContext);

/** The quarters the data covers, newest first. */
export const quarterOptions = (data: StrategyData): { value: string; text: string }[] =>
  data.quarters.map(q => ({ value: q.id, text: quarterChoice(quarterInfo(data, q.id)) })).sort((a, b) => b.value.localeCompare(a.value));

export interface Scope { quarter: string; filters: TreeFilters; selectedId: string | null }
/** Quarter, filters and selection live in the address, so a trace can be shared and survives a reload. */
export interface ScopeControls extends Scope { change: (next: Partial<TreeFilters> & { quarter?: string; selectedId?: string | null }, replace?: boolean) => void }
export function useScope(data: StrategyData | null): ScopeControls {
  const [params, setParams] = useSearchParams();
  const scope = useMemo((): Scope => {
    const options = data ? quarterOptions(data).map(o => o.value) : [], asked = params.get('quarter') ?? '';
    const quarter = options.includes(asked) ? asked : options.find(q => data && !quarterInfo(data, q).closed) ?? options[0] ?? '';
    const known = (list: { id: string }[] | undefined, id: string | null) => (id && list?.some(x => x.id === id) ? id : null);
    const kr = params.get('kr'), objective = params.get('objective');
    const inQuarter = (id: string | null) => data?.objectives.find(o => o.id === id)?.quarter === quarter;
    const selectedKr = data?.keyResults.find(k => k.id === kr);
    return { quarter, selectedId: selectedKr && inQuarter(selectedKr.objectiveId) ? kr : inQuarter(objective) ? objective : null,
      filters: { ...NO_FILTERS, pillar: known(data?.pillars, params.get('pillar')), owner: known(data?.people, params.get('owner')), initiative: known(data?.initiatives, params.get('initiative')),
        statuses: params.get('status')?.split(',').filter(Boolean) ?? [], unlinked: params.get('trace') === 'unlinked', search: params.get('q') ?? '' } };
  }, [data, params]);
  const change = useCallback((next: Partial<TreeFilters> & { quarter?: string; selectedId?: string | null }, replace = false) => setParams(old => {
    const p = new URLSearchParams(old), put = (key: string, value: string | null | undefined) => (value ? p.set(key, value) : p.delete(key));
    if (next.quarter !== undefined) { put('quarter', next.quarter); ['kr', 'objective', 'status'].forEach(k => p.delete(k)); }
    if (next.pillar !== undefined) put('pillar', next.pillar);
    if (next.owner !== undefined) put('owner', next.owner);
    if (next.statuses !== undefined) put('status', next.statuses.join(','));
    if (next.initiative !== undefined) put('initiative', next.initiative);
    if (next.unlinked !== undefined) put('trace', next.unlinked ? 'unlinked' : null);
    if (next.search !== undefined) put('q', next.search);
    if (next.selectedId !== undefined) { p.delete('kr'); p.delete('objective'); if (next.selectedId) p.set(next.selectedId.startsWith('KR-') ? 'kr' : 'objective', next.selectedId); }
    return p;
  }, { replace }), [setParams]);
  return { ...scope, change };
}
export const useQuarterView = (data: StrategyData, quarter: string): QuarterView => useMemo(() => quarterView(data, quarter), [data, quarter]);
