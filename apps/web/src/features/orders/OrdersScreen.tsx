import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useParams, useSearchParams } from 'react-router';
import { z } from 'zod';
import type { Customer, OrderListItem, OrderSort, OrderStatus } from '@studio-cockpit/schema';
import { useFormat } from '../../i18n/format.ts';
import { Button } from '../../ui/Button.tsx';
import { EmptyState } from '../../ui/EmptyState.tsx';
import { ErrorState } from '../../ui/ErrorState.tsx';
import { Skeleton } from '../../ui/Skeleton.tsx';
import { useMediaQuery } from '../../ui/useMediaQuery.ts';
import { hasFilters, readListState, toOrderListQuery, writeListState } from './listState.ts';
import { OrderCards } from './OrderCards.tsx';
import { OrderDetail } from './OrderDetail.tsx';
import { OrderPagination } from './OrderPagination.tsx';
import {
  CUSTOMER_FILTER_QUERY,
  customerListQuery,
  customerQuery,
  orderListQuery,
} from './orderQueries.ts';
import styles from './OrdersScreen.module.css';
import { OrderTable } from './OrderTable.tsx';
import { OrderToolbar, type ListChange } from './OrderToolbar.tsx';
import { useOrderStatus } from './useOrderStatus.ts';

const FocusRequest = z.object({ focusOrderId: z.string() });

const NO_CUSTOMERS: readonly Customer[] = [];

function useCustomers(customerId: string | undefined, isNeeded: boolean): readonly Customer[] {
  const list = useQuery({ ...customerListQuery(CUSTOMER_FILTER_QUERY), enabled: isNeeded });
  const listed = list.data?.items ?? NO_CUSTOMERS;
  const isListed = listed.some((customer) => customer.id === customerId);
  const selected = useQuery({
    ...customerQuery(customerId ?? ''),
    enabled: customerId !== undefined && list.data !== undefined && !isListed,
  });
  return useMemo(() => {
    if (selected.data === undefined || selected.data === null || isListed) {
      return listed;
    }
    return [...listed, selected.data];
  }, [listed, selected.data, isListed]);
}

