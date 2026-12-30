import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { SESSION_KEY, WebStoragePersistence } from '../src/adapters/browserAdapters.ts';
import { SampleAssistant, TASKS, compose } from '../src/adapters/sampleAssistant.ts';
import type { AssistantRequest } from '../src/application/ports.ts';
import { StrategyStore } from '../src/application/store.ts';
import { round2 } from '../src/domain/scoring.ts';
import { NO_FILTERS } from '../src/domain/tree.ts';
import type { StrategyData } from '../src/domain/types.ts';
import { quarterView } from '../src/domain/view.ts';

const text = readFileSync(new URL('../public/data/strategy.json', import.meta.url), 'utf8');
const BASE = { date: () => '2026-12-15' };
class FakeStorage { items = new Map<string, string>(); full = false; getItem(k: string) { return this.items.get(k) ?? null; } setItem(k: string, v: string) { if (this.full) throw new Error('quota'); this.items.set(k, v); } removeItem(k: string) { this.items.delete(k); } }
const open = async (storage: FakeStorage) => { const store = new StrategyStore({ load: async () => JSON.parse(text) }, new WebStoragePersistence(() => storage as unknown as Storage), BASE); await store.load(); return store; };
const current = (s: StrategyStore) => quarterView(s.getState().data!, '2026-Q4').keyResults.find(k => k.kr.id === 'KR-26Q4-05-1')!.current;
const edit = { keyResultId: 'KR-26Q4-05-1', value: 22, note: '' };

test('an edit survives a reload in its own session and never reaches another', async () => {
  const mine = new FakeStorage(), other = new FakeStorage(), store = await open(mine);
  assert.ok(store.checkIn(edit).ok);
  assert.equal(current(await open(mine)), 22); assert.equal(current(await open(other)), 26);
});
test('reset restores the demo data and clears storage', async () => {
  const storage = new FakeStorage(), store = await open(storage);
  store.checkIn(edit); store.linkInitiative({ keyResultId: 'KR-26Q4-03-3', initiativeId: 'INI-04' }); store.saveLayout([{ id: 'a' }]);
  assert.ok(store.hasEdits()); store.resetDemo();
  assert.ok(!store.hasEdits()); assert.equal(current(store), 26); assert.equal(storage.items.size, 0); assert.equal(JSON.stringify(store.getState().data), JSON.stringify(JSON.parse(text)));
});
test('a refused edit changes nothing and stores nothing', async () => {
  const storage = new FakeStorage(), store = await open(storage), before = store.getState();
  assert.ok(!store.checkIn({ ...edit, value: null }).ok); assert.equal(store.getState(), before); assert.equal(storage.items.size, 0);
});
test('stale, corrupt and invalid saved sessions are discarded with a notice', async () => {
  const saved = (o: object) => JSON.stringify({ overlayVersion: 2, datasetVersion: JSON.parse(text).datasetVersion, weeks: 0, changes: { checkIns: [], linksAdded: [], linksRemoved: [] }, layout: null, savedAt: '', ...o });
  for (const value of ['{oops', saved({ datasetVersion: 'old' }), saved({ overlayVersion: 1 }), saved({ weeks: -1 }), saved({ changes: { checkIns: [], linksAdded: [{ keyResultId: 'KR-X', initiativeId: 'INI-01' }], linksRemoved: [] } })]) {
    const storage = new FakeStorage(); storage.items.set(SESSION_KEY, value);
    const store = await open(storage); assert.equal(store.getState().status, 'ready'); assert.ok(store.getState().notice); assert.equal(storage.items.size, 0); assert.equal(current(store), 26);
  }
});
test('blocked storage keeps the edit in memory and says so', async () => {
  const storage = new FakeStorage(); storage.full = true; const store = await open(storage);
  assert.ok(store.checkIn(edit).ok); assert.equal(current(store), 22); assert.match(store.getState().notice!, /not saving/);
});
test('a failed or invalid load is an error, and retry recovers', async () => {
  let value: unknown = { schemaVersion: 1 };
  const store = new StrategyStore({ load: async () => { if (value === null) throw new Error('x'); return value; } }, new WebStoragePersistence(() => new FakeStorage() as unknown as Storage), BASE);
  await store.load(); assert.match(store.getState().error!, /Unsupported/); value = null; await store.load(); assert.match(store.getState().error!, /could not be loaded/);
  value = JSON.parse(text); await store.load(); assert.equal(store.getState().status, 'ready');
});

