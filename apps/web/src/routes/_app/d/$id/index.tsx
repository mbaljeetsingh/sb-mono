import { createFileRoute } from '@tanstack/react-router';
import { DynamicUrlScreen } from '@/features/dynamic/dynamic-url-screen';

// Signed-in only: /d/ is not a public prefix in lib/access.ts.
export const Route = createFileRoute('/_app/d/$id/')({
  head: () => ({ meta: [{ title: 'OBS URL · Scoreboard' }] }),
  component: DynamicUrlRoute,
});

function DynamicUrlRoute() {
  const { id } = Route.useParams();
  return <DynamicUrlScreen dynamicId={id} />;
}
