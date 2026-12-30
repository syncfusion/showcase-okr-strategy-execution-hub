import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { checkIn, linkInitiative, unlinkInitiative } from '../src/domain/commands.ts';
import { compactMoney, money, quarterChoice, slipLabel, unitValue } from '../src/domain/format.ts';
import { initiativeProgress, keyResultScore, okrStatus, quarterInfo, round2, scheduleHealth } from '../src/domain/scoring.ts';
import { NO_FILTERS, filterObjectives, treeRows } from '../src/domain/tree.ts';
import { NO_CHANGES, type StrategyData } from '../src/domain/types.ts';
import { validateData } from '../src/domain/validate.ts';
import { applyChanges, companyTrend, keyResultTrend, quarterView } from '../src/domain/view.ts';

const data = JSON.parse(readFileSync(new URL('../public/data/strategy.json', import.meta.url), 'utf8')) as StrategyData;
const QUARTERS = ['2026-Q1', '2026-Q2', '2026-Q3', '2026-Q4'], Q4 = QUARTERS[3], ANCHOR = 'KR-26Q4-05-1';
const copy = () => structuredClone(data);

test('score vectors from the data contract', () => {
  const cases: [number, number, number, number][] = [[30, 14, 26, 0.25], [30, 14, 22, 0.5], [52, 70, 64.6, 0.7], [3.8, 4.6, 4.2, 0.5], [10, 20, 25, 1], [10, 20, 8, 0]];
  for (const [baseline, target, current, expected] of cases) assert.equal(round2(keyResultScore({ baseline, target }, current)), expected);
});
test('quarter: 92 days, 76 elapsed at demo-today', () => {
  const info = quarterInfo(data, Q4);
  assert.equal(info.elapsed, 76 / 92); assert.equal(info.closed, false); assert.equal(info.end, '2026-12-31');
  assert.equal(round2(0.7 * info.elapsed), 0.58); assert.equal(round2(info.elapsed), 0.83);
  assert.deepEqual([quarterInfo(data, '2026-Q1').closed, quarterInfo(data, '2026-Q1').elapsed], [true, 1]);
});
test('bands at their edges', () => {
  const at = (pace: number) => okrStatus(pace, 1, false, 'committed');
  assert.deepEqual([at(0.9), at(0.89), at(0.6), at(0.59)], ['On track', 'At risk', 'At risk', 'Off track']);
  const closed = (score: number) => okrStatus(score, 0.7, true, 'aspirational');
  assert.deepEqual([closed(0.695), closed(0.69), closed(0.4), closed(0.39)], ['Delivered', 'Partial', 'Partial', 'Missed']);
  assert.deepEqual([okrStatus(0.996, 1, true, 'committed'), okrStatus(1, 1, true, 'committed')], ['Missed', 'Delivered']);
  assert.deepEqual([0, 1, 10, 11].map(d => scheduleHealth('in-progress', d)), ['On schedule', 'Slipping', 'Slipping', 'Late']);
  assert.deepEqual([scheduleHealth('done', 30), scheduleHealth('blocked', 0), scheduleHealth('planned', 0)], ['Done', 'Blocked', 'Planned']);
});
test('initiative progress is weighted by days', () => {
  const stage = { id: '', initiativeId: '', name: '', baselineStart: '', baselineEnd: '', dependsOn: null };
  assert.equal(initiativeProgress([{ ...stage, start: '2026-01-01', end: '2026-01-30', progress: 100 }, { ...stage, start: '2026-02-01', end: '2026-02-10', progress: 0 }]), 0.75);
});

