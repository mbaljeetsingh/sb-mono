import { toast } from '@/components/ui/toast';
import { useFileDrop } from '@/hooks/use-file-drop';

/** Another video dropped anywhere on the page takes the place of this one. */
export function DropToChange({
  isSaving,
  onFiles,
}: {
  isSaving: boolean;
  onFiles: (files: File[]) => void;
}) {
  const isDropping = useFileDrop((files) => {
    if (isSaving) toast.info('Still saving. Drop it again once that’s done.');
    else onFiles(files);
  });
  if (!isDropping || isSaving) return null;
  return (
    <p className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-primary text-lg font-bold text-primary-foreground opacity-90">
      Drop it to change the video
    </p>
  );
}
