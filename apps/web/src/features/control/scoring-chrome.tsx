import type { SideId } from '@sb/engine';
import { Link } from '@tanstack/react-router';
import { House, Share2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { GamePointPill } from '@/features/court/game-point-pill';
import { cn } from '@/lib/utils';
import type { CourtColorPick } from '@/features/match/court-color-row';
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
  };
};

/** To setup (/), where the next match starts. Desktop has the logo. */
export function HomeButton() {
  return (
    <Button
      variant="ghost"
      size="icon-lg"
      className="size-11 shrink-0 rounded-full"
      aria-label="Home"
      render={<Link to="/" />}
    >
      <House />
    </Button>
  );
}

/** Opens the match sheet: share, QR, OBS, TV, look and settings. */
export function MatchButton({
  onClick,
  className,
  label = 'Match',
}: {
  onClick: () => void;
  className?: string;
  label?: string;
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
      <Share2 className="size-5" />
      {label}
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
      <span className="truncate text-base font-bold">{title}</span>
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
      <span className="text-team-a-text">{a}</span>
      <span className="px-[0.3em] text-foreground">v</span>
      <span className="text-team-b-text">{b}</span>
    </Tag>
  );
}
