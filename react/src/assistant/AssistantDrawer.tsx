import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { LoadingState } from '../components/LoadingState.tsx';

const AssistantChat = lazy(() => import('./AssistantChat.tsx'));

/** The drawer stays mounted after its first opening, so the conversation is kept while it is closed. */
export function AssistantDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null), opener = useRef<HTMLElement | null>(null), [used, setUsed] = useState(false);
  useEffect(() => {
    if (!open) return;
    setUsed(true);
    opener.current = document.activeElement as HTMLElement;
    heading.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && !document.querySelector('.e-dialog.e-popup-open')) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); opener.current?.focus(); };
  }, [open, onClose]);
  if (!used && !open) return null;
  return (
    <aside className="assistant-drawer" role="dialog" aria-labelledby="assistant-title" hidden={!open}>
      <header className="assistant-drawer__header">
        <div><h2 id="assistant-title" ref={heading} tabIndex={-1}>Strategy Assistant</h2><p>Sample AI. Runs on this session's data; no external model.</p></div>
        <button type="button" className="app-shell-icon-button" aria-label="Close the Strategy Assistant" onClick={onClose}><X size={18} aria-hidden="true" /></button>
      </header>
      <div className="assistant-drawer__body"><Suspense fallback={<LoadingState label="Loading Strategy Assistant…" />}><AssistantChat open={open} onClose={onClose} /></Suspense></div>
    </aside>
  );
}
