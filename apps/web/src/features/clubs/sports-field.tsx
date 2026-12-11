import { SPORTS, type SportId, sportLabel } from '@sb/sync';
import { SportIcon } from '@sb/themes-react';
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxValue,
  useComboboxAnchor,
} from '@/components/ui/combobox';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { readClubSports } from '@/lib/club-sports';

const SPORT_IDS: SportId[] = SPORTS.filter((s) => s.enabled).map((s) => s.id);

/**
 * The sports a club plays, as tags in a field: tap it to pick from the list,
 * the × on a tag removes it. The last sport can't be removed.
 */
export function SportsField({
  value,
  onChange,
}: {
  value: readonly SportId[];
  onChange: (sports: SportId[]) => void;
}) {
  const anchor = useComboboxAnchor();
  return (
    <Field>
      <FieldLabel htmlFor="club-sports">Sports</FieldLabel>
      <Combobox
        multiple
        autoHighlight
        items={SPORT_IDS}
        itemToLabel={sportLabel}
        value={[...value]}
        onValueChange={(next: SportId[]) => {
          if (next.length) onChange(readClubSports(next));
        }}
      >
        <ComboboxChips ref={anchor} className="min-h-11 gap-1.5 px-1.5">
          <ComboboxValue>
            {(picked: SportId[]) => (
              <>
                {picked.map((sport) => (
                  <ComboboxChip
                    key={sport}
                    value={sport}
                    showRemove={picked.length > 1}
                    className="h-8 gap-1.5 bg-background px-2.5 text-sm"
                  >
                    <SportIcon sport={sport} className="size-4" />
                    {sportLabel(sport)}
                  </ComboboxChip>
                ))}
                <ComboboxChipsInput
                  id="club-sports"
                  placeholder={
                    picked.length < SPORT_IDS.length ? 'Add a sport' : ''
                  }
                  className="h-8 px-1 text-sm"
                />
              </>
            )}
          </ComboboxValue>
        </ComboboxChips>
        <ComboboxContent anchor={anchor}>
          <ComboboxEmpty>No sport by that name.</ComboboxEmpty>
          <ComboboxList>
            {(sport: SportId) => (
              <ComboboxItem key={sport} value={sport} className="min-h-10">
                <SportIcon sport={sport} className="size-5" />
                {sportLabel(sport)}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      <FieldDescription>Every sport the group plays.</FieldDescription>
    </Field>
  );
}
