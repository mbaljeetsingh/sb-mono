import { createFileRoute } from '@tanstack/react-router';
import { PrivacyScreen } from '@/features/legal/privacy-screen';

export const Route = createFileRoute('/_app/privacy')({
  staticData: { title: 'Privacy' },
  head: () => ({
    meta: [
      { title: 'Privacy Policy · Scoreboard' },
      {
        name: 'description',
        content:
          "How Scoreboard handles your data — what we collect, what we don't, and the third parties we rely on.",
      },
    ],
  }),
  component: PrivacyScreen,
});
