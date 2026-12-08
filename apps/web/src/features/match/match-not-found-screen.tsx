import {
  FullPage,
  HistoryButton,
  StartMatchButton,
  StatusScreen,
} from '@/components/status-screen';

const REASONS = {
  expired: {
    title: 'Match expired',
    body: "Anonymous matches are kept for 30 days. This one's been archived.",
  },
  deleted: {
    title: 'Match deleted',
    body: "The owner deleted this match. There's no recovering it.",
  },
  bad: {
    title: 'Match not found',
    body: 'No match has this link. Match links are case-sensitive, so check it was copied in full.',
  },
} as const;

export type MatchNotFoundReason = keyof typeof REASONS;

/**
 * 404 for match URLs, with the reason when the app knows it. Layoutless routes
 * (the match page, the overlay) get the full page with a header; screens already in
 * the app shell pass `inShell`.
 */
export function MatchNotFoundScreen({
  reason = 'bad',
  inShell = false,
}: {
  reason?: MatchNotFoundReason;
  inShell?: boolean;
}) {
  const { title, body } = REASONS[reason];
  const content = (
    <StatusScreen
      code="404"
      title={title}
      actions={
        <>
          <StartMatchButton />
          <HistoryButton />
        </>
      }
    >
      {body}
    </StatusScreen>
  );
  return inShell ? content : <FullPage>{content}</FullPage>;
}
