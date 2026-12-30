// Every edit a visitor can make. Each returns new changes or field errors, never both, and never mutates.
import { quarterInfo } from './scoring.ts';
import type { Changes, Initiative, InitiativeStatus, Link, Review, Stage, StrategyData, Unit } from './types.ts';
import { addWorkdays, isDate, isWorkday, workdaysBetween } from './workdays.ts';
import { applyChanges } from './view.ts';

export type Result = { ok: true; changes: Changes } | { ok: false; errors: Record<string, string> };
const fail = (field: string, message: string): Result => ({ ok: false, errors: { [field]: message } });
const same = (a: Link, b: Link) => a.keyResultId === b.keyResultId && a.initiativeId === b.initiativeId;

export const NOTE_LIMIT = 500;
export const LIMITS: Record<Unit, { min: number; max: number; hint: string }> = {
  percent: { min: 0, max: 100, hint: 'from 0 to 100' }, days: { min: 0, max: Infinity, hint: '0 or more' }, count: { min: 0, max: Infinity, hint: '0 or more' },
  usd: { min: 0, max: Infinity, hint: '0 or more' }, rating: { min: 1, max: 5, hint: 'from 1 to 5' },
};

function closedQuarter(data: StrategyData, keyResultId: string): string | null {
  const kr = data.keyResults.find(k => k.id === keyResultId), objective = data.objectives.find(o => o.id === kr?.objectiveId);
  if (!objective) return 'This key result no longer exists.';
  const info = quarterInfo(objective.quarter, data.demoToday);
  return info.closed ? `${info.label} is closed, so its results are final.` : null;
}

export function checkIn(data: StrategyData, changes: Changes, input: { keyResultId: string; value: number | null; note: string }): Result {
  const closed = closedQuarter(data, input.keyResultId);
  if (closed) return fail('form', closed);
  const errors: Record<string, string> = {}, { min, max, hint } = LIMITS[data.keyResults.find(k => k.id === input.keyResultId)!.unit];
  if (input.value === null || !Number.isFinite(input.value)) errors.value = 'Enter the current value as a number.';
  else if (input.value < min || input.value > max) errors.value = `Enter a value ${hint}.`;
  if (input.note.length > NOTE_LIMIT) errors.note = `Keep the note to ${NOTE_LIMIT} characters.`;
  if (Object.keys(errors).length) return { ok: false, errors };
  const id = `CHK-${input.keyResultId.slice(3)}-${data.demoToday}`;
  const entry = { id, keyResultId: input.keyResultId, date: data.demoToday, value: input.value!, note: input.note.trim() || null };
  return { ok: true, changes: { ...changes, checkIns: [...changes.checkIns.filter(c => c.id !== id), entry] } };
}

export function linkInitiative(data: StrategyData, changes: Changes, link: Link): Result {
  const closed = closedQuarter(data, link.keyResultId);
  if (closed) return fail('form', closed);
  if (!applyChanges(data, changes).initiatives.some(i => i.id === link.initiativeId)) return fail('initiativeId', 'Choose an initiative.');
  if (applyChanges(data, changes).links.some(l => same(l, link))) return fail('initiativeId', 'This initiative is already linked.');
  const shipped = data.links.some(l => same(l, link));
  return { ok: true, changes: { ...changes, linksRemoved: changes.linksRemoved.filter(l => !same(l, link)), linksAdded: shipped ? changes.linksAdded : [...changes.linksAdded, link] } };
}

export function unlinkInitiative(data: StrategyData, changes: Changes, link: Link): Result {
  const closed = closedQuarter(data, link.keyResultId);
  if (closed) return fail('form', closed);
  if (!applyChanges(data, changes).links.some(l => same(l, link))) return fail('form', 'This initiative is not linked.');
  const shipped = data.links.some(l => same(l, link));
  return { ok: true, changes: { ...changes, linksAdded: changes.linksAdded.filter(l => !same(l, link)), linksRemoved: shipped ? [...changes.linksRemoved, link] : changes.linksRemoved } };
}

