import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { ColumnDirective, ColumnsDirective, GridComponent, type RowSelectEventArgs } from '@syncfusion/ej2-react-grids';
import { TextBoxComponent } from '@syncfusion/ej2-react-inputs';
import type { RichTextEditorComponent } from '@syncfusion/ej2-react-richtexteditor';
import { Camera, Plus, Trash2 } from 'lucide-react';
import type { ReviewSuggestion } from '../../application/ports.ts';
import { store, useNotify, useQuarterView, useScope, useSession } from '../../app/session.tsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { FilterBar } from '../../components/FilterBar.tsx';
import { Field, FieldError } from '../../components/forms.tsx';
import { LoadingState } from '../../components/LoadingState.tsx';
import { QuarterField, runningQuarter } from '../../components/ScopeFilters.tsx';
import { Panel } from '../../components/ui.tsx';
import { isoLabel } from '../../domain/format.ts';
import { statusSnapshot } from '../../domain/snapshot.ts';
import type { Review } from '../../domain/types.ts';

const ReviewEditor = lazy(() => import('../../components/ReviewEditor.tsx'));
const AUTHOR = 'PER-16'; // new reviews are written by the PMO director; there is no sign-in
interface Row { id: string; title: string; meta: string; state: string }
const ReviewCell = (row: Row) => <span className="stacked-cell"><strong>{row.title}</strong><small>{row.meta}</small></span>;
const StateCell = (row: Row) => <span className="type-badge type-badge--plain">{row.state}</span>;

/** What is open: a saved review, or text that is not saved yet. `serial` gives each opening fresh fields. */
interface Open { id: string | null; title: string; html: string; dirty: boolean; serial: number }
let serial = 0;
const openReview = (r: Review): Open => ({ id: r.id, title: r.title, html: r.bodyHtml, dirty: false, serial: ++serial });