export function OrdersScreen() {
  const { t } = useTranslation('orders');
  const { formatNumber } = useFormat();
  const { orderId } = useParams();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const isWide = useMediaQuery('(width >= 1920px)');
  const isTableWidth = useMediaQuery('(width >= 600px)');
  const isTouch = useMediaQuery('(pointer: coarse)');
  const { changeStatus, pendingOrderIds } = useOrderStatus();
  const [isFilterOpen, setFilterOpen] = useState(false);
  const [handledFocusKey, setHandledFocusKey] = useState<string | undefined>(undefined);

  const state = useMemo(() => readListState(searchParams), [searchParams]);
  const query = useMemo(() => toOrderListQuery(state), [state]);
  const orders = useQuery(orderListQuery(query));
  const customers = useCustomers(state.customerId, isFilterOpen || state.customerId !== undefined);
  const customerName = customers.find((customer) => customer.id === state.customerId)?.name;

  const search = searchParams.toString();
  const linkSearch = search === '' ? '' : `?${search}`;
  const isDetailOnly = orderId !== undefined && !isWide;

  const focusRequest = FocusRequest.safeParse(location.state);
  const focusOrderId =
    orderId === undefined && focusRequest.success && handledFocusKey !== location.key
      ? focusRequest.data.focusOrderId
      : undefined;
  const onFocused = useCallback(() => setHandledFocusKey(location.key), [location.key]);

  const applyChange = useCallback(
    ({ change, replace = false }: ListChange) => {
      setSearchParams(writeListState({ ...state, page: 1, ...change }), { replace });
    },
    [setSearchParams, state],
  );

  const onSort = useCallback(
    (sort: OrderSort) => {
      const direction = sort === state.sort && state.direction === 'ASC' ? 'DESC' : 'ASC';
      applyChange({ change: { sort, direction } });
    },
    [applyChange, state.sort, state.direction],
  );

  const onStatusChange = (item: OrderListItem, status: OrderStatus) =>
    changeStatus({
      orderId: item.id,
      title: item.title,
      status,
      previous: item.status,
      offerUndo: true,
    });

  const totalPages = orders.data?.totalPages;
  const isCurrent = orders.data !== undefined && !orders.isPlaceholderData;
  useEffect(() => {
    if (!isCurrent || totalPages === undefined) {
      return;
    }
    const lastPage = Math.max(totalPages, 1);
    if (state.page > lastPage) {
      setSearchParams(writeListState({ ...state, page: lastPage }), { replace: true });
    }
  }, [isCurrent, totalPages, state, setSearchParams]);

  const renderList = () => {
    if (orders.data === undefined) {
      return orders.isError && !orders.isFetching ? (
        <ErrorState
          title={t('error.title')}
          text={t('error.text')}
          onRetry={() => orders.refetch()}
          testId="orders-error"
          retryTestId="orders-retry"
        />
      ) : (
        <Skeleton label={t('loading')} lines={6} testId="orders-loading" />
      );
    }
    if (orders.data.totalItems === 0) {
      return hasFilters(state) ? (
        <EmptyState
          title={t('empty.noResults.title')}
          text={t('empty.noResults.text')}
          action={
            <Button
              onClick={() =>
                applyChange({
                  change: {
                    q: '',
                    status: undefined,
                    customerId: undefined,
                    from: undefined,
                    to: undefined,
                  },
                })
              }
              data-testid="orders-empty-reset"
            >
              {t('empty.noResults.reset')}
            </Button>
          }
          testId="orders-empty"
        />
      ) : (
        <EmptyState
          title={t('empty.none.title')}
          text={t('empty.none.text')}
          testId="orders-empty"
        />
      );
    }
    const listProps = {
      items: orders.data.items,
      linkSearch,
      selectedId: isWide ? orderId : undefined,
      isBusy: orders.isPlaceholderData,
      resetKey: JSON.stringify(query),
      focusOrderId,
      onFocused,
      isTouch,
      pendingOrderIds,
      onStatusChange,
    };
    return isTableWidth ? (
      <OrderTable {...listProps} sort={state.sort} direction={state.direction} onSort={onSort} />
    ) : (
      <OrderCards {...listProps} />
    );
  };

  return (
    <div className={styles.screen} data-testid="orders-screen">
      <h1 className={styles.title} data-testid="orders-title">
        {t('title')}
      </h1>
      <div className={isWide ? styles.masterDetail : styles.single}>
        <section className={styles.list} hidden={isDetailOnly}>
          {orders.data === undefined ? null : (
            <p className={styles.total} data-testid="orders-total">
              {t('total', {
                count: orders.data.totalItems,
                formattedCount: formatNumber(orders.data.totalItems),
              })}
            </p>
          )}
          <OrderToolbar
            state={state}
            customers={customers}
            customerName={customerName}
            isFilterOpen={isFilterOpen}
            onFilterOpenChange={setFilterOpen}
            onChange={applyChange}
          />
          {renderList()}
          {orders.data === undefined || orders.data.totalItems === 0 ? null : (
            <OrderPagination
              page={state.page}
              totalPages={orders.data.totalPages}
              pageSize={state.pageSize}
              onChange={(change) => applyChange({ change })}
            />
          )}
        </section>
        {orderId === undefined ? (
          isWide ? (
            <div className={styles.placeholder} data-testid="orders-detail-placeholder">
              <p>{t('detail.placeholder')}</p>
            </div>
          ) : null
        ) : (
          <div className={styles.detail}>
            <OrderDetail
              key={orderId}
              orderId={orderId}
              listSearch={linkSearch}
              showBack={!isWide}
              focusHeading={!isWide}
            />
          </div>
        )}
      </div>
    </div>
  );
}
