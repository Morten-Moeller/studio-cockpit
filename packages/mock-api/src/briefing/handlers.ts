import { http, HttpResponse, type PathParams } from 'msw';
import { v7 } from 'uuid';
import { z } from 'zod';
import { BriefingDraftInput, BriefingDraftListQuery, Id } from '@studio-cockpit/schema';
import { withDatabase } from '../db/database.ts';
import { problemResponse, validationProblem, withProblemDetails } from '../platform/problem.ts';
import {
  BriefingInvalid,
  CustomerMissing,
  deleteDraft,
  DraftNotFound,
  putDraft,
  readDraft,
  readDraftPage,
  RevisionConflict,
  submitDraft,
} from './draft-store.ts';

const DRAFT_PATH = '/api/briefing-drafts/:draftId';

const DraftPath = z.object({ draftId: Id });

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

function customerMissingProblem(customerId: string) {
  return validationProblem(
    new z.ZodError([
      {
        code: 'custom',
        path: ['customer', 'customerId'],
        message: 'The customer does not exist.',
        input: customerId,
      },
    ]),
  );
}

export const handlers = [
  http.get(
    '/api/briefing-drafts',
    withProblemDetails(async ({ request }: ResolverInfo) => {
      const query = BriefingDraftListQuery.safeParse(readQuery(request.url), {
        reportInput: true,
      });
      if (!query.success) {
        return validationProblem(query.error);
      }
      const page = await withDatabase((database) => readDraftPage(database, query.data));
      return HttpResponse.json(page);
    }),
  ),
  http.get(
    DRAFT_PATH,
    withProblemDetails(async ({ request, params }: ResolverInfo) => {
      const path = DraftPath.safeParse(params, { reportInput: true });
      if (!path.success) {
        return notFound(request);
      }
      const draft = await withDatabase((database) => readDraft(database, path.data.draftId));
      if (draft instanceof DraftNotFound) {
        return notFound(request);
      }
      return HttpResponse.json(draft);
    }),
  ),
  http.put(
    DRAFT_PATH,
    withProblemDetails(async ({ request, params }: ResolverInfo) => {
      const path = DraftPath.safeParse(params, { reportInput: true });
      if (!path.success) {
        return validationProblem(path.error);
      }
      const input = BriefingDraftInput.safeParse(await readBody(request), { reportInput: true });
      if (!input.success) {
        return validationProblem(input.error);
      }
      const { draftId } = path.data;
      const result = await withDatabase((database) =>
        putDraft(database, draftId, input.data, new Date()),
      );
      if (result instanceof RevisionConflict) {
        return problemResponse(409, 'REVISION_CONFLICT', new URL(request.url).pathname);
      }
      if (result === 'created') {
        return HttpResponse.json({ id: draftId }, { status: 201 });
      }
      return new HttpResponse(null, { status: 204 });
    }),
  ),
  http.delete(
    DRAFT_PATH,
    withProblemDetails(async ({ request, params }: ResolverInfo) => {
      const path = DraftPath.safeParse(params, { reportInput: true });
      if (!path.success) {
        return notFound(request);
      }
      const result = await withDatabase((database) => deleteDraft(database, path.data.draftId));
      if (result instanceof DraftNotFound) {
        return notFound(request);
      }
      return new HttpResponse(null, { status: 204 });
    }),
  ),
  http.post(
    `${DRAFT_PATH}/submit`,
    withProblemDetails(async ({ request, params }: ResolverInfo) => {
      const path = DraftPath.safeParse(params, { reportInput: true });
      if (!path.success) {
        return notFound(request);
      }
      const result = await withDatabase((database) =>
        submitDraft(database, path.data.draftId, new Date(), () => v7()),
      );
      if (result instanceof DraftNotFound) {
        return notFound(request);
      }
      if (result instanceof BriefingInvalid) {
        return validationProblem(result.error);
      }
      if (result instanceof CustomerMissing) {
        return customerMissingProblem(result.customerId);
      }
      return HttpResponse.json({ id: result }, { status: 201 });
    }),
  ),
];
