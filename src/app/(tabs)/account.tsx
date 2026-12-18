import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React from 'react';
import { Alert, Text, View } from 'react-native';
import { Card, Chip, FadeIn, NumInput, PressScale, Row, Screen, SectionTitle, SwitchRow, Txt } from '../../components/ui';
import { useActivePlan } from '../../hooks';
import { sessionStats } from '../../lib/calc';
import { errMsg, pickBackupText, shareTextFile } from '../../lib/importers';
import { useStore } from '../../lib/store';
import { calcTargets } from '../../lib/targets';
import { APP_VERSION, DEVELOPER } from '../../config';
import { C, F } from '../../theme';

const GOAL_LABEL = { gain: 'Build muscle', lose: 'Lose fat', maintain: 'Maintain', recomp: 'Recomposition' } as const;
const DIET_LABEL = { veg: 'Vegetarian', nonveg: 'Non-veg', vegan: 'Vegan', egg: 'Eggetarian' } as const;

export default function Account() {
  const router = useRouter();
  const profile = useStore((s) => s.profile);
  const settings = useStore((s) => s.settings);
  const sessions = useStore((s) => s.sessions);
  const update = useStore((s) => s.updateSettings);
  const plan = useActivePlan();
  const t = calcTargets(profile, plan);
  const prs = sessions.reduce((a, s) => a + sessionStats(s).prs, 0);

  const exportBackup = async () => {
    try { await shareTextFile('forge-backup-' + new Date().toISOString().slice(0, 10) + '.json', useStore.getState().exportData()); }
    catch (e) { Alert.alert('Export failed', errMsg(e)); }
  };
  const importBackup = async () => {
    try {
      const text = await pickBackupText();
      if (!text) return;
      Alert.alert('Replace all data?', 'Importing a backup replaces everything currently in the app.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Import', style: 'destructive', onPress: () => { try { useStore.getState().importData(text); Alert.alert('Done', 'Backup restored.'); } catch (e) { Alert.alert('Import failed', errMsg(e)); } } },
      ]);
    } catch (e) { Alert.alert('Import failed', errMsg(e)); }
  };
  const reset = () => Alert.alert('Erase everything?', 'This deletes your profile, plans, workouts and body logs from this phone. Export a backup first if you want to keep them.', [
    { text: 'Cancel', style: 'cancel' }, { text: 'Erase', style: 'destructive', onPress: () => useStore.getState().resetAll() },
  ]);

  return (
    <Screen tabBar title="Account">
      <FadeIn>
        <LinearGradient colors={['#1E1E2A', '#14141C']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 26, padding: 18, borderWidth: 1, borderColor: C.border, marginTop: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <LinearGradient colors={[C.red, C.orange]} style={{ width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: F.display, fontSize: 30, color: '#fff' }}>{(profile.name || 'F').charAt(0).toUpperCase()}</Text>
            </LinearGradient>
            <View style={{ flex: 1, marginLeft: 14 }}>
              <Txt v="h1" style={{ fontSize: 22 }} numberOfLines={1}>{profile.name || 'Athlete'}</Txt>
              <Txt v="small">{GOAL_LABEL[profile.goal]} | {profile.weightKg} {'->'} {profile.goalWeightKg} kg</Txt>
            </View>
            <PressScale onPress={() => router.push('/profile-edit')} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.surface3, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="create-outline" size={19} color={C.text} />
            </PressScale>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 14 }}>
            <Chip label={sessions.length + ' workouts'} color={C.blue} />
            <Chip label={prs + ' PRs'} color={C.yellow} icon="trophy" />
            <Chip label={DIET_LABEL[profile.diet]} color={C.green} />
            <Chip label={profile.heightCm + ' cm'} color={C.muted} />
          </View>
        </LinearGradient>
      </FadeIn>

      <SectionTitle title="Daily targets" action="Edit" onAction={() => router.push('/profile-edit')} />
      <Card>
        <View style={{ flexDirection: 'row' }}>
          {[['kcal', t.kcal, C.red], ['protein g', t.protein, C.orange], ['carbs g', t.carbs, C.blue], ['fat g', t.fat, C.green]].map(([l, v, c]) => (
            <View key={String(l)} style={{ flex: 1 }}><Text style={{ fontFamily: F.display, fontSize: 24, color: String(c) }}>{String(v)}</Text><Txt v="label">{String(l)}</Txt></View>
          ))}
        </View>
        <Txt v="small" style={{ marginTop: 10 }}>{t.source === 'plan' ? 'From your plan (' + plan?.name + ').' : t.source === 'override' ? 'Your custom numbers.' : 'Calculated from your profile. Estimated maintenance: ' + t.maintenance + ' kcal.'}</Txt>
      </Card>

      <SectionTitle title="Training" />
      <Card style={{ paddingVertical: 4 }}>
        <Row icon="time-outline" title="Workout history" subtitle={sessions.length + ' sessions'} onPress={() => router.push('/history')} color={C.blue} />
        <Row icon="albums-outline" title="Training plan" subtitle={plan?.name ?? 'None selected'} onPress={() => router.push('/import')} color={C.orange} />
      </Card>

      <SectionTitle title="Workout settings" />
      <Card style={{ paddingVertical: 4 }}>
        <SwitchRow icon="timer-outline" title="Auto-start rest timer" subtitle="Starts after every completed set" value={settings.autoRest} onChange={(v) => update({ autoRest: v })} />
        <SwitchRow icon="notifications-outline" title="Rest-over alert" subtitle="Notification when rest ends, even with the screen off" value={settings.restNotification} onChange={(v) => update({ restNotification: v })} />
        <SwitchRow icon="phone-portrait-outline" title="Haptics" subtitle="Vibrate on taps, PRs and rest end" value={settings.haptics} onChange={(v) => update({ haptics: v })} />
        <SwitchRow icon="sunny-outline" title="Keep screen on" subtitle="While a workout is running" value={settings.keepAwake} onChange={(v) => update({ keepAwake: v })} />
      </Card>

      <SectionTitle title="Data" />
      <Card style={{ paddingVertical: 4 }}>
        <Row icon="cloud-upload-outline" title="Export backup" subtitle="Save everything to a file" onPress={exportBackup} color={C.green} />
        <Row icon="cloud-download-outline" title="Import backup" subtitle="Restore from a Forge backup file" onPress={importBackup} color={C.green} />
        <Row icon="trash-outline" title="Erase all data" subtitle="Cannot be undone" onPress={reset} danger />
      </Card>

      <SectionTitle title="Developer" />
      <Card onPress={() => router.push('/developer')} style={{ padding: 0, overflow: 'hidden' }}>
        <LinearGradient colors={[C.red + '33', C.orange + '10']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 16, flexDirection: 'row', alignItems: 'center' }}>
          <LinearGradient colors={[C.red, C.orange]} style={{ width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="code-slash" size={24} color="#fff" />
          </LinearGradient>
          <View style={{ flex: 1, marginLeft: 14 }}>
            <Txt v="h2">Built by {DEVELOPER.name}</Txt>
            <Txt v="small">{DEVELOPER.role}</Txt>
          </View>
          <Ionicons name="chevron-forward" size={18} color={C.dim} />
        </LinearGradient>
      </Card>
      <Txt v="small" style={{ textAlign: 'center', marginTop: 18 }}>Forge v{APP_VERSION}</Txt>
    </Screen>
  );
}
