import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createInitiative, deleteInitiative, deleteReview, linkInitiative, saveReview, updateInitiative, updateStage, type Result } from '../src/domain/commands.ts';
import { NO_FILTERS, filterInitiatives, filterObjectives, servedCounts } from '../src/domain/tree.ts';
import { NO_CHANGES, type Changes, type StrategyData } from '../src/domain/types.ts';
import { validateData } from '../src/domain/validate.ts';
import { applyChanges, quarterView } from '../src/domain/view.ts';
import { addWorkdays, isWorkday, workdaysBetween } from '../src/domain/workdays.ts';

const data = JSON.parse(readFileSync(new URL('../public/data/strategy.json', import.meta.url), 'utf8')) as StrategyData;
const Q4 = '2026-Q4', good = (r: Result): Changes => { assert.ok(r.ok, JSON.stringify(r)); return r.changes; };
const bad = (r: Result) => { assert.ok(!r.ok); return Object.keys(r.errors).sort(); };
const input = { name: 'Referral pilot', ownerId: 'PER-02', pillarId: 'PIL-1', budgetUsd: 50000, spentUsd: 0, description: '', start: '2026-12-21', end: '2027-01-29' };
const edit = (id: string, more = {}) => { const i = data.initiatives.find(x => x.id === id)!; return { ...i, ...more }; };
const health = (changes: Changes, id: string) => quarterView(applyChanges(data, changes), Q4).initiatives.find(i => i.initiative.id === id)!;

