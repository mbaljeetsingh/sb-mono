import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import {
  FormProvider,
  useForm,
  useFormContext,
  useWatch,
} from 'react-hook-form';
import { rematchSourceQuery } from '@/data/match-create';
import { ThemePickerDialog } from '@/features/match/theme-picker-dialog';
import { readStorage } from '@/hooks/use-local-storage';
import { useRecentPlayers } from '@/hooks/use-recent-players';
import { LAST_FORMAT_KEY, seedFormat } from '@/lib/new-match-format';
import { FormatSection } from './format-section';
import { MoreOptions } from './more-options';
import {
  blankMatch,
  type NewMatchValues,
  newMatchSchema,
  rematchValues,
} from './new-match-form';
import { PlayersSection } from './players-section';
import { StartFooter } from './start-footer';
import { useCreateMatch } from './use-create-match';

/**
 * /new: format, players and extras, then Start. The format comes back from
 * the last match on this browser; names never do (they're offered as chips).
 * `rematchId` prefills everything from a previous match.
 */
export function NewMatchScreen({ rematchId }: { rematchId?: string }) {
  const [seed] = useState(() =>
    blankMatch(seedFormat(readStorage(LAST_FORMAT_KEY, null)))
  );
  const rematch = useQuery({
    ...rematchSourceQuery(rematchId ?? ''),
    enabled: !!rematchId,
  });
  const prefill = useMemo(
    () => (rematch.data ? rematchValues(rematch.data) : undefined),
    [rematch.data]
  );
  const form = useForm<NewMatchValues>({
    resolver: zodResolver(newMatchSchema),
    defaultValues: seed,
    values: prefill,
  });
  const recent = useRecentPlayers();
  const createMatch = useCreateMatch(recent.remember);
  const [isThemeOpen, setThemeOpen] = useState(false);

  return (
    <FormProvider {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit(createMatch)}
        className="mx-auto flex w-full max-w-xl flex-col font-sans lg:max-w-5xl"
      >
        <h1 className="px-4 pt-6 pb-3 text-2xl font-semibold tracking-tight">
          New match
        </h1>
        {/* One column on a phone; from lg the format sits left and the
            players, extras and Start right, so a laptop needs no scrolling. */}
        <div className="grid grid-cols-1 gap-7 px-4 pt-2 pb-48 md:pb-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:gap-10">
          <FormatSection />
          <div className="space-y-4">
            <PlayersSection recent={recent} />
            <MoreOptions
              key={prefill ? 'rematch' : 'fresh'}
              onOpenThemes={() => setThemeOpen(true)}
            />
            <StartFooter />
          </div>
        </div>
      </form>
      <ThemeDialog isOpen={isThemeOpen} onOpenChange={setThemeOpen} />
    </FormProvider>
  );
}

function ThemeDialog({
  isOpen,
  onOpenChange,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { control, setValue } = useFormContext<NewMatchValues>();
  const [overlay, scoreboard] = useWatch({
    control,
    name: ['overlayTheme', 'scoreboardTheme'],
  });
  return (
    <ThemePickerDialog
      open={isOpen}
      onOpenChange={onOpenChange}
      value={{ overlay, scoreboard }}
      onPick={(surface, id) =>
        setValue(surface === 'overlay' ? 'overlayTheme' : 'scoreboardTheme', id)
      }
    />
  );
}
