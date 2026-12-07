/** A message fit to show a user, for anything a `catch` can receive. */
export function errorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.'
): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error) return error;
  return fallback;
}

/** Thrown by route guards; the root error screen renders it as a 403. */
export class AccessDeniedError extends Error {
  readonly status = 403;

  constructor(message = 'You do not have permission to access this page.') {
    super(message);
    this.name = 'AccessDeniedError';
  }
}
