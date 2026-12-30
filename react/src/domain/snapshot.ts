// A dated copy of the quarter's results for a review. It is text: later edits do not change it.
import { isoLabel } from './format.ts';
import { round2 } from './scoring.ts';
import type { QuarterView } from './view.ts';

const two = (value: number) => round2(value).toFixed(2), escape = (text: string) => text.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
export function statusSnapshot(view: QuarterView): string {
  const row = (cells: string[], tag = 'td') => `<tr>${cells.map(c => `<${tag}>${c}</${tag}>`).join('')}</tr>`;
  return `<h3>Status ${view.info.closed ? `at the close of ${view.info.label}, ${isoLabel(view.info.asOf)}` : `on ${isoLabel(view.info.asOf)}`}</h3><table class="e-rte-table"><thead>${row(['Scope', 'Score', 'Expected', 'Status'], 'th')}</thead><tbody>`
    + row(['Company', two(view.score), two(view.expected), view.status]) + view.pillars.map(p => row([escape(p.pillar.name), two(p.score), two(p.expected), p.status])).join('') + '</tbody></table><p><br></p>';
}
