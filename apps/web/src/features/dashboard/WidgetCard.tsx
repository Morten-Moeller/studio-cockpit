import { useSortable } from '@dnd-kit/sortable';
import { Suspense, useId, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { WidgetPlacement } from '@studio-cockpit/schema';
import { Button } from '../../ui/Button.tsx';
import { Skeleton } from '../../ui/Skeleton.tsx';
import { WidgetBoundary } from './WidgetBoundary.tsx';
import styles from './WidgetCard.module.css';
import type { WidgetDefinition } from './widgetRegistry.ts';
import { useWidgetTitle, widgetTestId } from './widgetTitles.ts';

interface WidgetCardProps {
  widget: WidgetPlacement;
  definition: WidgetDefinition | undefined;
  onRemove: (widget: WidgetPlacement) => void;
}

function GripIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className={styles.gripIcon}
    >
      <circle cx="9" cy="6" r="1.5" />
      <circle cx="15" cy="6" r="1.5" />
      <circle cx="9" cy="12" r="1.5" />
      <circle cx="15" cy="12" r="1.5" />
      <circle cx="9" cy="18" r="1.5" />
      <circle cx="15" cy="18" r="1.5" />
    </svg>
  );
}

export function WidgetCard({ widget, definition, onRemove }: WidgetCardProps) {
  const { t } = useTranslation('dashboard');
  const titleOf = useWidgetTitle();
  const titleId = useId();
  const title = titleOf(widget.type);
  const testId = widgetTestId(widget.type);
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, isDragging } =
    useSortable({
      id: widget.id,
      transition: null,
      attributes: { roleDescription: t('move.roleDescription') },
    });

  const style: CSSProperties = {
    gridColumn: `${widget.column + 1} / span ${widget.width}`,
    gridRow: `${widget.row + 1} / span ${widget.height}`,
    ...(transform === null
      ? {}
      : { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }),
  };

  const Content = definition?.component;

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={styles.card}
      data-dragging={isDragging ? 'true' : undefined}
      aria-labelledby={titleId}
      data-testid={`dashboard-widget-${testId}`}
    >
      <header className={styles.header}>
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        <div className={styles.actions}>
          <button
            ref={setActivatorNodeRef}
            type="button"
            {...attributes}
            {...listeners}
            aria-label={t('move.label', { title })}
            className={styles.handle}
            data-testid={`dashboard-move-${testId}`}
          >
            <GripIcon />
          </button>
          <Button
            onClick={() => onRemove(widget)}
            aria-label={t('remove.label', { title })}
            data-testid={`dashboard-remove-${testId}`}
          >
            {t('remove.text')}
          </Button>
        </div>
      </header>
      <div className={styles.content}>
        {Content === undefined ? (
          <p className={styles.placeholder} data-testid="dashboard-widget-placeholder">
            {t('placeholder')}
          </p>
        ) : (
          <WidgetBoundaryContent title={title}>
            <Content />
          </WidgetBoundaryContent>
        )}
      </div>
    </article>
  );
}

function WidgetBoundaryContent({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useTranslation('dashboard');
  return (
    <WidgetBoundary title={t('widgetError.title', { title })} text={t('widgetError.text')}>
      <Suspense
        fallback={
          <Skeleton label={t('widgetLoading', { title })} testId="dashboard-widget-loading" />
        }
      >
        {children}
      </Suspense>
    </WidgetBoundary>
  );
}
