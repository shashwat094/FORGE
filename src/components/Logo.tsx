import React, { useRef } from 'react';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

let counter = 0;

/** The Forge mark: a hexagonal plate with a cut-steel F. */
export function Logo({ size = 64 }: { size?: number }) {
  const id = useRef('forge-logo-' + ++counter).current; // unique per instance so hidden copies can't break the gradient
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FF3D2E" />
          <Stop offset="1" stopColor="#FF9F1C" />
        </LinearGradient>
      </Defs>
      <Path d="M50 4 L90 27 L90 73 L50 96 L10 73 L10 27 Z" fill={`url(#${id})`} />
      <Path d="M50 11 L83.5 30.5 L83.5 69.5 L50 89 L16.5 69.5 L16.5 30.5 Z" fill="#0B0B10" opacity={0.16} />
      <Path d="M33 29 H69 L63.5 40 H47 V46.5 H61 L56 57 H47 V73 H33 Z" fill="#0B0B10" />
    </Svg>
  );
}
