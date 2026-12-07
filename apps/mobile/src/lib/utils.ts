import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// The score sizes (text-score-*, from the tokens) are font sizes. Unknown to
// tailwind-merge, they would be read as text colours and dropped by any later
// text-<colour> class in the same cn() call.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [
        {
          text: [
            'score-xs',
            'score-sm',
            'score-md',
            'score-lg',
            'score-xl',
            'score-2xl',
          ],
        },
      ],
    },
  },
});

/** The `cn` React Native Reusables components import (`@/lib/utils`). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
