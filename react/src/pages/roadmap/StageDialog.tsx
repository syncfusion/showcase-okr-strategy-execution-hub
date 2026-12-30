import { useRef, useState, type FormEvent } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { DatePickerComponent } from '@syncfusion/ej2-react-calendars';
import { NumericTextBoxComponent } from '@syncfusion/ej2-react-inputs';
import { store } from '../../app/session.tsx';
import { AppDialog } from '../../components/AppDialog.tsx';
import { Field, FieldError, commitTyping, focusFirst, isoOf, localDate } from '../../components/forms.tsx';
import { isoLabel } from '../../domain/format.ts';
import type { Stage } from '../../domain/types.ts';

type Picker = InstanceType<typeof DatePickerComponent>;
const IDS = { start: 'stage-start', end: 'stage-end', progress: 'stage-progress' };
interface Props { stage: Stage; initiative: string; onClose: () => void; onSaved: () => void }
export const StageDialog = (props: Props) => <AppDialog title={`Edit stage: ${props.stage.name}`} onClose={props.onClose}><StageForm {...props} /></AppDialog>;

function StageForm({ stage, initiative, onClose, onSaved }: Props) {
  const start = useRef<Picker>(null), end = useRef<Picker>(null), progress = useRef<NumericTextBoxComponent>(null), [errors, setErrors] = useState<Record<string, string>>({});
  function save(event: FormEvent) {
    event.preventDefault();
    commitTyping();
    const result = store.updateStage({ id: stage.id, start: isoOf(start.current?.value), end: isoOf(end.current?.value), progress: progress.current?.value ?? null });
    if (result.ok) { onSaved(); return; }
    setErrors(result.errors); focusFirst(result.errors, IDS);
  }
  return (
    <form className="dialog-form dialog-form--two" onSubmit={save} noValidate>
      <p className="dialog-text dialog-form__wide"><strong>{initiative}</strong><br />Original plan: {isoLabel(stage.baselineStart)} to {isoLabel(stage.baselineEnd)}. Later stages move with this one.</p>
      <Field id={IDS.start} label="Start" error={errors.start}><DatePickerComponent id={IDS.start} ref={start} value={localDate(stage.start)} format="MM/dd/yyyy" /></Field>
      <Field id={IDS.end} label="End" error={errors.end}><DatePickerComponent id={IDS.end} ref={end} value={localDate(stage.end)} format="MM/dd/yyyy" /></Field>
      <Field id={IDS.progress} label="Progress (%)" error={errors.progress}><NumericTextBoxComponent id={IDS.progress} ref={progress} value={stage.progress} format="N0" decimals={0} strictMode={false} showSpinButton={false} /></Field>
      <div className="dialog-form__wide"><FieldError id="stage-error" message={errors.form} /><div className="dialog-actions"><ButtonComponent type="button" onClick={onClose}>Cancel</ButtonComponent><ButtonComponent type="submit" isPrimary>Save stage</ButtonComponent></div></div>
    </form>
  );
}
