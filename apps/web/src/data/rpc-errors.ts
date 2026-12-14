/** Error codes the club and match functions raise with messages written for
 *  people (a used name, a replaced link, not allowed). */
const RAISED_CODES = new Set(['22023', '23505', '42501', '54000', 'P0002']);

/** A function's own refusal, with its message: asking again won't change it. */
export class RaisedError extends Error {}

/** Keep a function's own message; anything else (a dropped connection)
 *  stays as it is, so callers show their own fallback. */
export function readable(error: { code?: string; message: string }) {
  return error.code && RAISED_CODES.has(error.code)
    ? new RaisedError(error.message)
    : error;
}
