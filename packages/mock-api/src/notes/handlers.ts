import { http, HttpResponse, type PathParams } from 'msw';
import { z } from 'zod';
import { Id, NoteInput, NoteListQuery } from '@studio-cockpit/schema';
import { withDatabase } from '../db/database.ts';
import { problemResponse, validationProblem, withProblemDetails } from '../platform/problem.ts';
import { deleteNote, NoteNotFound, putNote, readNotePage } from './note-store.ts';

const NOTE_PATH = '/api/notes/:noteId';

const NotePath = z.object({ noteId: Id });

interface ResolverInfo {
  request: Request;
  params: PathParams;
}

function readQuery(url: string): Record<string, string | string[]> {
  const query: Record<string, string | string[]> = {};
  for (const [key, value] of new URL(url).searchParams) {
    const previous = query[key];
    query[key] =
      previous === undefined
        ? value
        : [...(Array.isArray(previous) ? previous : [previous]), value];
  }
  return query;
}

async function readBody(request: Request): Promise<unknown> {
  try {
    return (await request.json()) as unknown;
  } catch {
    return undefined;
  }
}

function notFound(request: Request) {
  return problemResponse(404, 'NOT_FOUND', new URL(request.url).pathname);
}

export const handlers = [
  http.get(
    '/api/notes',
    withProblemDetails(async ({ request }: ResolverInfo) => {
      const query = NoteListQuery.safeParse(readQuery(request.url), { reportInput: true });
      if (!query.success) {
        return validationProblem(query.error);
      }
      const page = await withDatabase((database) => readNotePage(database, query.data));
      return HttpResponse.json(page);
    }),
  ),
  http.put(
    NOTE_PATH,
    withProblemDetails(async ({ request, params }: ResolverInfo) => {
      const path = NotePath.safeParse(params, { reportInput: true });
      if (!path.success) {
        return validationProblem(path.error);
      }
      const input = NoteInput.safeParse(await readBody(request), { reportInput: true });
      if (!input.success) {
        return validationProblem(input.error);
      }
      const { noteId } = path.data;
      const result = await withDatabase((database) =>
        putNote(database, noteId, input.data, () => new Date()),
      );
      if (result === 'created') {
        return HttpResponse.json({ id: noteId }, { status: 201 });
      }
      return new HttpResponse(null, { status: 204 });
    }),
  ),
  http.delete(
    NOTE_PATH,
    withProblemDetails(async ({ request, params }: ResolverInfo) => {
      const path = NotePath.safeParse(params, { reportInput: true });
      if (!path.success) {
        return notFound(request);
      }
      const result = await withDatabase((database) => deleteNote(database, path.data.noteId));
      if (result instanceof NoteNotFound) {
        return notFound(request);
      }
      return new HttpResponse(null, { status: 204 });
    }),
  ),
];
