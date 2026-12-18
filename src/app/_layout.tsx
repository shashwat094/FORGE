import { Anton_400Regular } from '@expo-google-fonts/anton';
import { DMSans_400Regular, DMSans_500Medium, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useHydrated } from '../hooks';
import { initNotifications } from '../lib/notify';
import { useStore } from '../lib/store';
import { C } from '../theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Anton_400Regular, DMSans_400Regular, DMSans_500Medium, DMSans_700Bold });
  const hydrated = useHydrated();
  const onboarded = useStore((s) => s.onboarded);
  const ready = fontsLoaded && hydrated;

  useEffect(() => { void initNotifications(); }, []);
  useEffect(() => { if (ready) SplashScreen.hideAsync().catch(() => undefined); }, [ready]);

  if (!ready) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'slide_from_right' }}>
        <Stack.Protected guard={onboarded}>
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
          <Stack.Screen name="workout" options={{ gestureEnabled: false, animation: 'slide_from_bottom' }} />
          <Stack.Screen name="summary" options={{ gestureEnabled: false, animation: 'fade' }} />
          <Stack.Screen name="body-log" options={{ presentation: 'transparentModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="history" />
          <Stack.Screen name="import" />
          <Stack.Screen name="profile-edit" />
          <Stack.Screen name="developer" />
          <Stack.Screen name="exercise/[id]" />
          <Stack.Screen name="day/[id]" />
        </Stack.Protected>
        <Stack.Protected guard={!onboarded}>
          <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
        </Stack.Protected>
      </Stack>
    </SafeAreaProvider>
  );
}
