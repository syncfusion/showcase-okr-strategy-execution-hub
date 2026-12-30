// Rolling dates: which week, what moves, what must never change, and how saved edits hold their week.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { WebStoragePersistence, localClock } from '../src/adapters/browserAdapters.ts';
import { TASKS, compose } from '../src/adapters/sampleAssistant.ts';
import { StrategyStore } from '../src/application/store.ts';
import { quarterChoice } from '../src/domain/format.ts';
import { rollData, weeksSince } from '../src/domain/roll.ts';
import { quarterInfo } from '../src/domain/scoring.ts';
import { statusSnapshot } from '../src/domain/snapshot.ts';
import { NO_FILTERS } from '../src/domain/tree.ts';
import type { StrategyData } from '../src/domain/types.ts';
import { validateData } from '../src/domain/validate.ts';
import { companyTrend, quarterView } from '../src/domain/view.ts';
import { workdaysBetween } from '../src/domain/workdays.ts';

const text = readFileSync(new URL('../public/data/strategy.json', import.meta.url), 'utf8'), data = JSON.parse(text) as StrategyData;
const QUARTERS = data.quarters.map(q => q.id), Q4 = QUARTERS[3], WEEKS = Array.from({ length: 105 }, (_, w) => w);

test('the week for a visitor, and the dates it gives', () => {
  const at = (date: string) => { const weeks = weeksSince(data.demoToday, date), d = rollData(data, weeks), q = quarterInfo(d, Q4); return [weeks, d.demoToday, q.start, q.end]; };
  assert.deepEqual(at('2026-12-01'), [0, '2026-12-15', '2026-10-01', '2026-12-31']);
  assert.deepEqual(at('2026-12-21'), [0, '2026-12-15', '2026-10-01', '2026-12-31']);
  assert.deepEqual(at('2026-12-30'), [2, '2026-12-29', '2026-10-15', '2027-01-14']);
  assert.deepEqual(at('2026-12-31').slice(0, 2), [2, '2026-12-29']); assert.deepEqual(at('2027-01-01').slice(0, 2), [2, '2026-12-29']);
  assert.deepEqual(at('2027-01-05'), [3, '2027-01-05', '2026-10-22', '2027-01-21']);
  assert.deepEqual(at('2028-02-29'), [63, '2028-02-29', '2027-12-16', '2028-03-16']);
  assert.match(localClock.date(), /^\d{4}-\d{2}-\d{2}$/);
});
/** Everything the pages read, without its dates. */
const figures = (d: StrategyData) => JSON.stringify(QUARTERS.map(q => { const v = quarterView(d, q); return [v.info.closed, v.info.elapsed, v.score, v.expected, v.status, v.pillars.map(p => [p.score, p.expected, p.status]),
  v.objectives.map(o => [o.objective.id, o.score, o.pace, o.status]), v.keyResults.map(k => [k.kr.id, k.current, k.score, k.pace, k.status]), v.initiatives.map(i => [i.initiative.id, i.slip, i.progress, i.health]), v.unlinked.length, companyTrend(v).map(t => [t.score, t.expected])]; }));
