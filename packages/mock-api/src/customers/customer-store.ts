import type { IDBPTransaction, StoreNames } from 'idb';
import { v7 } from 'uuid';
import type {
  Customer,
  CustomerInput,
  CustomerListQuery,
  CustomerSort,
  Page,
} from '@studio-cockpit/schema';
import type { CockpitDatabase, CockpitSchema } from '../db/database.ts';

export type CustomerWriteTransaction = IDBPTransaction<
  CockpitSchema,
  ArrayLike<StoreNames<CockpitSchema>>,
  'readwrite'
>;

type Compare = (left: Customer, right: Customer) => number;

const COLLATION_LOCALE = 'de';

const COMPARE_BY_SORT: Record<CustomerSort, Compare> = {
  NAME: (left, right) => left.name.localeCompare(right.name, COLLATION_LOCALE),
  CREATED_AT: (left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt),
};

export class CustomerNotFound {
  readonly customerId: string;

  constructor(customerId: string) {
    this.customerId = customerId;
  }
}

function compareIds(left: Customer, right: Customer): number {
  if (left.id === right.id) {
    return 0;
  }
  return left.id < right.id ? -1 : 1;
}

function matches(customer: Customer, search: string): boolean {
  if (search === '') {
    return true;
  }
  return [customer.name, customer.email ?? ''].some((text) => text.toLowerCase().includes(search));
}

export function selectCustomerPage(
  customers: Customer[],
  query: CustomerListQuery,
): Page<Customer> {
  const search = query.q?.trim().toLowerCase() ?? '';
  const compare = COMPARE_BY_SORT[query.sort];
  const direction = query.direction === 'DESC' ? -1 : 1;
  const items = customers
    .filter((customer) => matches(customer, search))
    .sort((left, right) => direction * compare(left, right) || compareIds(left, right));
  const start = (query.page - 1) * query.pageSize;
  return {
    items: items.slice(start, start + query.pageSize),
    page: query.page,
    pageSize: query.pageSize,
    totalItems: items.length,
    totalPages: Math.ceil(items.length / query.pageSize),
  };
}

export async function readCustomerPage(
  database: CockpitDatabase,
  query: CustomerListQuery,
): Promise<Page<Customer>> {
  const customers = await database.getAll('customers');
  return selectCustomerPage(customers, query);
}

export async function readCustomer(
  database: CockpitDatabase,
  customerId: string,
): Promise<Customer | CustomerNotFound> {
  const customer = await database.get('customers', customerId);
  return customer ?? new CustomerNotFound(customerId);
}

export async function customerExists(
  transaction: CustomerWriteTransaction,
  customerId: string,
): Promise<boolean> {
  const key = await transaction.objectStore('customers').getKey(customerId);
  return key !== undefined;
}

export async function insertCustomer(
  transaction: CustomerWriteTransaction,
  input: CustomerInput,
  now: Date,
): Promise<Customer> {
  const time = now.toISOString();
  const customer: Customer = {
    ...input,
    id: v7({ msecs: now.getTime() }),
    createdAt: time,
    updatedAt: time,
  };
  await transaction.objectStore('customers').add(customer);
  return customer;
}

export async function createCustomer(
  database: CockpitDatabase,
  input: CustomerInput,
  now: Date,
): Promise<Customer> {
  const stores: StoreNames<CockpitSchema>[] = ['customers'];
  const transaction = database.transaction(stores, 'readwrite');
  const [customer] = await Promise.all([insertCustomer(transaction, input, now), transaction.done]);
  return customer;
}
