import { createFileRoute } from '@tanstack/react-router';
import { TermsScreen } from '@/features/legal/terms-screen';

export const Route = createFileRoute('/_app/terms')({
  staticData: { title: 'Terms' },
  head: () => ({
    meta: [
      { title: 'Terms of Service · Scoreboard' },
      {
        name: 'description',
        content:
          'The terms that govern your use of Scoreboard at usescoreboard.app.',
      },
    ],
  }),
  component: TermsScreen,
});
