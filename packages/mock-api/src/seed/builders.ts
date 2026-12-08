import { v7 } from 'uuid';
import type { Customer, Note, Order, ShootType } from '@studio-cockpit/schema';

type OrderOf<Type extends ShootType> = Extract<Order, { shootType: Type }>;

type SharedOrderKey =
  | 'id'
  | 'customerId'
  | 'status'
  | 'title'
  | 'shootAt'
  | 'durationMinutes'
  | 'location'
  | 'fee'
  | 'notes'
  | 'createdAt'
  | 'updatedAt';

type ShootTypeFields = {
  [Type in ShootType]: Omit<OrderOf<Type>, SharedOrderKey>;
};

const SHOOT_TYPE_FIELDS: ShootTypeFields = {
  PORTRAIT: { shootType: 'PORTRAIT', personCount: 2 },
  WEDDING: { shootType: 'WEDDING', guestCount: 80 },
  EVENT: { shootType: 'EVENT', eventName: 'Sommerfest', attendeeCount: 150 },
  PRODUCT: { shootType: 'PRODUCT', productCount: 20 },
  REAL_ESTATE: { shootType: 'REAL_ESTATE', roomCount: 4 },
};

function timestamps(): { createdAt: string; updatedAt: string } {
  const now = new Date().toISOString();
  return { createdAt: now, updatedAt: now };
}

export function buildCustomer(overrides: Partial<Customer> = {}): Customer {
  return {
    id: v7(),
    name: 'Erika Beispiel',
    email: 'erika.beispiel@example.com',
    ...timestamps(),
    ...overrides,
  };
}

export function buildOrder<Type extends ShootType = 'PORTRAIT'>(
  overrides: Partial<OrderOf<Type>> & { shootType?: Type } = {},
): OrderOf<Type> {
  const shootType = (overrides.shootType ?? 'PORTRAIT') as Type;
  const shared: Pick<Order, SharedOrderKey> = {
    id: v7(),
    customerId: v7(),
    status: 'REQUESTED',
    title: 'Bewerbungsfotos',
    shootAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    durationMinutes: 60,
    location: 'Studio Altona, Hamburg',
    fee: { amountMinor: 25_000, currency: 'EUR' },
    ...timestamps(),
  };
  const order: unknown = { ...shared, ...SHOOT_TYPE_FIELDS[shootType], ...overrides };
  return order as OrderOf<Type>;
}

export function buildNote(overrides: Partial<Note> = {}): Note {
  return {
    id: v7(),
    text: 'Akkus laden.',
    ...timestamps(),
    ...overrides,
  };
}
