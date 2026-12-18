import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Field, NumInput, PressScale, Txt } from '../components/ui';
import { addDays, dateKey, fmtDateLong, parseKey } from '../lib/dates';
import { useStore } from '../lib/store';
import { C } from '../theme';

export default function BodyLog() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const profile = useStore((s) => s.profile);
  const body = useStore((s) => s.body);
  const addBody = useStore((s) => s.addBody);
  const last = [...body].sort((a, b) => (a.date < b.date ? 1 : -1)).find((b) => b.weight);
  const lastWaist = [...body].sort((a, b) => (a.date < b.date ? 1 : -1)).find((b) => b.waist);
  const [weight, setWeight] = useState(last?.weight ?? profile.weightKg);
  const [waist, setWaist] = useState(lastWaist?.waist ?? 0);
  const [ts, setTs] = useState(Date.now());
  const [note, setNote] = useState('');
  const isToday = dateKey(ts) === dateKey(Date.now());
  const save = () => {
    addBody({ date: dateKey(ts), weight: weight > 0 ? weight : undefined, waist: waist > 0 ? waist : undefined, note: note.trim() || undefined });
    router.back();
  };
  return (
    <View style={{ flex: 1, justifyContent: 'flex-end' }}>
      <Pressable style={{ flex: 1, backgroundColor: '#000A' }} onPress={() => router.back()} />
      <View style={{ backgroundColor: C.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20, paddingBottom: 24 + insets.bottom, borderTopWidth: 1, borderColor: C.border }}>
        <View style={{ alignSelf: 'center', width: 42, height: 4, borderRadius: 2, backgroundColor: C.surface3, marginBottom: 14 }} />
        <Txt v="h1" style={{ marginBottom: 14 }}>Log body</Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <PressScale onPress={() => setTs(addDays(ts, -1))}><Txt v="h2" color={C.red}>Prev</Txt></PressScale>
          <Txt v="h2">{isToday ? 'Today' : fmtDateLong(ts)}</Txt>
          <PressScale onPress={() => setTs(Math.min(Date.now(), addDays(ts, 1)))} disabled={isToday}><Txt v="h2" color={C.red}>Next</Txt></PressScale>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginBottom: 18 }}>
          <View style={{ alignItems: 'center' }}><Txt v="label" style={{ marginBottom: 8 }}>Weight (kg)</Txt><NumInput value={weight} onChange={setWeight} step={0.1} max={300} width={78} accent={C.green} /></View>
        </View>
        <View style={{ alignItems: 'center', marginBottom: 14 }}><Txt v="label" style={{ marginBottom: 8 }}>Waist at navel (cm, optional)</Txt><NumInput value={waist} onChange={setWaist} step={0.5} max={250} width={78} accent={C.orange} /></View>
        <Field label="Note" value={note} onChangeText={setNote} placeholder="Optional" />
        <Button title="Save" icon="checkmark" onPress={save} />
      </View>
    </View>
  );
}
