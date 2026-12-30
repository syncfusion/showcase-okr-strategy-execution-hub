// The strategy tree as flat rows with parent IDs, filtered. A match keeps its ancestors and its own branch.
import { HEALTH_TONE, STATUS_TONE, round2, type Tone } from './scoring.ts';
import type { InitiativeView, KeyResultView, ObjectiveView, QuarterView } from './view.ts';

export interface TreeFilters { pillar: string | null; owner: string | null; statuses: string[]; unlinked: boolean; search: string; initiative: string | null }
export const NO_FILTERS: TreeFilters = { pillar: null, owner: null, statuses: [], unlinked: false, search: '', initiative: null };

export type RowKind = 'pillar' | 'objective' | 'key-result' | 'initiative';
export interface TreeRow {
  rowId: string; parentId: string | null; kind: RowKind; refId: string; keyResultId: string | null; objectiveId: string | null;
  title: string; owner: string; type: string; score: number | null; expected: number | null; pace: number | null; progress: number | null;
  scoreText: string; paceText: string; status: string; tone: Tone; expanded: boolean; hasChildren: boolean;
}

/** Objectives and key results that pass the filters, with matching branches intact. */
export function filterObjectives(view: QuarterView, f: TreeFilters): { item: ObjectiveView; keyResults: KeyResultView[] }[] {
  const needle = f.search.trim().toLowerCase();
  const says = (...texts: string[]) => !needle || texts.some(t => t.toLowerCase().includes(needle));
  return view.objectives.flatMap(item => {
    const o = item.objective;
    if (f.pillar && o.pillarId !== f.pillar) return [];
    if (f.statuses.length && !f.statuses.includes(item.status)) return [];
    const wholeBranch = (!f.owner || o.ownerId === f.owner) && says(o.id, o.title, item.owner.name);
    const keyResults = item.keyResults.filter(k => {
      if (f.unlinked && k.initiatives.length) return false;
      if (f.initiative && !k.initiatives.some(i => i.initiative.id === f.initiative)) return false;
      if (wholeBranch) return true;
      const own = (!f.owner || k.kr.ownerId === f.owner) && says(k.kr.id, k.kr.title, k.owner.name);
      return own || k.initiatives.some(i => (!f.owner || i.initiative.ownerId === f.owner) && says(i.initiative.id, i.initiative.name, i.owner.name));
    });
    return keyResults.length ? [{ item, keyResults }] : [];
  });
}

/** The quarter's initiatives that pass the same filters, with schedule health as the status. */
export function filterInitiatives(view: QuarterView, f: TreeFilters, keyResultId: string | null = null): InitiativeView[] {
  const needle = f.search.trim().toLowerCase(), served = keyResultId ? new Set(view.keyResults.find(k => k.kr.id === keyResultId)?.initiatives.map(i => i.initiative.id)) : null;
  return view.initiatives.filter(i => (!f.pillar || i.initiative.pillarId === f.pillar) && (!f.owner || i.initiative.ownerId === f.owner) && (!f.statuses.length || f.statuses.includes(i.health))
    && (!f.initiative || i.initiative.id === f.initiative) && (!served || served.has(i.initiative.id)) && (!needle || [i.initiative.id, i.initiative.name, i.owner.name].some(t => t.toLowerCase().includes(needle))));
}
/** How many of the quarter's key results each initiative serves. */
export const servedCounts = (view: QuarterView): Map<string, number> => {
  const counts = new Map<string, number>();
  for (const k of view.keyResults) for (const i of k.initiatives) counts.set(i.initiative.id, (counts.get(i.initiative.id) ?? 0) + 1);
  return counts;
};

export function treeRows(view: QuarterView, filters: TreeFilters, isExpanded: (rowId: string) => boolean): TreeRow[] {
  const rows: TreeRow[] = [], kept = filterObjectives(view, filters);
  const okr = (m: { score: number; expected: number; pace: number; status: string }) => ({ score: m.score, expected: m.expected, pace: m.pace, progress: null,
    scoreText: round2(m.score).toFixed(2), paceText: round2(m.pace).toFixed(2), status: m.status, tone: STATUS_TONE[m.status as keyof typeof STATUS_TONE] });
  for (const p of view.pillars) {
    const own = kept.filter(k => k.item.objective.pillarId === p.pillar.id);
    if (!own.length) continue;
    rows.push({ rowId: p.pillar.id, parentId: null, kind: 'pillar', refId: p.pillar.id, keyResultId: null, objectiveId: null, title: p.pillar.name, owner: '', type: '', ...okr(p), expanded: isExpanded(p.pillar.id), hasChildren: true });
    for (const { item, keyResults } of own) {
      const o = item.objective;
      rows.push({ rowId: o.id, parentId: p.pillar.id, kind: 'objective', refId: o.id, keyResultId: null, objectiveId: o.id, title: o.title, owner: item.owner.name,
        type: o.type === 'committed' ? 'Committed' : 'Aspirational', ...okr(item), expanded: isExpanded(o.id), hasChildren: true });
      for (const k of keyResults) {
        rows.push({ rowId: k.kr.id, parentId: o.id, kind: 'key-result', refId: k.kr.id, keyResultId: k.kr.id, objectiveId: o.id, title: k.kr.title, owner: k.owner.name, type: '', ...okr(k), expanded: isExpanded(k.kr.id), hasChildren: k.initiatives.length > 0 });
        for (const i of k.initiatives) rows.push({ rowId: `${k.kr.id}:${i.initiative.id}`, parentId: k.kr.id, kind: 'initiative', refId: i.initiative.id, keyResultId: k.kr.id, objectiveId: o.id,
          title: i.initiative.name, owner: i.owner.name, type: '', score: null, expected: null, pace: null, progress: i.progress, scoreText: `${(i.progress * 100).toFixed(1)}%`, paceText: '',
          status: i.health, tone: HEALTH_TONE[i.health], expanded: false, hasChildren: false });
      }
    }
  }
  return rows;
}
