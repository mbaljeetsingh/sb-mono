import { Progress } from '@/components/ui/progress';

export function ExportProgress({ ratio }: { ratio: number }) {
  return (
    <div className="space-y-2 rounded-2xl bg-secondary/60 px-3.5 py-3 text-sm text-fg-muted">
      <div className="flex justify-between">
        <span>
          {ratio < 0.2 ? 'Drawing the score overlay…' : 'Encoding video…'}
        </span>
        <span className="font-semibold text-foreground tabular-nums">
          {Math.round(ratio * 100)}%
        </span>
      </div>
      <Progress aria-label="Render progress" value={ratio * 100} />
    </div>
  );
}

export function UnsupportedNote() {
  return (
    <p className="rounded-2xl bg-warning-soft px-3.5 py-2.5 text-sm text-warning">
      This browser can’t encode video (WebCodecs is missing). Syncing and
      preview still work here. Open it in a recent Chrome, Edge, Safari or
      desktop Firefox to export.
    </p>
  );
}
