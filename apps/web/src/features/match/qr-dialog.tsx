import { Clipboard } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { useClipboard } from '@/hooks/use-clipboard';

export type QrTarget = {
  url: string;
  title: string;
  description?: string;
  /** Grants scoring: flagged so nobody casts it to a screen. */
  isSensitive?: boolean;
};

/** A large scannable code for one URL, with the URL and Copy beneath it. A
 *  bottom sheet on phones. Stays mounted without a target, so the sheet
 *  slides in when the first one arrives. */
export function QrDialog({
  open,
  onOpenChange,
  target,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: QrTarget | null;
}) {
  return (
    <ResponsiveDialog
      open={open && target !== null}
      onOpenChange={onOpenChange}
      title={
        <span className="flex items-center gap-2">
          {target?.title}
          {target?.isSensitive && (
            <span className="rounded-sm bg-warning-soft px-1.5 py-0.5 text-[10px] font-bold tracking-[0.06em] text-warning">
              Sensitive
            </span>
          )}
        </span>
      }
      description={target?.description}
      className="sm:max-w-sm"
    >
      {target && <QrBody target={target} />}
    </ResponsiveDialog>
  );
}

function QrBody({ target }: { target: QrTarget }) {
  const { copy } = useClipboard();
  const onCopy = async () => {
    if (await copy(target.url)) toast.success(`${target.title} URL copied`);
    else toast.error("Couldn't copy — select the URL instead");
  };
  return (
    <div className="flex flex-col items-center gap-4">
      {/* Level H so it still scans across a room or through a zoom. */}
      <div className="rounded-md bg-white p-3 shadow-sm">
        <QRCodeSVG value={target.url} size={240} level="H" marginSize={0} />
      </div>
      <div className="w-full rounded-md border border-border bg-surface px-3 py-2 font-mono text-[11px] break-all text-fg-muted">
        {target.url}
      </div>
      <Button
        variant="secondary"
        className="w-full"
        onClick={() => void onCopy()}
      >
        <Clipboard />
        Copy URL
      </Button>
    </div>
  );
}
