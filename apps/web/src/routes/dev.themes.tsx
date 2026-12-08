import { createFileRoute, notFound } from '@tanstack/react-router';
import { z } from 'zod';
import {
  ThemeFullSize,
  ThemeGallery,
} from '@/features/theme-gallery/theme-gallery';

const searchSchema = z.object({
  sample: z.string().optional(),
  theme: z.string().optional(),
});

export const Route = createFileRoute('/dev/themes')({
  validateSearch: searchSchema,
  // Dev tooling only: Vite's own DEV flag, not app config, so not via env.ts.
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  component: DevThemes,
});

function DevThemes() {
  const { sample = 'preview', theme } = Route.useSearch();
  return theme ? (
    <ThemeFullSize sampleId={sample} themeId={theme} />
  ) : (
    <ThemeGallery sampleId={sample} />
  );
}
