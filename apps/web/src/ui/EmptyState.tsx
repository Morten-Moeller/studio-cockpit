import type { ReactNode } from 'react';
import styles from './StateMessage.module.css';

interface EmptyStateProps {
  title: string;
  text: string;
  action?: ReactNode;
  testId?: string;
}

export function EmptyState({ title, text, action, testId }: EmptyStateProps) {
  return (
    <div className={styles.state} data-testid={testId}>
      <p className={styles.title}>{title}</p>
      <p className={styles.text}>{text}</p>
      {action === undefined ? null : <div className={styles.action}>{action}</div>}
    </div>
  );
}
