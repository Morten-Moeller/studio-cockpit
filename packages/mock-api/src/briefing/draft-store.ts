import type { z } from 'zod';
import {
  Order,
  type BriefingDraft,
  type BriefingDraftInput,
  type BriefingDraftListQuery,
  type CustomerInput,
  type Page,
} from '@studio-cockpit/schema';
import { customerExists, insertCustomer } from '../customers/customer-store.ts';
import type { CockpitDatabase } from '../db/database.ts';
import { insertOrder } from '../orders/order-store.ts';
import { checkBriefing } from './briefing-candidate.ts';

export class DraftNotFound {
  readonly draftId: string;

  constructor(draftId: string) {
    this.draftId = draftId;
  }
}

export class RevisionConflict {
  readonly draftId: string;

  constructor(draftId: string) {
    this.draftId = draftId;
  }
}

export class BriefingInvalid {
  readonly error: z.ZodError;

  constructor(error: z.ZodError) {
    this.error = error;
  }
}

export class CustomerMissing {
  readonly customerId: string;

  constructor(customerId: string) {
    this.customerId = customerId;
  }
}

export type PutDraftResult = 'created' | 'updated' | RevisionConflict;

export type SubmitDraftResult = string | DraftNotFound | BriefingInvalid | CustomerMissing;

function compareIds(left: BriefingDraft, right: BriefingDraft): number {
  if (left.id === right.id) {
    return 0;
  }
  return left.id < right.id ? -1 : 1;
}

export function selectDraftPage(
  drafts: BriefingDraft[],
  query: BriefingDraftListQuery,
): Page<BriefingDraft> {
  const direction = query.direction === 'DESC' ? -1 : 1;
  const items = [...drafts].sort(
    (left, right) =>
      direction * (Date.parse(left.updatedAt) - Date.parse(right.updatedAt)) ||
      compareIds(left, right),
  );
  const start = (query.page - 1) * query.pageSize;
  return {
    items: items.slice(start, start + query.pageSize),
    page: query.page,
    pageSize: query.pageSize,
    totalItems: items.length,
    totalPages: Math.ceil(items.length / query.pageSize),
  };
}

export async function readDraftPage(
  database: CockpitDatabase,
  query: BriefingDraftListQuery,
): Promise<Page<BriefingDraft>> {
  const drafts = await database.getAll('briefingDrafts');
  return selectDraftPage(drafts, query);
}

export async function readDraft(
  database: CockpitDatabase,
  draftId: string,
): Promise<BriefingDraft | DraftNotFound> {
  const draft = await database.get('briefingDrafts', draftId);
  return draft ?? new DraftNotFound(draftId);
}

export async function putDraft(
  database: CockpitDatabase,
  draftId: string,
  input: BriefingDraftInput,
  now: Date,
): Promise<PutDraftResult> {
  const transaction = database.transaction('briefingDrafts', 'readwrite');
  const stored = await transaction.store.get(draftId);
  const storedRevision = stored?.revision ?? 0;
  if (input.revision !== storedRevision) {
    await transaction.done;
    return new RevisionConflict(draftId);
  }
  const time = now.toISOString();
  const next: BriefingDraft = {
    id: draftId,
    revision: storedRevision + 1,
    currentStep: input.currentStep,
    values: input.values,
    createdAt: stored?.createdAt ?? time,
    updatedAt: time,
  };
  await Promise.all([transaction.store.put(next), transaction.done]);
  return stored === undefined ? 'created' : 'updated';
}

export async function deleteDraft(
  database: CockpitDatabase,
  draftId: string,
): Promise<undefined | DraftNotFound> {
  const transaction = database.transaction('briefingDrafts', 'readwrite');
  const stored = await transaction.store.getKey(draftId);
  if (stored === undefined) {
    await transaction.done;
    return new DraftNotFound(draftId);
  }
  await Promise.all([transaction.store.delete(draftId), transaction.done]);
  return undefined;
}

function abortQuietly(transaction: { abort(): void; done: Promise<void> }): Promise<void> {
  const done = transaction.done.catch(() => undefined);
  try {
    transaction.abort();
  } catch (error) {
    if (!(error instanceof DOMException)) {
      throw error;
    }
  }
  return done;
}

export async function submitDraft(
  database: CockpitDatabase,
  draftId: string,
  now: Date,
  createId: () => string,
): Promise<SubmitDraftResult> {
  const transaction = database.transaction(['briefingDrafts', 'customers', 'orders'], 'readwrite');
  let result: SubmitDraftResult;
  try {
    result = await submitInTransaction(transaction, draftId, now, createId);
  } catch (error) {
    await abortQuietly(transaction);
    throw error;
  }
  if (typeof result !== 'string') {
    await abortQuietly(transaction);
    return result;
  }
  await transaction.done;
  return result;
}

async function submitInTransaction(
  transaction: Parameters<typeof insertOrder>[0],
  draftId: string,
  now: Date,
  createId: () => string,
): Promise<SubmitDraftResult> {
  const drafts = transaction.objectStore('briefingDrafts');
  const draft = await drafts.get(draftId);
  if (draft === undefined) {
    return new DraftNotFound(draftId);
  }
  const briefing = checkBriefing(draft.values);
  if (!briefing.success) {
    return new BriefingInvalid(briefing.error);
  }
  const { customer, ...fields } = briefing.data;
  let customerId: string;
  if (customer.kind === 'EXISTING') {
    if (!(await customerExists(transaction, customer.customerId))) {
      return new CustomerMissing(customer.customerId);
    }
    customerId = customer.customerId;
  } else {
    const input: CustomerInput = {
      name: customer.name,
      ...(customer.email === undefined ? {} : { email: customer.email }),
      ...(customer.phone === undefined ? {} : { phone: customer.phone }),
    };
    customerId = (await insertCustomer(transaction, input, now)).id;
  }
  const time = now.toISOString();
  const order = Order.parse({
    ...fields,
    id: createId(),
    customerId,
    status: 'REQUESTED',
    createdAt: time,
    updatedAt: time,
  });
  await insertOrder(transaction, order);
  await drafts.delete(draftId);
  return order.id;
}