export default function ReviewsPage() {
  const data = useSession().data!, scope = useScope(data), { quarter } = scope, view = useQuarterView(data, quarter), notify = useNotify(), navigate = useNavigate(), location = useLocation();
  const list = useMemo(() => data.reviews.filter(r => r.quarter === quarter).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id.localeCompare(a.id)), [data.reviews, quarter]);
  const [open, setOpen] = useState<Open | null>(() => (list[0] ? openReview(list[0]) : null)), [errors, setErrors] = useState<Record<string, string>>({}), [asking, setAsking] = useState<{ kind: 'publish' | 'delete' } | { kind: 'discard'; then: () => void } | null>(null);
  const editor = useRef<RichTextEditorComponent>(null), title = useRef<TextBoxComponent>(null), start = useRef<string | null>(null);
  const saved = data.reviews.find(r => r.id === open?.id) ?? null, locked = saved?.status === 'published';

  const typed = () => ({ title: (document.getElementById('review-title') as HTMLInputElement | null)?.value ?? open?.title ?? '', html: editor.current ? editor.current.getHtml() : open?.html ?? '' });
  const isDirty = () => { if (!open || locked) return false; const now = typed(); return open.dirty || now.title !== open.title || (start.current !== null && now.html !== start.current); };
  const show = (next: Open | null) => { start.current = null; setErrors({}); setOpen(next); };
  const leave = (then: () => void) => (isDirty() ? setAsking({ kind: 'discard', then }) : then());

  // The assistant's text arrives once, as a new unsaved draft or at the end of the draft already open.
  const handled = useRef('');
  useEffect(() => {
    const draft = (location.state as { draft?: ReviewSuggestion } | null)?.draft;
    if (!draft || handled.current === location.key) return;
    handled.current = location.key;
    const now = typed(), editable = open && !locked && (open.id === null || saved?.quarter === quarter);
    show(editable ? { ...open, title: now.title, html: now.html + draft.bodyHtml, dirty: true, serial: ++serial } : { id: null, title: draft.title, html: draft.bodyHtml, dirty: true, serial: ++serial });
    notify('Text added. Save the draft to keep it.');
    void navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
  });
  // Another quarter, a deletion or a reset can take away what was open.
  const known = open?.id == null || !!saved;
  useEffect(() => { if (!known || (open?.id && saved?.quarter !== quarter) || (!open && list[0])) show(list[0] ? openReview(list[0]) : null); }, [quarter, known, list]);  // eslint-disable-line react-hooks/exhaustive-deps

  function save(publish: boolean) {
    const now = typed(), result = store.saveReview({ id: open!.id, quarter, title: now.title, authorId: saved?.authorId ?? AUTHOR, bodyHtml: now.html }, publish);
    setAsking(null);
    if (!result.ok) { setErrors(result.errors); if (result.errors.title) document.getElementById('review-title')?.focus(); return; }
    const reviews = store.getState().data!.reviews, stored = reviews.find(r => r.id === open!.id) ?? reviews.at(-1)!;
    show(openReview(stored)); notify(publish ? `${stored.title} is published.` : 'Draft saved.');
  }
  const addSnapshot = () => { const now = typed(); show({ ...open!, title: now.title, html: now.html + statusSnapshot(view), dirty: true, serial: ++serial }); notify('Status snapshot added at the end. Save the draft to keep it.'); };
  const rows = useMemo(() => list.map((r): Row => ({ id: r.id, title: r.title, meta: `${data.people.find(p => p.id === r.authorId)!.name}, ${isoLabel(r.updatedAt)}`, state: r.status === 'draft' ? 'Draft' : 'Published' })), [list, data.people]);
  const pick = useRef((_id: string) => {});
  pick.current = id => { if (id !== open?.id) leave(() => show(openReview(list.find(r => r.id === id)!))); };
  const running = runningQuarter(data), guarded = { ...scope, change: (next: Parameters<typeof scope.change>[0]) => leave(() => scope.change(next)) };
  const author = data.people.find(p => p.id === (saved?.authorId ?? AUTHOR))!;
  return (
    <div className="page">
      <div className="page-header page-header--split"><div><h1>Strategy Reviews</h1><p>Tell the story behind the scores, then publish it.</p></div>
        <ButtonComponent isPrimary={!open || locked} cssClass="icon-button" onClick={() => leave(() => show({ id: null, title: '', html: '', dirty: false, serial: ++serial }))}><Plus size={16} aria-hidden="true" />New review</ButtonComponent></div>
      <FilterBar title="Show" canReset={quarter !== running} onReset={() => guarded.change({ quarter: running })}><QuarterField key={String(asking?.kind === 'discard')} data={data} scope={guarded} /></FilterBar>
      <div className="review-layout">
        <Panel title="Reviews" note={`${list.length} for ${view.info.label}`}>
          {rows.length ? <GridComponent id="review-list" dataSource={rows} allowTextWrap gridLines="Horizontal" rowSelected={(e: RowSelectEventArgs) => pick.current((e.data as Row).id)}>
            <ColumnsDirective><ColumnDirective field="id" isPrimaryKey visible={false} /><ColumnDirective field="title" headerText="Review" minWidth="140" template={ReviewCell} /><ColumnDirective field="state" headerText="State" width="104" template={StateCell} /></ColumnsDirective>
          </GridComponent> : <p className="trace-meta">No review for this quarter yet.</p>}
        </Panel>
        {open ? <Panel title={locked ? open.title : open.id ? 'Edit draft' : 'New draft'} note={`${author.name}, ${author.role}. ${saved?.publishedAt ? `Published ${isoLabel(saved.publishedAt)}, so it is read-only.` : view.info.label}`}
          actions={!locked && <ButtonComponent cssClass="e-outline e-small icon-button" onClick={addSnapshot}><Camera size={14} aria-hidden="true" />Insert status snapshot</ButtonComponent>}>
          {/* The title is a document heading of up to 120 characters, so it takes the editor's width. */}
          <div className="review-form" data-wide-field key={open.serial}>
            {!locked && <Field id="review-title" label="Title" error={errors.title}><TextBoxComponent id="review-title" ref={title} value={open.title} placeholder="For example, Mid-quarter check-in" /></Field>}
            <Suspense fallback={<LoadingState label="Loading editor…" />}><ReviewEditor html={open.html} readOnly={locked} editor={editor} onReady={() => { start.current = editor.current?.getHtml() ?? null; }} /></Suspense>
            <FieldError id="review-error" message={errors.body ?? errors.form} />
            {!locked && <div className="dialog-actions">{open.id && <ButtonComponent cssClass="e-outline e-danger icon-button dialog-actions__first" onClick={() => setAsking({ kind: 'delete' })}><Trash2 size={16} aria-hidden="true" />Delete draft</ButtonComponent>}<ButtonComponent onClick={() => save(false)}>Save draft</ButtonComponent><ButtonComponent isPrimary onClick={() => setAsking({ kind: 'publish' })}>Publish</ButtonComponent></div>}
          </div>
        </Panel> : <div className="app-empty"><h3>Nothing is open</h3><p>Start a review for {view.info.label}.</p></div>}
      </div>
      <ConfirmDialog open={asking?.kind === 'publish'} title="Publish this review?" confirmLabel="Publish review" onCancel={() => setAsking(null)} onConfirm={() => save(true)}>A published review is final. It cannot be edited or deleted.</ConfirmDialog>
      <ConfirmDialog open={asking?.kind === 'delete'} title="Delete this draft?" confirmLabel="Delete" onCancel={() => setAsking(null)} onConfirm={() => { store.deleteReview(open!.id!); setAsking(null); notify('Draft deleted.'); }}>The draft is removed from the list.</ConfirmDialog>
      <ConfirmDialog open={asking?.kind === 'discard'} title="Discard unsaved changes?" confirmLabel="Discard changes" onCancel={() => setAsking(null)} onConfirm={() => { const next = asking?.kind === 'discard' ? asking.then : null; setAsking(null); next?.(); }}>You have changes in this draft that are not saved.</ConfirmDialog>
    </div>
  );
}
