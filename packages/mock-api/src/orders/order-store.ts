import {
  Order,
  type OrderListItem,
  type OrderListQuery,
  type OrderPatch,
  type Page,
} from '@studio-cockpit/schema';
import type { IDBPTransaction, StoreNames } from 'idb';
import type { CockpitDatabase, CockpitSchema } from '../db/database.ts';
import { selectOrderPage } from './order-page.ts';

export class OrderNotFound {
  readonly orderId: string;

  constructor(orderId: string) {
    this.orderId = orderId;
  }
}

export type OrderWriteTransaction = IDBPTransaction<
  CockpitSchema,
  ArrayLike<StoreNames<CockpitSchema>>,
  'readwrite'
>;

export async function insertOrder(transaction: OrderWriteTransaction, order: Order): Promise<void> {
  await transaction.objectStore('orders').add(order);
}

export async function readOrderPage(
  database: CockpitDatabase,
  query: OrderListQuery,
): Promise<Page<OrderListItem>> {
  const transaction = database.transaction(['orders', 'customers'], 'readonly');
  const [orders, customers] = await Promise.all([
    transaction.objectStore('orders').getAll(),
    transaction.objectStore('customers').getAll(),
  ]);
  await transaction.done;
  return selectOrderPage(orders, customers, query);
}

export async function readOrder(
  database: CockpitDatabase,
  orderId: string,
): Promise<Order | OrderNotFound> {
  const order = await database.get('orders', orderId);
  return order ?? new OrderNotFound(orderId);
}

export async function patchOrder(
  database: CockpitDatabase,
  orderId: string,
  patch: OrderPatch,
  now: () => Date,
): Promise<undefined | OrderNotFound> {
  const transaction = database.transaction('orders', 'readwrite');
  const stored = await transaction.store.get(orderId);
  if (stored === undefined) {
    await transaction.done;
    return new OrderNotFound(orderId);
  }
  if (Object.keys(patch).length === 0) {
    await transaction.done;
    return undefined;
  }
  const next = Order.parse({ ...stored, ...patch, updatedAt: now().toISOString() });
  await Promise.all([transaction.store.put(next), transaction.done]);
  return undefined;
}
