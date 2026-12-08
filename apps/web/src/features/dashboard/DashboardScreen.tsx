import { useTranslation } from 'react-i18next';
import type { WidgetPlacement, WidgetType } from '@studio-cockpit/schema';
import { EmptyState } from '../../ui/EmptyState.tsx';
import { ErrorState } from '../../ui/ErrorState.tsx';
import { Skeleton } from '../../ui/Skeleton.tsx';
import { showToast } from '../../ui/toast.ts';
import { AddWidgetDialog } from './AddWidgetDialog.tsx';
import { DashboardGrid } from './DashboardGrid.tsx';
import styles from './DashboardScreen.module.css';
import { FallbackWidget } from './FallbackWidget.tsx';
import { appendWidget, moveWidget, withoutWidget } from './grid.ts';
import { useBreakpoint } from './useBreakpoint.ts';
import { useDashboardLayout } from './useDashboardLayout.ts';
import { createWidgetId } from './widgetId.ts';
import { widgetDefinitions, type WidgetDefinitions } from './widgetRegistry.ts';
import { useWidgetTitle } from './widgetTitles.ts';

interface DashboardScreenProps {
  definitions?: WidgetDefinitions;
}

export function DashboardScreen({ definitions = widgetDefinitions }: DashboardScreenProps) {
  const { t } = useTranslation('dashboard');
  const titleOf = useWidgetTitle();
  const breakpoint = useBreakpoint();
  const { query, save } = useDashboardLayout(breakpoint);

  const hasLayout = query.data !== undefined;
  const isLoading = query.isPending || (query.isError && query.isFetching && !hasLayout);
  const isError = query.isError && !hasLayout;
  const widgets = query.data ?? [];

  function move(from: number, to: number) {
    save(moveWidget(widgets, from, to));
  }

  function add(type: WidgetType) {
    save(appendWidget(widgets, { id: createWidgetId(), type }, breakpoint));
  }

  function remove(widget: WidgetPlacement) {
    const previous = widgets;
    const target = breakpoint;
    save(withoutWidget(widgets, widget.id), target);
    showToast({
      title: t('removed', { title: titleOf(widget.type) }),
      undo: () => save(previous, target),
    });
  }

  const addDialog = <AddWidgetDialog widgets={widgets} onAdd={add} />;

  return (
    <div className={styles.screen} data-testid="dashboard-screen">
      <div className={styles.heading}>
        <h1>{t('title')}</h1>
        {hasLayout && widgets.length > 0 ? addDialog : null}
      </div>
      {isLoading ? (
        <Skeleton label={t('loading')} testId="dashboard-loading" />
      ) : isError ? (
        <>
          <ErrorState
            title={t('error.title')}
            text={t('error.text')}
            onRetry={() => query.refetch()}
            testId="dashboard-error"
            retryTestId="dashboard-retry"
          />
          <FallbackWidget definitions={definitions} />
        </>
      ) : widgets.length === 0 ? (
        <EmptyState
          title={t('empty.title')}
          text={t('empty.text')}
          action={addDialog}
          testId="dashboard-empty"
        />
      ) : (
        <DashboardGrid
          widgets={widgets}
          definitions={definitions}
          onMove={move}
          onRemove={remove}
        />
      )}
    </div>
  );
}
