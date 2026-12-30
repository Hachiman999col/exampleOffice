import { ApiError } from '../core/api/config';

/** Readable message from an API error, including backend field errors. */
export function describeApiError(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.errors.length === 0) return error.message || fallback;
    const details = error.errors.map((item) => item.message).filter(Boolean);
    return details.length > 0 ? `${error.message} ${details.join(' ')}` : error.message;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export function isApiErrorStatus(error: unknown, status: number): boolean {
  return error instanceof ApiError && error.status === status;
}
