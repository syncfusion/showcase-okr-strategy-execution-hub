import type { ReactNode } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { AppDialog } from './AppDialog.tsx';

export function ConfirmDialog({ open, title, confirmLabel, onConfirm, onCancel, children }: { open: boolean; title: string; confirmLabel: string; onConfirm: () => void; onCancel: () => void; children: ReactNode }) {
  if (!open) return null;
  return (
    <AppDialog title={title} width={420} onClose={onCancel}>
      <p className="dialog-text">{children}</p>
      <div className="dialog-actions"><ButtonComponent type="button" onClick={onCancel}>Cancel</ButtonComponent><ButtonComponent type="button" isPrimary onClick={onConfirm}>{confirmLabel}</ButtonComponent></div>
    </AppDialog>
  );
}
