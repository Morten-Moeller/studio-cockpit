import { Component, type ReactNode } from 'react';
import { ErrorState } from '../../ui/ErrorState.tsx';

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
