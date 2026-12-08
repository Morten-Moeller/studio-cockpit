import { describe, expect, it } from 'vitest';
import type { Note } from '@studio-cockpit/schema';
import { buildNote } from '@studio-cockpit/mock-api/node';
import {
  applyChange,
  insertNoteInOrder,
  prependNote,
  revertChange,
  type NoteChange,
  type NotePage,
} from './noteList.ts';

const newest = buildNote({
  id: '019b0000-0000-7000-8000-000000000003',
  text: 'Dritte',
  createdAt: '2026-12-08T10:00:00.000Z',
});
const middle = buildNote({
  id: '019b0000-0000-7000-8000-000000000002',
  text: 'Zweite',
  createdAt: '2026-12-07T10:00:00.000Z',
});
const oldest = buildNote({
  id: '019b0000-0000-7000-8000-000000000001',
  text: 'Erste',
  createdAt: '2026-12-06T10:00:00.000Z',
});
const added = buildNote({
  id: '019b0000-0000-7000-8000-000000000004',
  text: 'Neu',
  createdAt: '2026-12-08T11:00:00.000Z',
});

function pageOf(items: Note[], pageSize = 100, totalItems = items.length): NotePage {
  return { items, page: 1, pageSize, totalItems, totalPages: totalItems === 0 ? 0 : 1 };
}

const start = pageOf([newest, middle, oldest]);

function texts(page: NotePage): string[] {
  return page.items.map((note) => note.text);
}

describe('noteList', () => {
  it.each<{ name: string; change: NoteChange; applied: string[]; total: number }>([
    {
      name: 'create',
      change: { kind: 'create', note: added },
      applied: ['Neu', 'Dritte', 'Zweite', 'Erste'],
      total: 4,
    },
    {
      name: 'restore',
      change: { kind: 'restore', note: added },
      applied: ['Neu', 'Dritte', 'Zweite', 'Erste'],
      total: 4,
    },
    {
      name: 'update',
      change: { kind: 'update', noteId: middle.id, text: 'Geändert', previousText: 'Zweite' },
      applied: ['Dritte', 'Geändert', 'Erste'],
      total: 3,
    },
    {
      name: 'remove',
      change: { kind: 'remove', note: middle },
      applied: ['Dritte', 'Erste'],
      total: 2,
    },
  ])('applies and reverts each change: $name', ({ change, applied, total }) => {
    const changed = applyChange(start, change);

    expect(texts(changed)).toEqual(applied);
    expect(changed.totalItems).toBe(total);
    expect(revertChange(changed, change)).toEqual(start);
  });

  it.each<{ name: string; note: Note; expected: string[] }>([
    { name: 'first', note: newest, expected: ['Dritte', 'Zweite', 'Erste'] },
    { name: 'middle', note: middle, expected: ['Dritte', 'Zweite', 'Erste'] },
    { name: 'last', note: oldest, expected: ['Dritte', 'Zweite', 'Erste'] },
    {
      name: 'tie broken by id',
      note: buildNote({
        id: '019b0000-0000-7000-8000-000000000000',
        text: 'Gleich',
        createdAt: middle.createdAt,
      }),
      expected: ['Dritte', 'Gleich', 'Zweite', 'Erste'],
    },
  ])('inserts a note at its place: $name', ({ note, expected }) => {
    const without = pageOf(start.items.filter((item) => item.id !== note.id));

    expect(texts(insertNoteInOrder(without, note))).toEqual(expected);
  });

  it('keeps the page size when a note is prepended to a full page', () => {
    const full = pageOf([newest, middle, oldest], 3, 4);

    const changed = prependNote(full, added);

    expect(texts(changed)).toEqual(['Neu', 'Dritte', 'Zweite']);
    expect(changed.totalItems).toBe(5);
  });

  it('keeps an earlier change of another note when a later change is reverted', () => {
    const update: NoteChange = {
      kind: 'update',
      noteId: oldest.id,
      text: 'Gespeichert',
      previousText: 'Erste',
    };
    const removal: NoteChange = { kind: 'remove', note: middle };

    const changed = applyChange(applyChange(start, update), removal);

    expect(texts(revertChange(changed, removal))).toEqual(['Dritte', 'Zweite', 'Gespeichert']);
  });
});
