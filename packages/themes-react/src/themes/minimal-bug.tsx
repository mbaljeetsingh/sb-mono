// Minimal Bug — the smallest useful overlay: a single ~190px row. For streamers
// who don't want their video covered at all. Initials, live points, nothing
// else. `score-bug` is the step up when you want game history too.
//
// No sport icon: it cost ~22px of a 190px bug to say something the viewer
// already knows from the footage. Everything here has to beat that bar, which
// is why there are no names, no event line and no status wording.

import { PenaltyCards } from '../components/penalty-cards';
import { ServeMarker } from '../components/serve-marker';
import { cx } from '../cx';
import { SIDES } from '../theme-state';
import type { ThemeProps } from '../types';
import { useThemeState } from '../use-theme-state';

// Initial of first non-empty word, or "?" if empty. "Alice / Aiden" → "A",
// "Bob Chen" → "B". Lowercase team names get capitalized.
const initialOf = (full: string) =>
  (full.split(/[\s/]+/).find(Boolean) ?? '?')[0]!.toUpperCase();

/** Two/three-letter end-reason glyph — the bug has no room for the phrase. */
const endReasonGlyph = (reason: ThemeProps['state']['endReason']) =>
  reason === 'walkover' ? 'WO' : reason === 'retirement' ? 'RET' : 'DEF';

export function MinimalBug(props: ThemeProps) {
  const { state, teamNames } = props;
  const t = useThemeState(props);
  const { status } = t;

  // Taken from the resolved partner list, not the raw joined team name: on a
  // doubles match saved before the partner-swap fix, `team_name_a` can still
  // list the pair in the pre-swap order, so splitting it would badge the wrong
  // player.
  const initials = {
    a: initialOf(t.sides.a.players[0]?.name || teamNames.a),
    b: initialOf(t.sides.b.players[0]?.name || teamNames.b),
  };

  return (
    <div className="absolute top-10 right-10 rounded-[5px] px-3 py-2 inline-flex items-center gap-2.5 ring-1 ring-white/[0.08] bg-[#0a0d12] text-white font-sans">
      {SIDES.map((side) => {
        const s = t.sides[side];
        return (
          <div key={side} className="inline-flex items-center gap-2">
            {/* Serve marker holds its slot when idle, so the two halves stay
                aligned and nothing shifts on a change of service. */}
            {s.isServing ? (
              <ServeMarker color={s.color} size="sm" />
            ) : (
              <span
                className="inline-block size-[8px] shrink-0 rounded-full opacity-25"
                style={{ background: s.color }}
                aria-hidden="true"
              />
            )}
            <span
              className="text-[14px] font-bold tracking-wide w-[12px] text-center"
              style={{ color: s.color }}
            >
              {initials[side]}
            </span>
            <span
              className={cx(
                'score text-[19px] text-neutral-50 w-[28px]',
                side === 'a' ? 'text-right' : 'text-left'
              )}
            >
              {s.score}
            </span>
            <PenaltyCards cards={s.cards} size="xs" className="shrink-0" />
            {side === 'a' && (
              <span aria-hidden="true" className="w-px h-4 bg-white/15" />
            )}
          </div>
        );
      })}
      {/* Status priority: match-over → pause icon → game number. Tiny corner
          bug, so pauses get an icon only; the colored pulse signals tone
          (amber = warn, white = accent) and the title attribute carries the
          full label for hover/screen readers. End-reason squeezes in as a
          2-letter glyph after FINAL when applicable. */}
      {state.matchOver ? (
        <span
          className="text-[11px] tracking-[0.14em] font-bold text-white/80 ml-1"
          title={t.endReason ?? undefined}
        >
          FINAL · {t.sides.a.isMatchWinner ? initials.a : initials.b}{' '}
          {t.endReason && (
            <span className="text-white/50">
              · {endReasonGlyph(state.endReason)}
            </span>
          )}
        </span>
      ) : status ? (
        <span
          className={cx(
            'inline-flex items-center gap-1 text-[11px] font-bold tracking-wide ml-1',
            status.tone === 'warn' ? 'text-amber-300' : 'text-white/80'
          )}
          title={`${status.label}${status.side ? ` · TEAM ${status.side}` : ''}`}
        >
          <span
            className="size-1.5 rounded-full bg-current animate-pulse-soft"
            aria-hidden="true"
          />
          {status.tone === 'warn' ? '⏸' : status.tone === 'accent' ? '⚡' : '·'}
        </span>
      ) : (
        <span className="text-[11px] font-mono font-bold tracking-wide text-white/60 ml-1">
          {t.unitInitial}
          {state.games.length}
        </span>
      )}
    </div>
  );
}
