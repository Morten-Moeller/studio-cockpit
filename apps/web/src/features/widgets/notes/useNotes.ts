import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Note, Page, type NoteSort, type SortDirection } from '@studio-cockpit/schema';
import { ApiError, getJson, sendJson } from '../../../api/http.ts';
import { createId } from '../../../api/id.ts';
import { showToast } from '../../../ui/toast.ts';
import {
  applyChange,
  changedNoteId,
  revertChange,
  type NoteChange,
  type NotePage,
} from './noteList.ts';

const NOTES_QUERY: { sort: NoteSort; direction: SortDirection; pageSize: number } = {
  sort: 'CREATED_AT',
  direction: 'DESC',
  pageSize: 100,
};

const NOTES_KEY = ['notes', NOTES_QUERY] as const;

const MUTATION_KEY = ['notes'];

const NOTES_PATH = `/api/notes?${new URLSearchParams({
  sort: NOTES_QUERY.sort,
  direction: NOTES_QUERY.direction,
  pageSize: String(NOTES_QUERY.pageSize),
}).toString()}`;

const NotePageSchema = Page(Note);

function notePath(noteId: string): string {
  return `/api/notes/${noteId}`;
}

async function send(change: NoteChange): Promise<void> {
  switch (change.kind) {
    case 'create':
    case 'restore':
      return sendJson(notePath(change.note.id), {
        method: 'PUT',
        body: { text: change.note.text },
      });
    case 'update':
      return sendJson(notePath(change.noteId), { method: 'PUT', body: { text: change.text } });
    case 'remove':
      try {
        await sendJson(notePath(change.note.id), { method: 'DELETE' });
      } catch (error) {
        if (error instanceof ApiError && error.errorCode === 'NOT_FOUND') {
          return;
        }
        throw error;
      }
  }
}

interface UseNotesOptions {
  onCreateFailed: (text: string) => void;
}

export function useNotes({ onCreateFailed }: UseNotesOptions) {
  const { t } = useTranslation('widgets/notes');
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: NOTES_KEY,
    queryFn: ({ signal }) => getJson(NOTES_PATH, NotePageSchema, signal),
  });

  const pendingNoteIds = useMutationState({
    filters: { mutationKey: MUTATION_KEY, status: 'pending' },
    select: (mutation) => mutation.state.variables as NoteChange | undefined,
  }).flatMap((change) => (change === undefined ? [] : [changedNoteId(change)]));

  const mutation = useMutation({
    mutationKey: MUTATION_KEY,
    scope: { id: 'notes' },
    mutationFn: send,
    onError: (_error, change) => {
      queryClient.setQueryData<NotePage>(NOTES_KEY, (page) =>
        page === undefined ? page : revertChange(page, change),
      );
      showToast({ title: t(change.kind === 'remove' ? 'removeFailed' : 'saveFailed') });
      if (change.kind === 'create') {
        onCreateFailed(change.note.text);
      }
    },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: MUTATION_KEY }) <= 1) {
        return queryClient.invalidateQueries({ queryKey: MUTATION_KEY });
      }
      return undefined;
    },
  });

  function change(next: NoteChange): void {
    void queryClient.cancelQueries({ queryKey: MUTATION_KEY });
    queryClient.setQueryData<NotePage>(NOTES_KEY, (page) =>
      page === undefined ? page : applyChange(page, next),
    );
    mutation.mutate(next);
  }

  function newNote(text: string, id?: string): Note {
    const now = new Date();
    const createdAt = now.toISOString();
    return { id: id ?? createId(now.getTime()), text, createdAt, updatedAt: createdAt };
  }

  function create(text: string): void {
    change({ kind: 'create', note: newNote(text) });
  }

  function update(note: Note, text: string): void {
    change({ kind: 'update', noteId: note.id, text, previousText: note.text });
  }

  function remove(note: Note): void {
    change({ kind: 'remove', note });
    showToast({
      title: t('removed'),
      undo: () => change({ kind: 'restore', note: newNote(note.text, note.id) }),
    });
  }

  return { query, pendingNoteIds, create, update, remove };
}
