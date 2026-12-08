import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../ui/Button.tsx';
import { PAGE_SIZES, type ListState, type PageSizeOption } from './listState.ts';
import styles from './OrderToolbar.module.css';

interface OrderPaginationProps {
  page: number;
  totalPages: number;
  pageSize: PageSizeOption;
  onChange: (change: Partial<ListState>) => void;
}

function toPageSize(value: string): PageSizeOption | undefined {
  return PAGE_SIZES.find((size) => String(size) === value);
}

export function OrderPagination({ page, totalPages, pageSize, onChange }: OrderPaginationProps) {
  const { t } = useTranslation('orders');
  const pageSizeId = useId();
  const lastPage = Math.max(totalPages, 1);

  return (
    <nav
      aria-label={t('pagination.label')}
      className={styles.pagination}
      data-testid="orders-pagination"
    >
      <p className={styles.position} aria-live="polite" data-testid="orders-page-position">
        {t('pagination.position', { page, total: lastPage })}
      </p>
      <div className={styles.pageButtons}>
        <Button
          disabled={page <= 1}
          onClick={() => onChange({ page: page - 1 })}
          data-testid="orders-page-prev"
        >
          {t('pagination.previous')}
        </Button>
        <Button
          disabled={page >= lastPage}
          onClick={() => onChange({ page: page + 1 })}
          data-testid="orders-page-next"
        >
          {t('pagination.next')}
        </Button>
      </div>
      <div className={styles.control}>
        <label htmlFor={pageSizeId} className={styles.label}>
          {t('pagination.pageSize')}
        </label>
        <select
          id={pageSizeId}
          className={styles.select}
          value={pageSize}
          data-testid="orders-page-size"
          onChange={(event) => {
            const next = toPageSize(event.target.value);
            if (next !== undefined) {
              onChange({ pageSize: next, page: 1 });
            }
          }}
        >
          {PAGE_SIZES.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </div>
    </nav>
  );
}
