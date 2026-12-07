import type { RacquetConfig, RacquetEvent, RacquetState } from '@sb/engine';
import type { ComponentType } from 'react';

export type ThemeSurface = 'overlay' | 'scoreboard';

export type SideKey = 'a' | 'b';

/** Per-slot player names. Slot 1 / slot 2 of each team, in engine slot order. */
export type Players = { a1: string; a2: string; b1: string; b2: string };

export type ThemeMeta = {
  sport?: string;
  sportLabel?: string;
  courtLabel?: string | null;
  round?: string | null;
  category?: string | null;
  venue?: string | null;
  sponsorName?: string | null;
  /**
   * Short per-side codes for the plate small surfaces render instead of a
   * name ("INA", "AXE"). Themes derive a code from the name when this is
   * absent, so nothing depends on it being set — it exists so an operator can
   * correct a bad guess, and as the seam richer side badges (flags, club
   * crests, per E2.5 branding) hang off later.
   */
  codes?: { a?: string | null; b?: string | null } | null;
  /**
   * Suppress the LIVE pill. Used by the post-game render page where the
   * overlay is being burned into recorded video — "LIVE" would be a lie.
   * Defaults to live (undefined / true).
   */
  isLive?: boolean;
};

/** The one prop contract every theme component accepts. */
export type ThemeProps = {
  state: RacquetState;
  config: RacquetConfig;
  teamNames: { a: string; b: string };
  /**
   * Doubles partner names per engine slot. Preferred over splitting
   * `teamNames` on " / " — that split depends on the joined string staying in
   * lockstep with the `players` column, which older matches don't. Optional so
   * singles callers and previews can omit it.
   */
  players?: Players;
  meta?: ThemeMeta;
  /**
   * The match's event log, for themes that draw the run of play (one mark
   * per rally). Optional: hosts without the log (previews, the render page)
   * leave it out and those themes skip the strip.
   */
  events?: readonly RacquetEvent[];
};

export type ThemeManifest = {
  id: string;
  name: string;
  description: string;
  author: string;
  license: string;
  version: string;
  supports: ThemeSurface[];
  supportedSports: string[];
  bundleSizeBytes: number;
};

export type ThemeEntry = {
  manifest: ThemeManifest;
  component: ComponentType<ThemeProps>;
  /**
   * A theme that supports both surfaces with a different component for each
   * (an overlay bug and a full-screen board under one id). `getTheme` and
   * `themesFor` hand out the entry with `component` set for the surface asked
   * for.
   */
  surfaces?: Partial<Record<ThemeSurface, ComponentType<ThemeProps>>>;
};
