import { useRef, useState, type FormEvent } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { DatePickerComponent } from '@syncfusion/ej2-react-calendars';
import { DropDownListComponent } from '@syncfusion/ej2-react-dropdowns';
import { NumericTextBoxComponent, TextAreaComponent, TextBoxComponent } from '@syncfusion/ej2-react-inputs';
import { store } from '../../app/session.tsx';
import { AppDialog } from '../../components/AppDialog.tsx';
import { Field, FieldError, commitTyping, focusFirst, isoOf } from '../../components/forms.tsx';
import { NEXT_STATUS, NOTE_LIMIT, STATUS_NAMES } from '../../domain/commands.ts';
import type { Initiative, InitiativeStatus, StrategyData } from '../../domain/types.ts';

type Picker = InstanceType<typeof DatePickerComponent>;
const IDS = { name: 'ini-name', ownerId: 'ini-owner', pillarId: 'ini-pillar', status: 'ini-status', start: 'ini-start', end: 'ini-end', budgetUsd: 'ini-budget', spentUsd: 'ini-spent', description: 'ini-description' };
interface Props { data: StrategyData; initiative: Initiative | null; onClose: () => void; onSaved: (name: string) => void; onDelete: () => void }
type Options = { [key: string]: object }[];

export const InitiativeDialog = (props: Props) => <AppDialog title={props.initiative ? 'Edit initiative' : 'New initiative'} width={600} onClose={props.onClose}><InitiativeForm {...props} /></AppDialog>;

function InitiativeForm({ data, initiative, onClose, onSaved, onDelete }: Props) {
  const name = useRef<TextBoxComponent>(null), owner = useRef<DropDownListComponent>(null), pillar = useRef<DropDownListComponent>(null), status = useRef<DropDownListComponent>(null), start = useRef<Picker>(null), end = useRef<Picker>(null);
  const budget = useRef<NumericTextBoxComponent>(null), spent = useRef<NumericTextBoxComponent>(null), about = useRef<TextAreaComponent>(null), [errors, setErrors] = useState<Record<string, string>>({});
  const [lists] = useState(() => ({ people: [...data.people].sort((a, b) => a.name.localeCompare(b.name)) as unknown as Options, pillars: data.pillars as unknown as Options,
    statuses: initiative ? [initiative.status, ...NEXT_STATUS[initiative.status]].map(id => ({ id, name: STATUS_NAMES[id] })) : [] }));
  function save(event: FormEvent) {
    event.preventDefault();
    commitTyping();
    const input = { name: name.current?.value ?? '', ownerId: (owner.current?.value as string) ?? null, pillarId: (pillar.current?.value as string) ?? null, budgetUsd: budget.current?.value ?? null, spentUsd: spent.current?.value ?? null, description: about.current?.value ?? '' };
    const result = initiative ? store.updateInitiative({ ...input, id: initiative.id, status: status.current!.value as InitiativeStatus }) : store.createInitiative({ ...input, start: isoOf(start.current?.value), end: isoOf(end.current?.value) });
    if (result.ok) { onSaved(input.name.trim()); return; }
    setErrors(result.errors); focusFirst(result.errors, IDS);
  }
  const money = { format: 'C0', currency: 'USD', decimals: 0, strictMode: false, showSpinButton: false } as const;
  return (
    <form className="dialog-form dialog-form--two" onSubmit={save} noValidate>
      <div className="dialog-form__wide"><Field id={IDS.name} label="Name" error={errors.name}><TextBoxComponent id={IDS.name} ref={name} value={initiative?.name ?? ''} /></Field></div>
      <Field id={IDS.ownerId} label="Owner" error={errors.ownerId}><DropDownListComponent id={IDS.ownerId} ref={owner} dataSource={lists.people} fields={{ text: 'name', value: 'id' }} value={initiative?.ownerId} placeholder="Choose an owner" allowFiltering htmlAttributes={{ 'aria-labelledby': `${IDS.ownerId}-label` }} /></Field>
      <Field id={IDS.pillarId} label="Pillar" error={errors.pillarId}><DropDownListComponent id={IDS.pillarId} ref={pillar} dataSource={lists.pillars} fields={{ text: 'name', value: 'id' }} value={initiative?.pillarId} placeholder="Choose a pillar" htmlAttributes={{ 'aria-labelledby': `${IDS.pillarId}-label` }} /></Field>
      {initiative ? <div className="dialog-form__wide"><Field id={IDS.status} label="Status" error={errors.status}><DropDownListComponent id={IDS.status} ref={status} dataSource={lists.statuses} fields={{ text: 'name', value: 'id' }} value={initiative.status} enabled={lists.statuses.length > 1} htmlAttributes={{ 'aria-labelledby': `${IDS.status}-label` }} /></Field></div> : <>
        <Field id={IDS.start} label="Start" error={errors.start}><DatePickerComponent id={IDS.start} ref={start} format="MM/dd/yyyy" placeholder="MM/dd/yyyy" strictMode={false} /></Field>
        <Field id={IDS.end} label="End" error={errors.end}><DatePickerComponent id={IDS.end} ref={end} format="MM/dd/yyyy" placeholder="MM/dd/yyyy" strictMode={false} /></Field></>}
      <Field id={IDS.budgetUsd} label="Budget (USD)" error={errors.budgetUsd}><NumericTextBoxComponent id={IDS.budgetUsd} ref={budget} value={initiative?.budgetUsd} {...money} /></Field>
      <Field id={IDS.spentUsd} label="Spent (USD)" error={errors.spentUsd}><NumericTextBoxComponent id={IDS.spentUsd} ref={spent} value={initiative?.spentUsd ?? 0} {...money} /></Field>
      <div className="dialog-form__wide"><Field id={IDS.description} label="Description (optional)" error={errors.description}><TextAreaComponent id={IDS.description} ref={about} value={initiative?.description ?? ''} rows={3} maxLength={NOTE_LIMIT} width="100%" resizeMode="None" /></Field></div>
      <div className="dialog-form__wide"><FieldError id="ini-error" message={errors.form} />
        <div className="dialog-actions">{initiative && <ButtonComponent type="button" cssClass="e-outline e-danger dialog-actions__first" onClick={onDelete}>Delete initiative</ButtonComponent>}<ButtonComponent type="button" onClick={onClose}>Cancel</ButtonComponent><ButtonComponent type="submit" isPrimary>{initiative ? 'Save changes' : 'Create initiative'}</ButtonComponent></div></div>
    </form>
  );
}
