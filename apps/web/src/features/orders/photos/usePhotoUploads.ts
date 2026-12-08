import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';
import { PHOTO_MAX_BYTES, PHOTO_MEDIA_TYPES, PHOTOS_PER_ORDER_MAX } from '@studio-cockpit/schema';
import { ApiError } from '../../../api/http.ts';
import {
  downscale,
  ImageNotReadable,
  ORIGINAL_MAX_BYTES,
  type DownscaledPhoto,
} from './downscale.ts';
import { photosKey, uploadPhoto } from './photoQueries.ts';

export type QueueState = 'waiting' | 'preparing' | 'uploading' | 'error';

export type QueueError = 'type' | 'decode' | 'tooLarge' | 'limit' | 'upload';

export interface QueueEntry {
  id: string;
  file: File;
  state: QueueState;
  error?: QueueError;
  prepared?: DownscaledPhoto;
}

interface UploadVariables {
  entryId: string;
  file: File;
  prepared?: DownscaledPhoto;
}

class PhotoRejected extends Error {
  readonly kind: QueueError;

  constructor(kind: QueueError) {
    super(`The photo was rejected in the browser (${kind}).`);
    this.name = 'PhotoRejected';
    this.kind = kind;
  }
}

const ERROR_CODES: Record<string, QueueError> = {
  PHOTO_LIMIT_REACHED: 'limit',
  PHOTO_TOO_LARGE: 'tooLarge',
  PHOTO_TYPE_NOT_ALLOWED: 'type',
};

function errorOf(error: unknown): QueueError {
  if (error instanceof PhotoRejected) {
    return error.kind;
  }
  if (error instanceof ImageNotReadable) {
    return 'decode';
  }
  if (error instanceof ApiError) {
    return ERROR_CODES[error.errorCode] ?? 'upload';
  }
  return 'upload';
}

function isAllowedType(type: string): boolean {
  return PHOTO_MEDIA_TYPES.some((allowed) => allowed === type);
}

export function isActive(entry: QueueEntry): boolean {
  return entry.state !== 'error';
}

export function usePhotoUploads(orderId: string, photoCount: number | undefined) {
  const queryClient = useQueryClient();
  const [entries, setEntries] = useState<QueueEntry[]>([]);
  const [doneCount, setDoneCount] = useState(0);
  const lastId = useRef(0);

  const update = useCallback((entryId: string, change: Partial<QueueEntry>) => {
    setEntries((list) =>
      list.map((entry) => (entry.id === entryId ? { ...entry, ...change } : entry)),
    );
  }, []);

  const remove = useCallback((entryId: string) => {
    setEntries((list) => list.filter((entry) => entry.id !== entryId));
  }, []);

  const mutation = useMutation({
    scope: { id: `photos-${orderId}` },
    mutationFn: async ({ entryId, file, prepared }: UploadVariables) => {
      let photo = prepared;
      if (photo === undefined) {
        update(entryId, { state: 'preparing' });
        photo = await downscale(file);
        if (photo.blob.size > PHOTO_MAX_BYTES) {
          throw new PhotoRejected('tooLarge');
        }
      }
      update(entryId, { state: 'uploading', prepared: photo });
      await uploadPhoto(orderId, photo);
      await queryClient.invalidateQueries({ queryKey: photosKey(orderId) });
    },
    onSuccess: (_result, { entryId }) => {
      remove(entryId);
      setDoneCount((count) => count + 1);
    },
    onError: (error, { entryId }) => {
      update(entryId, { state: 'error', error: errorOf(error) });
    },
  });

  const activeCount = entries.filter(isActive).length;

  function startBatch(): void {
    if (activeCount === 0) {
      setDoneCount(0);
    }
  }

  function addFiles(files: readonly File[]): void {
    if (photoCount === undefined || files.length === 0) {
      return;
    }
    let free = PHOTOS_PER_ORDER_MAX - photoCount - activeCount;
    const added: QueueEntry[] = [];
    const uploads: UploadVariables[] = [];
    for (const file of files) {
      lastId.current += 1;
      const id = String(lastId.current);
      if (!isAllowedType(file.type)) {
        added.push({ id, file, state: 'error', error: 'type' });
      } else if (file.size > ORIGINAL_MAX_BYTES) {
        added.push({ id, file, state: 'error', error: 'tooLarge' });
      } else if (free <= 0) {
        added.push({ id, file, state: 'error', error: 'limit' });
      } else {
        free -= 1;
        added.push({ id, file, state: 'waiting' });
        uploads.push({ entryId: id, file });
      }
    }
    if (uploads.length > 0) {
      startBatch();
    }
    setEntries((list) => [...list, ...added]);
    for (const variables of uploads) {
      mutation.mutate(variables);
    }
  }

  function retry(entryId: string): void {
    const entry = entries.find((candidate) => candidate.id === entryId);
    const prepared = entry?.prepared;
    if (entry === undefined || prepared === undefined) {
      return;
    }
    startBatch();
    const waiting: QueueEntry = { id: entryId, file: entry.file, state: 'waiting', prepared };
    setEntries((list) => list.map((candidate) => (candidate.id === entryId ? waiting : candidate)));
    mutation.mutate({ entryId, file: entry.file, prepared });
  }

  return { entries, doneCount, activeCount, addFiles, retry, dismiss: remove };
}