test('approval journey: one check-in moves the key result, objective and company', () => {
  const before = quarterView(data, Q4), objective = before.objectives.find(o => o.objective.id === 'OBJ-26Q4-05')!;
  assert.deepEqual(objective.keyResults.map(k => round2(k.score)), [0.25, 0.7, 0.5]);
  assert.deepEqual([round2(objective.score), round2(objective.pace), objective.status], [0.48, 0.84, 'At risk']);
  assert.deepEqual([round2(objective.keyResults[0].pace), objective.keyResults[0].status], [0.43, 'Off track']);
  const result = checkIn(data, NO_CHANGES, { keyResultId: ANCHOR, value: 22, note: ' Import guide live ' });
  assert.ok(result.ok);
  const after = quarterView(applyChanges(data, result.changes), Q4), moved = after.objectives.find(o => o.objective.id === 'OBJ-26Q4-05')!;
  assert.deepEqual([round2(moved.score), round2(moved.pace), moved.status], [0.57, 0.98, 'On track']);
  assert.deepEqual([round2(moved.keyResults[0].score), round2(moved.keyResults[0].pace), moved.keyResults[0].status], [0.5, 0.86, 'At risk']);
  const tally = (v: typeof after, s: string) => v.objectives.filter(o => o.status === s).length;
  assert.deepEqual([tally(before, 'On track'), tally(after, 'On track'), tally(before, 'At risk'), tally(after, 'At risk')], [7, 8, 3, 2]);
  assert.ok(Math.abs(after.score - before.score - 0.25 / 3 / 12) < 1e-9);
  assert.equal(quarterView(data, Q4).score, before.score, 'the shipped data is untouched');
});
test('a refused check-in returns field errors and no changes', () => {
  const run = (keyResultId: string, value: number | null, note = '') => { const r = checkIn(data, NO_CHANGES, { keyResultId, value, note }); assert.ok(!r.ok); return Object.keys(r.errors); };
  assert.deepEqual(run(ANCHOR, null), ['value']); assert.deepEqual(run(ANCHOR, Number('abc')), ['value']); assert.deepEqual(run(ANCHOR, -1), ['value']);
  assert.deepEqual(run('KR-26Q4-05-2', 101), ['value']); assert.deepEqual(run('KR-26Q4-05-3', 5.1), ['value']);
  assert.deepEqual(run(ANCHOR, 20, 'x'.repeat(501)), ['note']); assert.deepEqual(run('KR-26Q3-05-1', 20), ['form']);
});
test('a second check-in on the same day replaces the first', () => {
  const one = checkIn(data, NO_CHANGES, { keyResultId: ANCHOR, value: 24, note: '' }); assert.ok(one.ok);
  const two = checkIn(data, one.changes, { keyResultId: ANCHOR, value: 22, note: '' }); assert.ok(two.ok);
  assert.equal(two.changes.checkIns.length, 1);
  assert.equal(quarterView(applyChanges(data, two.changes), Q4).keyResults.find(k => k.kr.id === ANCHOR)!.current, 22);
});
test('links: add, refuse a duplicate, remove, and restore', () => {
  const gap = { keyResultId: 'KR-26Q4-03-3', initiativeId: 'INI-04' }, shipped = { keyResultId: ANCHOR, initiativeId: 'INI-08' };
  const added = linkInitiative(data, NO_CHANGES, gap); assert.ok(added.ok);
  assert.equal(quarterView(applyChanges(data, added.changes), Q4).unlinked.length, 4);
  assert.ok(!linkInitiative(data, added.changes, gap).ok); assert.ok(!linkInitiative(data, NO_CHANGES, shipped).ok);
  const undone = unlinkInitiative(data, added.changes, gap); assert.ok(undone.ok); assert.deepEqual(undone.changes, NO_CHANGES);
  const removed = unlinkInitiative(data, NO_CHANGES, shipped); assert.ok(removed.ok);
  const back = linkInitiative(data, removed.changes, shipped); assert.ok(back.ok); assert.deepEqual(back.changes, NO_CHANGES);
  assert.ok(!unlinkInitiative(data, NO_CHANGES, { keyResultId: 'KR-26Q2-05-1', initiativeId: 'INI-10' }).ok);
});

