import { Created, Problem, type InvalidParam } from '@studio-cockpit/schema';
import { ApiError } from '../../api/http.ts';

export type SubmitResult =
  { kind: 'created'; orderId: string } | { kind: 'invalid'; invalidParams: InvalidParam[] };

const UNKNOWN_ERROR_CODE = 'UNKNOWN';

const BAD_REQUEST = 400;

export function submitPath(draftId: string): string {
  return `/api/briefing-drafts/${encodeURIComponent(draftId)}/submit`;
}

export async function submitDraft(draftId: string): Promise<SubmitResult> {
  const response = await fetch(submitPath(draftId), {
    method: 'POST',
    headers: { Accept: 'application/json' },
  });
  const body: unknown = await response.json().catch(() => undefined);
  if (response.ok) {
    return { kind: 'created', orderId: Created.parse(body).id };
  }
  const problem = Problem.safeParse(body);
  if (
    response.status === BAD_REQUEST &&
    problem.success &&
    problem.data.invalidParams !== undefined
  ) {
    return { kind: 'invalid', invalidParams: problem.data.invalidParams };
  }
  throw new ApiError(
    response.status,
    problem.success ? problem.data.errorCode : UNKNOWN_ERROR_CODE,
  );
}
