import { queryOptions } from '@tanstack/react-query';
import {
  BriefingDraft,
  Customer,
  Page,
  type BriefingDraftInput,
  type BriefingDraftListQuery,
  type CustomerListQuery,
} from '@studio-cockpit/schema';
import { ApiError, getJson, sendJson } from '../../api/http.ts';

const DraftPage = Page(BriefingDraft);

const CustomerPage = Page(Customer);

export const DRAFTS_KEY = ['briefing-drafts'] as const;

export const DRAFT_LIST_QUERY: BriefingDraftListQuery = {
  page: 1,
  pageSize: 100,
  sort: 'UPDATED_AT',
  direction: 'DESC',
};

export const CUSTOMER_SEARCH_PAGE_SIZE = 20;

function toSearch(query: Record<string, string | number | undefined>): string {
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) {
      searchParams.set(key, String(value));
    }
  }
  return searchParams.toString();
}

function draftPath(draftId: string): string {
  return `/api/briefing-drafts/${encodeURIComponent(draftId)}`;
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.errorCode === 'NOT_FOUND';
}

export function isRevisionConflict(error: unknown): boolean {
  return error instanceof ApiError && error.errorCode === 'REVISION_CONFLICT';
}

async function orNullWhenNotFound<Value>(request: Promise<Value>): Promise<Value | null> {
  try {
    return await request;
  } catch (error) {
    if (isNotFound(error)) {
      return null;
    }
    throw error;
  }
}

export function draftListQuery(query: BriefingDraftListQuery) {
  return queryOptions({
    queryKey: [...DRAFTS_KEY, 'list', query],
    queryFn: ({ signal }) => getJson(`/api/briefing-drafts?${toSearch(query)}`, DraftPage, signal),
  });
}

export function draftQuery(draftId: string) {
  return queryOptions({
    queryKey: [...DRAFTS_KEY, 'detail', draftId],
    queryFn: ({ signal }) => orNullWhenNotFound(getJson(draftPath(draftId), BriefingDraft, signal)),
  });
}

export function customerSearchQuery(search: string) {
  const query: CustomerListQuery = {
    page: 1,
    pageSize: CUSTOMER_SEARCH_PAGE_SIZE,
    sort: 'NAME',
    direction: 'ASC',
    ...(search === '' ? {} : { q: search }),
  };
  return queryOptions({
    queryKey: ['customers', 'list', query],
    queryFn: ({ signal }) => getJson(`/api/customers?${toSearch(query)}`, CustomerPage, signal),
  });
}

export function customerQuery(customerId: string) {
  return queryOptions({
    queryKey: ['customers', 'detail', customerId],
    queryFn: ({ signal }) =>
      orNullWhenNotFound(
        getJson(`/api/customers/${encodeURIComponent(customerId)}`, Customer, signal),
      ),
  });
}

export function putDraft(draftId: string, input: BriefingDraftInput): Promise<void> {
  return sendJson(draftPath(draftId), { method: 'PUT', body: input });
}

export function removeDraft(draftId: string): Promise<void> {
  return sendJson(draftPath(draftId), { method: 'DELETE' });
}
