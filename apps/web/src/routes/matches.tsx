import { createFileRoute, redirect } from '@tanstack/react-router';

// Past matches are a sheet on setup (/new) now.
export const Route = createFileRoute('/matches')({
  beforeLoad: ({ location }) => {
    throw redirect({
      to: '/new',
      search: { ...(location.search as object), history: 1 },
      replace: true,
    });
  },
});
