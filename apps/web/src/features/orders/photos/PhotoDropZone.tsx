import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { PHOTO_MEDIA_TYPES, PHOTOS_PER_ORDER_MAX } from '@studio-cockpit/schema';
import { useFormat } from '../../../i18n/format.ts';
import { Button } from '../../../ui/Button.tsx';
import { useMediaQuery } from '../../../ui/useMediaQuery.ts';
import styles from './OrderPhotos.module.css';

interface PhotoDropZoneProps {
  disabled: boolean;
  onFiles: (files: File[]) => void;
}

const ACCEPTED_TYPES = PHOTO_MEDIA_TYPES.join(',');

export function PhotoDropZone({ disabled, onFiles }: PhotoDropZoneProps) {
  const { t } = useTranslation('orders/photos');
  const { formatNumber } = useFormat();
  const isCoarse = useMediaQuery('(pointer: coarse)');
  const [isDragging, setDragging] = useState(false);
  const hintId = useId();
  const zoneRef = useRef<HTMLDivElement>(null);
  const onFilesRef = useRef(onFiles);
  const chooseInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);

  function takeFiles(list: FileList | null): void {
    const files = list === null ? [] : Array.from(list);
    if (!disabled && files.length > 0) {
      onFiles(files);
    }
  }

  function onInputChange(event: ChangeEvent<HTMLInputElement>): void {
    takeFiles(event.currentTarget.files);
    event.currentTarget.value = '';
  }

  useEffect(() => {
    onFilesRef.current = onFiles;
  }, [onFiles]);

  useEffect(() => {
    const zone = zoneRef.current;
    if (zone === null) {
      return undefined;
    }
    function onDragOver(event: DragEvent): void {
      event.preventDefault();
      if (event.dataTransfer !== null) {
        event.dataTransfer.dropEffect = disabled ? 'none' : 'copy';
      }
      setDragging(!disabled);
    }
    function onDragLeave(event: DragEvent): void {
      const target = event.relatedTarget;
      if (!(target instanceof Node) || zone === null || !zone.contains(target)) {
        setDragging(false);
      }
    }
    function onDrop(event: DragEvent): void {
      event.preventDefault();
      setDragging(false);
      const files = Array.from(event.dataTransfer?.files ?? []);
      if (!disabled && files.length > 0) {
        onFilesRef.current(files);
      }
    }
    zone.addEventListener('dragenter', onDragOver);
    zone.addEventListener('dragover', onDragOver);
    zone.addEventListener('dragleave', onDragLeave);
    zone.addEventListener('drop', onDrop);
    return () => {
      zone.removeEventListener('dragenter', onDragOver);
      zone.removeEventListener('dragover', onDragOver);
      zone.removeEventListener('dragleave', onDragLeave);
      zone.removeEventListener('drop', onDrop);
    };
  }, [disabled]);

  return (
    <div
      ref={zoneRef}
      className={styles.dropzone}
      role="group"
      aria-labelledby={hintId}
      data-testid="orders-photos-dropzone"
      data-dragging={isDragging ? 'true' : 'false'}
      aria-disabled={disabled}
    >
      <p id={hintId} className={styles.hint}>
        {t('dropzone.hint', { max: formatNumber(PHOTOS_PER_ORDER_MAX) })}
      </p>
      <div className={styles.actions}>
        <Button
          variant="primary"
          disabled={disabled}
          onClick={() => chooseInput.current?.click()}
          data-testid="orders-photos-choose"
        >
          {t('choose')}
        </Button>
        {isCoarse ? (
          <Button
            disabled={disabled}
            onClick={() => cameraInput.current?.click()}
            data-testid="orders-photos-camera"
          >
            {t('camera')}
          </Button>
        ) : null}
      </div>
      <input
        ref={chooseInput}
        type="file"
        multiple
        accept={ACCEPTED_TYPES}
        hidden
        tabIndex={-1}
        disabled={disabled}
        aria-label={t('input.choose')}
        onChange={onInputChange}
        data-testid="orders-photos-input"
      />
      {isCoarse ? (
        <input
          ref={cameraInput}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          tabIndex={-1}
          disabled={disabled}
          aria-label={t('input.camera')}
          onChange={onInputChange}
          data-testid="orders-photos-camera-input"
        />
      ) : null}
    </div>
  );
}
