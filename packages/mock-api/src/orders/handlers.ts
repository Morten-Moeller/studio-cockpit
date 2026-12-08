import { http, HttpResponse, type PathParams } from 'msw';
import { Id, OrderListQuery, OrderPatch } from '@studio-cockpit/schema';
import { withDatabase } from '../db/database.ts';
import { problemResponse, validationProblem, withProblemDetails } from '../platform/problem.ts';
import { OrderNotFound, patchOrder, readOrder, readOrderPage } from './order-store.ts';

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
    '/api/orders',
    withProblemDetails(async ({ request }: ResolverInfo) => {
      const query = OrderListQuery.safeParse(readQuery(request.url), { reportInput: true });
      if (!query.success) {
        return validationProblem(query.error);
      }
      const page = await withDatabase((database) => readOrderPage(database, query.data));
      return HttpResponse.json(page);
    }),
  ),
  http.get(
    '/api/orders/:orderId',
    withProblemDetails(async ({ request, params }: ResolverInfo) => {
      const orderId = Id.safeParse(params.orderId, { reportInput: true });
      if (!orderId.success) {
        return notFound(request);
      }
      const order = await withDatabase((database) => readOrder(database, orderId.data));
      if (order instanceof OrderNotFound) {
        return notFound(request);
      }
      return HttpResponse.json(order);
    }),
  ),
  http.patch(
    '/api/orders/:orderId',
    withProblemDetails(async ({ request, params }: ResolverInfo) => {
      const orderId = Id.safeParse(params.orderId, { reportInput: true });
      if (!orderId.success) {
        return notFound(request);
      }
      const patch = OrderPatch.safeParse(await readBody(request), { reportInput: true });
      if (!patch.success) {
        return validationProblem(patch.error);
      }
      const result = await withDatabase((database) =>
        patchOrder(database, orderId.data, patch.data, () => new Date()),
      );
      if (result instanceof OrderNotFound) {
        return notFound(request);
      }
      return new HttpResponse(null, { status: 204 });
    }),
  ),
];
