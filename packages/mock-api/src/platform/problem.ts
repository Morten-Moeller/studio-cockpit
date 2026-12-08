import { HttpResponse } from 'msw';
import type { ErrorCode, Problem } from '@studio-cockpit/schema';

const TITLES: Record<ErrorCode, string> = {
  NOT_FOUND: 'Not Found',
  INTERNAL_ERROR: 'Internal Server Error',
  VALIDATION_FAILED: 'Bad Request',
  REVISION_CONFLICT: 'Conflict',
  PHOTO_TOO_LARGE: 'Content Too Large',
  PHOTO_TYPE_NOT_ALLOWED: 'Unsupported Media Type',
  PHOTO_LIMIT_REACHED: 'Conflict',
  SERVICE_UNAVAILABLE: 'Service Unavailable',
};

export function problemResponse(status: number, errorCode: ErrorCode, instance?: string) {
  const body: Problem = {
    type: 'about:blank',
    title: TITLES[errorCode],
    status,
    errorCode,
    ...(instance === undefined ? {} : { instance }),
  };
  return HttpResponse.json(body, {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  });
}
