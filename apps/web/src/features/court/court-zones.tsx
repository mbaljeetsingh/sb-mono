import type { SideId } from '@sb/engine';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import {
  type CourtLayout,
  percentOf,
  scoringZone,
  spotRect,
} from './court-layout';
import { endOf } from './court-seat';
import type { CourtSide, CourtZone } from './court-types';
import { teamFill } from './name-plate';

// The court's tap zones: real buttons, positioned over the drawing. Full-area
// tap zones with their own geometry are the sanctioned exception to the
// "shadcn primitives over raw HTML" rule.

const ZONE_CLASS =
  'absolute outline-none transition-colors duration-150 focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset disabled:cursor-default';

type ZoneProps = {
  layout: CourtLayout;
  nearSide: SideId;
  teamNames: Record<SideId, string>;
  isDisabled: boolean;
  onZone?: (zone: CourtZone) => void;
  zoneLabel?: (zone: CourtZone) => string;
};

/** Scoring: each half of the area around the court awards its team the
 *  rally. Rendered over the whole court area, not just the drawing. */
export function HalfZones({
  layout,
  nearSide,
  teamNames,
  isDisabled,
  onZone,
  zoneLabel,
}: ZoneProps) {
  return (
    <>
      {(['A', 'B'] as const).map((side) => {
        const zone = scoringZone(layout, endOf(side, nearSide));
        const label =
          zoneLabel?.({ kind: 'half', side }) ?? `Rally to ${teamNames[side]}`;
        return (
          <button
            key={side}
            type="button"
            aria-label={label}
            disabled={isDisabled}
            className={cn(ZONE_CLASS, 'active:bg-foreground/5')}
            style={{
              left: `${zone.x * 100}%`,
              top: `${zone.y * 100}%`,
              width: `${zone.w * 100}%`,
              height: `${zone.h * 100}%`,
            }}
            onClick={() => onZone?.({ kind: 'half', side })}
          />
        );
      })}
    </>
  );
}

const sameZone = (a: CourtZone | null | undefined, b: CourtZone) =>
  !!a && JSON.stringify(a) === JSON.stringify(b);

/** Setup: one button per service court, inside the drawing. `renderBox`
 *  draws into a court (a name field, an Add prompt) over its button. */
export function BoxZones({
  layout,
  nearSide,
  teamNames,
  isDisabled,
  onZone,
  zoneLabel,
  selectedZone,
  renderBox,
}: ZoneProps & {
  selectedZone?: CourtZone | null;
  renderBox?: (zone: CourtZone) => ReactNode;
}) {
  return (
    <>
      {(['A', 'B'] as const).flatMap((side) =>
        (['right', 'left'] as CourtSide[]).map((court) => {
          const zone: CourtZone = { kind: 'box', side, court };
          const rect = spotRect(layout, {
            kind: 'court',
            end: endOf(side, nearSide),
            court,
          });
          const isSelected = sameZone(selectedZone, zone);
          return (
            <div
              key={`${side}-${court}`}
              className="absolute"
              style={percentOf(layout.view, rect)}
            >
              <button
                type="button"
                aria-label={
                  zoneLabel?.(zone) ?? `${teamNames[side]}, ${court} court`
                }
                aria-pressed={isSelected}
                disabled={isDisabled}
                className={cn(
                  ZONE_CLASS,
                  'inset-0 rounded-md active:bg-white/5'
                )}
                style={
                  isSelected
                    ? { boxShadow: `inset 0 0 0 3px ${teamFill(side)}` }
                    : undefined
                }
                onClick={() => onZone?.(zone)}
              />
              {renderBox?.(zone)}
            </div>
          );
        })
      )}
    </>
  );
}
