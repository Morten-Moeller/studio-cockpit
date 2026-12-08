import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { v4 as uuidv4, v7 as uuidv7 } from 'uuid';
import { beforeEach, describe, expect, it } from 'vitest';
import type { z } from 'zod';
import {
  Briefing,
  BriefingDraft,
  BriefingDraftListQuery,
  Customer,
  CustomerListQuery,
  DashboardLayout,
  DashboardLayoutInput,
  ListQuery,
  Note,
  NoteListQuery,
  Order,
  OrderListItem,
  OrderListQuery,
  PHOTOS_PER_ORDER_MAX,
  PHOTO_MAX_BYTES,
  PHOTO_MEDIA_TYPES,
  Page,
  Photo,
  PhotoUpload,
  Problem,
  WIDGETS_PER_LAYOUT_MAX,
} from '@studio-cockpit/schema';
import { withDatabase } from './database.ts';

type Value = Record<string, unknown>;

const NOW = '2026-12-08T09:30:00.000Z';

function customer(): Customer {
  return {
    id: uuidv7(),
    name: `Kundin ${uuidv7()}`,
    email: 'kundin@example.com',
    phone: '+49 30 1234567',
    createdAt: NOW,
    updatedAt: NOW,
  };
}

function order(): Order {
  return {
    id: uuidv7(),
    customerId: uuidv7(),
    status: 'CONFIRMED',
    shootType: 'WEDDING',
    guestCount: 80,
    title: 'Hochzeit im Park',
    shootAt: '2027-05-14T11:00:00+02:00',
    durationMinutes: 480,
    location: 'Berlin',
    fee: { amountMinor: 250000, currency: 'EUR' },
    createdAt: NOW,
    updatedAt: NOW,
  };
}

function orderListItem(): OrderListItem {
  return {
    id: uuidv7(),
    customerId: uuidv7(),
    customerName: 'Kundin',
    status: 'REQUESTED',
    shootType: 'PORTRAIT',
    title: 'Porträt',
    shootAt: '2027-02-01T09:00:00+01:00',
    durationMinutes: 60,
    location: 'Köln',
    fee: { amountMinor: 30000, currency: 'EUR' },
    createdAt: NOW,
    updatedAt: NOW,
  };
}

function briefingDraft(): BriefingDraft {
  return {
    id: uuidv7(),
    revision: 1,
    currentStep: 2,
    values: { shootType: 'PRODUCT', title: 'Katalog' },
    createdAt: NOW,
    updatedAt: NOW,
  };
}

function dashboardLayout(): DashboardLayout {
  return {
    breakpoint: 'TABLET',
    widgets: [{ id: uuidv7(), type: 'NOTES', column: 0, row: 0, width: 4, height: 2 }],
    createdAt: NOW,
    updatedAt: NOW,
  };
}

function note(): Note {
  return { id: uuidv7(), text: 'Akku laden', createdAt: NOW, updatedAt: NOW };
}

