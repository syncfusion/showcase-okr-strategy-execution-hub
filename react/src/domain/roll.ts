// Moves the demo forward by whole weeks, so its "today" is the most recent Tuesday. The quarters move with the rest,
// so every score, pace and status stays as designed and weekdays keep lining up. Only named date fields move:
// IDs, titles, notes and review text never do.
import { daysBetween } from './scoring.ts';
import type { StrategyData } from './types.ts';

const addDays = (iso: string, days: number): string => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);

/** Whole weeks from the fixture's own today to a date, never below zero. */
export const weeksSince = (baseToday: string, date: string): number => Math.max(0, Math.floor(daysBetween(baseToday, date) / 7));

export function rollData(data: StrategyData, weeks: number): StrategyData {
  if (!weeks) return data;
  const day = (iso: string) => addDays(iso, weeks * 7);
  return {
    ...data, demoToday: day(data.demoToday),
    quarters: data.quarters.map(q => ({ ...q, start: day(q.start), end: day(q.end) })),
    checkIns: data.checkIns.map(c => ({ ...c, date: day(c.date) })),
    stages: data.stages.map(s => ({ ...s, start: day(s.start), end: day(s.end), baselineStart: day(s.baselineStart), baselineEnd: day(s.baselineEnd) })),
    reviews: data.reviews.map(r => ({ ...r, updatedAt: day(r.updatedAt), publishedAt: r.publishedAt && day(r.publishedAt) })),
  };
}
