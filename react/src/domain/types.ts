// Entities of public/data/strategy.json, schema version 2. Dates are ISO calendar dates (YYYY-MM-DD).
export type Quarter = string; // '2026-Q4': a fixed key, not a date. Pages show QuarterInfo.label
export type Unit = 'percent' | 'days' | 'count' | 'usd' | 'rating';
export type ObjectiveType = 'committed' | 'aspirational';
export type InitiativeStatus = 'planned' | 'in-progress' | 'blocked' | 'done';

/** The company's own quarter. Its dates move with the rest of the data, so it need not match a calendar quarter. */
export interface QuarterDates { id: Quarter; start: string; end: string }
export interface Pillar { id: string; name: string; order: number }
export interface Person { id: string; name: string; role: string; department: string }
export interface Objective { id: string; pillarId: string; quarter: Quarter; title: string; type: ObjectiveType; ownerId: string; department: string }
export interface KeyResult { id: string; objectiveId: string; title: string; unit: Unit; baseline: number; target: number; ownerId: string }
export interface CheckIn { id: string; keyResultId: string; date: string; value: number; note: string | null }
export interface Initiative { id: string; name: string; pillarId: string; ownerId: string; status: InitiativeStatus; budgetUsd: number; spentUsd: number; description: string }
export interface Stage { id: string; initiativeId: string; name: string; start: string; end: string; baselineStart: string; baselineEnd: string; progress: number; dependsOn: string | null }
export interface Link { keyResultId: string; initiativeId: string }
export interface Review { id: string; quarter: Quarter; title: string; authorId: string; status: 'draft' | 'published'; bodyHtml: string; updatedAt: string; publishedAt: string | null }

export interface StrategyData {
  schemaVersion: number; datasetVersion: string; demoToday: string; quarters: QuarterDates[];
  pillars: Pillar[]; people: Person[]; objectives: Objective[]; keyResults: KeyResult[]; checkIns: CheckIn[];
  initiatives: Initiative[]; stages: Stage[]; links: Link[]; reviews: Review[];
}

/** A visitor's edits, kept apart from the shipped fixture. */
export interface Changes {
  checkIns: CheckIn[]; linksAdded: Link[]; linksRemoved: Link[];
  initiatives: Initiative[]; stages: Stage[]; deletedInitiatives: string[];
  reviews: Review[]; deletedReviews: string[];
}
export const NO_CHANGES: Changes = { checkIns: [], linksAdded: [], linksRemoved: [], initiatives: [], stages: [], deletedInitiatives: [], reviews: [], deletedReviews: [] };
