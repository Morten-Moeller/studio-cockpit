import { useTranslation } from 'react-i18next';
import type { WidgetType } from '@studio-cockpit/schema';

const TITLE_KEYS: Record<WidgetType, string> = {
  UPCOMING_ORDERS: 'widget.upcomingOrders',
  THIS_WEEK: 'widget.thisWeek',
  NOTES: 'widget.notes',
  NETWORK_SIMULATOR: 'widget.networkSimulator',
};

export function useWidgetTitle(): (type: WidgetType) => string {
  const { t } = useTranslation('dashboard');
  return (type) => t(TITLE_KEYS[type]);
}

export function widgetTestId(type: WidgetType): string {
  return type.toLowerCase().replaceAll('_', '-');
}
