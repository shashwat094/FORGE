import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, TextInput, View } from 'react-native';
import { Button, Card, Chip, ChoiceRow, EmptyState, Field, NumInput, PressScale, Screen, SectionTitle, Sheet, Txt } from '../../components/ui';
import { hap } from '../../hap';
import { useActivePlan } from '../../hooks';
import { fmtClock, WEEKDAYS } from '../../lib/dates';
import { exerciseLibrary } from '../../lib/planData';
import { useStore } from '../../lib/store';
import type { PlanDay, PlanExercise } from '../../lib/types';
import { C, F, MUSCLE_COLOR, MUSCLE_LABEL, R } from '../../theme';

export default function DayEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const plan = useActivePlan();
  const plans = useStore((s) => s.plans);
  const active = useStore((s) => s.active);
  const update = useStore((s) => s.updatePlan);
  const startSession = useStore((s) => s.startSession);
  const day = plan?.days.find((d) => d.id === id);
  const [editIdx, setEditIdx] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const library = useMemo(() => exerciseLibrary(plans), [plans]);

  if (!plan || !day) return <Screen back title="Day"><EmptyState icon="calendar-outline" title="Day not found" text="This day no longer exists in your plan." /></Screen>;

  const setDay = (fn: (d: PlanDay) => PlanDay) => update(plan.id, (p) => ({ ...p, days: p.days.map((d) => (d.id === day.id ? fn(d) : d)) }));
  const setEx = (i: number, patch: Partial<PlanExercise>) => setDay((d) => ({ ...d, exercises: d.exercises.map((e, j) => (j === i ? { ...e, ...patch } : e)) }));
  const move = (i: number, dir: -1 | 1) => setDay((d) => {
    const j = i + dir;
    if (j < 0 || j >= d.exercises.length) return d;
    const ex = [...d.exercises];
    [ex[i], ex[j]] = [ex[j], ex[i]];
    return { ...d, exercises: ex };
  });
  const sets = day.exercises.reduce((a, e) => a + e.sets, 0);
  const ed = editIdx !== null ? day.exercises[editIdx] : null;

  const start = () => {
    if (active) { Alert.alert('Workout in progress', 'Finish or discard your current workout first.'); return; }
    if (!day.exercises.length) { Alert.alert('Empty day', 'Add at least one exercise first.'); return; }
    hap.medium();
    startSession(day, plan);
    router.push('/workout');
  };

  const add = (l: (typeof library)[number]) => {
    const e: PlanExercise = { id: l.id, name: l.name, muscle: l.muscle, equip: l.equip, unit: l.unit, sets: 3, repMin: l.unit === 'sec' ? 30 : 8, repMax: l.unit === 'sec' ? 60 : 12, rest: 90, inc: l.inc, note: '' };
    setDay((d) => ({ ...d, exercises: [...d.exercises, e] }));
    setAdding(false); setQ('');
  };
  const filtered = library.filter((l) => l.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 40);

  return (
    <Screen back title={day.name} subtitle={day.exercises.length + ' exercises | ' + sets + ' sets'}>
      <Button title="Start this workout" icon="flash" onPress={start} />

      <SectionTitle title="Details" />
      <Field label="Name" value={day.name} onChangeText={(t) => setDay((d) => ({ ...d, name: t }))} />
      <Txt v="label" style={{ marginBottom: 6 }}>Weekday</Txt>
      <ChoiceRow value={String(day.weekday)} onChange={(k) => setDay((d) => ({ ...d, weekday: Number(k) }))} options={WEEKDAYS.map((w, i) => ({ key: String(i + 1), label: w }))} />
      <View style={{ height: 12 }} />
      <Field label="Estimated minutes" value={String(day.minutes)} keyboardType="numeric" onChangeText={(t) => setDay((d) => ({ ...d, minutes: Math.min(240, Math.max(10, parseInt(t, 10) || 60)) }))} />

      <SectionTitle title="Exercises" action="Add" onAction={() => setAdding(true)} />
      {day.exercises.length === 0 ? <Txt v="small">No exercises yet. Tap Add.</Txt> : null}
      {day.exercises.map((e, i) => (
        <Card key={i + e.id} style={{ marginBottom: 8, padding: 12, flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: MUSCLE_COLOR[e.muscle], marginRight: 12 }} />
          <PressScale onPress={() => setEditIdx(i)} scale={0.99} style={{ flex: 1 }}>
            <Txt v="h2" style={{ fontSize: 14 }} numberOfLines={1}>{e.name}</Txt>
            <Txt v="small">{e.sets} x {e.repMin === 0 && e.repMax === 0 ? 'failure' : e.repMin + (e.repMax !== e.repMin ? '-' + e.repMax : '') + (e.unit === 'sec' ? 's' : '')} | {MUSCLE_LABEL[e.muscle]} | rest {e.rest ? fmtClock(e.rest) : (e.group ? 'superset' : '-')}</Txt>
            <View style={{ flexDirection: 'row', marginTop: 4 }}>
              {e.group ? <Chip label={'Superset ' + e.group} color={C.orange} small /> : null}
              {e.tech?.map((t) => <Chip key={t} label={t} color={C.violet} small />)}
              {e.heavy ? <Chip label="HEAVY" color={C.red} small /> : null}
            </View>
          </PressScale>
          <View>
            <PressScale onPress={() => move(i, -1)} style={{ padding: 4 }}><Ionicons name="chevron-up" size={20} color={C.dim} /></PressScale>
            <PressScale onPress={() => move(i, 1)} style={{ padding: 4 }}><Ionicons name="chevron-down" size={20} color={C.dim} /></PressScale>
          </View>
        </Card>
      ))}

      <Button title="Delete this day" icon="trash-outline" variant="danger" style={{ marginTop: 18 }}
        onPress={() => Alert.alert('Delete day?', day.name, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { update(plan.id, (p) => ({ ...p, days: p.days.filter((d) => d.id !== day.id) })); router.back(); } }])} />

      <Sheet visible={!!ed} onClose={() => setEditIdx(null)} title={ed?.name}>
        {ed && editIdx !== null ? (
          <View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginBottom: 16 }}>
              <View style={{ alignItems: 'center' }}><Txt v="label" style={{ marginBottom: 8 }}>Sets</Txt><NumInput compact value={ed.sets} onChange={(n) => setEx(editIdx, { sets: Math.round(n) })} min={1} max={12} decimals={0} width={52} /></View>
              <View style={{ alignItems: 'center' }}><Txt v="label" style={{ marginBottom: 8 }}>Rest (sec)</Txt><NumInput compact value={ed.rest} onChange={(n) => setEx(editIdx, { rest: Math.round(n) })} step={15} max={600} decimals={0} width={58} /></View>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginBottom: 16 }}>
              <View style={{ alignItems: 'center' }}><Txt v="label" style={{ marginBottom: 8 }}>Min {ed.unit === 'sec' ? 'sec' : 'reps'}</Txt><NumInput compact value={ed.repMin} onChange={(n) => setEx(editIdx, { repMin: Math.round(n), repMax: Math.max(ed.repMax, Math.round(n)) })} max={200} decimals={0} width={52} /></View>
              <View style={{ alignItems: 'center' }}><Txt v="label" style={{ marginBottom: 8 }}>Max {ed.unit === 'sec' ? 'sec' : 'reps'}</Txt><NumInput compact value={ed.repMax} onChange={(n) => setEx(editIdx, { repMax: Math.max(ed.repMin, Math.round(n)) })} max={200} decimals={0} width={52} /></View>
            </View>
            <View style={{ alignItems: 'center', marginBottom: 16 }}><Txt v="label" style={{ marginBottom: 8 }}>Weight step (kg)</Txt><NumInput compact value={ed.inc} onChange={(n) => setEx(editIdx, { inc: n })} step={0.5} max={25} width={58} accent={C.blue} /></View>
            <Button title="Remove from day" icon="trash-outline" variant="danger" onPress={() => { setDay((d) => ({ ...d, exercises: d.exercises.filter((_, j) => j !== editIdx) })); setEditIdx(null); }} />
          </View>
        ) : null}
      </Sheet>

      <Sheet visible={adding} onClose={() => setAdding(false)} title="Add exercise">
        <TextInput value={q} onChangeText={setQ} placeholder="Search exercises" placeholderTextColor={C.dim} selectionColor={C.red}
          style={{ backgroundColor: C.bg, borderRadius: R.md, borderWidth: 1.4, borderColor: C.border, color: C.text, fontFamily: F.med, fontSize: 15, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 10 }} />
        <ScrollView style={{ maxHeight: 360 }} keyboardShouldPersistTaps="handled">
          {filtered.map((l) => (
            <PressScale key={l.id} onPress={() => add(l)} scale={0.985} style={{ paddingVertical: 11, flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1 }}><Txt v="h2" style={{ fontSize: 14 }}>{l.name}</Txt><Txt v="small">{MUSCLE_LABEL[l.muscle]}</Txt></View>
              <Ionicons name="add-circle" size={22} color={C.red} />
            </PressScale>
          ))}
        </ScrollView>
      </Sheet>
    </Screen>
  );
}
