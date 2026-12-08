import { useMutation, useMutationState, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { Order, OrderListItem, OrderStatus } from '@studio-cockpit/schema';
import { ApiError, sendJson } from '../../api/http.ts';
import { showToast } from '../../ui/toast.ts';
import { STATUS_KEYS } from './orderLabels.ts';

const MUTATION_KEY = ['orders'];

const LIST_KEY = ['orders', 'list'];

interface CachedPage {
  items: OrderListItem[];
}

export interface StatusChange {
  orderId: string;
  title: string;
  status: OrderStatus;
  previous: OrderStatus;
  offerUndo: boolean;
}

function detailKey(orderId: string) {
  return ['orders', 'detail', orderId];
}

function setStatus(
  page: CachedPage | undefined,
  orderId: string,
  from: OrderStatus | undefined,
  to: OrderStatus,
): CachedPage | undefined {
  if (page === undefined) {
    return page;
  }
  return {
    ...page,
    items: page.items.map((item) =>
      item.id === orderId && (from === undefined || item.status === from)
        ? { ...item, status: to }
        : item,
    ),
  };
}

export function useOrderStatus() {
  const { t } = useTranslation('orders');
  const queryClient = useQueryClient();

  const pendingOrderIds = useMutationState({
    filters: { mutationKey: MUTATION_KEY, status: 'pending' },
    select: (mutation) => (mutation.state.variables as StatusChange | undefined)?.orderId,
  }).flatMap((orderId) => (orderId === undefined ? [] : [orderId]));

  function applyStatus(orderId: string, from: OrderStatus | undefined, to: OrderStatus): void {
    queryClient.setQueriesData<CachedPage>({ queryKey: LIST_KEY }, (page) =>
      setStatus(page, orderId, from, to),
    );
    queryClient.setQueryData<Order | null>(detailKey(orderId), (order) =>
      order === undefined || order === null || (from !== undefined && order.status !== from)
        ? order
        : { ...order, status: to },
    );
  }

  const mutation = useMutation({
    mutationKey: MUTATION_KEY,
    scope: { id: 'orders' },
    mutationFn: ({ orderId, status }: StatusChange) =>
      sendJson(`/api/orders/${encodeURIComponent(orderId)}`, { method: 'PATCH', body: { status } }),
    onSuccess: (_result, change) => {
      const title = t('statusChange.done', {
        title: change.title,
        status: t(STATUS_KEYS[change.status]),
      });
      showToast(
        change.offerUndo
          ? {
              title,
              undo: () =>
                changeStatus({
                  ...change,
                  status: change.previous,
                  previous: change.status,
                  offerUndo: false,
                }),
            }
          : { title },
      );
    },
    onError: (error, change) => {
      applyStatus(change.orderId, change.status, change.previous);
      showToast({ title: t('statusChange.failed', { title: change.title }) });
      if (error instanceof ApiError && error.errorCode === 'NOT_FOUND') {
        void queryClient.invalidateQueries({ queryKey: LIST_KEY });
      }
    },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: MUTATION_KEY }) <= 1) {
        return queryClient.invalidateQueries({ queryKey: MUTATION_KEY });
      }
      return undefined;
    },
  });

  function changeStatus(change: StatusChange): void {
    void queryClient.cancelQueries({ queryKey: MUTATION_KEY });
    applyStatus(change.orderId, undefined, change.status);
    mutation.mutate(change);
  }

  return { changeStatus, pendingOrderIds };
}
