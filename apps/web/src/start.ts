import { createMiddleware, createStart } from '@tanstack/react-start';

/**
 * Pages render in the browser: the court, the viewer and the overlays run on
 * IndexedDB, localStorage and Realtime, none of which exists on the server.
 * The server sends the document shell (and its head), nothing below it.
 */
const pageHeaders = createMiddleware({ type: 'request' }).server(
  async ({ next }) => {
    const result = await next();
    // `screen-wake-lock` is the spec name; Chrome rejects `wake-lock`.
    // Static files get the same header from public/_headers.
    result.response.headers.set(
      'Permissions-Policy',
      'screen-wake-lock=*, fullscreen=*'
    );
    return result;
  }
);

export const startInstance = createStart(() => ({
  defaultSsr: false,
  requestMiddleware: [pageHeaders],
}));
