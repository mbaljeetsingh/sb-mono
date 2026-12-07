// Server indicator. Professional scoring graphics mark the server with a small
// solid glyph beside the name — a dot on a tennis/badminton bug, a caret
// pointing at the serving row on a stacked board. None of them spell out the
// word "SERVE": at broadcast size the word costs more space than the name it
// sits next to, and it re-reads on every rally.
//
// Themes pass the team color in (normally `teamColor(side)`) so the marker
// inherits the same identity as the rest of the row.

import type { CSSProperties } from 'react';
import { cx } from '../cx';

export type ServeMarkerProps = {
  /** CSS color — normally `teamColor(side)`. */
  color: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  /** `dot` for inline use next to a name; `caret` to point at a row. */
  variant?: 'dot' | 'caret';
  /** Which way a caret points. Ignored by `dot`. */
  direction?: 'right' | 'left';
  /** Pulse. Global prefers-reduced-motion already freezes this. */
  animate?: boolean;
  className?: string;
};

// Venue boards scale with the viewport, so `lg` is fluid rather than fixed —
// the marker has to stay legible from the back of a hall.
const DOT = {
  xs: '5px',
  sm: '8px',
  md: '12px',
  lg: 'clamp(12px,2vmin,22px)',
} as const;

const CARET = {
  xs: '4px',
  sm: '6px',
  md: '9px',
  lg: 'clamp(9px,1.6vmin,16px)',
} as const;

// Border-trick triangle: keeps the marker a single element with no SVG and no
// font dependency, and it scales cleanly with the clamp sizes above.
const caretStyle = (
  s: string,
  color: string,
  direction: 'right' | 'left'
): CSSProperties => ({
  borderTop: `${s} solid transparent`,
  borderBottom: `${s} solid transparent`,
  [direction === 'right' ? 'borderLeft' : 'borderRight']: `${s} solid ${color}`,
});

export function ServeMarker({
  color,
  size = 'sm',
  variant = 'dot',
  direction = 'right',
  animate = true,
  className,
}: ServeMarkerProps) {
  const style =
    variant === 'dot'
      ? { width: DOT[size], height: DOT[size], background: color }
      : caretStyle(CARET[size], color, direction);
  return (
    <span
      className={cx(
        'inline-block shrink-0',
        variant === 'dot' && 'rounded-full',
        'align-middle',
        animate && 'animate-pulse-soft',
        className
      )}
      style={style}
      role="img"
      aria-label="Serving"
      title="Serving"
    />
  );
}
