import type { ReactNode } from 'react';
import styles from './Briefing.module.css';
import type { FieldName } from './briefingSteps.ts';

export type FieldKind = 'text' | 'integer' | 'decimal' | 'email' | 'tel' | 'datetime' | 'textarea';

export function fieldKey(name: FieldName): string {
  return name.replaceAll('.', '-');
}

export function fieldId(name: FieldName): string {
  return `briefing-${fieldKey(name)}`;
}

export function errorId(name: FieldName): string {
  return `${fieldId(name)}-error`;
}

function describedBy(ids: (string | undefined)[]): string | undefined {
  const present = ids.filter((id) => id !== undefined);
  return present.length === 0 ? undefined : present.join(' ');
}

interface BriefingFieldProps {
  name: FieldName;
  kind: FieldKind;
  label: string;
  value: string;
  onChange: (value: string) => void;
  description?: string;
  error?: string | undefined;
  autoComplete?: string;
  maxLength?: number;
}

const INPUT_TYPES: Record<Exclude<FieldKind, 'textarea'>, string> = {
  text: 'text',
  integer: 'text',
  decimal: 'text',
  email: 'email',
  tel: 'tel',
  datetime: 'datetime-local',
};

const INPUT_MODES = {
  text: undefined,
  integer: 'numeric',
  decimal: 'decimal',
  email: 'email',
  tel: 'tel',
  datetime: undefined,
} as const;

export function BriefingField({
  name,
  kind,
  label,
  value,
  onChange,
  description,
  error,
  autoComplete,
  maxLength,
}: BriefingFieldProps) {
  const id = fieldId(name);
  const descriptionId = description === undefined ? undefined : `${id}-description`;
  const shownErrorId = error === undefined ? undefined : errorId(name);
  const shared = {
    id,
    name,
    value,
    className: styles.input,
    'data-testid': `briefing-field-${fieldKey(name)}`,
    'aria-invalid': error === undefined ? undefined : true,
    'aria-describedby': describedBy([descriptionId, shownErrorId]),
    ...(maxLength === undefined ? {} : { maxLength }),
  };

  let control: ReactNode;
  if (kind === 'textarea') {
    control = <textarea {...shared} rows={4} onChange={(event) => onChange(event.target.value)} />;
  } else {
    control = (
      <input
        {...shared}
        type={INPUT_TYPES[kind]}
        inputMode={INPUT_MODES[kind]}
        autoComplete={autoComplete ?? 'off'}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      {description === undefined ? null : (
        <p id={descriptionId} className={styles.description}>
          {description}
        </p>
      )}
      {control}
      {error === undefined ? null : (
        <p
          id={shownErrorId}
          className={styles.error}
          data-testid={`briefing-field-error-${fieldKey(name)}`}
        >
          {error}
        </p>
      )}
    </div>
  );
}

export interface StepFieldsProps {
  raw: Record<FieldName, string>;
  onChange: (field: FieldName, value: string) => void;
  errorOf: (field: FieldName) => string | undefined;
}

interface ChoiceOption {
  value: string;
  label: string;
  testId: string;
  attributes?: Record<`data-${string}`, string>;
}

interface ChoiceGroupProps {
  name: FieldName;
  legend: string;
  value: string;
  options: readonly ChoiceOption[];
  onChange: (value: string) => void;
  error?: string | undefined;
}

export function ChoiceGroup({ name, legend, value, options, onChange, error }: ChoiceGroupProps) {
  const id = fieldId(name);
  const shownErrorId = error === undefined ? undefined : errorId(name);
  const firstValue = options.some((option) => option.value === value) ? value : options[0]?.value;

  return (
    <fieldset className={styles.choices} data-testid={`briefing-field-${fieldKey(name)}`}>
      <legend className={styles.label}>{legend}</legend>
      <div className={styles.choiceList}>
        {options.map((option) => (
          <label
            key={option.value}
            className={styles.choice}
            data-testid={option.testId}
            {...option.attributes}
          >
            <input
              type="radio"
              name={id}
              value={option.value}
              checked={option.value === value}
              id={option.value === firstValue ? id : undefined}
              aria-describedby={shownErrorId}
              onChange={() => onChange(option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      {error === undefined ? null : (
        <p
          id={shownErrorId}
          className={styles.error}
          data-testid={`briefing-field-error-${fieldKey(name)}`}
        >
          {error}
        </p>
      )}
    </fieldset>
  );
}
