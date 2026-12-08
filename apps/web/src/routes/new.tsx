import { createFileRoute, redirect } from '@tanstack/react-router';

// Setup moved to /. Keeps the query (?rematch=).
export const Route = createFileRoute('/new')({
  beforeLoad: ({ location }) => {
    throw redirect({
      href: `/${location.searchStr}${location.hash ? `#${location.hash}` : ''}`,
      replace: true,
    });
  },
});
