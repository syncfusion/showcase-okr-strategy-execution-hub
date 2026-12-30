// Browser implementations: the shipped JSON file, the visitor's date, and web storage for a visitor's edits.
import type { Clock, LoadedOverlay, Overlay, SessionPersistence, StrategyRepository } from '../application/ports.ts';

import { NO_CHANGES, type Changes } from '../domain/types.ts';

export const SESSION_KEY = 'okr-strategy-execution-hub_session_v1';

export class JsonStrategyRepository implements StrategyRepository {
  private url: string;
  constructor(url: string) { this.url = url; }
  async load(): Promise<unknown> {
    const response = await fetch(this.url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }
}

const pad = (n: number): string => String(n).padStart(2, '0');
export const localClock: Clock = { date: () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; } };

const isOverlay = (value: Overlay): boolean => value?.overlayVersion === 2 && typeof value.datasetVersion === 'string' && Number.isInteger(value.weeks) && value.weeks >= 0
  && !!value.changes && Object.keys(NO_CHANGES).every(key => Array.isArray({ ...NO_CHANGES, ...value.changes }[key as keyof Changes]));

/** Public profile: sessionStorage, private to the tab. Customer profile: localStorage, this browser only. */
export class WebStoragePersistence implements SessionPersistence {
  private storage: () => Storage;
  constructor(storage: () => Storage) { this.storage = storage; }
  load(datasetVersion: string): LoadedOverlay {
    try {
      const text = this.storage().getItem(SESSION_KEY);
      if (!text) return { overlay: null, notice: null };
      let overlay: Overlay | null = null;
      try { overlay = JSON.parse(text) as Overlay; } catch { /* handled below */ }
      if (overlay && isOverlay(overlay) && overlay.datasetVersion === datasetVersion) return { overlay, notice: null };
      this.clear();
      return { overlay: null, notice: 'The demo data was updated, so your earlier changes were cleared.' };
    } catch { return { overlay: null, notice: null }; }
  }
  save(overlay: Overlay): boolean {
    try { this.storage().setItem(SESSION_KEY, JSON.stringify(overlay)); return true; } catch { return false; }
  }
  clear(): void { try { this.storage().removeItem(SESSION_KEY); } catch { /* nothing was stored */ } }
}
