import { createFileRoute, redirect } from '@tanstack/react-router';

// Permanent OBS URLs are managed on /profile; a match goes on air from its
// match sheet. Signed-in only, like before: /d/ is not a public prefix.
export const Route = createFileRoute('/_app/d/$id/')({
  beforeLoad: ({ location }) => {
    throw redirect({
      href: `/profile${location.searchStr}`,
      replace: true,
    });
  },
});
