import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { C } from '../theme';

const COLORS = [C.red, C.orange, C.yellow, C.green, C.blue, C.violet, '#ffffff'];
const N = 34;

/** Bursts from the lower-middle of the screen each time `burst` changes (and is > 0). */
export function Confetti({ burst }: { burst: number }) {
  const { width, height } = useWindowDimensions();
  const t = useRef(new Animated.Value(0)).current;
  const parts = useMemo(
    () => Array.from({ length: N }, (_, i) => {
      const ang = (Math.random() * 0.9 + 0.05) * Math.PI;
      const sp = 160 + Math.random() * 260;
      return {
        dx: Math.cos(ang) * sp * (Math.random() > 0.5 ? 1 : -1) * 0.9,
        up: Math.sin(ang) * sp * 1.15,
        fall: 220 + Math.random() * 260,
        rot: (Math.random() - 0.5) * 900,
        color: COLORS[i % COLORS.length],
        size: 6 + Math.random() * 7,
        long: Math.random() > 0.5,
      };
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [burst],
  );
  useEffect(() => {
    if (burst <= 0) return;
    t.setValue(0);
    Animated.timing(t, { toValue: 1, duration: 1700, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [burst, t]);
  if (burst <= 0) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 50 }]}>
      {parts.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute', left: width / 2, top: height * 0.62, width: p.size, height: p.long ? p.size * 2.2 : p.size, borderRadius: 2, backgroundColor: p.color,
            opacity: t.interpolate({ inputRange: [0, 0.1, 0.8, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, p.dx] }) },
              { translateY: t.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, -p.up, p.fall - p.up * 0.2] }) },
              { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', p.rot + 'deg'] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}
