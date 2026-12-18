import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef } from 'react';
import { Animated, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hap } from '../hap';
import { useNow } from '../hooks';
import { fmtClock } from '../lib/dates';
import type { RestState } from '../lib/store';
import { C, F, R } from '../theme';
import { Ring } from './charts';
import { PressScale, Txt } from './ui';

export function RestTimer({ rest, nextLabel, onSkip, onAdjust }: { rest: RestState; nextLabel?: string; onSkip: () => void; onAdjust: (d: number) => void }) {
  const now = useNow(200);
  const insets = useSafeAreaInsets();
  const slide = useRef(new Animated.Value(0)).current;
  const fired = useRef<number | null>(null);
  const remaining = Math.max(0, Math.ceil((rest.endsAt - now) / 1000));
  const done = remaining <= 0;

  useEffect(() => { Animated.spring(slide, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 7 }).start(); }, [slide]);

  useEffect(() => {
    if (!done || fired.current === rest.endsAt) return;
    fired.current = rest.endsAt;
    // if the app was reopened long after the timer ended, don't buzz, just dismiss
    if (Date.now() - rest.endsAt > 8000) { onSkip(); return; }
    hap.restDone();
    const id = setTimeout(onSkip, 1600);
    return () => clearTimeout(id);
  }, [done, rest.endsAt, onSkip]);

  const progress = rest.total > 0 ? remaining / rest.total : 0;
  return (
    <Animated.View
      style={{
        position: 'absolute', left: 12, right: 12, bottom: 12 + insets.bottom, backgroundColor: '#17171FF2', borderRadius: 28, borderWidth: 1.4,
        borderColor: done ? C.green : C.red + '88', padding: 16, flexDirection: 'row', alignItems: 'center', zIndex: 20,
        opacity: slide, transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [80, 0] }) }],
        shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 20, elevation: 14,
      }}
    >
      <Ring size={92} stroke={9} progress={done ? 1 : progress} animated={false} colors={done ? [C.green, C.teal] : [C.red, C.orange]}>
        <Text style={{ fontFamily: F.display, fontSize: done ? 22 : 28, color: done ? C.green : C.text }}>{done ? 'GO!' : fmtClock(remaining)}</Text>
      </Ring>
      <View style={{ flex: 1, marginLeft: 16 }}>
        <Txt v="label" color={done ? C.green : C.red}>{done ? 'Rest complete' : 'Resting'}</Txt>
        <Txt v="h2" numberOfLines={1} style={{ marginTop: 2 }}>{nextLabel ?? rest.label}</Txt>
        <View style={{ flexDirection: 'row', marginTop: 10, alignItems: 'center' }}>
          <PressScale onPress={() => onAdjust(-15)} style={{ paddingHorizontal: 12, height: 36, borderRadius: R.sm, backgroundColor: C.surface3, justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.bold, color: C.text, fontSize: 13 }}>-15s</Text>
          </PressScale>
          <PressScale onPress={() => onAdjust(15)} style={{ paddingHorizontal: 12, height: 36, borderRadius: R.sm, backgroundColor: C.surface3, justifyContent: 'center', marginLeft: 8 }}>
            <Text style={{ fontFamily: F.bold, color: C.text, fontSize: 13 }}>+15s</Text>
          </PressScale>
          <PressScale onPress={onSkip} style={{ paddingHorizontal: 14, height: 36, borderRadius: R.sm, backgroundColor: C.red, justifyContent: 'center', marginLeft: 8, flexDirection: 'row', alignItems: 'center' }}>
            <Ionicons name="play-skip-forward" size={14} color="#fff" style={{ marginRight: 6 }} />
            <Text style={{ fontFamily: F.bold, color: '#fff', fontSize: 13 }}>Skip</Text>
          </PressScale>
        </View>
      </View>
    </Animated.View>
  );
}
