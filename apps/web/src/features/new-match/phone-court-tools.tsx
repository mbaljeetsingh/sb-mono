import { ArrowLeftRight, Ellipsis, Eraser, Repeat } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { Club } from '@/data/clubs';
import { BalanceTeamsButton } from './balance-teams-button';

const TOOL = 'h-12 rounded-xl';

/**
 * A phone held upright: setup's court tools in one row over Start, so the
 * court keeps the height two rows of buttons took. Ends and server are set on
 * most matches and stay out; clearing the court and balancing a club's teams
 * wait behind More.
 */
export function PhoneCourtTools({
  onChangeEnds,
  onSwitchServer,
  onClear,
  club,
  isDoubles,
  isDisabled,
}: {
  /** Absent where the sport has no ends to change (squash). */
  onChangeEnds?: () => void;
  onSwitchServer: () => void;
  onClear: () => void;
  club: Club | null;
  isDoubles: boolean;
  /** Before any player is on court: shown, disabled. */
  isDisabled: boolean;
}) {
  return (
    <div className="flex shrink-0 gap-2">
      {onChangeEnds && (
        <Button
          type="button"
          variant="outline"
          className={`${TOOL} min-w-0 flex-1`}
          disabled={isDisabled}
          onClick={onChangeEnds}
        >
          <ArrowLeftRight />
          Change ends
        </Button>
      )}
      <Button
        type="button"
        variant="outline"
        className={`${TOOL} min-w-0 flex-1`}
        disabled={isDisabled}
        onClick={onSwitchServer}
      >
        <Repeat />
        Switch server
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="outline"
              aria-label="More court tools"
              title="More court tools"
              className={`${TOOL} w-12 shrink-0 px-0`}
            />
          }
        >
          <Ellipsis className="size-5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" side="top" className="w-52">
          <DropdownMenuItem
            className="min-h-10"
            disabled={isDisabled}
            onClick={onClear}
          >
            <Eraser />
            Clear players
          </DropdownMenuItem>
          {club && isDoubles && <BalanceTeamsButton club={club} asMenuItem />}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
