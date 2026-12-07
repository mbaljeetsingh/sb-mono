import { SPORT_ICON_PATHS } from '@sb/themes-react/sport-icon-paths';
import Svg, { Path } from 'react-native-svg';

/** The sport's mark: the one copy of each shape (@sb/themes-react), drawn
 *  with react-native-svg. Renders nothing for a sport without artwork. */
export function SportIcon({
  sport,
  size = 20,
  color,
}: {
  sport: string | null | undefined;
  size?: number;
  color: string;
}) {
  const path = sport ? SPORT_ICON_PATHS[sport] : undefined;
  if (!path) return null;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Path d={path} fill={color} />
    </Svg>
  );
}
