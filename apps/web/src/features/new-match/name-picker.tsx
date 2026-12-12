import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
} from '@/components/ui/popover';
import { NamePickerList, type NamePickerListProps } from './name-picker-list';

// Where a tapped box asks for a name. A bottom drawer on compact layouts, so
// the keyboard pushes it up rather than covering it; a popover beside the
// box on tablets and desktops.

type NamePickerProps = NamePickerListProps & {
  /** The field being filled; a new one starts the list afresh. */
  slot: string;
  isOpen: boolean;
  isCompact: boolean;
  anchor: HTMLElement | null;
  title: string;
  description: string;
  onClose: () => void;
};

export function NamePicker({
  slot,
  isOpen,
  isCompact,
  anchor,
  title,
  description,
  onClose,
  ...list
}: NamePickerProps) {
  const onOpenChange = (open: boolean) => {
    if (!open) onClose();
  };
  // Keyed by the box, so each opening starts from that box's name.
  const body = <NamePickerList key={`${slot}:${list.initialName}`} {...list} />;
  if (isCompact) {
    return (
      <Drawer open={isOpen} onOpenChange={onOpenChange}>
        <DrawerContent className="mx-auto max-w-lg pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <DrawerHeader className="pb-2 text-left">
            <DrawerTitle>{title}</DrawerTitle>
            <DrawerDescription>{description}</DrawerDescription>
          </DrawerHeader>
          <div className="px-3 pb-2">{body}</div>
        </DrawerContent>
      </Drawer>
    );
  }
  return (
    <Popover open={isOpen} onOpenChange={onOpenChange}>
      <PopoverContent
        anchor={anchor ?? undefined}
        side="right"
        align="center"
        sideOffset={12}
        // No taller than the screen allows: the list scrolls inside.
        className="max-h-(--available-height) w-80 gap-2 overflow-hidden p-2"
      >
        <PopoverHeader className="px-2 pt-1">
          <PopoverTitle>{title}</PopoverTitle>
          <PopoverDescription>{description}</PopoverDescription>
        </PopoverHeader>
        {body}
      </PopoverContent>
    </Popover>
  );
}
