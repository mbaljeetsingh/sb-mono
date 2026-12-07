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
  // Dev tooling only. Reads import.meta.env directly because src/env.ts (the
  // Zod-validated VITE_* reader) doesn't exist yet; move it there once it does.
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
