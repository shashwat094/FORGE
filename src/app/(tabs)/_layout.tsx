import { Ionicons } from '@expo/vector-icons';
import { Tabs, useRouter } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressScale } from '../../components/ui';
import { useNow } from '../../hooks';
import { fmtClock } from '../../lib/dates';
import { useStore } from '../../lib/store';
import { C, F } from '../../theme';

const ICONS: Record<string, [string, string]> = {
  index: ['home', 'home-outline'], plan: ['calendar', 'calendar-outline'], progress: ['stats-chart', 'stats-chart-outline'], account: ['person', 'person-outline'],
};

function MiniBar({ bottom }: { bottom: number }) {
  const router = useRouter();
  const active = useStore((s) => s.active);
  const now = useNow(1000);
  if (!active) return null;
  const done = active.session.exercises.reduce((a, e) => a + e.sets.filter((x) => x.done).length, 0);
  return (
    <PressScale onPress={() => router.push('/workout')} style={{ position: 'absolute', left: 14, right: 14, bottom, backgroundColor: C.red, borderRadius: 18, paddingHorizontal: 16, height: 52, flexDirection: 'row', alignItems: 'center', elevation: 12 }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#fff', marginRight: 12 }} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.bold, color: '#fff', fontSize: 14 }} numberOfLines={1}>{active.session.dayName} in progress</Text>
        <Text style={{ fontFamily: F.body, color: '#FFE3DF', fontSize: 11 }}>{fmtClock((now - active.session.start) / 1000)} | {done} sets done</Text>
      </View>
      <Text style={{ fontFamily: F.bold, color: '#fff', fontSize: 13 }}>RESUME</Text>
      <Ionicons name="chevron-forward" size={18} color="#fff" />
    </PressScale>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const barH = 62 + insets.bottom;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Tabs
        screenOptions={({ route }) => ({
          headerShown: false,
          sceneStyle: { backgroundColor: C.bg },
          tabBarActiveTintColor: C.red,
          tabBarInactiveTintColor: C.dim,
          tabBarLabelStyle: { fontFamily: F.bold, fontSize: 10, letterSpacing: 0.6 },
          tabBarStyle: { position: 'absolute', backgroundColor: '#101017F5', borderTopColor: C.border, borderTopWidth: 1, height: barH, paddingTop: 8, paddingBottom: insets.bottom + 4, elevation: 0 },
          tabBarIcon: ({ color, focused, size }) => {
            const pair = ICONS[route.name] ?? ['ellipse', 'ellipse-outline'];
            return <Ionicons name={(focused ? pair[0] : pair[1]) as keyof typeof Ionicons.glyphMap} size={size} color={String(color)} />;
          },
        })}
      >
        <Tabs.Screen name="index" options={{ title: 'HOME' }} />
        <Tabs.Screen name="plan" options={{ title: 'PLAN' }} />
        <Tabs.Screen name="progress" options={{ title: 'PROGRESS' }} />
        <Tabs.Screen name="account" options={{ title: 'ACCOUNT' }} />
      </Tabs>
      <MiniBar bottom={barH + 8} />
    </View>
  );
}
