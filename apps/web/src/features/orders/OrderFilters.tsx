import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { OrderStatus, type Customer } from '@studio-cockpit/schema';
import { Field } from '../../ui/Field.tsx';
import type { ListState } from './listState.ts';
import { STATUS_KEYS } from './orderLabels.ts';
import styles from './OrderToolbar.module.css';

const CalendarDay = z.iso.date();

export type FilterChange = Partial<Pick<ListState, 'status' | 'customerId' | 'from' | 'to'>>;

interface OrderFiltersProps {
  state: ListState;
  customers: readonly Customer[];
  onChange: (change: FilterChange) => void;
}

function toDay(value: string): string | undefined {
  return CalendarDay.safeParse(value).success ? value : undefined;
}

export function OrderFilters({ state, customers, onChange }: OrderFiltersProps) {
  const { t } = useTranslation('orders');
  const statusId = useId();
  const customerId = useId();

  return (
    <div className={styles.filters}>
      <div className={styles.control}>
        <label htmlFor={statusId} className={styles.label}>
          {t('filter.status')}
        </label>
        <select
          id={statusId}
          className={styles.select}
          value={state.status ?? ''}
          data-testid="orders-filter-status"
          onChange={(event) => {
            const status = OrderStatus.safeParse(event.target.value);
            onChange({ status: status.success ? status.data : undefined });
          }}
        >
          <option value="">{t('filter.all')}</option>
          {OrderStatus.options.map((status) => (
            <option key={status} value={status}>
              {t(STATUS_KEYS[status])}
            </option>
          ))}
        </select>
      </div>
      <div className={styles.control}>
        <label htmlFor={customerId} className={styles.label}>
          {t('filter.customer')}
        </label>
        <select
          id={customerId}
          className={styles.select}
          value={state.customerId ?? ''}
          data-testid="orders-filter-customer"
          onChange={(event) => {
            const value = event.target.value;
            onChange({ customerId: value === '' ? undefined : value });
          }}
        >
          <option value="">{t('filter.all')}</option>
          {customers.map((customer) => (
            <option key={customer.id} value={customer.id}>
              {customer.name}
            </option>
          ))}
        </select>
      </div>
      <Field
        name="from"
        type="date"
        label={t('filter.from')}
        value={state.from ?? ''}
        onValueChange={(value) => onChange({ from: toDay(value) })}
        data-testid="orders-filter-from"
      />
      <Field
        name="to"
        type="date"
        label={t('filter.to')}
        value={state.to ?? ''}
        onValueChange={(value) => onChange({ to: toDay(value) })}
        data-testid="orders-filter-to"
      />
    </div>
  );
}
