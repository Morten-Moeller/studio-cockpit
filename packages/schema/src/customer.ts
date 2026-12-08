import { z } from 'zod';
import { ListQuery, SearchText } from './list.ts';
import { Id, Timestamp } from './scalars.ts';

export const CUSTOMER_NAME_MAX = 120;
export const EMAIL_MAX = 254;
export const PHONE_MAX = 40;

export const CustomerName = z.string().trim().min(1).max(CUSTOMER_NAME_MAX);

export const Email = z.email().max(EMAIL_MAX);

export const Phone = z.string().trim().min(1).max(PHONE_MAX);

export const CustomerInput = z.strictObject({
  name: CustomerName,
  email: Email.optional(),
  phone: Phone.optional(),
});

export type CustomerInput = z.infer<typeof CustomerInput>;

export const Customer = CustomerInput.extend({
  id: Id,
  createdAt: Timestamp,
  updatedAt: Timestamp,
});

export type Customer = z.infer<typeof Customer>;

export const CustomerSort = z.enum(['NAME', 'CREATED_AT']);

export type CustomerSort = z.infer<typeof CustomerSort>;

export const CustomerListQuery = ListQuery.extend({
  q: SearchText.optional(),
  sort: CustomerSort.default('NAME'),
});

export type CustomerListQuery = z.infer<typeof CustomerListQuery>;
