import { Ionicons } from '@expo/vector-icons';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Confetti } from '../components/Confetti';
import { ExerciseCard } from '../components/ExerciseCard';
import { RestTimer } from '../components/RestTimer';
import { Button, EmptyState, PressScale, ProgressBar, Screen, Sheet, Txt } from '../components/ui';
import { hap } from '../hap';
import { useNow } from '../hooks';
import { e1rm } from '../lib/calc';
import { fmtClock } from '../lib/dates';
import { exerciseLibrary } from '../lib/planData';
import { nextUp, progressOf } from '../lib/session';
import { useStore } from '../lib/store';
import type { PlanExercise } from '../lib/types';
import { C, F, R } from '../theme';
import { ScrollView } from 'react-native';

const FEEL = [
  { n: 1, icon: 'sad-outline', label: 'Rough' }, { n: 2, icon: 'remove-circle-outline', label: 'Meh' }, { n: 3, icon: 'happy-outline', label: 'Good' },
  { n: 4, icon: 'flash-outline', label: 'Strong' }, { n: 5, icon: 'flame', label: 'Beast' },
] as const;

export default function Workout() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const active = useStore((s) => s.active);
  const sessions = useStore((s) => s.sessions);
  const plans = useStore((s) => s.plans);
  const keepAwake = useStore((s) => s.settings.keepAwake);
  const st = useStore.getState;
  const now = useNow(1000);
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const [burst, setBurst] = useState(0);
  const [banner, setBanner] = useState<string | null>(null);
  const bannerA = useRef(new Animated.Value(0)).current;
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const [finishing, setFinishing] = useState(false);
  const [feeling, setFeeling] = useState(4);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!keepAwake) return;
    void activateKeepAwakeAsync('forge-workout').catch(() => undefined);
    return () => { void deactivateKeepAwake('forge-workout').catch(() => undefined); };
  }, [keepAwake]);

  const session = active?.session;
  const rest = active?.rest ?? null;
  const next = useMemo(() => (session ? nextUp(session) : null), [session]);
  const prog = session ? progressOf(session) : { done: 0, total: 0 };
  const focus = session ? session.exercises.findIndex((e) => e.sets.some((s) => !s.done)) : -1;
  const library = useMemo(() => exerciseLibrary(plans), [plans]);

  const showBanner = useCallback((text: string) => {
    setBanner(text);
    bannerA.setValue(0);
    Animated.sequence([
      Animated.spring(bannerA, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 8 }),
      Animated.delay(3200),
      Animated.timing(bannerA, { toValue: 0, duration: 280, useNativeDriver: true }),
    ]).start(() => setBanner(null));
  }, [bannerA]);

  const clearRest = useCallback(() => st().clearRest(), [st]);
  const adjust = useCallback((d: number) => st().adjustRest(d), [st]);

  if (!session) {
    return (
      <Screen back title="Workout">
        <EmptyState icon="barbell" title="No workout running" text="Start one from the Home tab and it will show up here." action="Go home" onAction={() => router.replace('/')} />
      </Screen>
    );
  }

  const onToggle = (ei: number, si: number) => {
    const ex = session.exercises[ei];
    const wasDone = ex.sets[si].done;
    const res = st().toggleSet(ei, si);
    if (!res) return;
    if (wasDone) { hap.light(); return; }
    if (res.pr.length) {
      const set = ex.sets[si];
      hap.success();
      setBurst((b) => b + 1);
      showBanner('NEW PR  ' + ex.name + '  ' + (set.weight ? set.weight + ' kg x ' : '') + set.reps + (set.weight && ex.unit === 'reps' ? '  (est. 1RM ' + Math.round(e1rm(set.weight, set.reps)) + ')' : ''));
    } else {
      hap.medium();
    }
  };

  const doFinish = () => {
    const id = st().finishSession(feeling, notes.trim() || undefined);
    setFinishing(false);
    if (!id) { router.replace('/'); return; }
    hap.success();
    router.replace({ pathname: '/summary', params: { id } });
  };

  const tryFinish = () => {
    if (prog.done === 0) {
      Alert.alert('No sets logged', 'Discard this workout?', [
        { text: 'Keep training', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: () => { st().discardSession(); router.replace('/'); } },
      ]);
      return;
    }
    if (prog.done < prog.total) {
      Alert.alert('Finish early?', (prog.total - prog.done) + ' sets are not done. Unchecked sets will not be saved.', [
        { text: 'Keep training', style: 'cancel' },
        { text: 'Finish', onPress: () => setFinishing(true) },
      ]);
      return;
    }
    setFinishing(true);
  };

  const addExercise = (lib: (typeof library)[number]) => {
    const pe: PlanExercise = {
      id: lib.id, name: lib.name, muscle: lib.muscle, equip: lib.equip, unit: lib.unit, sets: 3,
      repMin: lib.unit === 'sec' ? 30 : 8, repMax: lib.unit === 'sec' ? 60 : 12, rest: 90, inc: lib.inc, note: '',
    };
    st().addExercise(pe);
    setAdding(false); setQ('');
    setOpen((o) => ({ ...o, [session.exercises.length]: true }));
    hap.medium();
  };

  const filtered = library.filter((l) => l.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 40);
  const nextLabel = next ? 'Next: ' + next.label : 'Last set done. Finish strong!';

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Confetti burst={burst} />
      {banner ? (
        <Animated.View pointerEvents="none" style={{
          position: 'absolute', top: insets.top + 8, left: 14, right: 14, zIndex: 40, backgroundColor: C.yellow, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center',
          opacity: bannerA, transform: [{ translateY: bannerA.interpolate({ inputRange: [0, 1], outputRange: [-60, 0] }) }, { scale: bannerA.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }],
        }}>
          <Ionicons name="trophy" size={26} color="#1A1300" style={{ marginRight: 12 }} />
          <Text style={{ flex: 1, fontFamily: F.display, fontSize: 15, color: '#1A1300', letterSpacing: 0.4 }}>{banner}</Text>
        </Animated.View>
      ) : null}

      <Screen scroll={false} contentStyle={undefined}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: 6, paddingBottom: 10 }}>
          <PressScale onPress={() => router.back()} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
            <Ionicons name="chevron-down" size={22} color={C.text} />
          </PressScale>
          <View style={{ flex: 1 }}>
            <Txt v="h1" numberOfLines={1} style={{ fontSize: 22 }}>{session.dayName}</Txt>
            <Txt v="small">{fmtClock((now - session.start) / 1000)} | {prog.done}/{prog.total} sets</Txt>
          </View>
          <PressScale onPress={() => Alert.alert('Discard workout?', 'All logged sets in this session will be lost.', [
            { text: 'Cancel', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: () => { st().discardSession(); router.replace('/'); } },
          ])} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center', marginRight: 8 }}>
            <Ionicons name="close" size={20} color={C.muted} />
          </PressScale>
          <PressScale onPress={tryFinish} style={{ height: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.bold, color: '#fff', fontSize: 13 }}>FINISH</Text>
          </PressScale>
        </View>
        <ProgressBar value={prog.total ? prog.done / prog.total : 0} height={5} />

        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: 14, paddingBottom: rest ? 190 : 60 }}>
          {session.exercises.map((ex, i) => {
            const partner = ex.group ? session.exercises.find((o, j) => j !== i && o.group === ex.group)?.name : undefined;
            const isOpen = open[i] !== undefined ? open[i] : i === focus || (!!next && next.ei === i);
            return (
              <ExerciseCard
                key={i + ex.exerciseId}
                ex={ex} index={i} open={isOpen} sessions={sessions} supersetPartner={partner}
                nextSet={next && next.ei === i ? next.si : null}
                onToggle={() => setOpen((o) => ({ ...o, [i]: !isOpen }))}
                onPatch={(si, patch) => st().patchSet(i, si, patch)}
                onToggleSet={(si) => onToggle(i, si)}
                onAddSet={(kind) => st().addSet(i, kind)}
                onRemoveSet={(si) => st().removeSet(i, si)}
                onRemove={() => Alert.alert('Remove exercise?', ex.name, [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => st().removeExercise(i) }])}
              />
            );
          })}
          <Button title="Add exercise" icon="add-circle-outline" variant="outline" onPress={() => setAdding(true)} style={{ marginTop: 4 }} />
          <Button title="Finish workout" icon="checkmark-done" onPress={tryFinish} style={{ marginTop: 12 }} />
        </ScrollView>
      </Screen>

      {rest ? <RestTimer rest={rest} nextLabel={nextLabel} onSkip={clearRest} onAdjust={adjust} /> : null}

      <Sheet visible={adding} onClose={() => setAdding(false)} title="Add exercise">
        <TextInput value={q} onChangeText={setQ} placeholder="Search exercises" placeholderTextColor={C.dim} selectionColor={C.red}
          style={{ backgroundColor: C.bg, borderRadius: R.md, borderWidth: 1.4, borderColor: C.border, color: C.text, fontFamily: F.med, fontSize: 15, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 10 }} />
        <ScrollView style={{ maxHeight: 360 }} keyboardShouldPersistTaps="handled">
          {filtered.map((l) => (
            <PressScale key={l.id} onPress={() => addExercise(l)} scale={0.985} style={{ paddingVertical: 11, flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1 }}><Txt v="h2" style={{ fontSize: 14 }}>{l.name}</Txt><Txt v="small">{l.muscle}</Txt></View>
              <Ionicons name="add-circle" size={22} color={C.red} />
            </PressScale>
          ))}
        </ScrollView>
      </Sheet>

      <Sheet visible={finishing} onClose={() => setFinishing(false)} title="Great work">
        <Txt v="label" style={{ marginBottom: 8 }}>How did it feel?</Txt>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 }}>
          {FEEL.map((f) => (
            <PressScale key={f.n} onPress={() => setFeeling(f.n)} style={{ alignItems: 'center', width: 62, paddingVertical: 10, borderRadius: 16, backgroundColor: feeling === f.n ? C.red + '26' : C.surface2, borderWidth: 1.4, borderColor: feeling === f.n ? C.red : 'transparent' }}>
              <Ionicons name={f.icon} size={24} color={feeling === f.n ? C.red : C.muted} />
              <Text style={{ fontFamily: F.bold, fontSize: 10, color: feeling === f.n ? C.red : C.muted, marginTop: 4 }}>{f.label}</Text>
            </PressScale>
          ))}
        </View>
        <TextInput value={notes} onChangeText={setNotes} placeholder="Notes (sleep, pain, how the weights moved...)" placeholderTextColor={C.dim} multiline selectionColor={C.red}
          style={{ backgroundColor: C.bg, borderRadius: R.md, borderWidth: 1.4, borderColor: C.border, color: C.text, fontFamily: F.body, fontSize: 14, padding: 14, minHeight: 80, textAlignVertical: 'top', marginBottom: 16 }} />
        <Button title="Save workout" icon="checkmark-circle" onPress={doFinish} />
      </Sheet>
    </View>
  );
}
