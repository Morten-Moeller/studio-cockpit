import { FieldDescription, FieldError, FieldLabel, Field as SdkField } from '@ui-sdk/react/field';
import { Input } from '@ui-sdk/react/input';
import type { ComponentProps } from 'react';
import { classNames } from './classNames.ts';
import styles from './Field.module.css';

export interface FieldErrors {
  valueMissing?: string;
  typeMismatch?: string;
}

type FieldProps = Omit<ComponentProps<typeof Input>, 'className' | 'name'> & {
  name: string;
  label: string;
  description?: string;
  errors?: FieldErrors;
};

export function Field({ name, label, description, errors = {}, ...inputProps }: FieldProps) {
  return (
    <SdkField name={name} className={classNames(styles.field)}>
      <FieldLabel className={classNames(styles.label)}>{label}</FieldLabel>
      <Input {...inputProps} className={classNames(styles.input)} />
      {description === undefined ? null : (
        <FieldDescription className={classNames(styles.description)}>
          {description}
        </FieldDescription>
      )}
      {errors.valueMissing === undefined ? null : (
        <FieldError match="valueMissing" className={classNames(styles.error)}>
          {errors.valueMissing}
        </FieldError>
      )}
      {errors.typeMismatch === undefined ? null : (
        <FieldError match="typeMismatch" className={classNames(styles.error)}>
          {errors.typeMismatch}
        </FieldError>
      )}
    </SdkField>
  );
}
