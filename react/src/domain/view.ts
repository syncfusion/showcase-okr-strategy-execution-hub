// One quarter as every page and the assistant read it. Nothing here is stored; it is derived from the data.
import { goalScore, elapsedOn, initiativeProgress, keyResultScore, mean, okrStatus, paceOf, quarterInfo, round2, scheduleHealth, slipOf,
  type OkrStatus, type QuarterInfo, type ScheduleHealth } from './scoring.ts';
import type { Changes, CheckIn, Initiative, KeyResult, Objective, Person, Pillar, Stage, StrategyData } from './types.ts';

export interface Measured { score: number; expected: number; pace: number; status: OkrStatus }
export interface InitiativeView { initiative: Initiative; owner: Person; stages: Stage[]; slip: number; progress: number; health: ScheduleHealth; start: string; end: string }
export interface KeyResultView extends Measured { kr: KeyResult; owner: Person; current: number; checkIns: CheckIn[]; initiatives: InitiativeView[] }
export interface ObjectiveView extends Measured { objective: Objective; owner: Person; keyResults: KeyResultView[] }
export interface PillarView extends Measured { pillar: Pillar; objectives: ObjectiveView[] }
export interface QuarterView extends Measured { info: QuarterInfo; pillars: PillarView[]; objectives: ObjectiveView[]; keyResults: KeyResultView[]; initiatives: InitiativeView[]; unlinked: KeyResultView[] }

const linkKey = (l: { keyResultId: string; initiativeId: string }) => `${l.keyResultId}:${l.initiativeId}`;

/** Edited records replace the shipped ones in place; new ones go last. */
function upsert<T extends { id: string }>(shipped: T[], edited: T[]): T[] {
  const byId = new Map(edited.map(e => [e.id, e])), known = new Set(shipped.map(s => s.id));
  return [...shipped.map(s => byId.get(s.id) ?? s), ...edited.filter(e => !known.has(e.id))];
}

/** The shipped data with a visitor's changes on top. The baseline is never modified. */
export function applyChanges(data: StrategyData, changes: Changes): StrategyData {
  const replaced = new Set(changes.checkIns.map(c => c.id)), removed = new Set(changes.linksRemoved.map(linkKey));
  const goneInitiatives = new Set(changes.deletedInitiatives), goneReviews = new Set(changes.deletedReviews);
  const initiatives = upsert(data.initiatives, changes.initiatives).filter(i => !goneInitiatives.has(i.id));
  return {
    ...data,
    initiatives,
    stages: upsert(data.stages, changes.stages).filter(s => !goneInitiatives.has(s.initiativeId)),
    reviews: upsert(data.reviews, changes.reviews).filter(r => !goneReviews.has(r.id)),
    checkIns: [...data.checkIns.filter(c => !replaced.has(c.id)), ...changes.checkIns],
    links: [...data.links.filter(l => !removed.has(linkKey(l))), ...changes.linksAdded].filter(l => !goneInitiatives.has(l.initiativeId)),
  };
}

const measured = (score: number, expected: number, closed: boolean, type: Objective['type'] | null): Measured =>
  ({ score, expected, pace: paceOf(score, expected), status: okrStatus(score, expected, closed, type) });

export function initiativeViews(data: StrategyData): InitiativeView[] {
  const people = new Map(data.people.map(p => [p.id, p]));
  const byInitiative = Map.groupBy(data.stages, s => s.initiativeId);
  return data.initiatives.map(initiative => {
    const stages = byInitiative.get(initiative.id) ?? [], slip = slipOf(stages);
    return { initiative, owner: people.get(initiative.ownerId)!, stages, slip, progress: initiativeProgress(stages), health: scheduleHealth(initiative.status, slip),
      start: stages.reduce((a, s) => (a < s.start ? a : s.start), '9999-12-31'), end: stages.reduce((a, s) => (a > s.end ? a : s.end), '') };
  });
}

export function quarterView(data: StrategyData, quarter: string): QuarterView {
  const info = quarterInfo(quarter, data.demoToday);
  const people = new Map(data.people.map(p => [p.id, p]));
  const allInitiatives = initiativeViews(data), byId = new Map(allInitiatives.map(i => [i.initiative.id, i]));
  const checkIns = Map.groupBy(data.checkIns, c => c.keyResultId), links = Map.groupBy(data.links, l => l.keyResultId);
  const krsOf = Map.groupBy(data.keyResults, k => k.objectiveId);

  const objectives = data.objectives.filter(o => o.quarter === quarter).map((objective): ObjectiveView => {
    const expected = goalScore(objective.type) * info.elapsed;
    const keyResults = (krsOf.get(objective.id) ?? []).map((kr): KeyResultView => {
      const own = [...(checkIns.get(kr.id) ?? [])].sort((a, b) => a.date.localeCompare(b.date));
      const current = own.at(-1)?.value ?? kr.baseline;
      return { kr, owner: people.get(kr.ownerId)!, current, checkIns: own, ...measured(keyResultScore(kr, current), expected, info.closed, objective.type),
        initiatives: (links.get(kr.id) ?? []).flatMap(l => byId.get(l.initiativeId) ?? []) };
    });
    return { objective, owner: people.get(objective.ownerId)!, keyResults, ...measured(mean(keyResults.map(k => k.score)), expected, info.closed, objective.type) };
  });
  const average = (list: ObjectiveView[]) => measured(mean(list.map(o => o.score)), mean(list.map(o => o.expected)), info.closed, null);
  const pillars = [...data.pillars].sort((a, b) => a.order - b.order).map((pillar): PillarView => {
    const own = objectives.filter(o => o.objective.pillarId === pillar.id);
    return { pillar, objectives: own, ...average(own) };
  });
  const keyResults = objectives.flatMap(o => o.keyResults);
  return { info, pillars, objectives, keyResults, ...average(objectives),
    initiatives: allInitiatives.filter(i => i.start <= info.end && i.end >= info.start), unlinked: keyResults.filter(k => !k.initiatives.length) };
}

export interface TrendPoint { date: string; score: number; expected: number; value: number | null }
/** A key result's score and expected score at each check-in. */
export function keyResultTrend(view: QuarterView, item: KeyResultView, type: Objective['type']): TrendPoint[] {
  return item.checkIns.map(c => ({ date: c.date, score: round2(keyResultScore(item.kr, c.value)), expected: round2(goalScore(type) * elapsedOn(view.info, c.date)), value: c.value }));
}
/** The company score week by week. The last point is the as-of date, so it equals the headline. */
export function companyTrend(view: QuarterView): TrendPoint[] {
  const dates = [...new Set(view.keyResults.flatMap(k => k.checkIns.map(c => c.date)))].filter(d => d < view.info.asOf).sort().concat(view.info.asOf);
  return dates.map(date => ({ date, value: null,
    score: round2(mean(view.objectives.map(o => mean(o.keyResults.map(k => { const last = k.checkIns.findLast(c => c.date <= date); return last ? keyResultScore(k.kr, last.value) : 0; }))))),
    expected: round2(mean(view.objectives.map(o => goalScore(o.objective.type) * elapsedOn(view.info, date)))) }));
}
