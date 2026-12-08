import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { OrderListItem, OrderSort, OrderStatus, SortDirection } from '@studio-cockpit/schema';
import { useFormat } from '../../i18n/format.ts';
import { classNames } from '../../ui/classNames.ts';
import { SHOOT_TYPE_KEYS, STATUS_KEYS } from './orderLabels.ts';
import { OrderStatusMenu } from './OrderStatusMenu.tsx';
import styles from './OrderTable.module.css';
import { primaryNextStatus } from './statusTransitions.ts';
import { useOrderVirtualizer } from './useOrderVirtualizer.ts';
import { useSwipeAction } from './useSwipeAction.ts';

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
  isTouch: boolean;
  pendingOrderIds: readonly string[];
  onStatusChange: (item: OrderListItem, status: OrderStatus) => void;
}

export interface OrderRowProps {
  item: OrderListItem;
  index: number;
  start: number;
  measure: (element: Element | null) => void;
  linkSearch: string;
  isSelected: boolean;
  isPending: boolean;
  isTouch: boolean;
  onStatusChange: (item: OrderListItem, status: OrderStatus) => void;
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

function OrderRow({
  item,
  index,
  start,
  measure,
  linkSearch,
  isSelected,
  isPending,
  isTouch,
  onStatusChange,
}: OrderRowProps) {
  const { t } = useTranslation('orders');
  const { formatDateTime, formatCurrency } = useFormat();
  const primary = primaryNextStatus(item.status);
  const swipe = useSwipeAction({
    enabled: isTouch && primary !== undefined,
    onCommit: () => {
      if (primary !== undefined) {
        onStatusChange(item, primary);
      }
    },
  });

  return (
    <div
      ref={measure}
      role="row"
      aria-rowindex={index + 2}
      aria-current={isSelected ? 'true' : undefined}
      aria-busy={isPending ? 'true' : undefined}
      data-index={index}
      data-status={item.status}
      data-fee={item.fee.amountMinor}
      data-customer-id={item.customerId}
      data-shoot-at={item.shootAt}
      data-swiping={swipe.isSwiping ? 'true' : undefined}
      className={classNames(
        styles.row,
        styles.bodyRow,
        swipe.handlers === undefined ? undefined : styles.swipe,
      )}
      style={{ transform: `translateY(${start}px)`, ...swipe.style }}
      data-testid="orders-row"
      {...swipe.handlers}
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
      <div role="cell" className={classNames(styles.cell, styles.statusCell)}>
        <span className={styles.statusText} data-testid="orders-row-status">
          {t(STATUS_KEYS[item.status])}
        </span>
        <OrderStatusMenu
          title={item.title}
          status={item.status}
          onChange={(status) => onStatusChange(item, status)}
        />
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
      {swipe.offset === 0 || primary === undefined ? null : (
        <div className={styles.swipeAction} aria-hidden="true">
          <span className={styles.swipeLabel} data-testid="orders-swipe-label">
            {t(STATUS_KEYS[primary])}
          </span>
        </div>
      )}
    </div>
  );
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
  isTouch,
  pendingOrderIds,
  onStatusChange,
}: OrderListViewProps) {
  const { t } = useTranslation('orders');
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
              <OrderRow
                key={virtualItem.key}
                item={item}
                index={virtualItem.index}
                start={virtualItem.start}
                measure={virtualizer.measureElement}
                linkSearch={linkSearch}
                isSelected={item.id === selectedId}
                isPending={pendingOrderIds.includes(item.id)}
                isTouch={isTouch}
                onStatusChange={onStatusChange}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
