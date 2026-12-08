import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './Briefing.module.css';
import {
  BriefingField,
  ChoiceGroup,
  errorId,
  fieldId,
  type StepFieldsProps,
} from './BriefingField.tsx';
import { customerQuery, customerSearchQuery } from './draftQueries.ts';
import { useDebouncedCallback } from './useDebouncedCallback.ts';

export const CUSTOMER_SEARCH_DELAY_MS = 300;

function CustomerSearch({ raw, onChange, errorOf }: StepFieldsProps) {
  const { t } = useTranslation('briefing');
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const debounced = useDebouncedCallback(() => setSearch(text.trim()), CUSTOMER_SEARCH_DELAY_MS);
  const customers = useQuery({ ...customerSearchQuery(search), placeholderData: keepPreviousData });
  const customerId = raw['customer.customerId'];
  const selected = useQuery({ ...customerQuery(customerId), enabled: customerId !== '' });
  const error = errorOf('customer.customerId');
  const searchId = fieldId('customer.customerId');
  const descriptionId = `${searchId}-description`;
  const shownErrorId = error === undefined ? undefined : errorId('customer.customerId');

  let options;
  if (customers.isPending) {
    options = (
      <p role="status" className={styles.description}>
        {t('customer.loading')}
      </p>
    );
  } else if (customers.isError) {
    options = (
      <p role="alert" className={styles.error}>
        {t('customer.error')}
      </p>
    );
  } else if (customers.data.items.length === 0) {
    options = <p className={styles.description}>{t('customer.empty')}</p>;
  } else {
    options = (
      <fieldset className={styles.choices}>
        <legend className="visually-hidden">{t('field.customerId')}</legend>
        <div className={styles.choiceList}>
          {customers.data.items.map((customer) => (
            <label
              key={customer.id}
              className={styles.choice}
              data-testid="briefing-customer-option"
              data-customer-id={customer.id}
            >
              <input
                type="radio"
                name="briefing-customer-option"
                value={customer.id}
                checked={customer.id === customerId}
                aria-describedby={shownErrorId}
                onChange={() => onChange('customer.customerId', customer.id)}
              />
              <span className={styles.choiceText}>
                <span>{customer.name}</span>
                {customer.email === undefined ? null : (
                  <span className={styles.description}>{customer.email}</span>
                )}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    );
  }

  return (
    <div className={styles.field}>
      <label htmlFor={searchId} className={styles.label}>
        {t('customer.search')}
      </label>
      <p id={descriptionId} className={styles.description}>
        {t('customer.searchDescription')}
      </p>
      <input
        id={searchId}
        type="search"
        className={styles.input}
        value={text}
        autoComplete="off"
        aria-invalid={error === undefined ? undefined : true}
        aria-describedby={[descriptionId, shownErrorId].filter(Boolean).join(' ')}
        data-testid="briefing-customer-search"
        onChange={(event) => {
          setText(event.target.value);
          debounced.run();
        }}
      />
      {error === undefined ? null : (
        <p
          id={shownErrorId}
          className={styles.error}
          data-testid="briefing-field-error-customer-customerId"
        >
          {error}
        </p>
      )}
      {selected.data ? (
        <p className={styles.selected} data-testid="briefing-customer-selected">
          {t('customer.selected', { name: selected.data.name })}
        </p>
      ) : null}
      {options}
    </div>
  );
}

export function CustomerStep(props: StepFieldsProps) {
  const { t } = useTranslation('briefing');
  const { raw, onChange, errorOf } = props;
  const kind = raw['customer.kind'];

  return (
    <>
      <ChoiceGroup
        name="customer.kind"
        legend={t('field.customerKind')}
        value={kind}
        onChange={(value) => onChange('customer.kind', value)}
        error={errorOf('customer.kind')}
        options={[
          {
            value: 'EXISTING',
            label: t('field.customerKindExisting'),
            testId: 'briefing-customer-kind-existing',
          },
          { value: 'NEW', label: t('field.customerKindNew'), testId: 'briefing-customer-kind-new' },
        ]}
      />
      {kind === 'EXISTING' ? <CustomerSearch {...props} /> : null}
      {kind === 'NEW' ? (
        <>
          <BriefingField
            name="customer.name"
            kind="text"
            label={t('field.customerName')}
            value={raw['customer.name']}
            autoComplete="name"
            onChange={(value) => onChange('customer.name', value)}
            error={errorOf('customer.name')}
          />
          <BriefingField
            name="customer.email"
            kind="email"
            label={t('field.customerEmail')}
            description={t('field.optional')}
            value={raw['customer.email']}
            autoComplete="email"
            onChange={(value) => onChange('customer.email', value)}
            error={errorOf('customer.email')}
          />
          <BriefingField
            name="customer.phone"
            kind="tel"
            label={t('field.customerPhone')}
            description={t('field.optional')}
            value={raw['customer.phone']}
            autoComplete="tel"
            onChange={(value) => onChange('customer.phone', value)}
            error={errorOf('customer.phone')}
          />
        </>
      ) : null}
    </>
  );
}
