import type { SideId } from '@sb/engine';
import { Link } from '@tanstack/react-router';
import { House, Settings2, Share2, Users } from 'lucide-react';
import { useMatchClub } from '@/features/match/use-match-club';
import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { GamePointPill } from '@/features/court/game-point-pill';
import { cn } from '@/lib/utils';
import type { CourtColorPick } from '@/features/match/court-color-row';
import { ShareDialog } from '@/features/match/share-dialog';
import type { ScoringParts } from './use-scoring-parts';

// Pieces every scoring layout shares: the parts it draws, the nodes the
// screen builds once (overlay, banners, the guard), and the handlers.

export type ScoringView = {
  matchId: string;
  /** Which way the court runs (an iPad held upright runs it top to bottom). */
  orientation: 'portrait' | 'landscape';
  parts: ScoringParts;
  /** This device's mat colour, picked in the match panel. */
  courtColor: CourtColorPick;
  slots: {
    overlay: ReactNode;
    banner: ReactNode;
    badges: ReactNode;
    context: ReactNode;
    /** The game-end bar while a finished game or match awaits the scorer. */
    guard: ReactNode;
  };
  on: {
    undo: () => void;
    correct: () => void;
    changeEnds: () => void;
    /** The match sheet (share, QR, OBS, TV, look, settings). */
    openMatch: () => void;
    /** Timeouts, cards and early ends; absent when this device can't score. */
    events?: () => void;
    /** Change ends at any time, from the panel; absent when this device
     *  can't score or the sport has no ends. */
    anytimeEnds?: () => void;
    /** This screen to the venue view (viewer or TV board). */
    watch: () => void;
  };
};

/** To setup (/), where the next match starts; a club match goes to its
 *  club instead. Desktop has the logo. */
export function HomeButton({ matchId }: { matchId: string }) {
  const clubId = useMatchClub(matchId);
  if (clubId) {
    return (
      <Button
        variant="ghost"
        size="icon-lg"
        className="size-11 shrink-0 rounded-full"
        aria-label="Club"
        render={<Link to="/c/$id" params={{ id: clubId }} />}
      >
        <Users />
      </Button>
    );
  }
  return (
    <Button
      variant="ghost"
      size="icon-lg"
      className="size-11 shrink-0 rounded-full"
      aria-label="Home"
      render={<Link to="/new" />}
    >
      <House />
    </Button>
  );
}

/** The watch link's Share, in the tablet and desktop headers; phones
 *  reach it through the match sheet. */
export function ShareButton({
  matchId,
  heading,
}: {
  matchId: string;
  heading: { a: string; b: string };
}) {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="secondary"
        className="h-11 gap-2 rounded-full px-4"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Share2 />
        Share
      </Button>
      <ShareDialog
        matchId={matchId}
        title={`${heading.a} v ${heading.b}`}
        open={isOpen}
        onOpenChange={setOpen}
      />
    </>
  );
}

/** Opens the match sheet: share, QR, OBS, look and settings. Beside its
 *  own Share button (tablets) it drops the share icon. */
export function MatchButton({
  onClick,
  className,
  label = 'Match',
  hasShare = true,
  labelClassName,
}: {
  onClick: () => void;
  className?: string;
  label?: string;
  hasShare?: boolean;
  /** E.g. sr-only where the bar is short of room. */
  labelClassName?: string;
}) {
  return (
    <Button
      variant="secondary"
      className={cn(
        'h-14 gap-2 rounded-2xl px-4 text-[15px] font-semibold',
        className
      )}
      aria-haspopup="dialog"
      onClick={onClick}
    >
      {hasShare ? (
        <Share2 className="size-5" />
      ) : (
        <Settings2 className="size-5" />
      )}
      <span className={labelClassName}>{label}</span>
    </Button>
  );
}

/** "Game 2", with deuce / interval / set-choice badges under it. */
export function StripTitle({
  title,
  badges,
  className,
}: {
  title: string;
  badges: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn('flex min-w-0 flex-col items-center gap-0.5', className)}
    >
      <span className="max-w-full truncate text-base font-bold">{title}</span>
      {badges}
    </span>
  );
}

export function PointPill({
  pill,
  className,
}: {
  pill: { side: SideId; text: string } | null;
  className?: string;
}) {
  if (!pill) return null;
  return (
    <GamePointPill side={pill.side} className={className}>
      <span className="truncate">{pill.text}</span>
    </GamePointPill>
  );
}

/** "Arjun / Ravi v Dev / Sam", each in its team's colour. */
export function TeamsHeading({
  a,
  b,
  as: Tag = 'h1',
  className,
}: {
  a: string;
  b: string;
  as?: 'h1' | 'h2' | 'span';
  className?: string;
}) {
  return (
    <Tag className={cn('truncate font-bold tracking-tight', className)}>
      <span className="text-team-a-text">{a}</span>{' '}
      <span className="px-[0.09em] text-foreground">v</span>{' '}
      <span className="text-team-b-text">{b}</span>
    </Tag>
  );
}
