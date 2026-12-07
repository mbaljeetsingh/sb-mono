import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { useDynamicUrls } from '@/data/dynamic-urls';
import { BindList } from './bind-list';
import { NowShowing } from '@/features/profile/now-showing';
import { ObsUrlCard } from './obs-url-card';
import { RenameField } from '@/features/profile/rename-field';
import { useDynamicUrlActions } from './use-dynamic-url-actions';

/** /d/{id}: name a dynamic URL, copy it, and choose what's on air. */
export function DynamicUrlScreen({ dynamicId }: { dynamicId: string }) {
  const { ownerId, urls, query } = useDynamicUrls();
  const actions = useDynamicUrlActions(ownerId ?? '');
  const url = urls.find((u) => u.id === dynamicId);

  if (!ownerId || !url) {
    if (!query.isSuccess) return null;
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-sm text-fg-muted">
          This OBS URL doesn't exist, or belongs to another account.
        </p>
        <Button className="mt-4" render={<Link to="/profile" />}>
          Go to your OBS URLs
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 pt-4 pb-10">
      <header>
        <h1 className="text-xl font-semibold">{url.name}</h1>
        <p className="mt-1 text-sm text-fg-muted">
          One OBS link. Point it at whichever match should be on air.
        </p>
      </header>
      <ObsUrlCard dynamicId={url.id} />
      <RenameField key={url.id} url={url} onRename={actions.rename} />
      <Section title="Now showing">
        <NowShowing
          matchId={url.current_match_id}
          onClear={() => void actions.clear(url)}
        />
      </Section>
      <Section title="Your matches: tap to put on air">
        <BindList
          ownerId={ownerId}
          onAirId={url.current_match_id}
          onPutOnAir={(matchId) => void actions.putOnAir(url, matchId)}
        />
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-[11px] font-semibold tracking-[0.06em] text-fg-subtle uppercase">
        {title}
      </h2>
      {children}
    </section>
  );
}
