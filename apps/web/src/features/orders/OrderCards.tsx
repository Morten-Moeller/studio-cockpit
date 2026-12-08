import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useFormat } from '../../i18n/format.ts';
import { classNames } from '../../ui/classNames.ts';
import styles from './OrderCards.module.css';
import { SHOOT_TYPE_KEYS, STATUS_KEYS } from './orderLabels.ts';
import type { OrderListViewProps } from './OrderTable.tsx';
import { useOrderVirtualizer } from './useOrderVirtualizer.ts';

const CARD_HEIGHT = 136;

type OrderCardsProps = Omit<OrderListViewProps, 'sort' | 'direction' | 'onSort'>;

export function OrderCards({
  items,
  linkSearch,
  selectedId,
  isBusy,
  resetKey,
  focusOrderId,
  onFocused,
}: OrderCardsProps) {
  const { t } = useTranslation('orders');
  const { formatDateTime, formatCurrency } = useFormat();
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
          const item = items[virtualItem.index];
          if (item === undefined) {
            return null;
          }
          return (
            <li
              key={virtualItem.key}
              ref={virtualizer.measureElement}
              aria-current={item.id === selectedId ? 'true' : undefined}
              data-index={virtualItem.index}
              data-status={item.status}
              data-fee={item.fee.amountMinor}
              data-customer-id={item.customerId}
              data-shoot-at={item.shootAt}
              className={styles.item}
              style={{ transform: `translateY(${virtualItem.start}px)` }}
              data-testid="orders-card"
            >
              <article className={styles.card}>
                <Link
                  to={{ pathname: `/auftraege/${item.id}`, search: linkSearch }}
                  className={styles.link}
                  data-order-link={item.id}
                  data-testid="orders-row-link"
                >
                  {item.title}
                </Link>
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
        })}
      </ul>
    </div>
  );
}
