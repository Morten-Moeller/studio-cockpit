import type { z } from 'zod';
import { Problem } from '@studio-cockpit/schema';

export class ApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(status: number, errorCode: string) {
    super(`The API answered ${status} with the error code ${errorCode}.`);
    this.name = 'ApiError';
    this.status = status;
    this.errorCode = errorCode;
  }
}

const UNKNOWN_ERROR_CODE = 'UNKNOWN';

async function readErrorCode(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => undefined);
  const problem = Problem.safeParse(body);
  return problem.success ? problem.data.errorCode : UNKNOWN_ERROR_CODE;
}

async function throwOnError(response: Response): Promise<void> {
  if (!response.ok) {
    throw new ApiError(response.status, await readErrorCode(response));
  }
}

export async function getJson<Schema extends z.ZodType>(
  path: string,
  schema: Schema,
  signal?: AbortSignal,
): Promise<z.infer<Schema>> {
  const response = await fetch(path, {
    headers: { Accept: 'application/json' },
    ...(signal === undefined ? {} : { signal }),
  });
  await throwOnError(response);
  return schema.parse(await response.json());
}

export type WriteMethod = 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface SendJsonOptions {
  method: WriteMethod;
  body?: unknown;
  signal?: AbortSignal;
}

export async function sendJson(
  path: string,
  { method, body, signal }: SendJsonOptions,
): Promise<void> {
  const response = await fetch(path, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    ...(signal === undefined ? {} : { signal }),
  });
  await throwOnError(response);
}

export interface SendFormOptions {
  body: FormData;
  signal?: AbortSignal;
}

export async function sendForm(path: string, { body, signal }: SendFormOptions): Promise<void> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    body,
    ...(signal === undefined ? {} : { signal }),
  });
  await throwOnError(response);
}