const workdays = (d: StrategyData) => JSON.stringify(d.stages.map(s => [workdaysBetween(s.start, s.end), workdaysBetween(s.baselineStart, s.baselineEnd)]));
test('105 weeks are valid and give the same scores, statuses, counts and schedules', () => {
  const expected = figures(data), days = workdays(data);
  for (const w of WEEKS) { const d = rollData(data, w); assert.equal(validateData(d), null, `week ${w}`); assert.equal(figures(d), expected, `week ${w}`); assert.equal(workdays(d), days, `week ${w}`); }
});
test('only dates move; the shipped data is untouched', () => {
  const still = (d: StrategyData) => JSON.stringify({ ...d, demoToday: 0, quarters: d.quarters.map(q => q.id), checkIns: d.checkIns.map(c => ({ ...c, date: 0 })),
    stages: d.stages.map(s => ({ ...s, start: 0, end: 0, baselineStart: 0, baselineEnd: 0 })), reviews: d.reviews.map(r => ({ ...r, updatedAt: 0, publishedAt: r.publishedAt && 0 })) });
  assert.equal(still(rollData(data, 30)), still(data)); assert.equal(JSON.stringify(data), JSON.stringify(JSON.parse(text))); assert.equal(rollData(data, 0), data);
});
test('no quarter name carries a year, and its dates come from the data', () => {
  const d = rollData(data, 2), at = (q: string) => compose({ schemaVersion: 2, datasetVersion: '', sessionRevision: 1, asOfDate: d.demoToday, quarter: q, filters: NO_FILTERS, selectedId: null, prompt: TASKS[4], snapshot: { data: d, view: quarterView(d, q) } });
  assert.equal(quarterChoice(quarterInfo(d, Q4)), 'Q4 (Oct 15 – Jan 14)');
  assert.ok(at(Q4).scope.startsWith('Q4 (Oct 15, 2026 to Jan 14, 2027), as of Dec 29, 2026')); assert.equal(at(Q4).suggestion!.title, 'Q4 review'); assert.ok(at(QUARTERS[2]).scope.startsWith('Q3 (Jul 15, 2026 to Oct 14, 2026), final results'));
  assert.match(statusSnapshot(quarterView(d, Q4)), /Status on Dec 29, 2026/); assert.match(statusSnapshot(quarterView(d, QUARTERS[2])), /at the close of Q3, Oct 14, 2026/);
  for (const q of QUARTERS) assert.ok(!/Q[1-4] 20\d\d/.test(at(q).text + statusSnapshot(quarterView(d, q))));
  assert.ok(!data.reviews.some(r => /January|February|March|April|May|June|July|August|September|October|November|December|20\d\d/.test(r.title + r.bodyHtml)));
});

const items = () => { const map = new Map<string, string>(); return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); }, removeItem: (k: string) => { map.delete(k); } } as unknown as Storage; };
const open = async (storage: Storage, date: string) => { const clock = { now: date, date() { return this.now; } }, store = new StrategyStore({ load: async () => JSON.parse(text) }, new WebStoragePersistence(() => storage), clock); await store.load(); return { store, clock, today: () => store.getState().data!.demoToday }; };
const edit = { keyResultId: 'KR-26Q4-05-1', value: 22, note: '' };
test('edits hold their week, say so, and Reset moves on', async () => {
  const storage = items(), first = await open(storage, '2026-12-30');
  assert.equal(first.today(), '2026-12-29'); assert.ok(first.store.checkIn(edit).ok); assert.equal(first.store.getState().notice, null);
  const later = await open(storage, '2027-01-13');
  assert.equal(later.today(), '2026-12-29'); assert.deepEqual(later.store.getState().changes.checkIns.map(c => c.date), ['2026-12-29']);
  assert.equal(later.store.getState().notice, 'Your saved changes keep the demo on Dec 29, 2026. Reset to demo data to move to the current week.');
  assert.ok(later.store.checkIn({ ...edit, value: 20 }).ok); assert.equal((await open(storage, '2027-01-20')).today(), '2026-12-29', 'another edit keeps the same week');
  later.store.resetDemo(); assert.equal(later.today(), '2027-01-12'); assert.equal(later.store.getState().notice, null); assert.equal(later.store.getState().baseline!.demoToday, '2027-01-12');
});
test('a layout alone moves on and is kept; an undone edit no longer holds the week', async () => {
  const storage = items(), first = await open(storage, '2026-12-30'), link = { keyResultId: 'KR-26Q4-03-3', initiativeId: 'INI-04' };
  first.store.saveLayout([{ id: 'a' }]); let next = await open(storage, '2027-01-06');
  assert.equal(next.today(), '2027-01-05'); assert.deepEqual(next.store.getState().layout, [{ id: 'a' }]); assert.equal(next.store.getState().notice, null);
  assert.ok(next.store.linkInitiative(link).ok); assert.ok(next.store.unlinkInitiative(link).ok); next = await open(storage, '2027-01-13'); assert.equal(next.today(), '2027-01-12');
});
test('nothing moves while the app is open, and a clock set back keeps a later week', async () => {
  const storage = items(), app = await open(storage, '2027-01-04'); app.clock.now = '2027-01-05'; assert.ok(app.store.checkIn(edit).ok); assert.equal(app.today(), '2026-12-29');
  const ahead = items(); (await open(ahead, '2027-02-03')).store.checkIn(edit); const back = await open(ahead, '2026-12-30'); assert.equal(back.today(), '2027-02-02'); assert.equal(back.store.getState().notice, null);
});
