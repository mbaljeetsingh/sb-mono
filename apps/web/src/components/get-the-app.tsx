import { isNative } from '@/lib/native';
import { STORE_URLS } from '@/lib/stores';
import { cn } from '@/lib/utils';

// Apple's and Google's own badge artwork (public/badges/), as both stores
// require. Google's PNG carries its own clear margin (about 7.5% a side), so
// it's drawn larger and pulled in to sit the same size as Apple's.
const BADGES = [
  {
    href: STORE_URLS.ios,
    src: '/badges/app-store.svg',
    alt: 'Download on the App Store',
    size: 'h-9',
  },
  {
    href: STORE_URLS.android,
    src: '/badges/google-play.png',
    alt: 'Get it on Google Play',
    size: '-my-[0.36rem] -mx-[0.36rem] h-[3.1rem]',
  },
];

/** The store badges. Hidden inside the native shell, which is the app. */
export function GetTheApp({ className }: { className?: string }) {
  if (isNative) return null;
  return (
    <div className={cn('flex items-center gap-2', className)}>
      {BADGES.map((badge) => (
        <a
          key={badge.alt}
          href={badge.href}
          target="_blank"
          rel="noopener noreferrer"
        >
          <img
            src={badge.src}
            alt={badge.alt}
            className={cn(badge.size, 'w-auto')}
          />
        </a>
      ))}
    </div>
  );
}
