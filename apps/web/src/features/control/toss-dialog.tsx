import type { SideId } from '@sb/engine';
import type { PlayerNames, TeamNames } from '@sb/sync';
import { ArrowRight, Coins, Send, Shield } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { otherSide } from './control-derive';
import type { TossResult } from './use-control-actions';

// The courtside toss: who won, serve or receive, and in doubles which partner
// of each pair starts. Ends aren't asked; the Ends button covers them.

type Pick = { winner?: SideId; serverSide?: SideId; serverSlot?: 1 | 2 };

// The Floor look: big secondary tiles, as on the match sheet.
const CHOICE =
  'h-auto w-full justify-between gap-3 rounded-2xl px-5 text-left text-lg font-semibold whitespace-normal';

export function TossDialog({
  isDoubles,
  teamNames,
  players,
  onCommit,
  onSkip,
}: {
  isDoubles: boolean;
  teamNames: TeamNames;
  players: PlayerNames;
  onCommit: (result: TossResult) => void;
  onSkip: () => void;
}) {
  const [pick, setPick] = useState<Pick>({});
  const team = (side: SideId) =>
    teamNames[side === 'A' ? 'a' : 'b'] || `Team ${side}`;
  const pair = (side: SideId) =>
    (side === 'A' ? [players.a1, players.a2] : [players.b1, players.b2]).map(
      (name, i) => name || `Player ${i + 1}`
    );
  const step = !pick.winner
    ? 0
    : !pick.serverSide
      ? 1
      : pick.serverSlot === undefined
        ? 2
        : 3;

  const choose = (choice: 'serve' | 'receive') => {
    const serverSide =
      choice === 'serve' ? pick.winner! : otherSide(pick.winner!);
    if (isDoubles) setPick({ ...pick, serverSide });
    else onCommit({ serverSide });
  };
  const back = () =>
    setPick(
      step === 1
        ? {}
        : step === 2
          ? { winner: pick.winner }
          : { ...pick, serverSlot: undefined }
    );

  const screens: {
    eyebrow?: string;
    title: string;
    hint: string;
    body: ReactNode;
  }[] = [
    {
      title: 'Who won the toss?',
      hint: 'Flip a coin courtside, then tap the winner.',
      body: (['A', 'B'] as const).map((side) => (
        <Button
          key={side}
          variant="secondary"
          className={cn(CHOICE, 'h-20')}
          onClick={() => setPick({ winner: side })}
        >
          <span className="flex min-w-0 items-center gap-3">
            <span
              className={cn(
                'h-10 w-1.5 rounded-full',
                side === 'A' ? 'bg-team-a-fill' : 'bg-team-b-fill'
              )}
            />
            <span className="truncate">{team(side)}</span>
          </span>
          <ArrowRight />
        </Button>
      )),
    },
    {
      eyebrow: `${pick.winner ? team(pick.winner) : ''} won`,
      title: 'What did they choose?',
      hint: 'Serve, or receive first?',
      body: (
        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="secondary"
            className={cn(CHOICE, 'h-28 flex-col justify-center')}
            onClick={() => choose('serve')}
          >
            <Send className="size-7" />
            Serve
          </Button>
          <Button
            variant="secondary"
            className={cn(CHOICE, 'h-28 flex-col justify-center')}
            onClick={() => choose('receive')}
          >
            <Shield className="size-7" />
            Receive
          </Button>
        </div>
      ),
    },
    ...(
      [
        [
          'serverSide',
          'serves',
          'Who serves first?',
          'Tap the player who delivers the first serve.',
        ],
        [
          'receiver',
          'receives',
          'Who receives first?',
          'Tap the player diagonally across from the server.',
        ],
      ] as const
    ).map(([role, verb, title, hint]) => {
      const side = pick.serverSide
        ? role === 'serverSide'
          ? pick.serverSide
          : otherSide(pick.serverSide)
        : 'A';
      return {
        eyebrow: `${team(side)} ${verb}`,
        title,
        hint,
        body: pair(side).map((name, i) => {
          const slot = (i + 1) as 1 | 2;
          return (
            <Button
              key={slot}
              variant="secondary"
              className={cn(CHOICE, 'h-16')}
              onClick={() =>
                role === 'serverSide'
                  ? setPick({ ...pick, serverSlot: slot })
                  : onCommit({
                      serverSide: pick.serverSide!,
                      serverSlot: pick.serverSlot,
                      receiverSlot: slot,
                    })
              }
            >
              <span className="truncate">{name}</span>
            </Button>
          );
        }),
      };
    }),
  ];
  const screen = screens[step]!;

  return (
    <Dialog open onOpenChange={(open: boolean) => !open && onSkip()}>
      <DialogContent
        showCloseButton={false}
        className="gap-5 rounded-3xl p-6 sm:max-w-md"
      >
        <DialogHeader className="gap-1.5 text-left">
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            <Coins className="size-4" />
            Toss, step {step + 1} of {isDoubles ? 4 : 2}
            {screen.eyebrow && (
              <span className="truncate font-medium text-foreground">
                · {screen.eyebrow}
              </span>
            )}
          </span>
          <DialogTitle className="text-2xl font-bold">
            {screen.title}
          </DialogTitle>
          <DialogDescription className="text-[15px]">
            {screen.hint}
          </DialogDescription>
        </DialogHeader>
        <div
          key={step}
          className="flex animate-in flex-col gap-3 duration-200 fade-in slide-in-from-right-2"
        >
          {screen.body}
        </div>
        <DialogFooter className="flex-row justify-between sm:justify-between">
          {step > 0 ? (
            <Button variant="ghost" className="h-11 rounded-xl" onClick={back}>
              Back
            </Button>
          ) : (
            <span />
          )}
          <Button variant="ghost" className="h-11 rounded-xl" onClick={onSkip}>
            Skip toss
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
