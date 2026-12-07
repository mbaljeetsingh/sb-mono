import { Link } from '@tanstack/react-router';
import { ArrowLeft, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { MatchNotFoundScreen } from '@/features/match/match-not-found-screen';
import { errorMessage } from '@/lib/errors';
import { RenderWorkspace } from './render-workspace';
import { hasSavedAnchors } from './use-anchors';
import { useRecording } from './use-recording';
import { useReplayMatch } from './use-replay-match';
import { VideoPicker } from './video-picker';

/**
 * Post-game render: pick a local recording, sync it to the event log game by
 * game, and export the full match or highlight clips with the score burned
 * in. Everything runs in the browser; the video is never uploaded.
 */
export function RenderScreen({ matchId }: { matchId: string }) {
  const result = useReplayMatch(matchId);
  const match = result.status === 'ready' ? result.match : null;
  const { recording, pick } = useRecording(match?.window ?? null);

  const onFiles = async (files: File[]) => {
    const key = await pick(files);
    if (key && hasSavedAnchors(matchId, key)) {
      toast.info('Restored sync points from your last session');
    }
  };

  if (result.status === 'missing') return <MatchNotFoundScreen />;

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4">
      <header className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Back to match"
          render={<Link to="/m/$id" params={{ id: matchId }} />}
        >
          <ArrowLeft />
        </Button>
        <h1 className="text-lg font-semibold tracking-tight">Render video</h1>
        <span className="rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold tracking-wider text-fg-muted uppercase">
          Beta
        </span>
      </header>

      {result.status === 'error' && (
        <p className="rounded-md border border-destructive/40 px-3 py-2 text-sm text-destructive">
          Couldn’t load this match’s events: {errorMessage(result.error)}
        </p>
      )}

      {match && recording ? (
        <RenderWorkspace
          key={recording.key}
          matchId={matchId}
          match={match}
          recording={recording}
          onFiles={(files) => void onFiles(files)}
        />
      ) : (
        <section className="rounded-lg border border-dashed border-border-strong bg-surface p-10 text-center">
          <Upload className="mx-auto mb-3 size-8 text-fg-subtle" />
          <p className="mb-1 text-sm font-medium">Choose your match video</p>
          <p className="mx-auto mb-4 max-w-md text-xs text-fg-muted">
            It stays on this device — nothing is uploaded. Filmed the whole
            session? Select every video and the one matching this match’s timing
            loads automatically.
          </p>
          <VideoPicker
            disabled={!match}
            onFiles={(files) => void onFiles(files)}
          >
            {match ? 'Choose video' : 'Loading match…'}
          </VideoPicker>
        </section>
      )}
    </div>
  );
}
