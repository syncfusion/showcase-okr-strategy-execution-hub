// A modal Syncfusion Dialog, mounted while open. Escape and the close button close it; focus returns to the opener.
// The Dialog moves itself to <body>. The portal makes React listen there too (or a submit would reload the page),
// and the host <div> gives React a node of its own to remove.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { DialogComponent } from '@syncfusion/ej2-react-popups';

export function AppDialog({ title, width = 480, onClose, children }: { title: string; width?: number; onClose: () => void; children: ReactNode }) {
  const [opener] = useState(() => document.activeElement as HTMLElement | null), latest = useRef(onClose);
  latest.current = onClose;
  useEffect(() => () => { window.setTimeout(() => { if (opener?.isConnected) opener.focus(); }, 0); }, [opener]);
  return createPortal(<div>
    <DialogComponent header={title} width={`min(${width}px, calc(100vw - 32px))`} isModal showCloseIcon closeOnEscape target={document.body} animationSettings={{ effect: 'None' }} cssClass="app-dialog" close={() => latest.current()}>
      <div>{children}</div>
    </DialogComponent>
  </div>, document.body);
}
