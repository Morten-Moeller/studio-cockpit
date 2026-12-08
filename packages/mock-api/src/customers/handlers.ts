import { http, HttpResponse, type PathParams } from 'msw';
import { CustomerListQuery, Id } from '@studio-cockpit/schema';
import { withDatabase } from '../db/database.ts';
import { problemResponse, validationProblem, withProblemDetails } from '../platform/problem.ts';
import { CustomerNotFound, readCustomer, readCustomerPage } from './customer-store.ts';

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

export const handlers = [
  http.get(
    '/api/customers',
    withProblemDetails(async ({ request }: ResolverInfo) => {
      const query = CustomerListQuery.safeParse(readQuery(request.url), { reportInput: true });
      if (!query.success) {
        return validationProblem(query.error);
      }
      const page = await withDatabase((database) => readCustomerPage(database, query.data));
      return HttpResponse.json(page);
    }),
  ),
  http.get(
    '/api/customers/:customerId',
    withProblemDetails(async ({ request, params }: ResolverInfo) => {
      const customerId = Id.safeParse(params.customerId, { reportInput: true });
      const customer = customerId.success
        ? await withDatabase((database) => readCustomer(database, customerId.data))
        : new CustomerNotFound(String(params.customerId));
      if (customer instanceof CustomerNotFound) {
        return problemResponse(404, 'NOT_FOUND', new URL(request.url).pathname);
      }
      return HttpResponse.json(customer);
    }),
  ),
];
