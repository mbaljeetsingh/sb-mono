import { Link } from '@tanstack/react-router';
import { ArrowLeft, Film } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { MatchNotFoundScreen } from '@/features/match/match-not-found-screen';
import { errorMessage } from '@/lib/errors';
import { RenderWorkspace } from './render-workspace';
import { hasSavedAnchors } from './use-anchors';
import { useRecording } from './use-recording';
import { type ReplayMatch, useReplayMatch } from './use-replay-match';
import { VideoPicker } from './video-picker';

function RenderHeader({
  matchId,
  match,
}: {
  matchId: string;
  match: ReplayMatch | null;
}) {
  const teams = match?.themeProps.teamNames;
  return (
    <header className="flex items-center gap-3">
      <Button
        variant="secondary"
        size="icon"
        aria-label="Back to match"
        className="size-10 shrink-0 rounded-full"
        render={<Link to="/m/$id" params={{ id: matchId }} />}
      >
        <ArrowLeft />
      </Button>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            Render video
          </h1>
          <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-fg-muted">
            Beta
          </span>
        </div>
        {teams && (
          <p className="truncate text-sm font-medium">
            <span className="text-team-a-text">{teams.a || 'Team A'}</span>
            <span className="text-fg-subtle"> v </span>
            <span className="text-team-b-text">{teams.b || 'Team B'}</span>
          </p>
        )}
      </div>
    </header>
  );
}

function PickVideo({
  isReady,
  onFiles,
}: {
  isReady: boolean;
  onFiles: (files: File[]) => void;
}) {
  return (
    <section className="flex flex-col items-center rounded-3xl border-2 border-dashed border-border-strong px-6 py-14 text-center sm:py-16">
      <span className="mb-5 flex size-14 items-center justify-center rounded-full bg-secondary">
        <Film className="size-6" />
      </span>
      <h2 className="text-lg font-semibold">Choose your match video</h2>
      <p className="mt-2 mb-6 max-w-md text-sm leading-relaxed text-fg-muted">
        It stays on this device, nothing is uploaded. Filmed the whole session?
        Select every video and the one that matches this match’s timing loads
        automatically.
      </p>
      <VideoPicker
        size="lg"
        disabled={!isReady}
        className="h-12 px-6 text-[15px] font-semibold"
        onFiles={onFiles}
      >
        {isReady ? 'Choose video' : 'Loading match…'}
      </VideoPicker>
    </section>
  );
}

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

  if (result.status === 'missing') return <MatchNotFoundScreen inShell />;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-3 pt-4 pb-16 sm:px-4 sm:pt-6">
      <RenderHeader matchId={matchId} match={match} />

      {result.status === 'error' && (
        <p className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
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
        <PickVideo
          isReady={match !== null}
          onFiles={(files) => void onFiles(files)}
        />
      )}
    </div>
  );
}
