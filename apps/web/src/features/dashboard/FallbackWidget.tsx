import { useId } from 'react';
import type { WidgetType } from '@studio-cockpit/schema';
import { WidgetContent } from './WidgetBoundary.tsx';
import styles from './WidgetCard.module.css';
import type { WidgetDefinitions } from './widgetRegistry.ts';
import { useWidgetTitle } from './widgetTitles.ts';

export const FALLBACK_WIDGET_TYPE: WidgetType = 'NETWORK_SIMULATOR';

interface FallbackWidgetProps {
  definitions: WidgetDefinitions;
}

export function FallbackWidget({ definitions }: FallbackWidgetProps) {
  const titleOf = useWidgetTitle();
  const titleId = useId();
  const definition = definitions.get(FALLBACK_WIDGET_TYPE);
  if (definition === undefined) {
    return null;
  }
  const title = titleOf(FALLBACK_WIDGET_TYPE);
  const Content = definition.component;

  return (
    <article className={styles.card} aria-labelledby={titleId} data-testid="dashboard-fallback">
      <header className={styles.header}>
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
      </header>
      <div className={styles.content}>
        <WidgetContent title={title}>
          <Content />
        </WidgetContent>
      </div>
    </article>
  );
}
