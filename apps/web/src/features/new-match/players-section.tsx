import { useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/toast';
import type { useRecentPlayers } from '@/hooks/use-recent-players';
import { suggestNames } from '@/lib/recent-players';
import { cn } from '@/lib/utils';
import {
  enteredNames,
  type NewMatchValues,
  type Slot,
  slotLabel,
  slotsFor,
} from './new-match-form';
import { PlayerChips } from './player-chips';

const TEAMS = ['a', 'b'] as const;

/**
 * The matchup card plus ONE row of recent names, which fills the active
 * field. A field becomes active on focus and stays so on blur (tapping a chip
 * blurs it); after a pick the next empty field becomes active.
 */
export function PlayersSection({
  recent,
}: {
  recent: ReturnType<typeof useRecentPlayers>;
}) {
  const { control, register, setValue } = useFormContext<NewMatchValues>();
  const [isDoubles, players] = useWatch({
    control,
    name: ['isDoubles', 'players'],
  });
  const [activeSlot, setActiveSlot] = useState<Slot>('a1');

  const visible = slotsFor(isDoubles);
  const firstEmpty = visible.find((slot) => !players[slot].trim());
  // A partner field the Singles toggle just hid can't stay the target.
  const target = visible.includes(activeSlot)
    ? activeSlot
    : (firstEmpty ?? 'a1');
  const targetLabel = slotLabel(target, isDoubles);
  // Every field, this one included: a field holding a known name empties
  // its own suggestions, so the row collapses without focus tracking.
  const suggestions = suggestNames(
    recent.names,
    players[target],
    enteredNames({ isDoubles, players })
  );

  const pick = (name: string) => {
    setValue(`players.${target}`, name, { shouldValidate: true });
    const next = visible.find(
      (slot) => slot !== target && !players[slot].trim()
    );
    if (next) setActiveSlot(next);
  };

  // Undo rather than a confirm: a slow tap can read as a long-press.
  const remove = (name: string) => {
    const snapshot = recent.remove(name);
    toast(`Removed ${name}`, {
      action: { label: 'Undo', onAction: () => recent.restore(snapshot) },
    });
  };

  return (
    <>
      <section
        aria-label="Players"
        className="space-y-3 rounded-xl border border-border bg-card p-3"
      >
        {TEAMS.map((team) => (
          <div key={team} className="space-y-3">
            {team === 'b' && (
              <div className="flex items-center gap-3" aria-hidden="true">
                <span className="h-px flex-1 bg-border" />
                <span className="text-[11px] font-bold tracking-[0.1em] text-fg-subtle">
                  VS
                </span>
                <span className="h-px flex-1 bg-border" />
              </div>
            )}
            {isDoubles && (
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                <TeamDot team={team} />
                Team {team.toUpperCase()}
              </div>
            )}
            <div className={cn(isDoubles && 'grid grid-cols-2 gap-2')}>
              {visible
                .filter((slot) => slot.startsWith(team))
                .map((slot) => (
                  <div key={slot} className="relative">
                    <Label htmlFor={`player-${slot}`} className="sr-only">
                      {slotLabel(slot, isDoubles)}
                    </Label>
                    {!isDoubles && (
                      <TeamDot
                        team={team}
                        className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2"
                      />
                    )}
                    <Input
                      id={`player-${slot}`}
                      autoComplete="off"
                      placeholder={
                        isDoubles
                          ? `Player ${slot[1]}`
                          : slotLabel(slot, isDoubles)
                      }
                      className={cn(
                        'h-12 bg-background text-base',
                        !isDoubles && 'pl-8',
                        // Keeps its border after focus moves to a chip, so
                        // it's clear where a tap lands.
                        firstEmpty && target === slot && 'border-primary'
                      )}
                      {...register(`players.${slot}`)}
                      onFocus={() => setActiveSlot(slot)}
                    />
                  </div>
                ))}
            </div>
          </div>
        ))}
      </section>

      {firstEmpty && (
        <PlayerChips
          names={suggestions}
          label={`Recent players — tap to fill ${targetLabel}`}
          caption={`Tap a name to fill ${targetLabel}`}
          isHintVisible={!recent.isHintDismissed}
          onPick={pick}
          onRemove={remove}
        />
      )}
    </>
  );
}

function TeamDot({ team, className }: { team: 'a' | 'b'; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'size-2 rounded-full',
        team === 'a' ? 'bg-team-a' : 'bg-team-b',
        className
      )}
    />
  );
}
