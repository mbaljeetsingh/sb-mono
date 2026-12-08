import { createFileRoute, redirect } from '@tanstack/react-router';

// Past matches are a sheet on / now.
export const Route = createFileRoute('/matches')({
  beforeLoad: ({ location }) => {
    throw redirect({
      to: '/',
      search: { ...(location.search as object), history: 1 },
      replace: true,
    });
  },
});
