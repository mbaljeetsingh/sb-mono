import { createFileRoute, redirect } from '@tanstack/react-router';

// A finished match shows its result on /m/$id.
export const Route = createFileRoute('/m/$id/saved')({
  beforeLoad: ({ params, location }) => {
    throw redirect({
      href: `/m/${encodeURIComponent(params.id)}${location.searchStr}`,
      replace: true,
    });
  },
});
