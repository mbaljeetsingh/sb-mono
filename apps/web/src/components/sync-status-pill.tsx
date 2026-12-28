import { CloudOff, CloudUpload } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

/** Unsynced match events, shown only while there are some. */
export function SyncStatusPill({
  pending,
  isOnline,
}: {
  pending: number;
  isOnline: boolean;
}) {
  if (pending <= 0) return null;
  return (
    <Badge
      variant="outline"
      className={cn(
        isOnline
          ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
          : 'border-destructive/40 bg-destructive/10 text-destructive'
      )}
    >
      {isOnline ? (
        <CloudUpload data-icon="inline-start" />
      ) : (
        <CloudOff data-icon="inline-start" />
      )}
      {isOnline ? `Syncing ${pending}` : `Offline — ${pending}`}
      {!isOnline && <span className="max-[360px]:sr-only"> queued</span>}
    </Badge>
  );
}
