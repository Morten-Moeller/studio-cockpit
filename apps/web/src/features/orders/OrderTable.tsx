import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { OrderListItem, OrderSort, SortDirection } from '@studio-cockpit/schema';
import { useFormat } from '../../i18n/format.ts';
import { classNames } from '../../ui/classNames.ts';
import { SHOOT_TYPE_KEYS, STATUS_KEYS } from './orderLabels.ts';
import styles from './OrderTable.module.css';
import { useOrderVirtualizer } from './useOrderVirtualizer.ts';

const ROW_HEIGHT = 56;

export interface OrderListViewProps {
  items: readonly OrderListItem[];
  sort: OrderSort;
  direction: SortDirection;
  linkSearch: string;
  selectedId: string | undefined;
  isBusy: boolean;
  resetKey: string;
  focusOrderId: string | undefined;
  onFocused: () => void;
  onSort: (sort: OrderSort) => void;
}

interface SortableColumn {
  sort: OrderSort;
  labelKey: string;
}

const SORTABLE_COLUMNS: SortableColumn[] = [
  { sort: 'SHOOT_AT', labelKey: 'column.shootAt' },
  { sort: 'TITLE', labelKey: 'column.title' },
  { sort: 'CUSTOMER_NAME', labelKey: 'column.customer' },
  { sort: 'STATUS', labelKey: 'column.status' },
  { sort: 'FEE', labelKey: 'column.fee' },
];

function ariaSort(isActive: boolean, direction: SortDirection) {
  if (!isActive) {
    return undefined;
  }
  return direction === 'ASC' ? 'ascending' : 'descending';
}

export function OrderTable({
  items,
  sort,
  direction,
  linkSearch,
  selectedId,
  isBusy,
  resetKey,
  focusOrderId,
  onFocused,
  onSort,
}: OrderListViewProps) {
  const { t } = useTranslation('orders');
  const { formatDateTime, formatCurrency } = useFormat();
  const { scrollRef, virtualizer } = useOrderVirtualizer({
    items,
    estimateSize: ROW_HEIGHT,
    resetKey,
    focusOrderId,
    onFocused,
  });

  return (
    <div ref={scrollRef} className={styles.scroll} aria-busy={isBusy} data-testid="orders-scroll">
      <div
        role="table"
        aria-label={t('title')}
        aria-rowcount={items.length + 1}
        className={styles.table}
        data-testid="orders-table"
      >
        <div role="rowgroup" className={styles.head}>
          <div role="row" aria-rowindex={1} className={styles.row}>
            {SORTABLE_COLUMNS.map((column) => (
              <div
                key={column.sort}
                role="columnheader"
                aria-sort={ariaSort(column.sort === sort, direction)}
                className={styles.header}
                data-testid="orders-column"
              >
                <button
                  type="button"
                  className={styles.sortButton}
                  data-testid={`orders-sort-${column.sort}`}
                  onClick={() => onSort(column.sort)}
                >
                  {t(column.labelKey)}
                </button>
              </div>
            ))}
            <div
              role="columnheader"
              className={classNames(styles.header, styles.wideOnly)}
              data-testid="orders-column"
            >
              {t('column.shootType')}
            </div>
            <div
              role="columnheader"
              className={classNames(styles.header, styles.wideOnly)}
              data-testid="orders-column"
            >
              {t('column.location')}
            </div>
          </div>
        </div>
        <div role="rowgroup" className={styles.body} style={{ height: virtualizer.getTotalSize() }}>
          {virtualizer.getVirtualItems().map((virtualItem) => {
            const item = items[virtualItem.index];
            if (item === undefined) {
              return null;
            }
            return (
              <div
                key={virtualItem.key}
                ref={virtualizer.measureElement}
                role="row"
                aria-rowindex={virtualItem.index + 2}
                aria-current={item.id === selectedId ? 'true' : undefined}
                data-index={virtualItem.index}
                data-status={item.status}
                data-fee={item.fee.amountMinor}
                data-customer-id={item.customerId}
                data-shoot-at={item.shootAt}
                className={classNames(styles.row, styles.bodyRow)}
                style={{ transform: `translateY(${virtualItem.start}px)` }}
                data-testid="orders-row"
              >
                <div role="cell" className={styles.cell}>
                  <time dateTime={item.shootAt}>{formatDateTime(item.shootAt)}</time>
                </div>
                <div role="cell" className={styles.cell}>
                  <Link
                    to={{ pathname: `/auftraege/${item.id}`, search: linkSearch }}
                    className={styles.rowLink}
                    data-order-link={item.id}
                    data-testid="orders-row-link"
                  >
                    {item.title}
                  </Link>
                </div>
                <div role="cell" className={styles.cell} data-testid="orders-row-customer">
                  {item.customerName}
                </div>
                <div role="cell" className={styles.cell} data-testid="orders-row-status">
                  {t(STATUS_KEYS[item.status])}
                </div>
                <div
                  role="cell"
                  className={classNames(styles.cell, styles.number)}
                  data-testid="orders-row-fee"
                >
                  {formatCurrency(item.fee)}
                </div>
                <div role="cell" className={classNames(styles.cell, styles.wideOnly)}>
                  {t(SHOOT_TYPE_KEYS[item.shootType])}
                </div>
                <div
                  role="cell"
                  className={classNames(styles.cell, styles.wideOnly)}
                  data-testid="orders-row-location"
                >
                  {item.location}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
