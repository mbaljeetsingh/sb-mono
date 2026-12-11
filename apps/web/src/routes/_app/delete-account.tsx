import { createFileRoute } from '@tanstack/react-router';
import { DeleteAccountScreen } from '@/features/legal/delete-account-screen';

export const Route = createFileRoute('/_app/delete-account')({
  staticData: { title: 'Delete account' },
  head: () => ({
    meta: [
      { title: 'Delete your account · Scoreboard' },
      {
        name: 'description',
        content:
          'How to permanently delete your Scoreboard account and what happens to your data.',
      },
      // Not a marketing page: reachable for Play, kept out of search results.
      { name: 'robots', content: 'noindex, follow' },
    ],
  }),
  component: DeleteAccountScreen,
});
