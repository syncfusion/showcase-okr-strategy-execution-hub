// The one session model. Pages and the assistant read `data`; edits go through commands.
import { validateData } from '../domain/validate.ts';
import { checkIn, createInitiative, deleteInitiative, deleteReview, linkInitiative, saveReview, unlinkInitiative, updateInitiative, updateStage, type Result, type ReviewInput } from '../domain/commands.ts';
import { isoLabel } from '../domain/format.ts';
import { rollData, weeksSince } from '../domain/roll.ts';
import { NO_CHANGES, type Changes, type Link, type StrategyData } from '../domain/types.ts';
import { applyChanges } from '../domain/view.ts';
import type { Clock, SessionPersistence, StrategyRepository } from './ports.ts';

export interface SessionState {
  status: 'loading' | 'ready' | 'error'; error: string | null; notice: string | null;
  baseline: StrategyData | null; data: StrategyData | null; changes: Changes; layout: unknown; revision: number;
}
const START: SessionState = { status: 'loading', error: null, notice: null, baseline: null, data: null, changes: NO_CHANGES, layout: null, revision: 0 };
const edited = (changes: Changes): boolean => Object.values(changes).some(list => list.length > 0);
const NOT_KEPT = 'This browser is not saving changes. They will be lost when you close or reload the page.';

export class StrategyStore {
  private state: SessionState = START;
  private listeners = new Set<() => void>();
  private repository: StrategyRepository;
  private persistence: SessionPersistence;
  private clock: Clock;
  private sanitize: (html: string) => string;
  private source: StrategyData | null = null;
  /** How far the demo has moved. Fixed while the app is open, so nothing shifts under someone working. */
  private weeks = 0;
  private currentWeeks = (): number => weeksSince(this.source!.demoToday, this.clock.date());

  /** `sanitize` cleans review HTML both when it is saved and when a saved session is read back. */
  constructor(repository: StrategyRepository, persistence: SessionPersistence, clock: Clock, sanitize: (html: string) => string = html => html) { this.repository = repository; this.persistence = persistence; this.clock = clock; this.sanitize = sanitize; }

  getState = (): SessionState => this.state;
  subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private set(next: Partial<SessionState>) { this.state = { ...this.state, ...next }; this.listeners.forEach(listener => listener()); }

  async load(): Promise<void> {
    this.set({ status: 'loading', error: null });
    try {
      const value = await this.repository.load(), problem = validateData(value);
      if (problem) { this.set({ status: 'error', error: problem }); return; }
      this.source = value as StrategyData;
      const current = this.currentWeeks(), { overlay, notice } = this.persistence.load(this.source.datasetVersion);
      let changes: Changes = overlay ? { ...NO_CHANGES, ...overlay.changes } : NO_CHANGES;
      changes = { ...changes, reviews: changes.reviews.map(r => ({ ...r, bodyHtml: this.sanitize(r.bodyHtml) })) };
      // Saved edits stay in the week they were made, so they and the dates around them still agree. A layout alone does not.
      this.weeks = overlay && edited(changes) ? overlay.weeks : current;
      let baseline = rollData(this.source, this.weeks), data = applyChanges(baseline, changes), message = notice;
      if (overlay && validateData(data)) { this.weeks = current; changes = NO_CHANGES; data = baseline = rollData(this.source, current); message = 'Your saved changes could not be read, so the demo data was restored.'; this.persistence.clear(); }
      if (this.weeks < current) message = `Your saved changes keep the demo on ${isoLabel(baseline.demoToday)}. Reset to demo data to move to the current week.`;
      this.set({ status: 'ready', baseline, data, changes, layout: overlay?.layout ?? null, notice: message, revision: this.state.revision + 1 });
    } catch { this.set({ status: 'error', error: 'The strategy data could not be loaded.' }); }
  }

  private run(result: Result): Result {
    if (result.ok) this.commit(result.changes, this.state.layout);
    return result;
  }
  private commit(changes: Changes, layout: unknown) {
    const baseline = this.state.baseline!;
    const kept = this.persistence.save({ overlayVersion: 2, datasetVersion: baseline.datasetVersion, weeks: this.weeks, changes, layout, savedAt: new Date().toISOString() });
    this.set({ changes, layout, data: applyChanges(baseline, changes), revision: this.state.revision + 1, notice: kept ? this.state.notice : NOT_KEPT });
  }

  checkIn = (input: { keyResultId: string; value: number | null; note: string }): Result => this.run(checkIn(this.state.baseline!, this.state.changes, input));
  linkInitiative = (link: Link): Result => this.run(linkInitiative(this.state.baseline!, this.state.changes, link));
  unlinkInitiative = (link: Link): Result => this.run(unlinkInitiative(this.state.baseline!, this.state.changes, link));
  createInitiative = (input: Parameters<typeof createInitiative>[2]): Result => this.run(createInitiative(this.state.baseline!, this.state.changes, input));
  updateInitiative = (input: Parameters<typeof updateInitiative>[2]): Result => this.run(updateInitiative(this.state.baseline!, this.state.changes, input));
  deleteInitiative = (id: string): Result => this.run(deleteInitiative(this.state.baseline!, this.state.changes, id));
  updateStage = (input: Parameters<typeof updateStage>[2]): Result => this.run(updateStage(this.state.baseline!, this.state.changes, input));
  saveReview = (input: ReviewInput, publish = false): Result => this.run(saveReview(this.state.baseline!, this.state.changes, { ...input, bodyHtml: this.sanitize(input.bodyHtml) }, publish));
  deleteReview = (id: string): Result => this.run(deleteReview(this.state.baseline!, this.state.changes, id));
  saveLayout = (layout: unknown): void => this.commit(this.state.changes, layout);
  dismissNotice = (): void => this.set({ notice: null });
  hasEdits = (): boolean => { return edited(this.state.changes) || this.state.layout !== null; };
  /** Clears the edits and moves to the current week. */
  resetDemo = (): void => {
    this.persistence.clear(); this.weeks = this.currentWeeks();
    const baseline = rollData(this.source!, this.weeks);
    this.set({ changes: NO_CHANGES, layout: null, baseline, data: baseline, notice: null, revision: this.state.revision + 1 });
  };
}
