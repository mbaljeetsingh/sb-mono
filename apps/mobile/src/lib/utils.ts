import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** The `cn` React Native Reusables components import (`@/lib/utils`). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