test('working days skip weekends both ways', () => {
  assert.equal(addWorkdays('2026-12-18', 1), '2026-12-21'); assert.equal(addWorkdays('2026-12-21', -1), '2026-12-18');
  assert.deepEqual([workdaysBetween('2026-12-18', '2026-12-21'), workdaysBetween('2026-12-21', '2026-12-18'), workdaysBetween('2026-12-14', '2026-12-14')], [1, -1, 0]); assert.ok(!isWorkday('2026-12-19'));
});
test('late or blocked in every quarter equals the filtered list', () => {
  for (const q of ['2026-Q1', '2026-Q2', '2026-Q3', Q4]) {
    const v = quarterView(data, q), listed = filterInitiatives(v, { ...NO_FILTERS, statuses: ['Late', 'Blocked'] });
    assert.equal(listed.length, v.initiatives.filter(i => i.health === 'Late' || i.health === 'Blocked').length);
    assert.equal([...servedCounts(v).values()].reduce((a, b) => a + b, 0), v.keyResults.reduce((n, k) => n + k.initiatives.length, 0));
    for (const s of new Set(v.objectives.map(o => o.status))) assert.equal(filterObjectives(v, { ...NO_FILTERS, statuses: [s] }).length, v.objectives.filter(o => o.status === s).length);
  }
  const v = quarterView(data, Q4);
  assert.equal(filterInitiatives(v, NO_FILTERS, 'KR-26Q4-05-1').length, 2); assert.equal(filterObjectives(v, { ...NO_FILTERS, initiative: 'INI-08' }).flatMap(o => o.keyResults).length, servedCounts(v).get('INI-08'));
});
test('create: one stage on its own baseline, planned, valid data', () => {
  const changes = good(createInitiative(data, NO_CHANGES, input)), next = applyChanges(data, changes), i = next.initiatives.at(-1)!, s = next.stages.at(-1)!;
  assert.deepEqual([i.id, i.status, s.id, s.start === s.baselineStart, s.end === s.baselineEnd], ['INI-29', 'planned', 'STG-29-1', true, true]);
  assert.equal(validateData(next), null); assert.equal(health(changes, 'INI-29').health, 'Planned');
  assert.deepEqual(bad(createInitiative(data, NO_CHANGES, { ...input, name: 'ab', ownerId: null, pillarId: null, budgetUsd: -1, spentUsd: 1.5, start: '2026-12-19', end: null })), ['budgetUsd', 'end', 'name', 'ownerId', 'pillarId', 'spentUsd', 'start']);
  assert.deepEqual(bad(createInitiative(data, NO_CHANGES, { ...input, end: '2026-12-18' })), ['end']);
});
test('status moves: allowed, refused, and done only at 100%', () => {
  const going = data.initiatives.find(i => i.status === 'in-progress')!.id;
  const blocked = good(updateInitiative(data, NO_CHANGES, edit(going, { status: 'blocked' }))); assert.equal(health(blocked, going).health, 'Blocked');
  assert.deepEqual(bad(updateInitiative(data, blocked, edit(going, { status: 'done' }))), ['status']);
  assert.deepEqual(bad(updateInitiative(data, NO_CHANGES, edit(going, { status: 'done' }))), ['status']); assert.deepEqual(bad(updateInitiative(data, NO_CHANGES, edit(going, { status: 'planned' }))), ['status']);
  const done = data.initiatives.find(i => i.status === 'done')!.id; assert.deepEqual(bad(updateInitiative(data, NO_CHANGES, edit(done, { status: 'in-progress' }))), ['status']);
  let changes = NO_CHANGES; for (const s of data.stages.filter(x => x.initiativeId === going)) changes = good(updateStage(data, changes, { ...s, progress: 100 }));
  assert.equal(health(good(updateInitiative(data, changes, edit(going, { status: 'done' }))), going).health, 'Done');
  assert.deepEqual(bad(updateInitiative(data, NO_CHANGES, edit(going, { name: 'x', status: 'blocked' }))), ['name'], 'neither part is saved');
});
test('delete removes stages and links, and its ID is not reused', () => {
  const changes = good(deleteInitiative(data, NO_CHANGES, 'INI-08')), next = applyChanges(data, changes);
  assert.ok(!next.stages.some(s => s.initiativeId === 'INI-08') && !next.links.some(l => l.initiativeId === 'INI-08')); assert.equal(validateData(next), null);
  const again = good(deleteInitiative(data, good(createInitiative(data, NO_CHANGES, input)), 'INI-29')); assert.equal(applyChanges(data, good(createInitiative(data, again, input))).initiatives.at(-1)!.id, 'INI-30');
  assert.ok(!linkInitiative(data, changes, { keyResultId: 'KR-26Q4-03-3', initiativeId: 'INI-08' }).ok, 'a deleted initiative cannot be linked');
});
test('a created initiative can be linked', () => {
  const linked = good(linkInitiative(data, good(createInitiative(data, NO_CHANGES, input)), { keyResultId: 'KR-26Q4-03-3', initiativeId: 'INI-29' })); assert.equal(quarterView(applyChanges(data, linked), Q4).unlinked.length, 4);
});
test('moving a stage shifts the ones after it; slip and health follow; baselines stay', () => {
  const own = data.stages.filter(s => s.initiativeId === 'INI-09'), stage = own.at(-2)!, last = own.at(-1)!;
  assert.equal(health(NO_CHANGES, 'INI-09').slip, 0);
  const changes = good(updateStage(data, NO_CHANGES, { ...stage, end: addWorkdays(stage.end, 10) })), next = applyChanges(data, changes), moved = next.stages.find(s => s.id === last.id)!;
  assert.deepEqual([moved.start, moved.end], [addWorkdays(last.start, 10), addWorkdays(last.end, 10)]); assert.deepEqual([moved.baselineStart, moved.baselineEnd], [last.baselineStart, last.baselineEnd]);
  assert.equal(health(changes, 'INI-09').slip, 14); assert.equal(health(changes, 'INI-09').health, 'Late'); assert.equal(validateData(next), null);
  const back = good(updateStage(data, changes, stage)); assert.equal(health(back, 'INI-09').slip, 0);
  assert.deepEqual(bad(updateStage(data, NO_CHANGES, { ...stage, start: own.at(-3)!.end })), ['start']); assert.deepEqual(bad(updateStage(data, NO_CHANGES, { ...stage, end: '2026-12-19', progress: 101 })), ['end', 'progress']);
  const done = data.initiatives.find(i => i.status === 'done')!.id; assert.deepEqual(bad(updateStage(data, NO_CHANGES, data.stages.find(s => s.initiativeId === done)!)), ['form']);
});
test('reviews: draft, publish, lock, delete', () => {
  const draft = { id: null, quarter: Q4, title: 'December note', authorId: 'PER-16', bodyHtml: '<p><br></p>' };
  const saved = good(saveReview(data, NO_CHANGES, draft)); assert.equal(applyChanges(data, saved).reviews.at(-1)!.id, 'REV-07');
  assert.deepEqual(bad(saveReview(data, saved, { ...draft, id: 'REV-07', title: 'x' }, true)), ['body', 'title']);
  const live = good(saveReview(data, saved, { ...draft, id: 'REV-07', bodyHtml: '<p>Done.</p>' }, true)), review = applyChanges(data, live).reviews.at(-1)!;
  assert.deepEqual([review.status, review.publishedAt], ['published', '2026-12-15']);
  assert.deepEqual(bad(saveReview(data, live, { ...draft, id: 'REV-07' })), ['form']); assert.deepEqual(bad(deleteReview(data, live, 'REV-07')), ['form']);
  assert.ok(!applyChanges(data, good(deleteReview(data, NO_CHANGES, 'REV-06'))).reviews.some(r => r.id === 'REV-06'));
});
