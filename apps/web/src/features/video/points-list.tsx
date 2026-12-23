import { Play } from 'lucide-react';
import { memo, useEffect, useRef } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { PlayedGame, VideoPoint } from '@/lib/played-points';
import type { AnchorMap } from '@/lib/video-sync';
import { cn } from '@/lib/utils';
import { pointRow } from './point-row';
import { PanelList } from './points-panel';

type PointsListProps = {
  games: readonly PlayedGame[];
  anchors: AnchorMap;
  points: readonly VideoPoint[];
  currentId: string | null;
  team: (side: 'A' | 'B') => string;
  onWatch: (videoMs: number) => void;
  onLineUp: (game: PlayedGame) => void;
  /** While a video is being made from this line-up. */
  isLocked: boolean;
};

/** Every point of the match that's in the video; a tap plays it. */
export function PointsList({
  games,
  anchors,
  points,
  currentId,
  team,
  onWatch,
  onLineUp,
  isLocked,
}: PointsListProps) {
  const list = useFollowed(currentId);
  const inVideo = new Map(points.map((point) => [point.id, point]));
  return (
    <PanelList ref={list}>
      {games.map((game) => (
        <GamePoints
          key={game.index}
          title={`${game.points[0]?.unit === 'set' ? 'Set' : 'Game'} ${game.index + 1}`}
          game={game}
          isLinedUp={!!anchors[game.index]}
          inVideo={inVideo}
          currentId={currentId}
          team={team}
          onWatch={onWatch}
          onLineUp={onLineUp}
          isLocked={isLocked}
        />
      ))}
      {points.some(({ shots }) => shots) && (
        <p className="px-2 py-2 text-sm text-muted-foreground">
          Shots are counted in the video, so a count can be a little off. Film
          with more room above the net to catch the high ones.
        </p>
      )}
    </PanelList>
  );
}

/** Keeps the point being played in view, until someone scrolls away from it. */
function useFollowed(currentId: string | null) {
  const listRef = useRef<HTMLDivElement>(null);
  const shownId = useRef<string | null>(null);
  useEffect(() => {
    const list = listRef.current;
    const rowOf = (id: string | null) =>
      id === null
        ? null
        : list?.querySelector<HTMLElement>(`[data-point="${id}"]`);
    const last = rowOf(shownId.current);
    const row = rowOf(currentId);
    shownId.current = currentId;
    if (!list || !row) return;
    const isLastInView =
      !last ||
      (last.offsetTop + last.offsetHeight > list.scrollTop &&
        last.offsetTop < list.scrollTop + list.clientHeight);
    if (!isLastInView) return;
    list.scrollTo({
      top: row.offsetTop - (list.clientHeight - row.offsetHeight) / 2,
    });
  }, [currentId]);
  return listRef;
}

type GamePointsProps = Omit<PointsListProps, 'games' | 'anchors' | 'points'> & {
  title: string;
  game: PlayedGame;
  isLinedUp: boolean;
  inVideo: ReadonlyMap<string, VideoPoint>;
};

function GamePoints({
  title,
  game,
  isLinedUp,
  inVideo,
  currentId,
  team,
  onWatch,
  onLineUp,
  isLocked,
}: GamePointsProps) {
  const missing = game.points.filter((p) => !inVideo.has(p.id)).length;
  return (
    <section className="@container">
      <div className="sticky top-0 z-10 flex h-12 items-center justify-between bg-card pl-2">
        <h3 className="text-base font-bold">{title}</h3>
        <Button
          variant="ghost"
          size="sm"
          disabled={isLocked}
          onClick={() => onLineUp(game)}
        >
          {isLinedUp ? 'Line up again' : 'Line up'}
        </Button>
      </div>
      {isLinedUp ? (
        <ol>
          {game.points.map((played, i) => {
            const point = inVideo.get(played.id);
            return (
              point && (
                <PointItem
                  key={point.id}
                  number={i + 1}
                  point={point}
                  team={team(point.side)}
                  isCurrent={point.id === currentId}
                  onWatch={onWatch}
                />
              )
            );
          })}
        </ol>
      ) : (
        <p className="px-2 pb-2 text-sm text-muted-foreground">
          Not lined up with this video.
        </p>
      )}
      {isLinedUp && missing > 0 && (
        <p className="px-2 py-2 text-sm text-muted-foreground">
          {missing === 1 ? '1 point isn’t' : `${missing} points aren’t`} in this
          video.
        </p>
      )}
    </section>
  );
}

/** About how many shots its rally had, as counted in the video. */
function ShotCount({
  point,
  hasNote,
}: {
  point: VideoPoint;
  hasNote: boolean;
}) {
  if (point.shots === undefined) return null;
  return (
    <span
      className={cn(
        'text-xs tabular-nums',
        point.kind === 'long-rally'
          ? 'font-semibold'
          : 'font-normal text-muted-foreground',
        // Beside a note it would leave no room for the name.
        hasNote && '@max-md:sr-only'
      )}
    >
      <span className="sr-only">about {point.shots} shots</span>
      <span aria-hidden>~{point.shots} shots</span>
    </span>
  );
}

// The list redraws a few times a second while the video plays; its rows don't.
const PointItem = memo(function PointItem({
  number,
  point,
  team,
  isCurrent,
  onWatch,
}: {
  number: number;
  point: VideoPoint;
  team: string;
  isCurrent: boolean;
  onWatch: (videoMs: number) => void;
}) {
  const { score, note } = pointRow(point);
  return (
    <li data-point={point.id}>
      <Button
        variant={isCurrent ? 'secondary' : 'ghost'}
        aria-current={isCurrent || undefined}
        className="h-11 w-full justify-start gap-2.5 rounded-xl px-2"
        onClick={() => onWatch(point.videoStartMs)}
      >
        <span className="w-6 text-left text-muted-foreground tabular-nums">
          <span className="sr-only">Point </span>
          {number}
        </span>
        <span className="score w-14 text-left">{score}</span>
        <span
          className={cn(
            'size-2.5 shrink-0 rounded-full',
            point.side === 'A' ? 'bg-team-a-fill' : 'bg-team-b-fill'
          )}
        />
        <span className="min-w-0 flex-1 truncate text-left">{team}</span>
        {note && <Badge variant="secondary">{note}</Badge>}
        <ShotCount point={point} hasNote={note !== null} />
        <Play className="text-muted-foreground" />
      </Button>
    </li>
  );
});
