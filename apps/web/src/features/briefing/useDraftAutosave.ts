import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BriefingDraft, BriefingDraftValues } from '@studio-cockpit/schema';
import { draftQuery, DRAFTS_KEY, isRevisionConflict, putDraft } from './draftQueries.ts';
import { useDebouncedCallback } from './useDebouncedCallback.ts';

export const AUTOSAVE_DELAY_MS = 800;

export type SaveStatus = 'saved' | 'pending' | 'saving' | 'failed' | 'conflict';

export interface DraftPayload {
  currentStep: number;
  values: BriefingDraftValues;
}

export interface DraftAutosave {
  status: SaveStatus;
  conflictDraft: BriefingDraft | null;
  revision: () => number;
  isIdle: () => boolean;
  isSaved: (payload: DraftPayload) => boolean;
  schedule: (payload: DraftPayload) => void;
  saveNow: (payload: DraftPayload) => Promise<boolean>;
  flush: () => Promise<boolean>;
  adopt: (draft: BriefingDraft) => void;
  keepOwn: () => Promise<boolean>;
}

interface UseDraftAutosaveOptions {
  draft: BriefingDraft;
  onSaved: (revision: number) => void;
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeys);
  }
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, entry]) => entry !== undefined)
        .sort(([left], [right]) => (left < right ? -1 : 1))
        .map(([key, entry]) => [key, sortKeys(entry)]),
    );
  }
  return value;
}

export function serializePayload(payload: DraftPayload): string {
  return JSON.stringify(sortKeys(payload));
}

function payloadOf(draft: BriefingDraft): DraftPayload {
  return { currentStep: draft.currentStep, values: draft.values };
}

export function useDraftAutosave({ draft, onSaved }: UseDraftAutosaveOptions): DraftAutosave {
  const queryClient = useQueryClient();
  const draftId = draft.id;
  const [status, setStatus] = useState<SaveStatus>('saved');
  const [conflictDraft, setConflictDraft] = useState<BriefingDraft | null>(null);
  const revisionRef = useRef(draft.revision);
  const savedRef = useRef(serializePayload(payloadOf(draft)));
  const queuedRef = useRef(serializePayload(payloadOf(draft)));
  const latestRef = useRef<DraftPayload>(payloadOf(draft));
  const runningRef = useRef(0);
  const failedRef = useRef(false);
  const conflictRef = useRef(false);
  const pendingRef = useRef(false);
  const lastSaveRef = useRef<Promise<boolean>>(Promise.resolve(true));
  const onSavedRef = useRef(onSaved);

  useEffect(() => {
    onSavedRef.current = onSaved;
  });

  const refresh = useCallback(() => {
    if (conflictRef.current) {
      setStatus('conflict');
    } else if (runningRef.current > 0) {
      setStatus('saving');
    } else if (pendingRef.current) {
      setStatus('pending');
    } else if (failedRef.current) {
      setStatus('failed');
    } else {
      setStatus('saved');
    }
  }, []);

  const mutation = useMutation({
    scope: { id: `briefing-draft-${draftId}` },
    mutationFn: async (payload: DraftPayload) => {
      const revision = revisionRef.current;
      await putDraft(draftId, { revision, ...payload });
      return revision + 1;
    },
  });
  const mutateAsync = mutation.mutateAsync;

  const readConflict = useCallback(async () => {
    const current = await queryClient
      .fetchQuery({ ...draftQuery(draftId), staleTime: 0 })
      .catch(() => undefined);
    if (current === null) {
      return;
    }
    setConflictDraft(current ?? null);
  }, [draftId, queryClient]);

  const send = useCallback(
    (payload: DraftPayload): Promise<boolean> => {
      const key = serializePayload(payload);
      if (key === queuedRef.current) {
        if (runningRef.current > 0) {
          return lastSaveRef.current;
        }
        if (key === savedRef.current) {
          failedRef.current = false;
        }
        return Promise.resolve(!failedRef.current && !conflictRef.current);
      }
      queuedRef.current = key;
      failedRef.current = false;
      runningRef.current += 1;
      refresh();
      const save = mutateAsync(payload).then(
        (revision) => {
          revisionRef.current = revision;
          savedRef.current = key;
          onSavedRef.current(revision);
          return true;
        },
        (error: unknown) => {
          queuedRef.current = savedRef.current;
          if (isRevisionConflict(error)) {
            conflictRef.current = true;
            void readConflict();
          } else {
            failedRef.current = true;
          }
          return false;
        },
      );
      const settled = save.finally(() => {
        runningRef.current -= 1;
        refresh();
        if (runningRef.current === 0) {
          void queryClient.invalidateQueries({ queryKey: DRAFTS_KEY });
        }
      });
      lastSaveRef.current = settled;
      return settled;
    },
    [mutateAsync, queryClient, readConflict, refresh],
  );

  const debounced = useDebouncedCallback(() => {
    pendingRef.current = false;
    void send(latestRef.current);
    refresh();
  }, AUTOSAVE_DELAY_MS);

  const cancelPending = useCallback(() => {
    pendingRef.current = false;
    debounced.cancel();
  }, [debounced]);

  const schedule = useCallback(
    (payload: DraftPayload) => {
      latestRef.current = payload;
      if (conflictRef.current) {
        cancelPending();
      } else if (serializePayload(payload) === queuedRef.current && !failedRef.current) {
        cancelPending();
      } else {
        pendingRef.current = true;
        debounced.run();
      }
      refresh();
    },
    [cancelPending, debounced, refresh],
  );

  const saveNow = useCallback(
    (payload: DraftPayload) => {
      latestRef.current = payload;
      cancelPending();
      if (conflictRef.current) {
        refresh();
        return Promise.resolve(false);
      }
      const save = send(payload);
      refresh();
      return save;
    },
    [cancelPending, refresh, send],
  );

  const flush = useCallback(() => saveNow(latestRef.current), [saveNow]);

  const adopt = useCallback(
    (next: BriefingDraft) => {
      cancelPending();
      revisionRef.current = next.revision;
      savedRef.current = serializePayload(payloadOf(next));
      queuedRef.current = savedRef.current;
      latestRef.current = payloadOf(next);
      failedRef.current = false;
      conflictRef.current = false;
      setConflictDraft(null);
      refresh();
    },
    [cancelPending, refresh],
  );

  const keepOwn = useCallback(() => {
    if (conflictDraft !== null) {
      revisionRef.current = conflictDraft.revision;
    }
    conflictRef.current = false;
    setConflictDraft(null);
    queuedRef.current = '';
    return send(latestRef.current);
  }, [conflictDraft, send]);

  const isSaved = useCallback(
    (payload: DraftPayload) => serializePayload(payload) === savedRef.current,
    [],
  );

  const revision = useCallback(() => revisionRef.current, []);

  const isIdle = useCallback(
    () =>
      !pendingRef.current && runningRef.current === 0 && !failedRef.current && !conflictRef.current,
    [],
  );

  return useMemo(
    () => ({
      status,
      conflictDraft,
      revision,
      isIdle,
      isSaved,
      schedule,
      saveNow,
      flush,
      adopt,
      keepOwn,
    }),
    [status, conflictDraft, revision, isIdle, isSaved, schedule, saveNow, flush, adopt, keepOwn],
  );
}
