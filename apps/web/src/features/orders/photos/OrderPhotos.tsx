import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { PHOTOS_PER_ORDER_MAX, type Photo } from '@studio-cockpit/schema';
import { useFormat } from '../../../i18n/format.ts';
import { EmptyState } from '../../../ui/EmptyState.tsx';
import { ErrorState } from '../../../ui/ErrorState.tsx';
import { Skeleton } from '../../../ui/Skeleton.tsx';
import styles from './OrderPhotos.module.css';
import { PhotoDropZone } from './PhotoDropZone.tsx';
import { PhotoQueue } from './PhotoQueue.tsx';
import { photosQuery } from './photoQueries.ts';
import { PhotoThumbnail } from './PhotoThumbnail.tsx';
import { usePhotoUploads } from './usePhotoUploads.ts';

interface OrderPhotosProps {
  orderId: string;
}

interface PendingFocus {
  deletedId: string;
  nextId: string | undefined;
}

function nextPhotoId(photos: readonly Photo[], photoId: string): string | undefined {
  const index = photos.findIndex((photo) => photo.id === photoId);
  return index < 0 ? undefined : photos[index + 1]?.id;
}

function useFocusAfterDelete(photos: readonly Photo[] | undefined) {
  const sectionRef = useRef<HTMLElement>(null);
  const pending = useRef<PendingFocus | null>(null);

  useEffect(() => {
    const target = pending.current;
    if (target === null || photos === undefined) {
      return;
    }
    if (photos.some((photo) => photo.id === target.deletedId)) {
      return;
    }
    pending.current = null;
    const selector =
      target.nextId === undefined
        ? '[data-testid="orders-photos-choose"]'
        : `[data-photo-id="${target.nextId}"] [data-testid="orders-photos-delete"]`;
    sectionRef.current?.querySelector<HTMLElement>(selector)?.focus();
  }, [photos]);

  function onDeleted(photoId: string): void {
    pending.current = { deletedId: photoId, nextId: nextPhotoId(photos ?? [], photoId) };
  }

  return { sectionRef, onDeleted };
}

export function OrderPhotos({ orderId }: OrderPhotosProps) {
  const { t } = useTranslation('orders/photos');
  const { formatNumber } = useFormat();
  const photos = useQuery(photosQuery(orderId));
  const uploads = usePhotoUploads(orderId, photos.data?.length);
  const { sectionRef, onDeleted } = useFocusAfterDelete(photos.data);
  const count = photos.data?.length ?? 0;
  const isFull = count + uploads.activeCount >= PHOTOS_PER_ORDER_MAX;
  const max = formatNumber(PHOTOS_PER_ORDER_MAX);

  function renderList() {
    if (photos.data === undefined) {
      return photos.isError && !photos.isFetching ? (
        <ErrorState
          title={t('error.title')}
          text={t('error.text')}
          onRetry={() => photos.refetch()}
          testId="orders-photos-error"
          retryTestId="orders-photos-retry"
        />
      ) : (
        <Skeleton label={t('loading')} lines={2} testId="orders-photos-loading" />
      );
    }
    if (photos.data.length === 0) {
      return (
        <EmptyState title={t('empty.title')} text={t('empty.text')} testId="orders-photos-empty" />
      );
    }
    return (
      <ul className={styles.grid} aria-label={t('heading')} data-testid="orders-photos-grid">
        {photos.data.map((photo) => (
          <PhotoThumbnail key={photo.id} photo={photo} onDeleted={onDeleted} />
        ))}
      </ul>
    );
  }

  return (
    <section
      ref={sectionRef}
      className={styles.photos}
      aria-labelledby="orders-photos-heading"
      data-testid="orders-photos"
    >
      <div className={styles.header}>
        <h3 id="orders-photos-heading">{t('heading')}</h3>
        <p className={styles.count} data-testid="orders-photos-count">
          {t('count', { current: formatNumber(count), max })}
        </p>
      </div>
      <PhotoDropZone disabled={photos.data === undefined || isFull} onFiles={uploads.addFiles} />
      {isFull ? (
        <p className={styles.limit} data-testid="orders-photos-limit">
          {t('limit', { max })}
        </p>
      ) : null}
      <PhotoQueue
        entries={uploads.entries}
        doneCount={uploads.doneCount}
        activeCount={uploads.activeCount}
        onRetry={uploads.retry}
        onDismiss={uploads.dismiss}
      />
      {renderList()}
    </section>
  );
}
