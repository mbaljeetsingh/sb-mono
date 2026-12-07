import { useMatchRow, useMatchState } from '@sb/sync/react';
import { Link } from '@tanstack/react-router';
import { Check, Clipboard, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { useClipboard } from '@/hooks/use-clipboard';
import { matchUrls } from '@/lib/match-urls';
import { publicOrigin } from '@/lib/native';
import { sportIdFromPreset, SPORTS } from '@/lib/sports';
import { cn } from '@/lib/utils';

/** A finished match's result card and share link. Reads Supabase, so it renders on any device. */
export function SavedScreen({ matchId }: { matchId: string }) {
  const { names, format } = useMatchRow(matchId);
  const { state } = useMatchState(matchId);
  const { copy } = useClipboard();
  const result = state.matchOver ? state.games : null;
  const won = {
    a: result?.filter((g) => g.a > g.b).length ?? 0,
    b: result?.filter((g) => g.b > g.a).length ?? 0,
  };
  const isAWinner = won.a > won.b;
  const { teamNames } = names;
  const sport = SPORTS.find((s) => s.id === sportIdFromPreset(format.preset));

  const share = async () => {
    const ok = await copy(matchUrls(publicOrigin(), matchId).scoreboard);
    if (ok) toast.success('Share link copied');
    else toast.error("Couldn't copy the share link");
  };

  return (
    <div className="flex min-h-svh flex-col bg-background font-sans text-foreground">
      <header className="flex items-center justify-between px-4 pt-16 pb-2">
        <span className="size-8" />
        <span className="font-semibold">Saved</span>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close"
          render={<Link to="/" />}
        >
          <X />
        </Button>
      </header>
      <main className="flex-1 px-6 pt-6 text-center">
        <div className="mx-auto mb-3.5 inline-flex size-14 items-center justify-center rounded-full bg-success-soft text-success">
          <Check className="size-7" />
        </div>
        <h1 className="mb-2 text-[22px] font-semibold tracking-tight">
          Result saved
        </h1>
        {result && (
          <>
            <p className="mx-auto mb-7 max-w-xs text-sm text-fg-muted">
              <strong className="text-foreground">
                {isAWinner ? teamNames.a : teamNames.b}
              </strong>{' '}
              won {Math.max(won.a, won.b)}–{Math.min(won.a, won.b)}.
            </p>
            <div className="mx-auto mb-6 max-w-md rounded-2xl bg-neutral-950 p-6 text-left text-neutral-50">
              <div className="mb-4 flex items-baseline justify-between text-[10px] font-bold tracking-[0.16em]">
                <span className="text-neutral-400 uppercase">
                  Final · {sport?.label} · BO{result.length}
                </span>
                <span className="text-amber-400">★ FINISHED</span>
              </div>
              <ResultLine
                name={teamNames.a}
                games={won.a}
                isWinner={isAWinner}
              />
              <ResultLine
                name={teamNames.b}
                games={won.b}
                isWinner={!isAWinner}
              />
              <ol className="mb-3 flex flex-wrap gap-2">
                {result.map((g, i) => (
                  <li
                    // biome-ignore lint/suspicious/noArrayIndexKey: games are positional
                    key={i}
                    className="flex items-baseline gap-2 rounded-md bg-neutral-900 px-3 py-2 font-mono text-sm font-semibold tabular-nums"
                  >
                    <span className="self-center text-[9px] tracking-widest text-neutral-500">
                      G{i + 1}
                    </span>
                    <span
                      className={
                        g.a > g.b ? 'text-neutral-50' : 'text-neutral-500'
                      }
                    >
                      {g.a}
                    </span>
                    <span className="text-neutral-500">–</span>
                    <span
                      className={
                        g.b > g.a ? 'text-neutral-50' : 'text-neutral-500'
                      }
                    >
                      {g.b}
                    </span>
                  </li>
                ))}
              </ol>
              <div className="flex items-center justify-between text-xs tracking-wide text-neutral-500">
                <span className="font-mono">/m/{matchId.slice(0, 8)}…</span>
                <span className="font-bold text-neutral-400">Scoreboard</span>
              </div>
            </div>
          </>
        )}
        <div className="mx-auto flex max-w-md flex-col gap-2">
          <Button
            size="lg"
            className="h-11 font-semibold"
            onClick={() => void share()}
          >
            <Clipboard />
            Copy share link
          </Button>
          <Button variant="ghost" className="h-11" render={<Link to="/new" />}>
            Start another match
          </Button>
        </div>
      </main>
    </div>
  );
}

function ResultLine({
  name,
  games,
  isWinner,
}: {
  name: string;
  games: number;
  isWinner: boolean;
}) {
  return (
    <div className="mb-4 flex items-end justify-between">
      <div>
        {isWinner && (
          <div className="mb-1 text-[10px] font-bold tracking-[0.18em] text-amber-400">
            ★ WINNER
          </div>
        )}
        <div
          className={cn(
            'tracking-tight',
            isWinner
              ? 'text-xl font-semibold'
              : 'text-lg font-medium text-neutral-400'
          )}
        >
          {name}
        </div>
      </div>
      <span
        className={cn(
          'score',
          isWinner
            ? 'text-[68px] text-neutral-50'
            : 'text-[48px] text-neutral-600'
        )}
      >
        {games}
      </span>
    </div>
  );
}