test('fixture: size, dates, scenarios and pinned totals', () => {
  assert.equal(validateData(data), null);
  assert.deepEqual([data.pillars, data.people, data.objectives, data.keyResults, data.checkIns, data.initiatives, data.stages, data.links, data.reviews].map(l => l.length), [4, 16, 48, 144, 1800, 28, 119, data.links.length, 6]);
  assert.deepEqual([data.checkIns[0].date, data.checkIns.at(-1)!.date], ['2026-01-05', '2026-12-14']);
  const weekend = (d: string) => [0, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay());
  assert.ok(data.stages.every(s => ![s.start, s.end, s.baselineStart, s.baselineEnd].some(weekend)));
  assert.equal(data.objectives.filter(o => o.quarter === Q4 && o.type === 'committed').length, 4);
  assert.ok(data.initiatives.some(i => !data.links.some(l => l.initiativeId === i.id))); assert.ok(data.initiatives.some(i => i.status === 'blocked'));
  assert.equal(data.links.filter(l => l.initiativeId === 'INI-08' && l.keyResultId.startsWith('KR-26Q4-05')).length, 3);
  for (const k of data.keyResults.filter(k => k.unit === 'percent')) assert.ok(Math.max(k.baseline, k.target) <= 100, k.id);
  const views = QUARTERS.map(q => quarterView(data, q));
  assert.deepEqual(views.map(v => v.objectives.length + v.keyResults.length), [48, 48, 48, 48]);
  assert.deepEqual(views.map(v => round2(v.score)), PINNED.scores); assert.deepEqual(views.map(v => v.unlinked.length), PINNED.unlinked);
});
const PINNED = { scores: [0.74, 0.74, 0.75, 0.58], unlinked: [1, 3, 4, 5] };
test('trends end at the headline in every quarter', () => {
  for (const q of QUARTERS) {
    const v = quarterView(data, q), last = companyTrend(v).at(-1)!;
    assert.deepEqual([last.score, last.expected], [round2(v.score), round2(v.expected)], q);
    assert.equal(round2(v.pillars.reduce((s, p) => s + p.score, 0) / 4), round2(v.score));
    assert.equal(keyResultTrend(v, v.keyResults[0], v.objectives[0].objective.type).at(-1)!.score, round2(v.keyResults[0].score));
  }
});
test('tree: four levels, unique rows, filters keep ancestors', () => {
  const view = quarterView(data, Q4), rows = treeRows(view, NO_FILTERS, () => true), ids = new Set(rows.map(r => r.rowId));
  assert.equal(ids.size, rows.length); assert.deepEqual(['pillar', 'objective', 'key-result'].map(k => rows.filter(r => r.kind === k).length), [4, 12, 36]);
  assert.equal(rows.filter(r => r.kind === 'initiative').length, view.keyResults.reduce((n, k) => n + k.initiatives.length, 0));
  for (const f of [{ unlinked: true }, { search: 'onboarding' }, { owner: 'PER-06' }, { statuses: ['At risk'] }, { pillar: 'PIL-2' }]) {
    const kept = treeRows(view, { ...NO_FILTERS, ...f }, () => true), known = new Set(kept.map(r => r.rowId));
    assert.ok(kept.length && kept.length < rows.length); assert.ok(kept.every(r => !r.parentId || known.has(r.parentId)));
  }
  assert.equal(treeRows(view, { ...NO_FILTERS, unlinked: true }, () => true).filter(r => r.kind === 'key-result').length, view.unlinked.length);
  assert.equal(filterObjectives(view, { ...NO_FILTERS, search: 'zzz' }).length, 0);
});
test('validation names the first problem', () => {
  const broken = (change: (d: StrategyData) => void) => { const d = copy(); change(d); return validateData(d) ?? ''; };
  assert.match(broken(d => { d.schemaVersion = 1; }), /Unsupported/); assert.match(broken(d => { d.objectives.push(d.objectives[0]); }), /Duplicate ID/);
  assert.match(broken(d => { d.keyResults[0].ownerId = 'PER-99'; }), /does not exist/); assert.match(broken(d => { d.keyResults[0].target = d.keyResults[0].baseline; }), /same baseline/);
  assert.match(broken(d => { d.checkIns[0].date = '2025-12-31'; }), /outside its quarter/); assert.match(broken(d => { d.stages[0].end = '2020-01-01'; }), /ends before/);
  assert.match(broken(d => { d.stages[0].dependsOn = d.stages[1].id; }), /depends on itself/); assert.match(validateData(null) ?? '', /not readable/);
  assert.match(broken(d => { d.quarters.splice(3, 1); }), /2026-Q4, which does not exist/); assert.match(broken(d => { d.quarters[1].start = '2026-04-02'; }), /does not start the day after/);
  assert.match(broken(d => { d.quarters[0].end = '2025-01-01'; }), /no valid dates/); assert.match(broken(d => { d.demoToday = '2026-13-01'; }), /no valid date for today/);
  assert.equal(quarterView({ ...copy(), objectives: [], keyResults: [], checkIns: [], links: [] }, Q4).objectives.length, 0);
});
test('formats and quarter names', () => {
  assert.deepEqual([money(1240000), compactMoney(1240000), unitValue(64.6, 'percent'), unitValue(1, 'days'), slipLabel(9), slipLabel(0)], ['$1,240,000', '$1.24M', '64.6%', '1 day', '9 days late', 'On plan']);
  assert.deepEqual(QUARTERS.map(q => quarterChoice(quarterInfo(data, q))), ['Q1 (Jan 1 – Mar 31)', 'Q2 (Apr 1 – Jun 30)', 'Q3 (Jul 1 – Sep 30)', 'Q4 (Oct 1 – Dec 31)']);
});
