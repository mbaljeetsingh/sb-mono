import { cn } from 'cn';
import { assessRecordingFit, type RecordingTime } from '@/lib/video-metadata';

type FitBannerProps = {
  time: RecordingTime | null;
  durationMs: number;
  window: { startMs: number; endMs: number } | null;
};

const stamp = (ms: number) =>
  new Date(ms).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
const clock = (ms: number) =>
  new Date(ms).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });

/** "Is this the right file?" from the camera's own timestamps. A hint, never
 *  a blocker: clocks skew and metadata gets stripped. */
export function FitBanner({ time, durationMs, window }: FitBannerProps) {
  const fit = assessRecordingFit(
    time,
    durationMs,
    window?.startMs ?? null,
    window?.endMs ?? null
  );
  if (!fit || !window) return null;
  const filmed = `${stamp(fit.recStartMs)}–${clock(fit.recEndMs)}`;
  const played = `${stamp(window.startMs)}–${clock(window.endMs)}`;
  // A file's modified date resets on some copies; hedge mismatches from it.
  const hedge =
    fit.source === 'file'
      ? ' (going by the file’s modified date, which copying can reset)'
      : '';
  const text =
    fit.verdict === 'likely'
      ? `Timing checks out — filmed ${filmed}, this match ran ${played}${hedge}.`
      : fit.verdict === 'partial'
        ? `This recording covers ~${Math.round(fit.coverage * 100)}% of the match — filmed ${filmed}, match ran ${played}${hedge}. Fine if the camera stopped early.`
        : `This may be the wrong file — filmed ${filmed}, but this match was played ${played}${hedge}.`;
  return (
    <p
      className={cn(
        'rounded-md border px-3 py-2 text-xs',
        fit.verdict === 'likely'
          ? 'border-success/40 bg-success-soft text-success'
          : 'border-warning/40 bg-warning-soft text-warning'
      )}
    >
      {text}
    </p>
  );
}
