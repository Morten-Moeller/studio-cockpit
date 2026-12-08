import styles from './Skeleton.module.css';

interface SkeletonProps {
  label: string;
  lines?: number;
  testId?: string;
}

export function Skeleton({ label, lines = 3, testId }: SkeletonProps) {
  return (
    <div role="status" className={styles.skeleton} data-testid={testId}>
      <span className="visually-hidden">{label}</span>
      {Array.from({ length: lines }, (_, index) => (
        <span key={index} className={styles.bar} aria-hidden="true" data-testid="ui-skeleton-bar" />
      ))}
    </div>
  );
}
