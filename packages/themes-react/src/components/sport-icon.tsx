// THE sport icon — the one set of per-sport marks used everywhere a sport is
// shown: /new's sport picker, the match list, and every broadcast theme
// header. The app's sport glyph is a thin wrapper around this file, so there
// is exactly one copy of each shape; do not add sport artwork anywhere else.
//
// Lives in @sb/themes-react (not the app) because themes render inside OBS
// overlays and can't import from apps/web, while the app can import from here.
//
// Sources — both Apache License 2.0, redistributed unmodified apart from
// wrapping (see THIRD_PARTY_NOTICES.md at the repo root):
//  - badminton, padel, pickleball, tennis: Material Symbols (filled),
//    © Google — https://github.com/google/material-design-icons
//    (LICENSE: https://github.com/google/material-design-icons/blob/master/LICENSE)
//  - table-tennis, squash: Material Design Icons, © Pictogrammers —
//    https://github.com/Templarian/MaterialDesign
//    (LICENSE: https://github.com/Templarian/MaterialDesign/blob/master/LICENSE)
//
// Filled marks on a 24×24 grid, painted with currentColor. Size comes from
// the parent: 1em by default (theme headers size it with font-size), or any
// explicit width/height class (`className="size-4"`) in the app.

import { cx } from '../cx';
import { SPORT_ICON_PATHS } from './sport-icon-paths';

const LABELS: Record<string, string> = {
  badminton: 'Badminton',
  tennis: 'Tennis',
  padel: 'Padel',
  pickleball: 'Pickleball',
  'table-tennis': 'Table tennis',
  squash: 'Squash',
};

export type SportIconProps = {
  sport: string | null | undefined;
  /** Hidden from assistive tech (the default) — set false when the icon is
   *  the only thing naming the sport. */
  decorative?: boolean;
  className?: string;
};

/** Renders nothing for a sport without artwork. */
export function SportIcon({
  sport,
  decorative = true,
  className,
}: SportIconProps) {
  const path = sport ? SPORT_ICON_PATHS[sport] : undefined;
  if (!path) return null;
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="currentColor"
      className={cx('inline-block shrink-0', className)}
      aria-hidden={decorative ? 'true' : undefined}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : LABELS[sport ?? '']}
    >
      <path d={path} />
    </svg>
  );
}