const put = <T extends { id: string }>(list: T[], items: T[]): T[] => { const ids = new Set(items.map(i => i.id)); return [...list.filter(x => !ids.has(x.id)), ...items]; };
const nextId = (prefix: string, ids: string[]): string => `${prefix}-${String(Math.max(0, ...ids.map(id => Number(id.split('-')[1]))) + 1).padStart(2, '0')}`;
const nameError = (value: string, what: string) => (value.trim().length < 3 || value.trim().length > 120 ? `Enter a ${what} of 3 to 120 characters.` : null);
const dollars = (value: number | null) => (value === null || !Number.isInteger(value) || value < 0 ? 'Enter whole dollars, 0 or more.' : null);
const collect = (found: Record<string, string | null>): Record<string, string> => Object.fromEntries(Object.entries(found).filter((e): e is [string, string] => e[1] !== null));

/** Initiatives */
export const NEXT_STATUS: Record<InitiativeStatus, InitiativeStatus[]> = { planned: ['in-progress'], 'in-progress': ['blocked', 'done'], blocked: ['in-progress'], done: [] };
export const STATUS_NAMES: Record<InitiativeStatus, string> = { planned: 'Planned', 'in-progress': 'In progress', blocked: 'Blocked', done: 'Done' };
export interface InitiativeInput { name: string; ownerId: string | null; pillarId: string | null; budgetUsd: number | null; spentUsd: number | null; description: string }

const initiativeErrors = (data: StrategyData, input: InitiativeInput) => ({
  name: nameError(input.name, 'name'), ownerId: data.people.some(p => p.id === input.ownerId) ? null : 'Choose an owner.', pillarId: data.pillars.some(p => p.id === input.pillarId) ? null : 'Choose a pillar.',
  budgetUsd: dollars(input.budgetUsd), spentUsd: dollars(input.spentUsd), description: input.description.length > NOTE_LIMIT ? `Keep the description to ${NOTE_LIMIT} characters.` : null,
});
const fields = (input: InitiativeInput) => ({ name: input.name.trim(), ownerId: input.ownerId!, pillarId: input.pillarId!, budgetUsd: input.budgetUsd!, spentUsd: input.spentUsd!, description: input.description.trim() });
const dateErrors = (start: string | null, end: string | null) => ({
  start: !isDate(start) ? 'Enter a start date.' : !isWorkday(start) ? 'Choose a weekday.' : null,
  end: !isDate(end) ? 'Enter an end date.' : !isWorkday(end) ? 'Choose a weekday.' : isDate(start) && end < start ? 'The end cannot be before the start.' : null,
});

export function createInitiative(data: StrategyData, changes: Changes, input: InitiativeInput & { start: string | null; end: string | null }): Result {
  const errors = collect({ ...initiativeErrors(data, input), ...dateErrors(input.start, input.end) });
  if (Object.keys(errors).length) return { ok: false, errors };
  const id = nextId('INI', [...data.initiatives, ...changes.initiatives].map(i => i.id).concat(changes.deletedInitiatives)), start = input.start!, end = input.end!;
  const stage: Stage = { id: `STG-${id.slice(4)}-1`, initiativeId: id, name: 'Deliver', start, end, baselineStart: start, baselineEnd: end, progress: 0, dependsOn: null };
  return { ok: true, changes: { ...changes, initiatives: [...changes.initiatives, { id, ...fields(input), status: 'planned' }], stages: [...changes.stages, stage] } };
}

/** Saves the fields and, when it differs, the status: both or neither. */
export function updateInitiative(data: StrategyData, changes: Changes, input: InitiativeInput & { id: string; status: InitiativeStatus }): Result {
  const now = applyChanges(data, changes), current = now.initiatives.find(i => i.id === input.id);
  if (!current) return fail('form', 'This initiative no longer exists.');
  const status = input.status === current.status ? null : !NEXT_STATUS[current.status].includes(input.status) ? `${STATUS_NAMES[current.status]} cannot change to ${STATUS_NAMES[input.status]}.`
    : input.status === 'done' && now.stages.some(s => s.initiativeId === input.id && s.progress < 100) ? 'Every stage must reach 100% first. Update the stages on the roadmap.' : null;
  const errors = collect({ ...initiativeErrors(data, input), status });
  if (Object.keys(errors).length) return { ok: false, errors };
  const next: Initiative = { ...current, ...fields(input), status: input.status };
  return { ok: true, changes: { ...changes, initiatives: put(changes.initiatives, [next]) } };
}

