import { openDB, type DBSchema, type IDBPDatabase } from 'idb';

export const DATABASE_NAME = 'studio-cockpit';
export const SCHEMA_VERSION = 1;

export interface MetaRecord {
  createdAt: string;
  updatedAt: string;
}

export interface CockpitSchema extends DBSchema {
  meta: {
    key: string;
    value: MetaRecord;
  };
}

export type CockpitDatabase = IDBPDatabase<CockpitSchema>;

export function openDatabase(): Promise<CockpitDatabase> {
  return openDB<CockpitSchema>(DATABASE_NAME, SCHEMA_VERSION, {
    upgrade(database, oldVersion) {
      if (oldVersion < 1) {
        database.createObjectStore('meta');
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
