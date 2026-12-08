import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  Breakpoint,
  BriefingDraft,
  Customer,
  DashboardLayout,
  Note,
  Order,
  OrderStatus,
  Photo,
} from '@studio-cockpit/schema';

export const DATABASE_NAME = 'studio-cockpit';
export const SCHEMA_VERSION = 2;

export interface MetaRecord {
  createdAt: string;
  updatedAt: string;
  value?: unknown;
}

export interface PhotoContent {
  photoId: string;
  bytes: ArrayBuffer;
}

export interface CockpitSchema extends DBSchema {
  meta: {
    key: string;
    value: MetaRecord;
  };
  customers: {
    key: string;
    value: Customer;
    indexes: { name: string };
  };
  orders: {
    key: string;
    value: Order;
    indexes: { status: OrderStatus; shootAt: string; customerId: string };
  };
  briefingDrafts: {
    key: string;
    value: BriefingDraft;
    indexes: { updatedAt: string };
  };
  dashboardLayouts: {
    key: Breakpoint;
    value: DashboardLayout;
  };
  notes: {
    key: string;
    value: Note;
    indexes: { createdAt: string };
  };
  photos: {
    key: string;
    value: Photo;
    indexes: { orderId: string };
  };
  photoContents: {
    key: string;
    value: PhotoContent;
  };
}

export type CockpitDatabase = IDBPDatabase<CockpitSchema>;

export function openDatabase(): Promise<CockpitDatabase> {
  return openDB<CockpitSchema>(DATABASE_NAME, SCHEMA_VERSION, {
    upgrade(database, oldVersion) {
      if (oldVersion < 1) {
        database.createObjectStore('meta');
      }
      if (oldVersion < 2) {
        const customers = database.createObjectStore('customers', { keyPath: 'id' });
        customers.createIndex('name', 'name');
        const orders = database.createObjectStore('orders', { keyPath: 'id' });
        orders.createIndex('status', 'status');
        orders.createIndex('shootAt', 'shootAt');
        orders.createIndex('customerId', 'customerId');
        const briefingDrafts = database.createObjectStore('briefingDrafts', { keyPath: 'id' });
        briefingDrafts.createIndex('updatedAt', 'updatedAt');
        database.createObjectStore('dashboardLayouts', { keyPath: 'breakpoint' });
        const notes = database.createObjectStore('notes', { keyPath: 'id' });
        notes.createIndex('createdAt', 'createdAt');
        const photos = database.createObjectStore('photos', { keyPath: 'id' });
        photos.createIndex('orderId', 'orderId');
        database.createObjectStore('photoContents', { keyPath: 'photoId' });
      }
    },
  });
}

export async function withDatabase<Result>(
  operation: (database: CockpitDatabase) => Promise<Result>,
): Promise<Result> {
  const database = await openDatabase();
  try {
    return await operation(database);
  } finally {
    database.close();
  }
}
