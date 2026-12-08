import { z } from 'zod';
import { ListQuery } from './list.ts';
import { Id, Timestamp } from './scalars.ts';

export const NOTE_TEXT_MAX = 500;

export const NoteInput = z.strictObject({
  text: z.string().trim().min(1).max(NOTE_TEXT_MAX),
});

export type NoteInput = z.infer<typeof NoteInput>;

export const Note = NoteInput.extend({
  id: Id,
  createdAt: Timestamp,
  updatedAt: Timestamp,
});

export type Note = z.infer<typeof Note>;

export const NoteSort = z.enum(['CREATED_AT', 'UPDATED_AT']);

export type NoteSort = z.infer<typeof NoteSort>;

export const NoteListQuery = ListQuery.extend({
  sort: NoteSort.default('CREATED_AT'),
});

export type NoteListQuery = z.infer<typeof NoteListQuery>;