const request = (prompt: string, data = JSON.parse(text) as StrategyData, more: Partial<AssistantRequest> = {}): AssistantRequest =>
  ({ schemaVersion: 2, datasetVersion: data.datasetVersion, sessionRevision: 1, asOfDate: data.demoToday, quarter: '2026-Q4', filters: NO_FILTERS, selectedId: null, prompt, snapshot: { data, view: quarterView(data, '2026-Q4') }, ...more });
test('every suggested task answers with the figures the pages show', () => {
  const view = request('').snapshot.view, answers = TASKS.map(t => compose(request(t)));
  assert.ok(answers[0].text.includes(round2(view.score).toFixed(2))); assert.ok(answers[0].text.includes('On track: 7'));
  assert.equal(answers[1].evidenceIds.length, 5); assert.equal(answers[3].evidenceIds.length, view.unlinked.length);
  assert.equal(answers[4].suggestion?.type, 'reviewDraft'); assert.ok(answers.every(a => a.text.includes('Scope: Q4 (Oct 1, 2026 to Dec 31, 2026), as of Dec 15, 2026')));
  assert.ok(compose(request('Tell me a joke')).text.includes(TASKS[0]));
});
test('answers follow filters, selection and session edits', async () => {
  const pillar = compose(request(TASKS[1], undefined, { filters: { ...NO_FILTERS, pillar: 'PIL-2' } }));
  assert.deepEqual(pillar.evidenceIds, ['OBJ-26Q4-05']); assert.match(pillar.scope, /Delight every customer/);
  assert.equal(compose(request(TASKS[2], undefined, { selectedId: 'KR-26Q4-09-1' })).evidenceIds[0], 'OBJ-26Q4-09');
  const store = await open(new FakeStorage()); store.checkIn(edit);
  assert.ok(!compose(request(TASKS[1], store.getState().data!)).evidenceIds.includes('OBJ-26Q4-05'));
});
test('names are escaped and an answer can be stopped', async () => {
  const data = JSON.parse(text) as StrategyData; data.objectives.find(o => o.id === 'OBJ-26Q4-03')!.title = '<img src=x onerror=alert(1)>';
  assert.ok(!compose(request(TASKS[1], data)).text.includes('<img'));
  const stop = new AbortController(), pending = new SampleAssistant(1000).answer(request(TASKS[0]), stop.signal); stop.abort();
  await assert.rejects(pending, { name: 'AbortError' });
});
test('review HTML is cleaned when saved and when a saved session is read back', async () => {
  const clean = (html: string) => html.replace(/<script.*?<\/script>/g, ''), storage = new FakeStorage();
  const start = async () => { const store = new StrategyStore({ load: async () => JSON.parse(text) }, new WebStoragePersistence(() => storage as unknown as Storage), BASE, clean); await store.load(); return store; };
  const store = await start(); assert.ok(store.saveReview({ id: null, quarter: '2026-Q4', title: 'Test review', authorId: 'PER-16', bodyHtml: '<p>a</p><script>x</script>' }).ok);
  assert.equal(store.getState().data!.reviews.at(-1)!.bodyHtml, '<p>a</p>');
  storage.items.set(SESSION_KEY, storage.items.get(SESSION_KEY)!.replace('<p>a</p>', '<p>a</p><script>y</script>'));
  assert.equal((await start()).getState().data!.reviews.at(-1)!.bodyHtml, '<p>a</p>');
});
test('a session saved before these edits existed still opens', async () => {
  const storage = new FakeStorage(); storage.items.set(SESSION_KEY, JSON.stringify({ overlayVersion: 2, datasetVersion: JSON.parse(text).datasetVersion, weeks: 0, changes: { checkIns: [], linksAdded: [], linksRemoved: [] }, layout: null, savedAt: '' }));
  const store = await open(storage); assert.equal(store.getState().notice, null); assert.equal(store.getState().data!.initiatives.length, 28);
});