function photo(): Photo {
  return {
    id: uuidv7(),
    orderId: uuidv7(),
    fileName: 'referenz.jpg',
    mediaType: 'image/jpeg',
    sizeBytes: 1024,
    width: 1600,
    height: 1200,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

function briefing(fields: Value): Value {
  return {
    customer: { kind: 'EXISTING', customerId: uuidv7() },
    title: 'Shooting',
    shootAt: '2027-03-01T10:00:00+01:00',
    durationMinutes: 120,
    location: 'Hamburg',
    fee: { amountMinor: 45000, currency: 'EUR' },
    ...fields,
  };
}

function withValues(record: object, values: Value): Value {
  return JSON.parse(JSON.stringify({ ...record, ...values })) as Value;
}

const WIDGET = { type: 'NOTES', column: 0, row: 0, width: 4, height: 2 };

interface RecordCase {
  name: string;
  schema: z.ZodType;
  build: () => object;
  invalid: [string, Value][];
}

const LONG_TEXT = 'x'.repeat(5000);
const NO_UUIDV7 = uuidv4();
const NO_OFFSET = '2026-12-08T09:30:00';

const RECORD_CASES: RecordCase[] = [
  {
    name: 'Customer',
    schema: Customer,
    build: customer,
    invalid: [
      ['missing field', { name: undefined }],
      ['id that is no UUIDv7', { id: NO_UUIDV7 }],
      ['time without offset', { createdAt: NO_OFFSET }],
      ['text too long', { name: LONG_TEXT }],
    ],
  },
  {
    name: 'Order',
    schema: Order,
    build: order,
    invalid: [
      ['missing field', { title: undefined }],
      ['id that is no UUIDv7', { customerId: NO_UUIDV7 }],
      ['time without offset', { shootAt: NO_OFFSET }],
      ['unknown enum value', { status: 'ARCHIVED' }],
      ['text too long', { location: LONG_TEXT }],
      ['amountMinor with a fraction', { fee: { amountMinor: 2500.5, currency: 'EUR' } }],
    ],
  },
  {
    name: 'BriefingDraft',
    schema: BriefingDraft,
    build: briefingDraft,
    invalid: [
      ['missing field', { revision: undefined }],
      ['id that is no UUIDv7', { id: NO_UUIDV7 }],
      ['time without offset', { updatedAt: NO_OFFSET }],
      ['unknown enum value', { values: { shootType: 'FASHION' } }],
      ['text too long', { values: { title: LONG_TEXT } }],
      ['amountMinor with a fraction', { values: { fee: { amountMinor: 10.25 } } }],
    ],
  },
  {
    name: 'DashboardLayout',
    schema: DashboardLayout,
    build: dashboardLayout,
    invalid: [
      ['missing field', { widgets: undefined }],
      ['id that is no UUIDv7', { widgets: [{ ...WIDGET, id: NO_UUIDV7 }] }],
      ['time without offset', { createdAt: NO_OFFSET }],
      ['unknown enum value', { breakpoint: 'WATCH' }],
      ['unknown widget type', { widgets: [{ ...WIDGET, id: uuidv7(), type: 'WEATHER' }] }],
    ],
  },
  {
    name: 'Note',
    schema: Note,
    build: note,
    invalid: [
      ['missing field', { text: undefined }],
      ['id that is no UUIDv7', { id: NO_UUIDV7 }],
      ['time without offset', { createdAt: NO_OFFSET }],
      ['text too long', { text: LONG_TEXT }],
    ],
  },
  {
    name: 'Photo',
    schema: Photo,
    build: photo,
    invalid: [
      ['missing field', { orderId: undefined }],
      ['id that is no UUIDv7', { orderId: NO_UUIDV7 }],
      ['time without offset', { createdAt: NO_OFFSET }],
      ['media type that is not allowed', { mediaType: 'image/gif' }],
      ['text too long', { fileName: LONG_TEXT }],
    ],
  },
];

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

describe('record schemas', () => {
  it.each(RECORD_CASES)('accepts a valid record of $name', ({ schema, build }) => {
    const record = build();

    expect(schema.safeParse(record).success).toBe(true);
  });

  const invalidCases = RECORD_CASES.flatMap(({ name, schema, build, invalid }) =>
    invalid.map(([reason, values]) => ({ name, schema, build, reason, values })),
  );

  it.each(invalidCases)(
    'rejects an invalid record of $name: $reason',
    ({ schema, build, values }) => {
      const record = withValues(build(), values);

      expect(schema.safeParse(record).success).toBe(false);
    },
  );

  it('rejects more widgets than allowed in a layout', () => {
    const widgets = Array.from({ length: WIDGETS_PER_LAYOUT_MAX + 1 }, () => ({
      id: uuidv7(),
      type: 'NOTES',
      column: 0,
      row: 0,
      width: 1,
      height: 1,
    }));

    expect(DashboardLayoutInput.safeParse({ widgets }).success).toBe(false);
  });

  it.each([
    ['past the last column', { column: 8, width: 5 }],
    ['past the last row', { row: 98, height: 3 }],
  ])('rejects a widget that ends %s', (_reason, values) => {
    const widget = { ...WIDGET, id: uuidv7(), ...values };

    expect(DashboardLayoutInput.safeParse({ widgets: [widget] }).success).toBe(false);
    expect(
      DashboardLayoutInput.safeParse({
        widgets: [{ ...WIDGET, id: uuidv7(), column: 8, width: 4 }],
      }).success,
    ).toBe(true);
  });

  it('rejects two widgets with the same id in a layout', () => {
    const id = uuidv7();
    const widgets = [
      { ...WIDGET, id },
      { ...WIDGET, id, row: 2 },
    ];

    expect(DashboardLayoutInput.safeParse({ widgets }).success).toBe(false);
  });
});

describe('briefing', () => {
  const SHOOT_FIELDS: [string, Value][] = [
    ['PORTRAIT', { personCount: 2 }],
    ['WEDDING', { guestCount: 120 }],
    ['EVENT', { eventName: 'Sommerfest', attendeeCount: 300 }],
    ['PRODUCT', { productCount: 40 }],
    ['REAL_ESTATE', { roomCount: 5 }],
  ];

  it.each(SHOOT_FIELDS)('requires the fields of the shoot type %s', (shootType, fields) => {
    const complete = briefing({ shootType, ...fields });

    expect(Briefing.safeParse(complete).success).toBe(true);
    for (const key of Object.keys(fields)) {
      expect(Briefing.safeParse(withValues(complete, { [key]: undefined })).success).toBe(false);
    }
  });

  it.each([
    ['WEDDING', { guestCount: 80, productCount: 3 }],
    ['PRODUCT', { productCount: 3, guestCount: 80 }],
    ['PORTRAIT', { personCount: 1, roomCount: 4 }],
  ])('rejects fields of another shoot type for %s', (shootType, fields) => {
    expect(Briefing.safeParse(briefing({ shootType, ...fields })).success).toBe(false);
  });

  it('accepts an existing or a new customer', () => {
    const existing = briefing({
      shootType: 'PRODUCT',
      productCount: 3,
      customer: { kind: 'EXISTING', customerId: uuidv7() },
    });
    const created = withValues(existing, {
      customer: { kind: 'NEW', name: 'Atelier Nord', email: 'info@example.com' },
    });
    const mixed = withValues(existing, { customer: { kind: 'NEW', customerId: uuidv7() } });

    expect(Briefing.safeParse(existing).success).toBe(true);
    expect(Briefing.safeParse(created).success).toBe(true);
    expect(Briefing.safeParse(mixed).success).toBe(false);
  });

  it('accepts incomplete draft values', () => {
    const draft = {
      ...briefingDraft(),
      values: { customer: { kind: 'NEW', name: 'At' }, guestCount: 0 },
    };

    expect(BriefingDraft.safeParse(draft).success).toBe(true);
    expect(BriefingDraft.safeParse({ ...draft, values: {} }).success).toBe(true);
  });
});

describe('photo upload', () => {
  function upload(file: File): Value {
    return { file, width: '1600', height: '1200' };
  }

  it('accepts a photo of every allowed media type', () => {
    for (const mediaType of PHOTO_MEDIA_TYPES) {
      const file = new File([new Uint8Array(16)], 'referenz', { type: mediaType });

      expect(PhotoUpload.safeParse(upload(file)).success).toBe(true);
    }
  });

  it('rejects a photo with a media type that is not allowed', () => {
    const file = new File([new Uint8Array(16)], 'referenz.gif', { type: 'image/gif' });

    expect(PhotoUpload.safeParse(upload(file)).success).toBe(false);
  });

  it('rejects a photo larger than PHOTO_MAX_BYTES', () => {
    const fitting = new File([new Uint8Array(PHOTO_MAX_BYTES)], 'a.jpg', { type: 'image/jpeg' });
    const tooLarge = new File([new Uint8Array(PHOTO_MAX_BYTES + 1)], 'b.jpg', {
      type: 'image/jpeg',
    });

    expect(PHOTO_MAX_BYTES).toBe(5 * 1024 * 1024);
    expect(PHOTOS_PER_ORDER_MAX).toBe(20);
    expect(PhotoUpload.safeParse(upload(fitting)).success).toBe(true);
    expect(PhotoUpload.safeParse(upload(tooLarge)).success).toBe(false);
  });
});

describe('lists', () => {
  const LIST_QUERIES = [
    ['customers', CustomerListQuery, 'NAME'],
    ['orders', OrderListQuery, 'SHOOT_AT'],
    ['briefing drafts', BriefingDraftListQuery, 'UPDATED_AT'],
    ['notes', NoteListQuery, 'CREATED_AT'],
  ] as const;

  it.each(LIST_QUERIES)('applies the list defaults for %s', (_name, query, sort) => {
    expect(Object.keys(query.shape)).toEqual(expect.arrayContaining(Object.keys(ListQuery.shape)));
    expect(query.parse({})).toEqual({ page: 1, pageSize: 25, direction: 'ASC', sort });
  });

  it.each(LIST_QUERIES)('rejects a page size above 100 for %s', (_name, query) => {
    expect(query.safeParse({ pageSize: '100' }).success).toBe(true);
    expect(query.safeParse({ pageSize: '101' }).success).toBe(false);
    expect(query.safeParse({ page: '0' }).success).toBe(false);
    expect(query.safeParse({ direction: 'UP' }).success).toBe(false);
    expect(query.safeParse({ sort: 'UNKNOWN' }).success).toBe(false);
  });

  it('accepts numbers as text from the URL', () => {
    const params = Object.fromEntries(
      new URLSearchParams('page=3&pageSize=50&direction=DESC&sort=FEE&status=DELIVERED'),
    );

    expect(OrderListQuery.parse(params)).toEqual({
      page: 3,
      pageSize: 50,
      direction: 'DESC',
      sort: 'FEE',
      status: 'DELIVERED',
    });
  });

  it.each([
    ['customers', Page(Customer), customer],
    ['orders', Page(OrderListItem), orderListItem],
    ['briefing drafts', Page(BriefingDraft), briefingDraft],
    ['notes', Page(Note), note],
  ] as const)('builds every list response as a page for %s', (_name, page, build) => {
    const body = { items: [build(), build()], page: 1, pageSize: 25, totalItems: 2, totalPages: 1 };

    expect(page.parse(body)).toEqual(body);
    expect(page.safeParse({ ...body, totalItems: undefined }).success).toBe(false);
  });
});

describe('problem details', () => {
  it('accepts problem details with invalid params', () => {
    const problem = {
      type: 'about:blank',
      title: 'Bad Request',
      status: 400,
      errorCode: 'VALIDATION_FAILED',
      invalidParams: [{ name: 'guestCount', code: 'REQUIRED' }],
    };

    expect(Problem.parse(problem)).toEqual(problem);
    expect(Problem.safeParse({ ...problem, invalidParams: [{ name: 'x' }] }).success).toBe(false);
  });

  it.each([
    'NOT_FOUND',
    'INTERNAL_ERROR',
    'VALIDATION_FAILED',
    'REVISION_CONFLICT',
    'PHOTO_TOO_LARGE',
    'PHOTO_TYPE_NOT_ALLOWED',
    'PHOTO_LIMIT_REACHED',
    'SERVICE_UNAVAILABLE',
  ])('accepts the error code %s', (errorCode) => {
    expect(
      Problem.safeParse({ type: 'about:blank', title: 'Error', status: 400, errorCode }).success,
    ).toBe(true);
  });
});

describe('stores', () => {
  const STORE_CASES = [
    { store: 'customers', schema: Customer, build: customer, index: 'name' },
    { store: 'orders', schema: Order, build: order, index: 'customerId' },
    { store: 'briefingDrafts', schema: BriefingDraft, build: briefingDraft, index: 'updatedAt' },
    { store: 'dashboardLayouts', schema: DashboardLayout, build: dashboardLayout, index: null },
    { store: 'notes', schema: Note, build: note, index: 'createdAt' },
    { store: 'photos', schema: Photo, build: photo, index: 'orderId' },
  ] as const;

  it.each(STORE_CASES)(
    'writes and reads a record of $store by key and index',
    async ({ store, schema, build, index }) => {
      const record = build() as Value;
      const key = (store === 'dashboardLayouts' ? record.breakpoint : record.id) as string;

      const read = await withDatabase(async (database) => {
        await database.put(store, record as never);
        const byKey = await database.get(store, key);
        const byIndex =
          index === null
            ? []
            : await database.getAllFromIndex(
                store as 'customers',
                index as 'name',
                record[index] as string,
              );
        return { byKey, byIndex };
      });

      expect(read.byKey).toEqual(record);
      expect(schema.safeParse(read.byKey).success).toBe(true);
      if (index !== null) {
        expect(read.byIndex).toEqual([record]);
      }
    },
  );

  it('stores photo content as an ArrayBuffer', async () => {
    const photoId = uuidv7();
    const bytes = new Uint8Array([255, 216, 255, 224, 1, 2, 3]).buffer;

    const stored = await withDatabase(async (database) => {
      await database.put('photoContents', { photoId, bytes });
      return database.get('photoContents', photoId);
    });

    expect(Object.prototype.toString.call(stored?.bytes)).toBe('[object ArrayBuffer]');
    expect([...new Uint8Array(stored?.bytes ?? new ArrayBuffer(0))]).toEqual([
      255, 216, 255, 224, 1, 2, 3,
    ]);
  });
});
