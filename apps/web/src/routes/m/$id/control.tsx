import { createFileRoute, redirect } from '@tanstack/react-router';

// The court is /m/$id now. Keeps `?wt=` (the scorer key) when a link
// carries one.
export const Route = createFileRoute('/m/$id/control')({
  beforeLoad: ({ params, location }) => {
    throw redirect({
      href: `/m/${encodeURIComponent(params.id)}${location.searchStr}`,
      replace: true,
    });
  },
});
