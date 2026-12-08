import { Text as RNText } from 'react-native';

import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** "Arjun / Ravi v Dev / Sam", each in its team's colour. The spans are
 *  plain RN text so they inherit the heading's size and weight. */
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
      <RNText className="text-team-a-text">{a}</RNText>
      <RNText className="text-foreground"> v </RNText>
      <RNText className="text-team-b-text">{b}</RNText>
    </Text>
  );
}
