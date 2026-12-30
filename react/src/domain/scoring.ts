// Scoring, pace and schedule rules. Pure functions.
import type { InitiativeStatus, KeyResult, ObjectiveType, Quarter, Stage, StrategyData } from './types.ts';

const DAY = 86400000;
const ms = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
export const daysBetween = (from: string, to: string): number => Math.round((ms(to) - ms(from)) / DAY);
export const mean = (values: number[]): number => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0);

/** Two decimals, half up; the epsilon keeps 0.695 from reading as 0.6949999. */
export const round2 = (value: number): number => Math.round((value + 1e-9) * 100) / 100;

export function keyResultScore(kr: Pick<KeyResult, 'baseline' | 'target'>, current: number): number {
  return Math.min(1, Math.max(0, (current - kr.baseline) / (kr.target - kr.baseline)));
}

export interface QuarterInfo { quarter: Quarter; label: string; start: string; end: string; asOf: string; closed: boolean; elapsed: number }

/** Share of the quarter gone by on a date, both ends included. */
export const elapsedOn = (info: Pick<QuarterInfo, 'start' | 'end'>, date: string): number =>
  Math.min(1, Math.max(0, (daysBetween(info.start, date) + 1) / (daysBetween(info.start, info.end) + 1)));

/** `quarter` must be one the data has. The label carries no year: the dates beside it do. */
export function quarterInfo({ quarters, demoToday }: Pick<StrategyData, 'quarters' | 'demoToday'>, quarter: Quarter): QuarterInfo {
  const { start, end } = quarters.find(q => q.id === quarter)!;
  const closed = end < demoToday, asOf = closed ? end : demoToday;
  return { quarter, label: quarter.slice(-2), start, end, asOf, closed, elapsed: elapsedOn({ start, end }, asOf) };
}

export const goalScore = (type: ObjectiveType): number => (type === 'committed' ? 1 : 0.7);

export type Tone = 'success' | 'warning' | 'danger' | 'info';
export type OkrStatus = 'On track' | 'At risk' | 'Off track' | 'Delivered' | 'Partial' | 'Missed';
export const PACE_BANDS = { onTrack: 0.9, atRisk: 0.6 };
export const CLOSED_BANDS = { delivered: 0.7, partial: 0.4 };
export const STATUS_TONE: Record<OkrStatus, Tone> = {
  'On track': 'success', Delivered: 'success', 'At risk': 'warning', Partial: 'warning', 'Off track': 'danger', Missed: 'danger',
};

/** `type` is null for an average (a pillar, the company), which uses the aspirational bands once closed. */
export function okrStatus(score: number, expected: number, closed: boolean, type: ObjectiveType | null): OkrStatus {
  if (closed) {
    if (type === 'committed') return score >= 1 - 1e-9 ? 'Delivered' : 'Missed';
    const shown = round2(score);
    return shown >= CLOSED_BANDS.delivered ? 'Delivered' : shown >= CLOSED_BANDS.partial ? 'Partial' : 'Missed';
  }
  const pace = round2(paceOf(score, expected));
  return pace >= PACE_BANDS.onTrack ? 'On track' : pace >= PACE_BANDS.atRisk ? 'At risk' : 'Off track';
}
export const paceOf = (score: number, expected: number): number => (expected > 0 ? score / expected : 0);

export type ScheduleHealth = 'Done' | 'Blocked' | 'Late' | 'Slipping' | 'Planned' | 'On schedule';
export const SCHEDULE_BANDS = { late: 10 };
export const HEALTH_TONE: Record<ScheduleHealth, Tone> = {
  Done: 'success', 'On schedule': 'success', Slipping: 'warning', Late: 'danger', Blocked: 'danger', Planned: 'info',
};
export function scheduleHealth(status: InitiativeStatus, slipDays: number): ScheduleHealth {
  if (status === 'done') return 'Done';
  if (status === 'blocked') return 'Blocked';
  if (slipDays > SCHEDULE_BANDS.late) return 'Late';
  if (slipDays >= 1) return 'Slipping';
  return status === 'planned' ? 'Planned' : 'On schedule';
}
const latest = (dates: string[]) => dates.reduce((a, b) => (a > b ? a : b));
export const slipOf = (stages: Stage[]): number =>
  stages.length ? daysBetween(latest(stages.map(s => s.baselineEnd)), latest(stages.map(s => s.end))) : 0;
/** Stage progress weighted by calendar days, 0 to 1. */
export function initiativeProgress(stages: Stage[]): number {
  const days = stages.map(s => daysBetween(s.start, s.end) + 1), total = days.reduce((a, b) => a + b, 0);
  return total ? stages.reduce((sum, s, i) => sum + (s.progress / 100) * days[i], 0) / total : 0;
}
