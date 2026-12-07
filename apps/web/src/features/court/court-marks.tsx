import type { CourtPaint } from '@/lib/court-colors';
import type { SportId } from '@/lib/sports';
import { type CourtLayout, percentOf, spotRect } from './court-layout';
import { numeralPx } from './court-scale';
import type { Placement } from './court-seat';
import type { End } from './court-types';
import { NamePlate, ReceivingChip, ServingChip } from './name-plate';
import { type Clearance, keepInside } from './serve-arrow';

// What sits on the painted court as HTML: the score either side of the net
// and the players' plates. Positioned in percentages of the view box, so the
// marks stay on their lines at every size.

export type ChipLabels = { serving: string; receiving: string };

export function CourtNumerals({
  layout,
  px,
  paint,
  scores,
  courtMinPx,
}: {
  layout: CourtLayout;
  px: number;
  paint: CourtPaint;
  scores: Record<End, string>;
  courtMinPx: number;
}) {
  return (
    <>
      {(['near', 'far'] as const).map((end) => {
        const rect = layout.numerals[end];
        return (
          <span
            key={end}
            className="absolute flex items-center justify-center font-sans leading-none font-extrabold tracking-[-0.04em] tabular-nums [text-shadow:0_2px_0_rgb(0_0_0/0.18)]"
            style={{
              ...percentOf(layout.view, rect),
              color: paint.numeral,
              fontSize: numeralPx(rect, px, scores[end], courtMinPx),
            }}
          >
            {scores[end]}
          </span>
        );
      })}
    </>
  );
}

export function CourtPlates({
  layout,
  sport,
  placements,
  paint,
  fontPx,
  clearance,
  chipLabels,
}: {
  layout: CourtLayout;
  sport: SportId;
  placements: Placement[];
  paint: CourtPaint;
  fontPx: number;
  clearance: Clearance;
  chipLabels: ChipLabels;
}) {
  return (
    <>
      {placements
        .filter((p) => p.name.trim())
        .map((p) => (
          <span
            key={`${p.side}-${p.name}-${JSON.stringify(p.spot)}`}
            className="pointer-events-none absolute flex flex-col items-center justify-center gap-[0.3em] p-[0.2em]"
            style={{
              ...percentOf(
                layout.view,
                keepInside(spotRect(layout, p.spot), clearance, layout.court)
              ),
              fontSize: fontPx,
            }}
          >
            <NamePlate side={p.side} name={p.name} />
            <RoleChip
              role={p.role}
              sport={sport}
              paint={paint}
              labels={chipLabels}
            />
          </span>
        ))}
    </>
  );
}

function RoleChip({
  role,
  sport,
  paint,
  labels,
}: {
  role: Placement['role'];
  sport: SportId;
  paint: CourtPaint;
  labels: ChipLabels;
}) {
  if (!role) return null;
  return (
    <span className="text-[0.55em]">
      {role === 'server' ? (
        <ServingChip sport={sport} label={labels.serving} />
      ) : (
        <ReceivingChip label={labels.receiving} color={paint.numeral} />
      )}
    </span>
  );
}
