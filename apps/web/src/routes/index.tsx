import { createFileRoute } from '@tanstack/react-router';

import { Button } from '@/components/ui/button';

export const Route = createFileRoute('/')({
  component: Home,
});

// Placeholder until the landing page is ported from apps/app/pages/index.vue.
function Home() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">Scoreboard</h1>
      <p className="text-muted-foreground">React port in progress.</p>
      <Button>Start a match</Button>
    </main>
  );
}
