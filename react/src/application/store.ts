// The one session model. Pages and the assistant read `data`; edits go through commands.
import { validateData } from '../domain/validate.ts';
import { checkIn, createInitiative, deleteInitiative, deleteReview, linkInitiative, saveReview, unlinkInitiative, updateInitiative, updateStage, type Result, type ReviewInput } from '../domain/commands.ts';
import { NO_CHANGES, type Changes, type Link, type StrategyData } from '../domain/types.ts';
import { applyChanges } from '../domain/view.ts';
import type { SessionPersistence, StrategyRepository } from './ports.ts';

export interface SessionState {
  status: 'loading' | 'ready' | 'error'; error: string | null; notice: string | null;
  baseline: StrategyData | null; data: StrategyData | null; changes: Changes; layout: unknown; revision: number;
}
const START: SessionState = { status: 'loading', error: null, notice: null, baseline: null, data: null, changes: NO_CHANGES, layout: null, revision: 0 };
const NOT_KEPT = 'This browser is not saving changes. They will be lost when you close or reload the page.';

export class StrategyStore {
  private state: SessionState = START;
  private listeners = new Set<() => void>();
  private repository: StrategyRepository;
  private persistence: SessionPersistence;
  private sanitize: (html: string) => string;

  /** `sanitize` cleans review HTML both when it is saved and when a saved session is read back. */
  constructor(repository: StrategyRepository, persistence: SessionPersistence, sanitize: (html: string) => string = html => html) { this.repository = repository; this.persistence = persistence; this.sanitize = sanitize; }

  getState = (): SessionState => this.state;
  subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private set(next: Partial<SessionState>) { this.state = { ...this.state, ...next }; this.listeners.forEach(listener => listener()); }

  async load(): Promise<void> {
    this.set({ status: 'loading', error: null });
    try {
      const value = await this.repository.load(), problem = validateData(value);
      if (problem) { this.set({ status: 'error', error: problem }); return; }
      const baseline = value as StrategyData, { overlay, notice } = this.persistence.load(baseline.datasetVersion);
      let changes: Changes = overlay ? { ...NO_CHANGES, ...overlay.changes } : NO_CHANGES;
      changes = { ...changes, reviews: changes.reviews.map(r => ({ ...r, bodyHtml: this.sanitize(r.bodyHtml) })) };
      let data = applyChanges(baseline, changes), message = notice;
      if (overlay && validateData(data)) { changes = NO_CHANGES; data = baseline; message = 'Your saved changes could not be read, so the demo data was restored.'; this.persistence.clear(); }
      this.set({ status: 'ready', baseline, data, changes, layout: overlay?.layout ?? null, notice: message, revision: this.state.revision + 1 });
    } catch { this.set({ status: 'error', error: 'The strategy data could not be loaded.' }); }
  }

  private run(result: Result): Result {
    if (result.ok) this.commit(result.changes, this.state.layout);
    return result;
  }
  private commit(changes: Changes, layout: unknown) {
    const baseline = this.state.baseline!;
    const kept = this.persistence.save({ overlayVersion: 1, datasetVersion: baseline.datasetVersion, changes, layout, savedAt: new Date().toISOString() });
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
  hasEdits = (): boolean => { return Object.values(this.state.changes).some(list => list.length > 0) || this.state.layout !== null; };
  resetDemo = (): void => {
    this.persistence.clear();
    this.set({ changes: NO_CHANGES, layout: null, data: this.state.baseline, notice: null, revision: this.state.revision + 1 });
  };
}
