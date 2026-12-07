import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** "Arjun / Ravi v Dev / Sam", each in its team's colour. */
export function TeamsHeading({
  a,
  b,
  className,
}: {
  a: string;
  b: string;
  className?: string;
}) {
  return (
    <Text
      accessibilityRole="header"
      className={cn('font-bold tracking-tight', className)}
    >
      <Text className="text-team-a-text">{a}</Text>
      <Text className="text-foreground"> v </Text>
      <Text className="text-team-b-text">{b}</Text>
    </Text>
  );
}
