// How the match lists date a match, the same on the web and in the Expo app.

const MINUTE = 60_000;

/** "just now", "5m ago", "3h ago", "2d ago", then the locale date. */
export function formatRelativeTime(
  value: string | Date,
  now: Date = new Date()
): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  const minutes = Math.floor((now.getTime() - date.getTime()) / MINUTE);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString();
}
