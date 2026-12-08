import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { encode } from 'uqr';

/** A QR code, dark on white with a quiet zone, drawn as one SVG path. */
export function QrCode({
  value,
  size,
  label = 'QR code',
}: {
  value: string;
  size: number;
  label?: string;
}) {
  const { path, count } = useMemo(() => {
    const { data, size: n } = encode(value, { border: 0 });
    let d = '';
    data.forEach((row, y) => {
      row.forEach((on, x) => {
        if (on) d += `M${x} ${y}h1v1h-1z`;
      });
    });
    return { path: d, count: n };
  }, [value]);
  const pad = 2;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      className="rounded-2xl bg-white p-2"
    >
      <Svg
        width={size}
        height={size}
        viewBox={`${-pad} ${-pad} ${count + 2 * pad} ${count + 2 * pad}`}
      >
        <Path d={path} fill="#0a0d0b" />
      </Svg>
    </View>
  );
}
