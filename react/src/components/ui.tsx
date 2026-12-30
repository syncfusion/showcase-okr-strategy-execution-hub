// Small shared pieces. A status is always an icon and a word as well as a colour.
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { CircleCheck, CircleDashed, OctagonX, TriangleAlert } from 'lucide-react';
import type { Tone } from '../domain/scoring.ts';
import { TONE_BADGE } from '../styles/palette.ts';

const ICONS = { success: CircleCheck, warning: TriangleAlert, danger: OctagonX, info: CircleDashed };

export function StatusBadge({ tone, label }: { tone: Tone; label: string }) {
  const Icon = ICONS[tone];
  return <span className={`status-badge ${TONE_BADGE[tone]}`}><Icon size={13} aria-hidden="true" />{label}</span>;
}

/** The score so far, with a tick where it should be today. Always shown beside the numbers it draws. */
export function PaceBar({ score, expected, tone }: { score: number; expected?: number | null; tone: Tone }) {
  return (
    <span className="pace-bar" aria-hidden="true">
      <span className={`pace-bar__fill pace-bar__fill--${tone}`} style={{ width: `${Math.min(1, score) * 100}%` }} />
      {expected != null && <span className="pace-bar__tick" style={{ left: `${Math.min(1, expected) * 100}%` }} />}
    </span>
  );
}

export function Panel({ title, note, actions, children, className = '' }: { title: string; note?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`e-card app-panel ${className}`} aria-label={title}>
      <div className="e-card-header app-panel__header"><div className="app-panel__heading"><h2 className="app-panel__title">{title}</h2>{note && <div className="app-panel__note">{note}</div>}</div>{actions && <div className="app-panel__actions">{actions}</div>}</div>
      <div className="e-card-content app-panel__content">{children}</div>
    </section>
  );
}

// A chart given a stream of widths, as while the sidebar slides, sometimes ignores the last one. It gets one, once the size is still.
const settled = (run: () => void) => { let timer = 0; return { run: () => { window.clearTimeout(timer); timer = window.setTimeout(run, 120); }, stop: () => window.clearTimeout(timer) }; };

/** Width and height of a box that a person can resize, known before the first paint. */
export function useMeasuredSize<T extends HTMLElement>(): [RefObject<T | null>, { width: number; height: number }] {
  const ref = useRef<T>(null), [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => { const box = element.getBoundingClientRect(), next = { width: Math.floor(box.width), height: Math.floor(box.height) }; setSize(old => (old.width === next.width && old.height === next.height ? old : next)); };
    measure();
    const settle = settled(measure), observer = new ResizeObserver(settle.run);
    observer.observe(element);
    return () => { observer.disconnect(); settle.stop(); };
  }, []);
  return [ref, size];
}

/** The element's width, known before the first paint, so a chart never mounts at the wrong size. */
export function useMeasuredWidth<T extends HTMLElement>(): [RefObject<T | null>, number] {
  const ref = useRef<T>(null), [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setWidth(Math.floor(element.getBoundingClientRect().width));
    measure();
    const settle = settled(measure), observer = new ResizeObserver(settle.run);
    observer.observe(element);
    return () => { observer.disconnect(); settle.stop(); };
  }, []);
  return [ref, width];
}
