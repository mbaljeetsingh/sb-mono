import type { ReactNode } from 'react';
import { BottomSheet, BottomSheetHeader } from '@/components/bottom-sheet';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useIsCompact } from '@/hooks/use-layout-mode';

type ResponsiveDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  /** The actions under the body: the dialog's footer, or a row of equal
   *  buttons at the foot of the sheet. */
  footer?: ReactNode;
  /** False while work runs that closing would cut short. */
  dismissible?: boolean;
  /** The centred dialog's classes; the sheet has its own. */
  className?: string;
  /** The centred dialog's header classes. */
  headerClassName?: string;
  /** Wraps the body in a div with these classes in the centred dialog (a
   *  scrolling area under a fixed title); the sheet scrolls as a whole. */
  bodyClassName?: string;
  children: ReactNode;
};

/**
 * A dialog that is a bottom sheet on phones (compact layouts, either way
 * up), where it swipes down to close, and a centred dialog on tablets and
 * desktops. Crossing the breakpoint while open swaps one for the other.
 */
export function ResponsiveDialog({
  open,
  onOpenChange,
  title,
  description,
  footer,
  dismissible,
  className,
  headerClassName,
  bodyClassName,
  children,
}: ResponsiveDialogProps) {
  const isCompact = useIsCompact();
  if (isCompact) {
    return (
      <BottomSheet
        open={open}
        onOpenChange={onOpenChange}
        dismissible={dismissible}
      >
        <BottomSheetHeader title={title} description={description} />
        <div className="flex flex-col gap-4">{children}</div>
        {footer && (
          <div className="mt-6 grid auto-cols-fr grid-flow-col gap-2">
            {footer}
          </div>
        )}
      </BottomSheet>
    );
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(next: boolean) => onOpenChange(next)}
      dismissible={dismissible ?? true}
    >
      <DialogContent className={className}>
        <DialogHeader className={headerClassName}>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {bodyClassName ? (
          <div className={bodyClassName}>{children}</div>
        ) : (
          children
        )}
        {footer && <DialogFooter>{footer}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}
