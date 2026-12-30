import { useRef, useState, type FormEvent } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { DropDownListComponent } from '@syncfusion/ej2-react-dropdowns';
import { NumericTextBoxComponent, TextAreaComponent } from '@syncfusion/ej2-react-inputs';
import { store } from '../../app/session.tsx';
import { AppDialog } from '../../components/AppDialog.tsx';
import { FieldError } from '../../components/forms.tsx';
import { NOTE_LIMIT } from '../../domain/commands.ts';
import { unitValue } from '../../domain/format.ts';
import type { InitiativeView, KeyResultView } from '../../domain/view.ts';


// Each form is its own component inside the Dialog. The Dialog moves its content, so state kept outside it would not redraw the fields.
interface CheckInProps { item: KeyResultView; onClose: () => void; onSaved: () => void }
export const CheckInDialog = (props: CheckInProps) => <AppDialog title="Check in" onClose={props.onClose}><CheckInForm {...props} /></AppDialog>;

function CheckInForm({ item, onClose, onSaved }: CheckInProps) {
  const value = useRef<NumericTextBoxComponent>(null), note = useRef<TextAreaComponent>(null), [errors, setErrors] = useState<Record<string, string>>({});
  function save(event: FormEvent) {
    event.preventDefault();
    const typed = value.current?.element as HTMLInputElement | undefined;
    typed?.blur(); // commits what was typed, so Enter and a click save the same number
    const result = store.checkIn({ keyResultId: item.kr.id, value: value.current?.value ?? null, note: note.current?.value ?? '' });
    if (result.ok) { onSaved(); return; }
    setErrors(result.errors);
    document.getElementById(result.errors.value ? 'checkin-value' : 'checkin-note')?.focus();
  }
  return (
      <form className="dialog-form" onSubmit={save} noValidate>
        <p className="dialog-text"><strong>{item.kr.title}</strong><br />Baseline {unitValue(item.kr.baseline, item.kr.unit)}, target {unitValue(item.kr.target, item.kr.unit)}</p>
        <div className="form-field"><label htmlFor="checkin-value">Current value</label>
          <NumericTextBoxComponent id="checkin-value" ref={value} value={item.current} format="#,##0.##" decimals={2} strictMode={false} showSpinButton={false} htmlAttributes={{ 'aria-describedby': 'checkin-value-error' }} />
          <FieldError id="checkin-value-error" message={errors.value} /></div>
        <div className="form-field"><label htmlFor="checkin-note">Note (optional)</label>
          <TextAreaComponent id="checkin-note" ref={note} rows={3} maxLength={NOTE_LIMIT} width="100%" resizeMode="None" placeholder="What changed since the last check-in?" />
          <FieldError id="checkin-note-error" message={errors.note} /></div>
        <FieldError id="checkin-error" message={errors.form} />
        <div className="dialog-actions"><ButtonComponent type="button" onClick={onClose}>Cancel</ButtonComponent><ButtonComponent type="submit" isPrimary>Save check-in</ButtonComponent></div>
      </form>
  );
}

interface LinkProps { item: KeyResultView; options: InitiativeView[]; onClose: () => void; onSaved: (name: string) => void }
export const LinkDialog = (props: LinkProps) => <AppDialog title="Link an initiative" onClose={props.onClose}><LinkForm {...props} /></AppDialog>;

function LinkForm({ item, options, onClose, onSaved }: LinkProps) {
  const choice = useRef<DropDownListComponent>(null), [errors, setErrors] = useState<Record<string, string>>({});
  function save(event: FormEvent) {
    event.preventDefault();
    const initiativeId = String(choice.current?.value ?? ''), result = store.linkInitiative({ keyResultId: item.kr.id, initiativeId });
    if (result.ok) onSaved(options.find(o => o.initiative.id === initiativeId)!.initiative.name); else setErrors(result.errors);
  }
  return (
      <form className="dialog-form" onSubmit={save} noValidate>
        <p className="dialog-text">Choose the initiative that will move<br /><strong>{item.kr.title}</strong></p>
        <div className="form-field"><label id="link-label" htmlFor="link-initiative">Initiative</label>
          <DropDownListComponent id="link-initiative" ref={choice} dataSource={options.map(o => ({ id: o.initiative.id, name: o.initiative.name }))} fields={{ text: 'name', value: 'id' }} placeholder="Choose an initiative" allowFiltering filterBarPlaceholder="Search initiatives" htmlAttributes={{ 'aria-labelledby': 'link-label' }} />
          <FieldError id="link-error" message={errors.initiativeId ?? errors.form} /></div>
        <div className="dialog-actions"><ButtonComponent type="button" onClick={onClose}>Cancel</ButtonComponent><ButtonComponent type="submit" isPrimary>Link initiative</ButtonComponent></div>
      </form>
  );
}
