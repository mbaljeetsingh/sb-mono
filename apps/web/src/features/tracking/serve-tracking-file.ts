// The phone app's page has another address (lib/native.ts), so any may ask.
// What counts is the sign-in sent along, and no page can send one that isn't
// its own.
const ANY_PAGE = { 'Access-Control-Allow-Origin': '*' };

/** The browser's question before it sends a sign-in to another address. */
export const allowSignIn = () =>
  new Response(null, {
    status: 204,
    headers: {
      ...ANY_PAGE,
      'Access-Control-Allow-Headers': 'authorization',
      'Access-Control-Max-Age': '86400',
    },
  });

type Source = {
  /** The part of an R2 bucket used here. */
  bucket: { get: (key: string) => Promise<{ body: ReadableStream } | null> };
  key: string;
  /** Null for a sign-in that isn't genuine, or has run out. */
  roleOf: (token: string) => Promise<string | null>;
};

/** A file out of the private bucket, for an admin. Runs on the server. */
export async function serveTrackingFile(
  request: Request,
  { bucket, key, roleOf }: Source
): Promise<Response> {
  const refuse = (status: number) =>
    new Response(null, { status, headers: ANY_PAGE });
  const [, token] =
    /^Bearer (.+)$/.exec(request.headers.get('Authorization') ?? '') ?? [];
  const role = token ? await roleOf(token) : null;
  if (role === null) return refuse(401);
  if (role !== 'admin') return refuse(403);
  const file = await bucket.get(key);
  if (!file) return refuse(404);
  return new Response(file.body, {
    headers: {
      ...ANY_PAGE,
      'Content-Type': 'application/octet-stream',
      // The device keeps its own copy.
      'Cache-Control': 'private, no-store',
    },
  });
}
