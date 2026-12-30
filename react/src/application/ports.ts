// What the application needs from outside. Adapters implement these; a customer can replace any of them.
import type { Changes, StrategyData } from '../domain/types.ts';
import type { TreeFilters } from '../domain/tree.ts';
import type { QuarterView } from '../domain/view.ts';

export interface StrategyRepository { load(): Promise<unknown> }
/** The visitor's calendar date, YYYY-MM-DD. */
export interface Clock { date(): string }

export interface Overlay { overlayVersion: 2; datasetVersion: string; /** How far the demo had moved when the edits were made. */ weeks: number; changes: Changes; layout: unknown; savedAt: string }
export type LoadedOverlay = { overlay: Overlay | null; notice: string | null };
export interface SessionPersistence {
  load(datasetVersion: string): LoadedOverlay;
  /** False when the browser refused; the app then keeps working in memory. */
  save(overlay: Overlay): boolean;
  clear(): void;
}

export interface AssistantRequest {
  schemaVersion: number; datasetVersion: string; sessionRevision: number; asOfDate: string; quarter: string;
  filters: TreeFilters; selectedId: string | null; prompt: string; snapshot: { view: QuarterView; data: StrategyData };
}
export interface ReviewSuggestion { type: 'reviewDraft'; title: string; bodyHtml: string }
export interface AssistantAnswer { text: string; scope: string; evidenceIds: string[]; suggestion: ReviewSuggestion | null }
export interface AssistantProvider { answer(request: AssistantRequest, signal: AbortSignal): Promise<AssistantAnswer> }
