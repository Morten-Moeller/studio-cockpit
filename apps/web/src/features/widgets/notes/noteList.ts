import type { Note, Page } from '@studio-cockpit/schema';

export type NotePage = Page<Note>;

export type NoteChange =
  | { kind: 'create'; note: Note }
  | { kind: 'update'; noteId: string; text: string; previousText: string }
  | { kind: 'remove'; note: Note }
  | { kind: 'restore'; note: Note };

function hasNote(page: NotePage, noteId: string): boolean {
  return page.items.some((note) => note.id === noteId);
}

function isBefore(left: Note, right: Note): boolean {
  const difference = Date.parse(right.createdAt) - Date.parse(left.createdAt);
  return difference === 0 ? left.id < right.id : difference < 0;
}

export function prependNote(page: NotePage, note: Note): NotePage {
  if (hasNote(page, note.id)) {
    return page;
  }
  return {
    ...page,
    items: [note, ...page.items].slice(0, page.pageSize),
    totalItems: page.totalItems + 1,
  };
}

export function insertNoteInOrder(page: NotePage, note: Note): NotePage {
  if (hasNote(page, note.id)) {
    return page;
  }
  const index = page.items.findIndex((item) => isBefore(note, item));
  const position = index === -1 ? page.items.length : index;
  return {
    ...page,
    items: [...page.items.slice(0, position), note, ...page.items.slice(position)].slice(
      0,
      page.pageSize,
    ),
    totalItems: page.totalItems + 1,
  };
}

export function replaceNoteText(page: NotePage, noteId: string, text: string): NotePage {
  return {
    ...page,
    items: page.items.map((note) => (note.id === noteId ? { ...note, text } : note)),
  };
}

export function withoutNote(page: NotePage, noteId: string): NotePage {
  if (!hasNote(page, noteId)) {
    return page;
  }
  return {
    ...page,
    items: page.items.filter((note) => note.id !== noteId),
    totalItems: page.totalItems - 1,
  };
}

export function applyChange(page: NotePage, change: NoteChange): NotePage {
  switch (change.kind) {
    case 'create':
    case 'restore':
      return prependNote(page, change.note);
    case 'update':
      return replaceNoteText(page, change.noteId, change.text);
    case 'remove':
      return withoutNote(page, change.note.id);
  }
}

export function revertChange(page: NotePage, change: NoteChange): NotePage {
  switch (change.kind) {
    case 'create':
    case 'restore':
      return withoutNote(page, change.note.id);
    case 'update':
      return replaceNoteText(page, change.noteId, change.previousText);
    case 'remove':
      return insertNoteInOrder(page, change.note);
  }
}

export function changedNoteId(change: NoteChange): string {
  return change.kind === 'update' ? change.noteId : change.note.id;
}
