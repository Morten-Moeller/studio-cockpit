import { http, HttpResponse, type PathParams } from 'msw';
import { z } from 'zod';
import { Breakpoint, DashboardLayoutInput } from '@studio-cockpit/schema';
import { withDatabase } from '../db/database.ts';
import { problemResponse, validationProblem, withProblemDetails } from '../platform/problem.ts';
import { findOverlap } from './grid.ts';
import { initialLayout } from './initial-layouts.ts';

const LAYOUT_PATH = '/api/dashboard-layouts/:breakpoint';

interface LayoutRequest {
  params: PathParams;
  request: Request;
}

const LayoutPath = z.object({ breakpoint: Breakpoint });

const LayoutBody = DashboardLayoutInput.superRefine((input, context) => {
  const index = findOverlap(input.widgets);
  if (index >= 0) {
    context.addIssue({
      code: 'custom',
      path: ['widgets', index],
      message: 'The widget covers an earlier widget.',
    });
  }
});

async function readBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

export const handlers = [
  http.get(
    LAYOUT_PATH,
    withProblemDetails(async ({ params, request }: LayoutRequest) => {
      const path = LayoutPath.safeParse(params);
      if (!path.success) {
        return problemResponse(404, 'NOT_FOUND', new URL(request.url).pathname);
      }
      const { breakpoint } = path.data;
      const stored = await withDatabase((database) => database.get('dashboardLayouts', breakpoint));
      return HttpResponse.json(stored ?? initialLayout(breakpoint, new Date()));
    }),
  ),
  http.put(
    LAYOUT_PATH,
    withProblemDetails(async ({ params, request }: LayoutRequest) => {
      const path = LayoutPath.safeParse(params, { reportInput: true });
      if (!path.success) {
        return validationProblem(path.error);
      }
      const body = LayoutBody.safeParse(await readBody(request), { reportInput: true });
      if (!body.success) {
        return validationProblem(body.error);
      }
      const { breakpoint } = path.data;
      const { widgets } = body.data;
      await withDatabase(async (database) => {
        const transaction = database.transaction('dashboardLayouts', 'readwrite');
        const stored = await transaction.store.get(breakpoint);
        const now = new Date().toISOString();
        await transaction.store.put({
          breakpoint,
          widgets,
          createdAt: stored?.createdAt ?? now,
          updatedAt: now,
        });
        await transaction.done;
      });
      return new HttpResponse(null, { status: 204 });
    }),
  ),
];
