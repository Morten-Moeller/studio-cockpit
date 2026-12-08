import type { Note, NoteInput, NoteListQuery, NoteSort, Page } from '@studio-cockpit/schema';
import type { CockpitDatabase } from '../db/database.ts';

export class NoteNotFound {
  readonly noteId: string;

  constructor(noteId: string) {
    this.noteId = noteId;
  }
}

export type PutNoteResult = 'created' | 'updated' | 'unchanged';

const TIME_FIELD: Record<NoteSort, 'createdAt' | 'updatedAt'> = {
  CREATED_AT: 'createdAt',
  UPDATED_AT: 'updatedAt',
};

function compareIds(left: Note, right: Note): number {
  if (left.id === right.id) {
    return 0;
  }
  return left.id < right.id ? -1 : 1;
}

export function selectNotePage(notes: Note[], query: NoteListQuery): Page<Note> {
  const field = TIME_FIELD[query.sort];
  const direction = query.direction === 'DESC' ? -1 : 1;
  const items = [...notes].sort(
    (left, right) =>
      direction * (Date.parse(left[field]) - Date.parse(right[field])) || compareIds(left, right),
  );
  const start = (query.page - 1) * query.pageSize;
  return {
    items: items.slice(start, start + query.pageSize),
    page: query.page,
    pageSize: query.pageSize,
    totalItems: items.length,
    totalPages: Math.ceil(items.length / query.pageSize),
  };
}

export async function readNotePage(
  database: CockpitDatabase,
  query: NoteListQuery,
): Promise<Page<Note>> {
  const transaction = database.transaction('notes', 'readonly');
  const notes = await transaction.store.getAll();
  await transaction.done;
  return selectNotePage(notes, query);
}

export async function putNote(
  database: CockpitDatabase,
  noteId: string,
  input: NoteInput,
  now: () => Date,
): Promise<PutNoteResult> {
  const transaction = database.transaction('notes', 'readwrite');
  const stored = await transaction.store.get(noteId);
  if (stored?.text === input.text) {
    await transaction.done;
    return 'unchanged';
  }
  const time = now().toISOString();
  const next: Note =
    stored === undefined
      ? { id: noteId, text: input.text, createdAt: time, updatedAt: time }
      : { ...stored, text: input.text, updatedAt: time };
  await Promise.all([transaction.store.put(next), transaction.done]);
  return stored === undefined ? 'created' : 'updated';
}

export async function deleteNote(
  database: CockpitDatabase,
  noteId: string,
): Promise<undefined | NoteNotFound> {
  const transaction = database.transaction('notes', 'readwrite');
  const stored = await transaction.store.get(noteId);
  if (stored === undefined) {
    await transaction.done;
    return new NoteNotFound(noteId);
  }
  await Promise.all([transaction.store.delete(noteId), transaction.done]);
  return undefined;
}
