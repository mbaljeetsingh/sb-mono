import type { RacquetState } from '@sb/engine';
import { SportIcon } from '@sb/themes-react';
import { serveSentence } from '@/features/control/scoring-text';
import { Court } from '@/features/court/court';
import type { MatchView } from './use-match-view';

/** A small court with who serves to whom, and the sentence that says it.
 *  `inert`: its tap zones are for scoring, and this page only watches. */
export function ViewerCourt({
  view,
  state,
}: {
  view: MatchView;
  state: RacquetState;
}) {
  const { sport, who, row } = view;
  return (
    <section className="flex flex-col gap-2">
      <div inert className="h-52 sm:h-64">
        <Court
          sport={sport}
          isDoubles={row.meta.isDoubles}
          orientation="landscape"
          nearSide="A"
          mode="scoring"
          seat={state}
          names={{
            teamNames: { a: who.team('A'), b: who.team('B') },
            playerNames: row.names.players,
          }}
          colorId={view.colorId}
        />
      </div>
      <p className="flex items-center gap-2 text-[17px]">
        <SportIcon sport={sport} className="size-5 shrink-0" />
        {serveSentence(state, sport, who)}
      </p>
    </section>
  );
}