export function deleteInitiative(data: StrategyData, changes: Changes, id: string): Result {
  if (!applyChanges(data, changes).initiatives.some(i => i.id === id)) return fail('form', 'This initiative no longer exists.');
  return { ok: true, changes: { ...changes, initiatives: changes.initiatives.filter(i => i.id !== id), stages: changes.stages.filter(s => s.initiativeId !== id),
    linksAdded: changes.linksAdded.filter(l => l.initiativeId !== id), linksRemoved: changes.linksRemoved.filter(l => l.initiativeId !== id), deletedInitiatives: [...changes.deletedInitiatives, id] } };
}

/** Moves or resizes a stage and sets its progress. Later stages shift with its end; baselines never change. */
export function updateStage(data: StrategyData, changes: Changes, input: { id: string; start: string | null; end: string | null; progress: number | null }): Result {
  const now = applyChanges(data, changes), stage = now.stages.find(s => s.id === input.id), initiative = now.initiatives.find(i => i.id === stage?.initiativeId);
  if (!stage || !initiative) return fail('form', 'This stage no longer exists.');
  if (initiative.status === 'done') return fail('form', `${initiative.name} is done, so its stages are final.`);
  const dates = dateErrors(input.start, input.end), before = now.stages.find(s => s.id === stage.dependsOn);
  if (!dates.start && before && input.start! <= before.end) dates.start = `Start after ${before.name} ends.`;
  const errors = collect({ ...dates, progress: input.progress === null || !Number.isInteger(input.progress) || input.progress < 0 || input.progress > 100 ? 'Enter a whole percentage from 0 to 100.' : null });
  if (Object.keys(errors).length) return { ok: false, errors };
  const shift = workdaysBetween(stage.end, input.end!), moved: Stage[] = [{ ...stage, start: input.start!, end: input.end!, progress: input.progress! }];
  if (shift) for (let i = 0; i < moved.length; i++) for (const s of now.stages) if (s.dependsOn === moved[i].id) moved.push({ ...s, start: addWorkdays(s.start, shift), end: addWorkdays(s.end, shift) });
  return { ok: true, changes: { ...changes, stages: put(changes.stages, moved) } };
}

/** Reviews. `bodyHtml` reaches these already sanitized (application/store.ts). */
export interface ReviewInput { id: string | null; quarter: string; title: string; authorId: string; bodyHtml: string }
export const plainText = (html: string): string => html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;|\u200b/g, ' ').trim();

export function saveReview(data: StrategyData, changes: Changes, input: ReviewInput, publish = false): Result {
  const current = input.id ? applyChanges(data, changes).reviews.find(r => r.id === input.id) : null;
  if (input.id && !current) return fail('form', 'This review no longer exists.');
  if (current?.status === 'published') return fail('form', 'A published review is final.');
  const errors = collect({ title: nameError(input.title, 'title'), body: publish && !plainText(input.bodyHtml) ? 'Write the review before you publish it.' : null });
  if (Object.keys(errors).length) return { ok: false, errors };
  const review: Review = { id: current?.id ?? nextId('REV', [...data.reviews, ...changes.reviews].map(r => r.id).concat(changes.deletedReviews)), quarter: current?.quarter ?? input.quarter, title: input.title.trim(),
    authorId: input.authorId, status: publish ? 'published' : 'draft', bodyHtml: input.bodyHtml, updatedAt: data.demoToday, publishedAt: publish ? data.demoToday : null };
  return { ok: true, changes: { ...changes, reviews: put(changes.reviews, [review]) } };
}
export function deleteReview(data: StrategyData, changes: Changes, id: string): Result {
  const current = applyChanges(data, changes).reviews.find(r => r.id === id);
  if (!current) return fail('form', 'This review no longer exists.');
  if (current.status === 'published') return fail('form', 'A published review cannot be deleted.');
  return { ok: true, changes: { ...changes, reviews: changes.reviews.filter(r => r.id !== id), deletedReviews: [...changes.deletedReviews, id] } };
}
