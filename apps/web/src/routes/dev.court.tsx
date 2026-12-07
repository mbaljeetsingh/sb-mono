import { createFileRoute, notFound } from '@tanstack/react-router';
import { CourtGallery } from '@/features/court-gallery/court-gallery';
import { courtSearchSchema } from '@/features/court-gallery/court-search';

export const Route = createFileRoute('/dev/court')({
  validateSearch: courtSearchSchema,
  // Dev tooling only: Vite's own DEV flag, not app config, so not via env.ts.
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  component: DevCourt,
});

function DevCourt() {
  return <CourtGallery search={Route.useSearch()} />;
}
