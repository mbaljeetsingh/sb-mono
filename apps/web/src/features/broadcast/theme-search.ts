import { z } from 'zod';

/** `?theme=` pins one look on a broadcast link, over the match's choice. */
export const themeSearchSchema = z.object({
  theme: z.string().optional().catch(undefined),
});
