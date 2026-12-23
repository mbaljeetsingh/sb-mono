import { useState } from 'react';
import { type PlayedGame, pointsInVideo } from '@/lib/played-points';
import type { RecordingFit } from '@/lib/video-metadata';
import {
  type Anchor,
  type AnchorMap,
  type LineUpStart,
  lineUpStart,
} from '@/lib/video-sync';
import type { Playback } from './use-playback';

/** The question on screen: does this point of the game end here? */
export type LineUpStep = {
  game: PlayedGame;
  pointIndex: number;
  start: LineUpStart;
  /** What has been said of the games so far. */
  known: AnchorMap;
  /** One game picked from the list, not the run through all of them. */
  isSingle: boolean;
};

type LineUpOptions = {
  games: readonly PlayedGame[];
  anchors: AnchorMap;
  setAnchor: (game: number, anchor: Anchor | null) => void;
  playback: Playback;
  /** Whether the filming time fits the match, for a video this long. */
  fitOf: (durationMs: number) => RecordingFit | null;
};

/** Lining a video up with the match: one point of each game, by eye. */
export function useLineUp({
  games,
  anchors,
  setAnchor,
  playback,
  fitOf,
}: LineUpOptions) {
  const [step, setStep] = useState<LineUpStep | null>(null);

  const ask = (
    game: PlayedGame,
    known: AnchorMap,
    durationMs: number,
    isSingle: boolean
  ) => {
    const fit = fitOf(durationMs);
    const start = lineUpStart(
      game.index,
      game.points,
      known,
      // Filmed at another time: the clock is wrong, or the video is.
      fit && fit.verdict !== 'unlikely' ? fit.recStartMs : null,
      durationMs
    );
    const isGuess = start.kind === 'guess';
    const pointIndex = isGuess ? start.index : 0;
    playback.pause();
    playback.seek(isGuess ? start.videoMs : 0);
    setStep({ game, start, known, isSingle, pointIndex });
  };

  /** To the first point in the video, or the first of the game just done. */
  const finish = (known: AnchorMap, durationMs: number, done?: PlayedGame) => {
    setStep(null);
    const first = pointsInVideo(
      games.flatMap((game) => game.points),
      known,
      durationMs
    ).find((point) => !done || point.gameIndex === done.index);
    if (first) playback.seek(first.videoStartMs);
  };

  /** Asks about the next game nothing has been said of. */
  const goOn = (known: AnchorMap, durationMs: number) => {
    const next = games.find((game) => known[game.index] === undefined);
    if (next) ask(next, known, durationMs, false);
    else finish(known, durationMs);
  };

  const answer = (anchor: Anchor | null) => {
    if (!step) return;
    const { game, isSingle } = step;
    const known = { ...step.known, [game.index]: anchor };
    setAnchor(game.index, anchor);
    if (isSingle) finish(known, playback.durationMs, game);
    else goOn(known, playback.durationMs);
  };

  return {
    step,
    /** Once the video's length is known. */
    begin: (durationMs: number) => {
      // None of the games in it: that was a mistake, or another video.
      const isAnyInVideo = games.some((game) => anchors[game.index]);
      goOn(isAnyInVideo ? anchors : {}, durationMs);
    },
    lineUp: (game: PlayedGame) => ask(game, anchors, playback.durationMs, true),
    confirm: () => {
      const point = step?.game.points[step.pointIndex];
      if (!point) return;
      const videoMs = playback.playheadMs();
      playback.pause();
      answer({ videoMs, eventTs: point.eventTs });
    },
    /** That point wasn't filmed, or can't be made out: go by the next. */
    useNextPoint: () => {
      if (!step) return;
      const { game, pointIndex } = step;
      const [from, to] = [game.points[pointIndex], game.points[pointIndex + 1]];
      if (!from || !to) return;
      playback.seek(
        Math.min(
          playback.durationMs,
          playback.playheadMs() + to.eventTs - from.eventTs
        )
      );
      setStep({ ...step, pointIndex: pointIndex + 1 });
    },
    /** The game isn't in this video. */
    skip: () => answer(null),
    cancel: () => setStep(null),
  };
}

export type LineUp = ReturnType<typeof useLineUp>;
