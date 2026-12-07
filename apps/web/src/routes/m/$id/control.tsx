import { createFileRoute, redirect } from '@tanstack/react-router';

// The court is /m/$id now. Keeps ?wt=: old co-scorer QR codes are still out there.
export const Route = createFileRoute('/m/$id/control')({
  beforeLoad: ({ params, location }) => {
    throw redirect({
      href: `/m/${encodeURIComponent(params.id)}${location.searchStr}`,
      replace: true,
    });
  },
});
