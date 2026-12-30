import type { ReactNode } from 'react';
export const FieldError = ({ id, message }: { id: string; message?: string }) => (message ? <p id={id} className="field-error" role="alert">{message}</p> : null);
export function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return <div className="form-field"><label id={`${id}-label`} htmlFor={id}>{label}</label>{children}<FieldError id={`${id}-error`} message={error} /></div>;
}
/** Focus the first field with an error, in the order given. */
export const focusFirst = (errors: Record<string, string>, ids: Record<string, string>): void => { const key = Object.keys(ids).find(k => errors[k]); if (key) document.getElementById(ids[key])?.focus(); };
/** Commits text still being typed, so Enter saves what is on screen. */
export const commitTyping = (): void => { const active = document.activeElement; if (active instanceof HTMLInputElement) active.blur(); };
/** A picker's local date as a calendar date. */
export const isoOf = (date: Date | null | undefined): string | null => (date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : null);
export const localDate = (iso: string): Date => new Date(`${iso}T00:00:00`);
