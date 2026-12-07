// The "Alice / Bob" run every theme prints for a side. Server emphasis is
// weight, not hue: the team rail or badge already carries side identity, and
// recoloring the name spends contrast on the one name most worth reading. Each
// theme supplies its own three weights; the markup is shared.

import { Fragment } from 'react';
import type { Player } from '../theme-state';

export type PlayerNameTones = {
  /** The player serving right now. */
  server: string;
  /** Their partner, dimmed. */
  partner: string;
  /** Everyone else (the receiving pair, singles, after match end). */
  idle: string;
};

export type PlayerNamesProps = {
  players: Player[];
  /** Classes for the " / " between partners. */
  separatorClassName: string;
  tones: PlayerNameTones;
};

/** Renders inline children — the theme owns the wrapping element. */
export function PlayerNames({
  players,
  separatorClassName,
  tones,
}: PlayerNamesProps) {
  return players.map((p, idx) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: index is the engine slot, the player's stable identity.
    <Fragment key={idx}>
      {idx > 0 && <span className={separatorClassName}>/</span>}
      <span
        className={
          p.isServer ? tones.server : p.isPartner ? tones.partner : tones.idle
        }
      >
        {p.name}
      </span>
    </Fragment>
  ));
}
