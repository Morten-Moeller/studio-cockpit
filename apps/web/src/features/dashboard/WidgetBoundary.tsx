import { Component, Suspense, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '../../ui/ErrorState.tsx';
import { Skeleton } from '../../ui/Skeleton.tsx';

interface WidgetBoundaryProps {
  title: string;
  text: string;
  children: ReactNode;
}

interface WidgetBoundaryState {
  hasError: boolean;
}

export class WidgetBoundary extends Component<WidgetBoundaryProps, WidgetBoundaryState> {
  override state: WidgetBoundaryState = { hasError: false };

  static getDerivedStateFromError(): WidgetBoundaryState {
    return { hasError: true };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <ErrorState
          title={this.props.title}
          text={this.props.text}
          testId="dashboard-widget-error"
        />
      );
    }
    return this.props.children;
  }
}

interface WidgetContentProps {
  title: string;
  children: ReactNode;
}

export function WidgetContent({ title, children }: WidgetContentProps) {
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
