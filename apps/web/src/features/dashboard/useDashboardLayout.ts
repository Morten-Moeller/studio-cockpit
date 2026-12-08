import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { DashboardLayout, type Breakpoint, type WidgetPlacement } from '@studio-cockpit/schema';
import { getJson, sendJson } from '../../api/http.ts';
import { showToast } from '../../ui/toast.ts';
import { orderWidgets } from './grid.ts';

const MUTATION_KEY = ['dashboard-layouts'];

function layoutKey(breakpoint: Breakpoint) {
  return ['dashboard-layouts', breakpoint] as const;
}

function layoutPath(breakpoint: Breakpoint): string {
  return `/api/dashboard-layouts/${breakpoint}`;
}

interface SaveVariables {
  breakpoint: Breakpoint;
  widgets: WidgetPlacement[];
  previous: DashboardLayout | undefined;
}

export function useDashboardLayout(breakpoint: Breakpoint) {
  const { t } = useTranslation('dashboard');
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: layoutKey(breakpoint),
    queryFn: ({ signal }) => getJson(layoutPath(breakpoint), DashboardLayout, signal),
    select: (layout) => orderWidgets(layout.widgets),
  });

  const mutation = useMutation({
    mutationKey: MUTATION_KEY,
    scope: { id: 'dashboard-layouts' },
    mutationFn: ({ breakpoint: target, widgets }: SaveVariables) =>
      sendJson(layoutPath(target), { method: 'PUT', body: { widgets } }),
    onError: (_error, { breakpoint: target, previous }) => {
      queryClient.setQueryData(layoutKey(target), previous);
      showToast({ title: t('saveFailed') });
    },
    onSettled: (_data, _error, { breakpoint: target }) => {
      if (queryClient.isMutating({ mutationKey: MUTATION_KEY }) <= 1) {
        return queryClient.invalidateQueries({ queryKey: layoutKey(target) });
      }
      return undefined;
    },
  });

  function save(widgets: WidgetPlacement[], target: Breakpoint = breakpoint): void {
    const key = layoutKey(target);
    void queryClient.cancelQueries({ queryKey: key });
    const previous = queryClient.getQueryData<DashboardLayout>(key);
    if (previous !== undefined) {
      queryClient.setQueryData<DashboardLayout>(key, { ...previous, widgets });
    }
    mutation.mutate({ breakpoint: target, widgets, previous });
  }

  return { query, save };
}
