import { z } from 'zod';

export const AMOUNT_MINOR_MAX = 100_000_000;

export const Id = z.uuidv7();

export type Id = z.infer<typeof Id>;

export const Timestamp = z.iso.datetime({ offset: true });

export type Timestamp = z.infer<typeof Timestamp>;

export const Currency = z.enum(['EUR']);

export type Currency = z.infer<typeof Currency>;

export const Money = z.strictObject({
  amountMinor: z.number().int().min(0).max(AMOUNT_MINOR_MAX),
  currency: Currency,
});

export type Money = z.infer<typeof Money>;

export const Created = z.object({
  id: Id,
});

export type Created = z.infer<typeof Created>;
