import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

/** Photo when there is one, otherwise the initial of the name (or email). */
export function UserAvatar({
  name,
  email,
  src,
  size = 'default',
  className,
}: {
  name?: string | null;
  email?: string | null;
  src?: string | null;
  size?: 'sm' | 'default' | 'lg';
  className?: string;
}) {
  const label = name || email || 'User';
  const initial = (name || email || '?').trim().charAt(0).toUpperCase() || '?';
  return (
    <Avatar size={size} className={className}>
      {src && <AvatarImage src={src} alt={label} />}
      <AvatarFallback
        className="bg-secondary font-semibold text-foreground"
        aria-label={label}
      >
        {initial}
      </AvatarFallback>
    </Avatar>
  );
}
