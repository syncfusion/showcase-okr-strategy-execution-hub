// The sample assistant: five tasks computed from the session snapshot. No network, no model, no credentials.
// A customer replaces this class with one that calls their own server.
import type { AssistantAnswer, AssistantProvider, AssistantRequest } from '../application/ports.ts';
import { isoLabel, slipLabel } from '../domain/format.ts';
import { round2 } from '../domain/scoring.ts';
import { filterObjectives } from '../domain/tree.ts';
import { mean } from '../domain/scoring.ts';
import type { ObjectiveView } from '../domain/view.ts';

export const TASKS = ['Summarize this quarter', 'What is at risk, and why?', 'Trace an objective to its projects and owners', 'Which key results have no initiative?', 'Draft a review narrative'];

const escape = (text: string) => text.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const two = (value: number) => round2(value).toFixed(2);
const list = (items: string[]) => `<ul>${items.map(i => `<li>${i}</li>`).join('')}</ul>`;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export class SampleAssistant implements AssistantProvider {
  private delayMs: number;
  constructor(delayMs = 500) { this.delayMs = delayMs; }

  async answer(request: AssistantRequest, signal: AbortSignal): Promise<AssistantAnswer> {
    await new Promise<void>((resolve, reject) => {
      const stop = () => { clearTimeout(timer); reject(new DOMException('Stopped', 'AbortError')); };
      const timer = setTimeout(() => { signal.removeEventListener('abort', stop); resolve(); }, this.delayMs);
      if (signal.aborted) stop(); else signal.addEventListener('abort', stop, { once: true });
    });
    return compose(request);
  }
}

