import type { MatchMeta } from '@sb/sync';
import type { ThemeMeta } from '@sb/themes-react';

const orNull = (value: string) => value.trim() || null;

/** The match row's tournament fields as a theme's meta line. */
export const themeMetaOf = (meta: MatchMeta): ThemeMeta => ({
  sportLabel: meta.eventName.trim().toUpperCase() || undefined,
  courtLabel: orNull(meta.courtLabel),
  round: orNull(meta.round),
  category: orNull(meta.category),
});
