import { createFileRoute, redirect } from '@tanstack/react-router';

// The court is /m/$id now. Keeps ?wt=: old co-scorer QR codes are still out
// there. A link without a token was an open match's hand-over, which asks
// for the court with ?score=1 now.
export const Route = createFileRoute('/m/$id/control')({
  beforeLoad: ({ params, location }) => {
    const search = location.search as Record<string, unknown>;
    const { searchStr } = location;
    const ask = search.wt ? '' : `${searchStr ? '&' : '?'}score=1`;
    throw redirect({
      href: `/m/${encodeURIComponent(params.id)}${searchStr}${ask}`,
      replace: true,
    });
  },
});
