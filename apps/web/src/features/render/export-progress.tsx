import { Progress } from '@/components/ui/progress';

/** Overlay capture then encode, as one bar. */
export function ExportProgress({ ratio }: { ratio: number }) {
  return (
    <div className="space-y-2 rounded-md border border-border bg-background px-3 py-2 font-mono text-xs text-fg-muted">
      <div>
        {ratio < 0.2 ? 'Drawing the score overlay…' : 'Encoding video…'}{' '}
        {Math.round(ratio * 100)}%
      </div>
      <Progress aria-label="Render progress" value={ratio * 100} />
    </div>
  );
}

export function UnsupportedNote() {
  return (
    <p className="rounded-md border border-warning/40 bg-warning-soft px-3 py-2 text-xs text-warning">
      This browser can’t encode video (WebCodecs is missing). Syncing and
      preview still work here — open this page in a recent Chrome, Edge or
      Safari to export.
    </p>
  );
}
