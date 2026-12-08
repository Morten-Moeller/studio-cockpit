import { HttpResponse } from 'msw';
import type { z } from 'zod';
import type { ErrorCode, InvalidParam, InvalidParamCode, Problem } from '@studio-cockpit/schema';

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

export const ROOT_PARAM_NAME = '$';

const SIZED_ORIGINS = new Set(['string', 'array', 'set', 'file']);

function problemJson(body: Problem) {
  return HttpResponse.json(body, {
    status: body.status,
    headers: { 'Content-Type': 'application/problem+json' },
  });
}

export type ProblemResponse = ReturnType<typeof problemJson>;

export function problemResponse(
  status: number,
  errorCode: ErrorCode,
  instance?: string,
): ProblemResponse {
  return problemJson({
    type: 'about:blank',
    title: TITLES[errorCode],
    status,
    errorCode,
    ...(instance === undefined ? {} : { instance }),
  });
}

function paramName(path: readonly PropertyKey[]): string {
  return path.length === 0 ? ROOT_PARAM_NAME : path.map(String).join('.');
}

function paramCode(issue: z.core.$ZodIssue): InvalidParamCode {
  if ('input' in issue && issue.input === undefined) {
    return 'REQUIRED';
  }
  switch (issue.code) {
    case 'too_small':
      return SIZED_ORIGINS.has(issue.origin) ? 'TOO_SHORT' : 'TOO_SMALL';
    case 'too_big':
      return SIZED_ORIGINS.has(issue.origin) ? 'TOO_LONG' : 'TOO_LARGE';
    case 'invalid_format':
      return 'INVALID_FORMAT';
    default:
      return 'INVALID_VALUE';
  }
}

function toInvalidParams(issue: z.core.$ZodIssue): InvalidParam[] {
  if (issue.code === 'unrecognized_keys') {
    return issue.keys.map((key) => ({
      name: paramName([...issue.path, key]),
      code: 'INVALID_VALUE',
    }));
  }
  return [{ name: paramName(issue.path), code: paramCode(issue) }];
}

export function validationProblem(error: z.ZodError): ProblemResponse {
  return problemJson({
    type: 'about:blank',
    title: TITLES.VALIDATION_FAILED,
    status: 400,
    errorCode: 'VALIDATION_FAILED',
    invalidParams: error.issues.flatMap(toInvalidParams),
  });
}

export function withProblemDetails<Info, Result>(
  resolver: (info: Info) => Result | Promise<Result>,
): (info: Info) => Promise<Result | ProblemResponse> {
  return async (info) => {
    try {
      return await resolver(info);
    } catch {
      return problemResponse(500, 'INTERNAL_ERROR');
    }
  };
}
