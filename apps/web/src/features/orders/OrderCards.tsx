import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { OrderListItem } from '@studio-cockpit/schema';
import { useFormat } from '../../i18n/format.ts';
import { classNames } from '../../ui/classNames.ts';
import styles from './OrderCards.module.css';
import { SHOOT_TYPE_KEYS, STATUS_KEYS } from './orderLabels.ts';
import { OrderStatusMenu } from './OrderStatusMenu.tsx';
import type { OrderListViewProps, OrderRowProps } from './OrderTable.tsx';
import { primaryNextStatus } from './statusTransitions.ts';
import { useOrderVirtualizer } from './useOrderVirtualizer.ts';
import { useSwipeAction } from './useSwipeAction.ts';

const CARD_HEIGHT = 136;

type OrderCardsProps = Omit<OrderListViewProps, 'sort' | 'direction' | 'onSort'>;

function OrderCard({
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
    <li
      ref={measure}
      aria-current={isSelected ? 'true' : undefined}
      aria-busy={isPending ? 'true' : undefined}
      data-index={index}
      data-status={item.status}
      data-fee={item.fee.amountMinor}
      data-customer-id={item.customerId}
      data-shoot-at={item.shootAt}
      data-swiping={swipe.isSwiping ? 'true' : undefined}
      className={classNames(styles.item, swipe.handlers === undefined ? undefined : styles.swipe)}
      style={{ transform: `translateY(${start}px)`, ...swipe.style }}
      data-testid="orders-card"
      {...swipe.handlers}
    >
      {swipe.offset === 0 || primary === undefined ? null : (
        <div className={styles.swipeAction} aria-hidden="true">
          <span className={styles.swipeLabel} data-testid="orders-swipe-label">
            {t(STATUS_KEYS[primary])}
          </span>
        </div>
      )}
      <article className={styles.card}>
        <div className={styles.head}>
          <Link
            to={{ pathname: `/auftraege/${item.id}`, search: linkSearch }}
            className={styles.link}
            data-order-link={item.id}
            data-testid="orders-row-link"
          >
            {item.title}
          </Link>
          <OrderStatusMenu
            title={item.title}
            status={item.status}
            onChange={(status) => onStatusChange(item, status)}
          />
        </div>
        <p className={styles.line}>
          <time dateTime={item.shootAt}>{formatDateTime(item.shootAt)}</time>
          <span className={styles.status} data-testid="orders-row-status">
            {t(STATUS_KEYS[item.status])}
          </span>
        </p>
        <p className={classNames(styles.line, styles.muted)}>
          <span data-testid="orders-row-customer">{item.customerName}</span>
          <span>{t(SHOOT_TYPE_KEYS[item.shootType])}</span>
        </p>
        <p className={classNames(styles.line, styles.muted)}>
          <span data-testid="orders-row-location">{item.location}</span>
          <span className={styles.fee} data-testid="orders-row-fee">
            {formatCurrency(item.fee)}
          </span>
        </p>
      </article>
    </li>
  );
}

export function OrderCards({
  items,
  linkSearch,
  selectedId,
  isBusy,
  resetKey,
  focusOrderId,
  onFocused,
  isTouch,
  pendingOrderIds,
  onStatusChange,
}: OrderCardsProps) {
  const { t } = useTranslation('orders');
  const { scrollRef, virtualizer } = useOrderVirtualizer({
    items,
    estimateSize: CARD_HEIGHT,
    resetKey,
    focusOrderId,
    onFocused,
  });

  return (
    <div ref={scrollRef} className={styles.scroll} aria-busy={isBusy} data-testid="orders-scroll">
      <ul
        aria-label={t('title')}
        className={styles.list}
        style={{ height: virtualizer.getTotalSize() }}
        data-testid="orders-cards"
      >
        {virtualizer.getVirtualItems().map((virtualItem) => {
          const item: OrderListItem | undefined = items[virtualItem.index];
          if (item === undefined) {
            return null;
          }
          return (
            <OrderCard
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
      </ul>
    </div>
  );
}
