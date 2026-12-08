import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { PHOTOS_PER_ORDER_MAX } from '@studio-cockpit/schema';
import { useFormat } from '../../../i18n/format.ts';
import { Button } from '../../../ui/Button.tsx';
import styles from './OrderPhotos.module.css';
import { useObjectUrl } from './useObjectUrl.ts';
import type { QueueEntry, QueueError, QueueState } from './usePhotoUploads.ts';

interface PhotoQueueProps {
  entries: readonly QueueEntry[];
  doneCount: number;
  activeCount: number;
  onRetry: (entryId: string) => void;
  onDismiss: (entryId: string) => void;
}

const STATE_KEYS: Record<QueueState, string> = {
  waiting: 'queue.state.waiting',
  preparing: 'queue.state.preparing',
  uploading: 'queue.state.uploading',
  error: 'queue.state.error',
};

const ERROR_KEYS: Record<QueueError, string> = {
  type: 'queue.error.type',
  decode: 'queue.error.decode',
  tooLarge: 'queue.error.tooLarge',
  limit: 'queue.error.limit',
  upload: 'queue.error.upload',
};

interface QueueItemProps {
  entry: QueueEntry;
  onRetry: (entryId: string) => void;
  onDismiss: (entryId: string) => void;
}

function QueuePreview({ blob, fileName }: { blob: Blob; fileName: string }) {
  const { t } = useTranslation('orders/photos');
  const imageRef = useObjectUrl(blob);

  return (
    <img
      ref={imageRef}
      className={styles.preview}
      alt={t('queue.previewAlt', { fileName })}
      data-testid="orders-photos-queue-preview"
    />
  );
}

function QueueItem({ entry, onRetry, onDismiss }: QueueItemProps) {
  const { t } = useTranslation('orders/photos');
  const { formatNumber } = useFormat();
  const fileName = entry.prepared?.fileName ?? entry.file.name;

  return (
    <li
      className={styles.queueItem}
      data-testid="orders-photos-queue-item"
      data-state={entry.state}
    >
      {entry.prepared === undefined ? (
        <span className={styles.preview} aria-hidden="true" />
      ) : (
        <QueuePreview blob={entry.prepared.blob} fileName={fileName} />
      )}
      <div className={styles.queueText}>
        <span className={styles.fileName}>{fileName}</span>
        {entry.error === undefined ? (
          <span className={styles.meta} data-testid="orders-photos-queue-state">
            {t(STATE_KEYS[entry.state])}
          </span>
        ) : (
          <span className={styles.error} data-testid="orders-photos-queue-error">
            {t(ERROR_KEYS[entry.error], { max: formatNumber(PHOTOS_PER_ORDER_MAX) })}
          </span>
        )}
      </div>
      {entry.state === 'error' ? (
        <div className={styles.queueActions}>
          {entry.error === 'upload' && entry.prepared !== undefined ? (
            <Button onClick={() => onRetry(entry.id)} data-testid="orders-photos-queue-retry">
              {t('queue.retry')}
            </Button>
          ) : null}
          <Button
            onClick={() => onDismiss(entry.id)}
            aria-label={t('queue.dismissLabel', { fileName })}
            data-testid="orders-photos-queue-dismiss"
          >
            {t('queue.dismiss')}
          </Button>
        </div>
      ) : null}
    </li>
  );
}

function announcement(
  t: (key: string, options: Record<string, unknown>) => string,
  doneCount: number,
  activeCount: number,
): string {
  if (activeCount > 0) {
    return t('queue.started', { count: doneCount + activeCount });
  }
  return doneCount > 0 ? t('queue.finished', { count: doneCount }) : '';
}

export function PhotoQueue({
  entries,
  doneCount,
  activeCount,
  onRetry,
  onDismiss,
}: PhotoQueueProps) {
  const { t } = useTranslation('orders/photos');
  const { formatNumber } = useFormat();
  const progressLabel = useId();
  const total = doneCount + activeCount;
  const progressText = t('queue.progress', {
    done: formatNumber(doneCount),
    total: formatNumber(total),
  });

  return (
    <>
      <p aria-live="polite" className="visually-hidden" data-testid="orders-photos-announcement">
        {announcement(t, doneCount, activeCount)}
      </p>
      {activeCount > 0 ? (
        <div className={styles.progress}>
          <progress
            value={doneCount}
            max={total}
            aria-labelledby={progressLabel}
            data-testid="orders-photos-progress"
          >
            {progressText}
          </progress>
          <span id={progressLabel}>{progressText}</span>
        </div>
      ) : null}
      {entries.length > 0 ? (
        <ul
          className={styles.queue}
          aria-label={t('queue.label')}
          data-testid="orders-photos-queue"
        >
          {entries.map((entry) => (
            <QueueItem key={entry.id} entry={entry} onRetry={onRetry} onDismiss={onDismiss} />
          ))}
        </ul>
      ) : null}
    </>
  );
}