export function compose({ prompt, snapshot: { view, data }, filters, selectedId }: AssistantRequest): AssistantAnswer {
  const text = prompt.toLowerCase(), kept = filterObjectives(view, filters);
  const objectives = kept.map(k => k.item), keyResults = kept.flatMap(k => k.keyResults);
  const pillar = data.pillars.find(p => p.id === filters.pillar)?.name, owner = data.people.find(p => p.id === filters.owner)?.name;
  const narrowed = [pillar && `pillar "${pillar}"`, owner && `owner ${owner}`, filters.statuses.length && `status ${filters.statuses.join(' or ')}`,
    filters.unlinked && 'key results without an initiative', filters.initiative && `initiative "${data.initiatives.find(i => i.id === filters.initiative)?.name ?? filters.initiative}"`, filters.search.trim() && `search "${filters.search.trim()}"`].filter(Boolean).join(', ');
  const scope = `${view.info.label} (${isoLabel(view.info.start)} to ${isoLabel(view.info.end)}), ${view.info.closed ? 'final results' : `as of ${isoLabel(view.info.asOf)}`}, ${narrowed ? `filtered by ${narrowed}` : `all ${view.objectives.length} objectives`}`;
  const reply = (html: string, evidenceIds: string[], suggestion: AssistantAnswer['suggestion'] = null): AssistantAnswer =>
    ({ text: `${html}<p class="assistant-scope">Scope: ${escape(scope)}.</p>`, scope, evidenceIds, suggestion });
  const good = view.info.closed ? 'Delivered' : 'On track', behind = objectives.filter(o => o.status !== good).sort((a, b) => a.pace - b.pace);
  const score = mean(objectives.map(o => o.score)), expected = mean(objectives.map(o => o.expected));
  const named = data.objectives.find(o => text.includes(o.id.toLowerCase()) || text.includes(o.title.toLowerCase()));

  if (/\bdraft|narrative\b/.test(text)) {
    if (!objectives.length) return reply('<p>No objective matches the current filters, so there is nothing to draft.</p>', []);
    const body = `<h3>Headline</h3><p>${view.info.label} stands at a score of ${two(score)} against ${two(expected)} expected. ${objectives.length - behind.length} of ${plural(objectives.length, 'objective')} ${view.info.closed ? 'were delivered' : 'are on track'}.</p>`
      + `<h3>Needs attention</h3>${behind.length ? list(behind.slice(0, 3).map(o => `${escape(o.objective.title)}: ${o.status}, score ${two(o.score)}. Owner: ${escape(o.owner.name)}.`)) : '<p>Nothing is behind.</p>'}`
      + `<h3>Decisions needed</h3><p>Agree the recovery step and owner for each item above.</p>`;
    return reply(`<p>Here is a draft you can edit:</p>${body}`, objectives.map(o => o.objective.id), { type: 'reviewDraft', title: `${view.info.label} review`, bodyHtml: body });
  }
  if (/without|no initiative|unlinked|gap/.test(text)) {
    const gaps = keyResults.filter(k => !k.initiatives.length);
    return reply(gaps.length ? `<p>${plural(gaps.length, 'key result')} ${gaps.length === 1 ? 'has' : 'have'} no initiative behind ${gaps.length === 1 ? 'it' : 'them'}:</p>${list(gaps.map(k => `${escape(k.kr.title)}. Owner: ${escape(k.owner.name)}.`))}` : '<p>Every key result here has at least one initiative.</p>', gaps.map(k => k.kr.id));
  }
  if (/trace|project|owner|connect/.test(text)) {
    const id = named?.id ?? (selectedId?.startsWith('KR-') ? data.keyResults.find(k => k.id === selectedId)?.objectiveId : selectedId);
    const item: ObjectiveView | undefined = view.objectives.find(o => o.objective.id === id) ?? behind[0] ?? objectives[0];
    if (!item) return reply('<p>No objective matches the current filters.</p>', []);
    const home = data.pillars.find(p => p.id === item.objective.pillarId)!;
    return reply(`<p><strong>${escape(item.objective.title)}</strong> supports "${escape(home.name)}". Owner: ${escape(item.owner.name)}. ${item.status}, score ${two(item.score)}.</p>`
      + list(item.keyResults.map(k => `${escape(k.kr.title)} (${two(k.score)}, ${escape(k.owner.name)})${k.initiatives.length ? list(k.initiatives.map(i => `${escape(i.initiative.name)}: ${i.health}, ${escape(i.owner.name)}`)) : list(['No initiative'])}`)),
      [item.objective.id, ...item.keyResults.map(k => k.kr.id)]);
  }
  if (/risk|behind|off track|why|slip|late/.test(text)) {
    return reply(behind.length ? `<p>${plural(behind.length, 'objective')} ${behind.length === 1 ? 'is' : 'are'} behind, furthest first:</p>${list(behind.map(o => {
      const worst = [...o.keyResults].sort((a, b) => a.pace - b.pace)[0], delayed = [...new Map(o.keyResults.flatMap(k => k.initiatives).map(i => [i.initiative.id, i])).values()].filter(i => i.health === 'Late' || i.health === 'Blocked');
      return `<strong>${escape(o.objective.title)}</strong>: ${o.status}, pace ${two(o.pace)}. Furthest behind: ${escape(worst.kr.title)} (${two(worst.score)}).${delayed.length ? ` Delayed work: ${delayed.map(i => `${escape(i.initiative.name)}, ${i.health === 'Blocked' ? 'blocked' : slipLabel(i.slip)}`).join('; ')}.` : ''}`;
    }))}` : '<p>Nothing here is behind.</p>', behind.map(o => o.objective.id));
  }
  if (/summar|quarter|status|overview/.test(text)) {
    if (!objectives.length) return reply('<p>No objective matches the current filters.</p>', []);
    const groups = Map.groupBy(objectives, o => o.status);
    return reply(`<p>The score is <strong>${two(score)}</strong> against ${two(expected)} expected.</p>${list([...groups].map(([status, items]) => `${status}: ${items.length}`))}<p>${plural(keyResults.filter(k => !k.initiatives.length).length, 'key result')} without an initiative.</p>`, objectives.map(o => o.objective.id));
  }
  return reply(`<p>I can answer these from the data on screen:</p>${list(TASKS.map(escape))}`, []);
}
