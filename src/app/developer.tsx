import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import { Alert, Linking, ScrollView, Text, View } from 'react-native';
import { Logo } from '../components/Logo';
import { Button, Card, FadeIn, PressScale, Row, Screen, SectionTitle, Sheet, SwitchRow, Txt } from '../components/ui';
import { hap } from '../hap';
import { APP_NAME, APP_TAGLINE, APP_VERSION, DEVELOPER } from '../config';
import { useStore } from '../lib/store';
import { C, F } from '../theme';
import type { IconName } from '../components/ui';

export default function Developer() {
  const router = useRouter();
  const devMode = useStore((s) => s.devMode);
  const setDevMode = useStore((s) => s.setDevMode);
  const sessions = useStore((s) => s.sessions);
  const body = useStore((s) => s.body);
  const plans = useStore((s) => s.plans);
  const taps = useRef(0);
  const [raw, setRaw] = useState<string | null>(null);

  const tapVersion = () => {
    taps.current += 1;
    if (taps.current >= 7 && !devMode) { taps.current = 0; hap.success(); setDevMode(true); Alert.alert('Developer tools unlocked', 'The tools section is now visible.'); }
    else if (taps.current >= 3 && !devMode) hap.light();
  };
  const open = (url: string) => Linking.openURL(url).catch(() => Alert.alert('Cannot open link', url));
  const diag = () => JSON.stringify({
    app: APP_NAME, version: APP_VERSION, expo: Constants.expoConfig?.sdkVersion, plans: plans.length, sessions: sessions.length, body: body.length,
    demoSessions: sessions.filter((s) => s.demo).length, storeBytes: useStore.getState().exportData().length,
  }, null, 2);

  return (
    <Screen back title="Developer">
      <FadeIn>
        <LinearGradient colors={['#2A1512', '#14141C']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 26, padding: 22, borderWidth: 1, borderColor: C.red + '55', marginTop: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <LinearGradient colors={[C.red, C.orange]} style={{ width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: F.display, fontSize: 36, color: '#fff' }}>{DEVELOPER.name.charAt(0)}</Text>
            </LinearGradient>
            <View style={{ flex: 1, marginLeft: 16 }}>
              <Txt v="display" style={{ fontSize: 30 }}>{DEVELOPER.name}</Txt>
              <Txt v="small" color={C.red} style={{ fontFamily: F.bold }}>{DEVELOPER.role}</Txt>
              <Txt v="small">@{DEVELOPER.handle}</Txt>
            </View>
          </View>
          <Txt v="body" style={{ marginTop: 14 }} color="#D8D8E0">{DEVELOPER.bio}</Txt>
        </LinearGradient>
      </FadeIn>

      <SectionTitle title="Find me" />
      <Card style={{ paddingVertical: 4 }}>
        {DEVELOPER.links.map((l) => <Row key={l.label} icon={l.icon as IconName} title={l.label} subtitle={l.url.replace('https://', '').replace('mailto:', '')} onPress={() => open(l.url)} />)}
      </Card>

      <SectionTitle title="About the app" />
      <Card style={{ alignItems: 'center', paddingVertical: 22 }}>
        <Logo size={72} />
        <Txt v="display" style={{ marginTop: 10 }}>{APP_NAME}</Txt>
        <Txt v="small">{APP_TAGLINE}</Txt>
        <PressScale onPress={tapVersion} haptic={false} style={{ marginTop: 10, padding: 6 }}>
          <Txt v="small">Version {APP_VERSION}{Constants.expoConfig?.sdkVersion ? '  |  Expo SDK ' + Constants.expoConfig.sdkVersion : ''}</Txt>
        </PressScale>
        <Txt v="small" style={{ textAlign: 'center', marginTop: 8 }} color={C.dim}>All your data stays on this phone. No account, no cloud, no ads. Use Export backup in Account to keep a copy.</Txt>
      </Card>

      {devMode ? (
        <>
          <SectionTitle title="Dev tools" />
          <Card style={{ paddingVertical: 4 }}>
            <Row icon="sparkles-outline" title="Load demo data" subtitle="8 weeks of workouts, weights and habits" color={C.violet}
              onPress={() => { if (!plans.length) { Alert.alert('Pick a plan first', 'Demo data follows your active plan.'); return; } useStore.getState().seedDemo(); hap.success(); Alert.alert('Demo data loaded', 'Open Progress to see charts and PRs.'); }} />
            <Row icon="close-circle-outline" title="Remove demo data" subtitle="Keeps everything you logged yourself" color={C.orange} onPress={() => { useStore.getState().clearDemo(); Alert.alert('Done', 'Demo data removed.'); }} />
            <Row icon="copy-outline" title="Copy diagnostics" subtitle="App, SDK and data counts" color={C.blue} onPress={async () => { await Clipboard.setStringAsync(diag()); Alert.alert('Copied', diag()); }} />
            <Row icon="document-text-outline" title="Inspect stored data" subtitle="Raw JSON of your backup" color={C.teal} onPress={() => setRaw(useStore.getState().exportData().slice(0, 6000))} />
            <Row icon="refresh-outline" title="Replay onboarding" subtitle="Shows the welcome flow again (data kept)" color={C.green} onPress={() => { useStore.setState({ onboarded: false }); }} />
            <SwitchRow icon="construct-outline" title="Developer mode" value={devMode} onChange={setDevMode} />
          </Card>
          <Txt v="small" color={C.dim} style={{ textAlign: 'center', marginTop: 10 }}>{sessions.length} sessions | {body.length} body logs | {plans.length} plans</Txt>
        </>
      ) : null}
      <Button title="Back to account" variant="ghost" icon="arrow-back" onPress={() => router.back()} style={{ marginTop: 18 }} />

      <Sheet visible={raw !== null} onClose={() => setRaw(null)} title="Stored data">
        <ScrollView style={{ maxHeight: 380 }}><Text selectable style={{ fontFamily: 'monospace', fontSize: 11, color: C.muted }}>{raw}</Text></ScrollView>
      </Sheet>
    </Screen>
  );
}
