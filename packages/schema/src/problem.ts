import { z } from 'zod';

export const ErrorCode = z.enum(['NOT_FOUND', 'INTERNAL_ERROR']);

export type ErrorCode = z.infer<typeof ErrorCode>;

export const Problem = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int().min(400).max(599),
  detail: z.string().optional(),
  instance: z.string().optional(),
  errorCode: ErrorCode,
});

export type Problem = z.infer<typeof Problem>;
