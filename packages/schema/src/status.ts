import { z } from 'zod';

export const DemoStatus = z.object({
  schemaVersion: z.number().int().positive(),
  createdAt: z.iso.datetime({ offset: true }),
});

export type DemoStatus = z.infer<typeof DemoStatus>;
