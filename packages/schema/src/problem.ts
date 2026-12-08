import { z } from 'zod';

export const PARAM_NAME_MAX = 200;

export const ErrorCode = z.enum([
  'NOT_FOUND',
  'INTERNAL_ERROR',
  'VALIDATION_FAILED',
  'REVISION_CONFLICT',
  'PHOTO_TOO_LARGE',
  'PHOTO_TYPE_NOT_ALLOWED',
  'PHOTO_LIMIT_REACHED',
  'SERVICE_UNAVAILABLE',
]);

export type ErrorCode = z.infer<typeof ErrorCode>;

export const InvalidParamCode = z.enum([
  'REQUIRED',
  'TOO_SHORT',
  'TOO_LONG',
  'TOO_SMALL',
  'TOO_LARGE',
  'INVALID_FORMAT',
  'INVALID_VALUE',
]);

export type InvalidParamCode = z.infer<typeof InvalidParamCode>;

export const InvalidParam = z.object({
  name: z.string().min(1).max(PARAM_NAME_MAX),
  code: InvalidParamCode,
});

export type InvalidParam = z.infer<typeof InvalidParam>;

export const Problem = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int().min(400).max(599),
  detail: z.string().optional(),
  instance: z.string().optional(),
  errorCode: ErrorCode,
  invalidParams: z.array(InvalidParam).optional(),
});

export type Problem = z.infer<typeof Problem>;
