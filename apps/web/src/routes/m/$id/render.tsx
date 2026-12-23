import { createFileRoute, redirect } from '@tanstack/react-router';

// A match's video is on its page now (/m/$id, once it's over).
export const Route = createFileRoute('/m/$id/render')({
  beforeLoad: ({ params, location }) => {
    throw redirect({
      href: `/m/${encodeURIComponent(params.id)}${location.searchStr}`,
      replace: true,
    });
  },
});
