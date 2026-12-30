// Load validation. Returns the first problem, or null when the data is usable.
import { daysBetween, quarterInfo } from './scoring.ts';
import type { StrategyData } from './types.ts';
import { isDate } from './workdays.ts';

const COLLECTIONS = ['quarters', 'pillars', 'people', 'objectives', 'keyResults', 'checkIns', 'initiatives', 'stages', 'reviews'] as const;

export function validateData(value: unknown): string | null {
  const data = value as StrategyData;
  if (!data || typeof data !== 'object') return 'The strategy data is not readable.';
  if (data.schemaVersion !== 2) return `Unsupported data version: ${String(data.schemaVersion)}.`;
  for (const name of [...COLLECTIONS, 'links'] as const) if (!Array.isArray(data[name])) return `The strategy data has no "${name}" list.`;
  const ids = {} as Record<(typeof COLLECTIONS)[number], Set<string>>;
  for (const name of COLLECTIONS) {
    ids[name] = new Set();
    for (const { id } of data[name]) { if (ids[name].has(id)) return `Duplicate ID ${id} in ${name}.`; ids[name].add(id); }
  }
  if (!isDate(data.demoToday)) return 'The strategy data has no valid date for today.';
  const ordered = [...data.quarters].sort((a, b) => (a.id < b.id ? -1 : 1));
  for (const [i, q] of ordered.entries()) {
    if (!isDate(q.start) || !isDate(q.end) || q.end < q.start) return `Quarter ${q.id} has no valid dates.`;
    if (i && daysBetween(ordered[i - 1].end, q.start) !== 1) return `Quarter ${q.id} does not start the day after ${ordered[i - 1].id} ends.`;
  }
  const missing = (list: (typeof COLLECTIONS)[number], id: string, from: string) => (ids[list].has(id) ? null : `${from} refers to ${id}, which does not exist.`);
  const quarterOf = new Map(data.objectives.map(o => [o.id, o.quarter])), objectiveOf = new Map(data.keyResults.map(k => [k.id, k.objectiveId]));
  let problem: string | null = null;
  const first = (...found: (string | null)[]) => { problem ??= found.find(Boolean) ?? null; };
  for (const o of data.objectives) first(missing('quarters', o.quarter, o.id), missing('pillars', o.pillarId, o.id), missing('people', o.ownerId, o.id));
  for (const k of data.keyResults) first(missing('objectives', k.objectiveId, k.id), missing('people', k.ownerId, k.id), k.baseline === k.target ? `${k.id} has the same baseline and target.` : null);
  for (const c of data.checkIns) {
    const lost = missing('keyResults', c.keyResultId, c.id); first(lost);
    if (lost || problem) continue;
    const info = quarterInfo(data, quarterOf.get(objectiveOf.get(c.keyResultId)!)!);
    if (c.date < info.start || c.date > info.asOf) first(`${c.id} is dated outside its quarter.`);
    if (!Number.isFinite(c.value)) first(`${c.id} has no number.`);
  }
  for (const i of data.initiatives) first(missing('pillars', i.pillarId, i.id), missing('people', i.ownerId, i.id));
  const next = new Map(data.stages.map(s => [s.id, s.dependsOn]));
  for (const s of data.stages) {
    first(missing('initiatives', s.initiativeId, s.id), s.dependsOn ? missing('stages', s.dependsOn, s.id) : null, s.end < s.start ? `${s.id} ends before it starts.` : null);
    const seen = new Set([s.id]);
    for (let id = s.dependsOn; id; id = next.get(id) ?? null) { if (seen.has(id)) { first(`${s.id} depends on itself.`); break; } seen.add(id); }
  }
  const pairs = new Set<string>();
  for (const l of data.links) {
    const key = `${l.keyResultId}:${l.initiativeId}`;
    first(missing('keyResults', l.keyResultId, 'A link'), missing('initiatives', l.initiativeId, 'A link'), pairs.has(key) ? `Duplicate link ${key}.` : null);
    pairs.add(key);
  }
  for (const r of data.reviews) first(missing('quarters', r.quarter, r.id), missing('people', r.authorId, r.id));
  return problem;
}
