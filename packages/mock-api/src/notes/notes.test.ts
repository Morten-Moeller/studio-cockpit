import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { v4, v7 } from 'uuid';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Created,
  NOTE_TEXT_MAX,
  Note,
  Page,
  Problem,
  type InvalidParam,
} from '@studio-cockpit/schema';
import { createServer } from '../node.ts';
import { buildNote } from '../seed/builders.ts';
import { applyTestState } from '../seed/demo-state.ts';
import { createExampleData } from '../seed/example-data.ts';

const NOW = new Date('2026-06-15T10:00:00.000Z');

const example = createExampleData({ now: NOW });

const NotePage = Page(Note);

const server = createServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});

beforeEach(async () => {
  globalThis.indexedDB = new IDBFactory();
  await applyTestState('example-data', { now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

function byTime(field: 'createdAt' | 'updatedAt', notes: Note[]): string[] {
  return [...notes]
    .sort(
      (left, right) =>
        Date.parse(left[field]) - Date.parse(right[field]) || (left.id < right.id ? -1 : 1),
    )
    .map((note) => note.id);
}

async function listNotes(search = '') {
  const response = await fetch(`/api/notes${search}`);
  expect(response.status).toBe(200);
  return NotePage.parse(await response.json());
}

async function readNote(id: string): Promise<Note | undefined> {
  const page = await listNotes('?pageSize=100');
  return page.items.find((note) => note.id === id);
}

async function readProblem(response: Response): Promise<Problem> {
  expect(response.headers.get('Content-Type')).toBe('application/problem+json');
  return Problem.parse(await response.json());
}

function putNote(id: string, body: string) {
  return fetch(`/api/notes/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body,
  });
}

function removeNote(id: string) {
  return fetch(`/api/notes/${id}`, { method: 'DELETE' });
}

function freezeTime(iso: string): void {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(iso));
}

describe('GET /api/notes', () => {
  it('lists the notes of the example data with the defaults', async () => {
    const page = await listNotes();

    expect(page.page).toBe(1);
    expect(page.pageSize).toBe(25);
    expect(page.totalItems).toBe(5);
    expect(page.totalPages).toBe(1);
    expect(page.items.map((note) => note.id)).toEqual(byTime('createdAt', example.notes));
    expect(page.items).toEqual(expect.arrayContaining(example.notes));
  });

  it.each([
    { search: '?sort=CREATED_AT', field: 'createdAt' as const, reversed: false },
    { search: '?direction=DESC', field: 'createdAt' as const, reversed: true },
    { search: '?sort=UPDATED_AT', field: 'updatedAt' as const, reversed: false },
    { search: '?sort=UPDATED_AT&direction=DESC', field: 'updatedAt' as const, reversed: true },
  ])('sorts by creation and update time in both directions: $search', async (row) => {
    const expected = byTime(row.field, example.notes);

    const page = await listNotes(row.search);

    expect(page.items.map((note) => note.id)).toEqual(
      row.reversed ? [...expected].reverse() : expected,
    );
  });

  it('breaks ties by id', async () => {
    freezeTime('2026-06-15T11:00:00.000Z');
    const ids = [v7(), v7(), v7()].sort();
    for (const id of [...ids].reverse()) {
      expect((await putNote(id, JSON.stringify({ text: 'Gleichstand' }))).status).toBe(201);
    }

    const ascending = await listNotes();
    const descending = await listNotes('?direction=DESC');

    expect(ascending.items.slice(-3).map((note) => note.id)).toEqual(ids);
    expect(descending.items.slice(0, 3).map((note) => note.id)).toEqual(ids);
  });

  it('returns the requested page', async () => {
    const expected = byTime('createdAt', example.notes);

    const page = await listNotes('?page=2&pageSize=2');

    expect(page.items.map((note) => note.id)).toEqual(expected.slice(2, 4));
    expect(page.page).toBe(2);
    expect(page.pageSize).toBe(2);
    expect(page.totalItems).toBe(5);
    expect(page.totalPages).toBe(3);
  });

  it('returns no items behind the last page', async () => {
    const page = await listNotes('?page=2');

    expect(page.items).toEqual([]);
    expect(page.totalItems).toBe(5);
    expect(page.totalPages).toBe(1);
  });

  it.each<{ search: string; invalidParam: InvalidParam }>([
    { search: 'page=0', invalidParam: { name: 'page', code: 'TOO_SMALL' } },
    { search: 'pageSize=101', invalidParam: { name: 'pageSize', code: 'TOO_LARGE' } },
    { search: 'sort=TEXT', invalidParam: { name: 'sort', code: 'INVALID_VALUE' } },
    { search: 'direction=UP', invalidParam: { name: 'direction', code: 'INVALID_VALUE' } },
  ])(
    'rejects invalid list queries with validation problems: $search',
    async ({ search, invalidParam }) => {
      const response = await fetch(`/api/notes?${search}`);

      expect(response.status).toBe(400);
      const problem = await readProblem(response);
      expect(problem.errorCode).toBe('VALIDATION_FAILED');
      expect(problem.invalidParams).toEqual([invalidParam]);
    },
  );
});

describe('PUT /api/notes/{noteId}', () => {
  it('creates a note with the id of the path', async () => {
    const id = v7();
    const start = Date.now();

    const response = await putNote(id, JSON.stringify({ text: '  Akkus laden  ' }));

    expect(response.status).toBe(201);
    expect(Created.parse(await response.json())).toEqual({ id });
    const note = await readNote(id);
    expect(note?.text).toBe('Akkus laden');
    expect(note?.createdAt).toBe(note?.updatedAt);
    expect(Date.parse(note?.createdAt ?? '')).toBeGreaterThanOrEqual(start);
  });

  it('changes the text of an existing note', async () => {
    const id = v7();
    freezeTime('2026-06-15T11:00:00.000Z');
    await putNote(id, JSON.stringify({ text: 'Akkus laden' }));
    const before = await readNote(id);
    vi.setSystemTime(new Date('2026-06-15T11:05:00.000Z'));

    const response = await putNote(id, JSON.stringify({ text: 'Akkus und Blitz laden' }));

    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');
    const after = await readNote(id);
    expect(after?.text).toBe('Akkus und Blitz laden');
    expect(after?.createdAt).toBe(before?.createdAt);
    expect(Date.parse(after?.updatedAt ?? '')).toBeGreaterThan(Date.parse(before?.updatedAt ?? ''));
  });

  it('keeps a note unchanged for the same text', async () => {
    const id = v7();
    freezeTime('2026-06-15T11:00:00.000Z');
    await putNote(id, JSON.stringify({ text: 'Akkus laden' }));
    const before = await readNote(id);
    vi.setSystemTime(new Date('2026-06-15T11:05:00.000Z'));

    const response = await putNote(id, JSON.stringify({ text: ' Akkus laden ' }));

    expect(response.status).toBe(204);
    expect(await readNote(id)).toEqual(before);
  });

  it.each<{ case: string; id: () => string; body: string; invalidParam: InvalidParam }>([
    {
      case: 'body that is not json',
      id: v7,
      body: 'text=Akkus',
      invalidParam: { name: '$', code: 'REQUIRED' },
    },
    { case: 'empty object', id: v7, body: '{}', invalidParam: { name: 'text', code: 'REQUIRED' } },
    {
      case: 'only spaces',
      id: v7,
      body: JSON.stringify({ text: '   ' }),
      invalidParam: { name: 'text', code: 'TOO_SHORT' },
    },
    {
      case: 'text too long',
      id: v7,
      body: JSON.stringify({ text: 'x'.repeat(NOTE_TEXT_MAX + 1) }),
      invalidParam: { name: 'text', code: 'TOO_LONG' },
    },
    {
      case: 'unknown field',
      id: v7,
      body: JSON.stringify({ text: 'Akkus laden', pinned: true }),
      invalidParam: { name: 'pinned', code: 'INVALID_VALUE' },
    },
    {
      case: 'malformed id',
      id: () => 'abc',
      body: JSON.stringify({ text: 'Akkus laden' }),
      invalidParam: { name: 'noteId', code: 'INVALID_FORMAT' },
    },
    {
      case: 'uuidv4 id',
      id: v4,
      body: JSON.stringify({ text: 'Akkus laden' }),
      invalidParam: { name: 'noteId', code: 'INVALID_FORMAT' },
    },
  ])('rejects invalid notes with validation problems: $case', async (row) => {
    const response = await putNote(row.id(), row.body);

    expect(response.status).toBe(400);
    const problem = await readProblem(response);
    expect(problem.errorCode).toBe('VALIDATION_FAILED');
    expect(problem.invalidParams).toEqual([row.invalidParam]);
  });

  it('leaves the store unchanged after a rejected write', async () => {
    const existing = byTime('createdAt', example.notes)[0] ?? '';
    const before = await listNotes('?pageSize=100');

    await putNote(existing, JSON.stringify({ text: '' }));
    await putNote(v7(), JSON.stringify({ text: 'x'.repeat(NOTE_TEXT_MAX + 1) }));
    await putNote(existing, 'kein json');

    expect(await listNotes('?pageSize=100')).toEqual(before);
  });

  it('accepts a text of the maximum length', async () => {
    const id = v7();
    const text = buildNote({ text: 'x'.repeat(NOTE_TEXT_MAX) }).text;

    const response = await putNote(id, JSON.stringify({ text }));

    expect(response.status).toBe(201);
    expect((await readNote(id))?.text).toBe(text);
  });
});

describe('DELETE /api/notes/{noteId}', () => {
  it('removes a note', async () => {
    const [removed, ...others] = example.notes;
    if (removed === undefined) {
      throw new Error('The example data has no note.');
    }

    const response = await removeNote(removed.id);

    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');
    const page = await listNotes();
    expect(page.items.map((note) => note.id)).not.toContain(removed.id);
    expect(page.items).toEqual(expect.arrayContaining(others));
    expect(page.totalItems).toBe(others.length);
  });

  it.each([
    { case: 'removed id', id: () => example.notes[0]?.id ?? '', removeFirst: true },
    { case: 'unknown id', id: () => v7(), removeFirst: false },
    { case: 'malformed id', id: () => 'abc', removeFirst: false },
  ])('answers not found for a removed, unknown or malformed note id: $case', async (row) => {
    const id = row.id();
    if (row.removeFirst) {
      expect((await removeNote(id)).status).toBe(204);
    }

    const response = await removeNote(id);

    expect(response.status).toBe(404);
    expect((await readProblem(response)).errorCode).toBe('NOT_FOUND');
  });
});
