import {
  type CourtMode,
  type CourtNames,
  type CourtOrientation,
  type CourtSeat,
  type CourtSport,
  type CourtZone,
  courtLayout,
  courtStrokes,
  type End,
  fitCourt,
  namePx,
  placements,
  plateClearance,
  serveArrow,
  spotRect,
  unionRect,
} from '@sb/court';
import type { SideId } from '@sb/engine';
import { type ReactNode, useMemo, useState } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';

import { useColors } from '@/lib/theme';
import { CourtDrawing } from './court-drawing';
import { type ChipLabels, CourtNumerals, CourtPlates } from './court-marks';
import { useCourtPaint } from './court-paint';
import { BoxZones, HalfZones } from './court-zones';

// The Floor court, drawn with react-native-svg from @sb/court: the court to
// scale, the score painted either side of the net, players on their service
// courts, and the whole court as the input surface. It fills its parent and
// centres the largest court that fits; scoring zones cover the parent's
// halves. Mirrors apps/web/src/features/court/court.tsx.

export type CourtProps = {
  sport: CourtSport;
  isDoubles: boolean;
  orientation: CourtOrientation;
  /** The team at the near end: bottom in portrait, left in landscape. */
  nearSide: SideId;
  mode: CourtMode;
  /** The engine's seat (RacquetState fits as is); `openingSeat` in setup. */
  seat: CourtSeat | null;
  names: CourtNames;
  /** Score labels as displayed; omitted in setup. */
  scores?: { a: string | number; b: string | number };
  /** Stored `sb:court-color` variant id for this sport. */
  colorId?: string;
  showServeArrow?: boolean;
  /** Pauses taps and dims the court, e.g. after a game-ending rally. */
  isPaused?: boolean;
  selectedZone?: CourtZone | null;
  chipLabels?: Partial<ChipLabels>;
  onZone?: (zone: CourtZone) => void;
  renderBox?: (zone: CourtZone) => ReactNode;
  zoneLabel?: (zone: CourtZone) => string;
  style?: StyleProp<ViewStyle>;
};

const SCORING_CHIPS: ChipLabels = {
  serving: 'Serving',
  receiving: 'Receiving',
};
const SETUP_CHIPS: ChipLabels = {
  serving: 'Serves first',
  receiving: 'Receives',
};
const other = (side: SideId): SideId => (side === 'A' ? 'B' : 'A');

export function Court({
  sport,
  isDoubles,
  orientation,
  nearSide,
  mode,
  seat,
  names,
  scores,
  colorId,
  showServeArrow = mode === 'scoring',
  isPaused = false,
  selectedZone,
  chipLabels,
  onZone,
  renderBox,
  zoneLabel,
  style,
}: CourtProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const palette = useColors();
  const layout = useMemo(
    () => courtLayout(sport, isDoubles, orientation),
    [sport, isDoubles, orientation]
  );
  const paint = useCourtPaint(sport, colorId);
  const fit = fitCourt(layout.view, size);
  const sideAt: Record<End, SideId> = { near: nearSide, far: other(nearSide) };
  const people = seat
    ? placements(seat, names, isDoubles, layout.isSquash, nearSide)
    : [];
  const minPx = fit ? Math.min(layout.court.w, layout.court.h) * fit.px : 0;
  const fontPx = fit ? namePx(minPx) : 0;
  const clearance = fit
    ? plateClearance(fontPx, fit.px)
    : { halfW: 0, halfH: 0 };
  const server = people.find((p) => p.role === 'server');
  const receiver = people.find((p) => p.role === 'receiver');
  const arrow =
    fit && showServeArrow && server && receiver
      ? serveArrow(
          spotRect(layout, server.spot),
          spotRect(layout, receiver.spot),
          unionRect(layout.numerals.near, layout.numerals.far),
          clearance
        )
      : null;
  const teamNames = { A: names.teamNames.a, B: names.teamNames.b };
  const zoneProps = {
    layout,
    nearSide,
    teamNames,
    isDisabled: isPaused,
    onZone,
    zoneLabel,
  };
  const isBoxSetup = mode === 'setup' && !layout.isSquash;
  const labels = {
    ...(mode === 'setup' ? SETUP_CHIPS : SCORING_CHIPS),
    ...chipLabels,
  };

  return (
    <View
      style={[{ flex: 1, minHeight: 0, minWidth: 0 }, style]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (width !== size.width || height !== size.height)
          setSize({ width, height });
      }}
    >
      {fit && (
        <View
          style={{
            position: 'absolute',
            left: (size.width - fit.width) / 2,
            top: (size.height - fit.height) / 2,
            width: fit.width,
            height: fit.height,
            opacity: isPaused ? 0.45 : 1,
          }}
        >
          <CourtDrawing
            layout={layout}
            paint={paint}
            px={fit.px}
            width={fit.width}
            height={fit.height}
            strokes={courtStrokes(minPx)}
            sideAt={sideAt}
            teamColor={{ A: palette.teamAText, B: palette.teamBText }}
            placements={people}
            arrow={arrow}
          />
          {scores && (
            <CourtNumerals
              layout={layout}
              px={fit.px}
              paint={paint}
              courtMinPx={minPx}
              scores={{
                near: String(scores[nearSide === 'A' ? 'a' : 'b']),
                far: String(scores[nearSide === 'A' ? 'b' : 'a']),
              }}
            />
          )}
          <CourtPlates
            layout={layout}
            sport={sport}
            placements={people}
            paint={paint}
            px={fit.px}
            fontPx={fontPx}
            clearance={clearance}
            chipLabels={labels}
          />
          {isBoxSetup && (
            <BoxZones
              {...zoneProps}
              px={fit.px}
              selectedZone={selectedZone}
              renderBox={renderBox}
            />
          )}
        </View>
      )}
      {!isBoxSetup && <HalfZones {...zoneProps} />}
    </View>
  );
}
