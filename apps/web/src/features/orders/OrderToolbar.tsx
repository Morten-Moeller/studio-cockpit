import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { OrderSort, SEARCH_TEXT_MAX, SortDirection, type Customer } from '@studio-cockpit/schema';
import { useFormat } from '../../i18n/format.ts';
import { Button } from '../../ui/Button.tsx';
import { CloseIcon } from '../../ui/CloseIcon.tsx';
import { Drawer } from '../../ui/Drawer.tsx';
import { Field } from '../../ui/Field.tsx';
import { useShortcut } from '../../ui/shortcuts.ts';
import { startOfDay, type ListState } from './listState.ts';
import { OrderFilters, type FilterChange } from './OrderFilters.tsx';
import { DIRECTION_KEYS, SORT_KEYS, STATUS_KEYS } from './orderLabels.ts';
import styles from './OrderToolbar.module.css';
import { useDebouncedValue } from './useDebouncedValue.ts';

export interface ListChange {
  change: Partial<ListState>;
  replace?: boolean;
}

interface OrderToolbarProps {
  state: ListState;
  customers: readonly Customer[];
  customerName: string | undefined;
  isFilterOpen: boolean;
  onFilterOpenChange: (open: boolean) => void;
  onChange: (update: ListChange) => void;
}

interface Chip {
  key: 'status' | 'customer' | 'from' | 'to';
  label: string;
  change: FilterChange;
}

function useSearchText(query: string, onSearch: (text: string) => void) {
  const [text, setText] = useState(query);
  const [syncedQuery, setSyncedQuery] = useState(query);
  if (query !== syncedQuery) {
    setSyncedQuery(query);
    if (text.trim() !== query) {
      setText(query);
    }
  }
  const debounced = useDebouncedValue(text);

  useEffect(() => {
    const next = debounced.trim();
    if (debounced !== text || next === query) {
      return;
    }
    onSearch(next);
  }, [debounced, text, query, onSearch]);

  return [text, setText] as const;
}

export function OrderToolbar({
  state,
  customers,
  customerName,
  isFilterOpen,
  onFilterOpenChange,
  onChange,
}: OrderToolbarProps) {
  const { t } = useTranslation('orders');
  const { formatDate } = useFormat();
  const sortId = useId();
  const directionId = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  useShortcut('/', () => searchRef.current?.focus(), { description: t('shortcuts.search') });
  const [searchText, setSearchText] = useSearchText(state.q, (q) =>
    onChange({ change: { q }, replace: true }),
  );

  const chips: Chip[] = [
    ...(state.status === undefined
      ? []
      : [
          {
            key: 'status' as const,
            label: t('chip.status', { value: t(STATUS_KEYS[state.status]) }),
            change: { status: undefined },
          },
        ]),
    ...(state.customerId === undefined
      ? []
      : [
          {
            key: 'customer' as const,
            label: t('chip.customer', { value: customerName ?? '' }),
            change: { customerId: undefined },
          },
        ]),
    ...(state.from === undefined
      ? []
      : [
          {
            key: 'from' as const,
            label: t('chip.from', { value: formatDate(startOfDay(state.from)) }),
            change: { from: undefined },
          },
        ]),
    ...(state.to === undefined
      ? []
      : [
          {
            key: 'to' as const,
            label: t('chip.to', { value: formatDate(startOfDay(state.to)) }),
            change: { to: undefined },
          },
        ]),
  ];

  return (
    <div className={styles.toolbar}>
      <div className={styles.row}>
        <div className={styles.search}>
          <Field
            ref={searchRef}
            name="q"
            type="search"
            label={t('search.label')}
            placeholder={t('search.placeholder')}
            maxLength={SEARCH_TEXT_MAX}
            value={searchText}
            onValueChange={(value) => setSearchText(value)}
            data-testid="orders-search"
          />
        </div>
        <div className={styles.control}>
          <label htmlFor={sortId} className={styles.label}>
            {t('sort.label')}
          </label>
          <select
            id={sortId}
            className={styles.select}
            value={state.sort}
            data-testid="orders-sort"
            onChange={(event) => {
              const sort = OrderSort.safeParse(event.target.value);
              if (sort.success) {
                onChange({ change: { sort: sort.data } });
              }
            }}
          >
            {OrderSort.options.map((sort) => (
              <option key={sort} value={sort}>
                {t(SORT_KEYS[sort])}
              </option>
            ))}
          </select>
        </div>
        <div className={styles.control}>
          <label htmlFor={directionId} className={styles.label}>
            {t('direction.label')}
          </label>
          <select
            id={directionId}
            className={styles.select}
            value={state.direction}
            data-testid="orders-direction"
            onChange={(event) => {
              const direction = SortDirection.safeParse(event.target.value);
              if (direction.success) {
                onChange({ change: { direction: direction.data } });
              }
            }}
          >
            {SortDirection.options.map((direction) => (
              <option key={direction} value={direction}>
                {t(DIRECTION_KEYS[direction])}
              </option>
            ))}
          </select>
        </div>
        <div className={styles.filterButton}>
          <Drawer
            open={isFilterOpen}
            onOpenChange={onFilterOpenChange}
            trigger={t('filter.open')}
            triggerTestId="orders-filter-open"
            title={t('filter.title')}
            description={t('filter.description')}
            footer={
              <Button
                onClick={() =>
                  onChange({
                    change: {
                      status: undefined,
                      customerId: undefined,
                      from: undefined,
                      to: undefined,
                    },
                  })
                }
                data-testid="orders-filter-reset"
              >
                {t('filter.reset')}
              </Button>
            }
          >
            <OrderFilters
              state={state}
              customers={customers}
              onChange={(change) => onChange({ change })}
            />
          </Drawer>
        </div>
      </div>
      {chips.length === 0 ? null : (
        <ul className={styles.chips} aria-label={t('chip.list')}>
          {chips.map((chip) => (
            <li key={chip.key}>
              <button
                type="button"
                className={styles.chip}
                aria-label={t('chip.remove', { label: chip.label })}
                data-testid={`orders-chip-${chip.key}`}
                onClick={() => onChange({ change: chip.change })}
              >
                <span>{chip.label}</span>
                <span className={styles.chipIcon}>
                  <CloseIcon />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
