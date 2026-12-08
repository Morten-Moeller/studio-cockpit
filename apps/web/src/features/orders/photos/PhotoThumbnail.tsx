import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Photo } from '@studio-cockpit/schema';
import { useFormat } from '../../../i18n/format.ts';
import { Button } from '../../../ui/Button.tsx';
import { Dialog } from '../../../ui/Dialog.tsx';
import { showToast } from '../../../ui/toast.ts';
import styles from './OrderPhotos.module.css';
import { deletePhoto, photoContentPath, photosKey } from './photoQueries.ts';
import { sizeParts } from './photoSize.ts';

interface PhotoThumbnailProps {
  photo: Photo;
  onDeleted: (photoId: string) => void;
}

export function PhotoThumbnail({ photo, onDeleted }: PhotoThumbnailProps) {
  const { t } = useTranslation('orders/photos');
  const { formatNumber } = useFormat();
  const queryClient = useQueryClient();
  const [isBroken, setBroken] = useState(false);
  const [isOpen, setOpen] = useState(false);

  const mutation = useMutation({
    mutationFn: () => deletePhoto(photo.id),
    onSuccess: async () => {
      setOpen(false);
      showToast({ title: t('delete.done') });
      onDeleted(photo.id);
      await queryClient.invalidateQueries({ queryKey: photosKey(photo.orderId) });
    },
  });

  function onOpenChange(open: boolean): void {
    if (open) {
      mutation.reset();
    }
    setOpen(open);
  }

  const size = sizeParts(photo.sizeBytes);
  const sizeText = t(size.unit === 'KB' ? 'item.sizeKb' : 'item.sizeMb', {
    value: formatNumber(size.value),
  });

  return (
    <li
      className={styles.item}
      data-testid="orders-photos-item"
      data-photo-id={photo.id}
      data-width={photo.width}
      data-height={photo.height}
    >
      {isBroken ? (
        <div
          className={styles.broken}
          role="img"
          aria-label={photo.fileName}
          data-testid="orders-photos-item-broken"
        >
          {t('item.broken')}
        </div>
      ) : (
        <img
          className={styles.thumbnail}
          src={photoContentPath(photo.id)}
          alt={photo.fileName}
          width={photo.width}
          height={photo.height}
          loading="lazy"
          onError={() => setBroken(true)}
          data-testid="orders-photos-item-image"
        />
      )}
      <div className={styles.itemText}>
        <span className={styles.fileName} data-testid="orders-photos-item-name">
          {photo.fileName}
        </span>
        <span className={styles.meta} data-testid="orders-photos-item-size">
          {sizeText}
        </span>
        <span className={styles.meta} data-testid="orders-photos-item-dimensions">
          {t('item.dimensions', {
            width: formatNumber(photo.width),
            height: formatNumber(photo.height),
          })}
        </span>
      </div>
      <Dialog
        open={isOpen}
        onOpenChange={onOpenChange}
        trigger={
          <>
            {t('delete.trigger')}
            <span className="visually-hidden">{photo.fileName}</span>
          </>
        }
        triggerTestId="orders-photos-delete"
        title={t('delete.title')}
        description={t('delete.description', { fileName: photo.fileName })}
        footer={
          <>
            <Button
              variant="primary"
              disabled={mutation.isPending}
              onClick={() => mutation.mutate()}
              data-testid="orders-photos-delete-confirm"
            >
              {t('delete.confirm')}
            </Button>
            <Button onClick={() => onOpenChange(false)} data-testid="orders-photos-delete-cancel">
              {t('delete.cancel')}
            </Button>
          </>
        }
      >
        {mutation.isError ? (
          <p role="alert" className={styles.error} data-testid="orders-photos-delete-error">
            {t('delete.error')}
          </p>
        ) : null}
      </Dialog>
    </li>
  );
}
