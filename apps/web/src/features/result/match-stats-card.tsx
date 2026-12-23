import {
  type GameScore,
  matchStats,
  type PointStats,
  type RacquetConfig,
  type RacquetEvent,
  type SideId,
  unitNoun,
} from '@sb/engine';
import { type ReactNode, useMemo, useState } from 'react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { LONG_RALLY_MIN_SHOTS } from '@/lib/played-points';
import { cn } from '@/lib/utils';
import type { CountedRally } from './use-counted-rallies';

// The match's numbers from its rallies: points won, the longest run, the
// biggest lead and comeback, game points taken and points won on serve,
// for the match or one game (set), and who won the long rallies once their
// shots are counted in the video. Side A on the left, as on the score card.
// Nothing for a typed-in result: it has no rallies.

export type StatsWho = {
  team: (side: SideId) => string;
  player: (side: SideId, slot: 1 | 2) => string;
};

const score = (s: GameScore) => `${s.a}–${s.b}`;
const percent = (won: number, of: number) =>
  of ? `${Math.round((won / of) * 100)}%` : '–';

const NO_RALLIES: readonly CountedRally[] = [];

export function MatchStatsCard({
  events,
  config,
  who,
  isDoubles,
  rallies = NO_RALLIES,
  hasTitle = true,
  className,
}: {
  events: readonly RacquetEvent[];
  config: RacquetConfig;
  who: StatsWho;
  isDoubles: boolean;
  /** Those whose shots were counted, if any. */
  rallies?: readonly CountedRally[];
  /** Off where a section label already says Stats (the match sheet). */
  hasTitle?: boolean;
  className?: string;
}) {
  const stats = useMemo(() => matchStats(events, config), [events, config]);
  const [shown, setShown] = useState<'match' | number>('match');
  if (!stats) return null;
  const noun = unitNoun(config) === 'set' ? 'Set' : 'Game';
  const played = stats.units.flatMap((unit, i) => (unit ? [i] : []));
  // A game no longer in the log (undone) falls back to the match.
  const unit = shown === 'match' ? null : (stats.units[shown] ?? null);
  const view = unit ?? stats.match;
  // A long match (best of 5 and up) has more choices than a phone's width
  // holds in one joined row: they wrap, apart.
  const isMany = played.length > 3;
  return (
    <section
      aria-labelledby="match-stats"
      className={cn(
        'flex flex-col gap-2 rounded-2xl bg-card px-4 pt-3 pb-2 text-card-foreground',
        className
      )}
    >
      <h2
        id="match-stats"
        className={cn('text-base font-bold', !hasTitle && 'sr-only')}
      >
        Stats
      </h2>
      {played.length > 1 && (
        <ToggleGroup
          aria-label="Stats for"
          variant="outline"
          deselectable={false}
          spacing={isMany ? 1 : 0}
          value={[unit ? String(shown) : 'match']}
          onValueChange={(v: string[]) =>
            v[0] && setShown(v[0] === 'match' ? 'match' : Number(v[0]))
          }
          className={cn('w-full', isMany && 'flex-wrap')}
        >
          <ToggleGroupItem value="match" className="flex-1">
            Match
          </ToggleGroupItem>
          {played.map((i) => (
            <ToggleGroupItem key={i} value={String(i)} className="flex-1">
              {noun} {i + 1}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
      <StatsRows
        stats={view}
        where={(i) =>
          unit || played.length === 1 ? null : `${noun.toLowerCase()} ${i + 1}`
        }
        who={who}
        isDoubles={isDoubles}
        isTennis={config.scoring === 'tennis'}
        rallies={
          unit ? rallies.filter((rally) => rally.unit === shown) : rallies
        }
      />
      {stats.isCorrected && (
        <p className="pb-1 text-xs text-muted-foreground">
          The score was corrected by hand, so these count only the rallies
          scored.
        </p>
      )}
    </section>
  );
}

function StatsRows({
  stats,
  where,
  who,
  isDoubles,
  isTennis,
  rallies,
}: {
  stats: PointStats;
  /** "game 2" for the match's rows; null within one game. */
  where: (unit: number) => string | null;
  who: StatsWho;
  isDoubles: boolean;
  /** A unit is a set: its score is in games, which a run of points inside
   *  one game doesn't move, so a streak says only where it was. */
  isTennis: boolean;
  rallies: readonly CountedRally[];
}) {
  const { a, b } = stats;
  const at = (text: string, unit: number) =>
    [text, where(unit)].filter(Boolean).join(', ');
  // The detail under a row: the bigger side's (A's when level).
  const pick = <T,>(x: T | null, y: T | null, size: (t: T) => number) =>
    !y || (x && size(x) >= size(y)) ? x : y;
  const streak = pick(a.streak, b.streak, (r) => r.length);
  const lead = pick(a.lead, b.lead, (l) => l.lead);
  const comeback = pick(a.comeback, b.comeback, (c) => c.deficit);
  const comebackSide: SideId | null = !comeback
    ? null
    : comeback === a.comeback
      ? 'A'
      : 'B';
  const total = a.points + b.points;
  const wonBy = (side: SideId) =>
    rallies
      .filter((rally) => rally.side === side)
      .sort((x, y) => y.shots - x.shots);
  const [ralliesA, ralliesB] = [wonBy('A'), wonBy('B')];
  const [longestA = null] = ralliesA;
  const [longestB = null] = ralliesB;
  const longest = pick(longestA, longestB, (r) => r.shots);
  const isLong = ({ shots }: CountedRally) => shots >= LONG_RALLY_MIN_SHOTS;
  const about = (rally: CountedRally | null) =>
    rally ? `~${rally.shots}` : '–';
  return (
    <div className="flex flex-col divide-y divide-border">
      <Row
        label="Points won"
        a={a.points}
        b={b.points}
        detail={
          total > 0 && (
            <span className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-muted">
              <span
                className="bg-team-a-fill"
                style={{ width: `${(a.points / total) * 100}%` }}
              />
              <span className="flex-1 bg-team-b-fill" />
            </span>
          )
        }
      />
      <Row
        label="Longest streak"
        a={a.streak?.length ?? 0}
        b={b.streak?.length ?? 0}
        detail={
          streak &&
          (isTennis
            ? where(streak.unit)
            : at(`${score(streak.from)} → ${score(streak.to)}`, streak.unit))
        }
      />
      <Row
        label="Biggest lead"
        a={a.lead?.lead ?? 0}
        b={b.lead?.lead ?? 0}
        detail={lead && at(score(lead.score), lead.unit)}
      />
      {/* Only once there is one: early on, both would read 0. */}
      {comeback && comebackSide && (
        <Row
          label="Biggest comeback"
          a={a.comeback?.deficit ?? 0}
          b={b.comeback?.deficit ?? 0}
          detail={at(
            `${who.team(comebackSide)} from ${score(comeback.at)}`,
            comeback.unit
          )}
        />
      )}
      {a.gamePoints.chances + b.gamePoints.chances > 0 && (
        <Row
          label="Game points won"
          a={`${a.gamePoints.won}/${a.gamePoints.chances}`}
          b={`${b.gamePoints.won}/${b.gamePoints.chances}`}
        />
      )}
      <Row
        label="Won on serve"
        a={percent(a.wonOnServe, a.served)}
        b={percent(b.wonOnServe, b.served)}
      />
      {longest && (
        <>
          <Row
            label="Longest rally won"
            a={about(longestA)}
            b={about(longestB)}
            detail={at(
              `shots, ${longest.score.before} → ${longest.score.after}`,
              longest.unit
            )}
          />
          <Row
            label="Long rallies won"
            a={ralliesA.filter(isLong).length}
            b={ralliesB.filter(isLong).length}
            detail={`about ${LONG_RALLY_MIN_SHOTS} shots or more`}
          />
        </>
      )}
      {isDoubles &&
        stats.servers.map((t) => (
          <div
            key={`${t.side}${t.slot}`}
            className="flex justify-between gap-3 py-2 text-sm"
          >
            <span className="text-muted-foreground">
              <span
                className={
                  t.side === 'A' ? 'text-team-a-text' : 'text-team-b-text'
                }
              >
                {who.player(t.side, t.slot)}
              </span>
              ’s serve
            </span>
            <span className="font-medium tabular-nums">
              won {t.won} of {t.served}
            </span>
          </div>
        ))}
    </div>
  );
}

function Row({
  label,
  a,
  b,
  detail,
}: {
  label: string;
  a: ReactNode;
  b: ReactNode;
  detail?: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[3.5rem_1fr_3.5rem] items-center gap-2 py-2">
      <span className="text-lg font-bold text-team-a-text tabular-nums">
        {a}
      </span>
      <span className="flex flex-col text-center text-[13px] leading-tight text-muted-foreground">
        {label}
        {detail && <span className="text-xs">{detail}</span>}
      </span>
      <span className="text-right text-lg font-bold text-team-b-text tabular-nums">
        {b}
      </span>
    </div>
  );
}
