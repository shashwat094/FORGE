import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React from 'react';
import { Alert, View } from 'react-native';
import { Button, Card, Chip, EmptyState, FadeIn, PressScale, Screen, SectionTitle, Txt } from '../../components/ui';
import { useActivePlan } from '../../hooks';
import { uid } from '../../lib/calc';
import { WEEKDAYS_LONG, weekdayOf } from '../../lib/dates';
import { errMsg, sharePlanFile } from '../../lib/importers';
import { useStore } from '../../lib/store';
import type { Muscle, PlanDay } from '../../lib/types';
import { C, MUSCLE_COLOR, MUSCLE_LABEL } from '../../theme';
import { calcTargets } from '../../lib/targets';

export default function PlanTab() {
  const router = useRouter();
  const plan = useActivePlan();
  const plans = useStore((s) => s.plans);
  const profile = useStore((s) => s.profile);
  const setActive = useStore((s) => s.setActivePlan);
  const del = useStore((s) => s.deletePlan);
  const update = useStore((s) => s.updatePlan);
  const today = weekdayOf(Date.now());

  if (!plan) {
    return (
      <Screen tabBar title="Plan">
        <EmptyState icon="albums-outline" title="No plan yet" text="Import the Hulk Plan PDF, pick a template or build your own." action="Choose a plan" onAction={() => router.push('/import')} />
      </Screen>
    );
  }
  const t = calcTargets(profile, plan);
  const totalSets = plan.days.reduce((a, d) => a + d.exercises.reduce((b, e) => b + e.sets, 0), 0);

  const addDay = () => {
    const used = new Set(plan.days.map((d) => d.weekday));
    const wd = [1, 2, 3, 4, 5, 6, 7].find((w) => !used.has(w));
    if (!wd) { Alert.alert('Week is full', 'A plan can have at most 7 days.'); return; }
    const day: PlanDay = { id: uid('day'), weekday: wd, name: 'New day', tag: '', minutes: 60, exercises: [] };
    update(plan.id, (p) => ({ ...p, days: [...p.days, day] }));
    router.push({ pathname: '/day/[id]', params: { id: day.id } });
  };

  return (
    <Screen tabBar title="Plan" subtitle={plan.name}
      right={<PressScale onPress={() => router.push('/import')} style={{ height: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: C.surface2, flexDirection: 'row', alignItems: 'center' }}>
        <Ionicons name="swap-horizontal" size={16} color={C.text} /><Txt v="small" color={C.text} style={{ marginLeft: 6, fontFamily: 'DMSans_700Bold' }}>Change</Txt>
      </PressScale>}>
      <FadeIn>
        <LinearGradient colors={['#1E1E2A', '#14141C']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 24, padding: 18, borderWidth: 1, borderColor: C.border, marginTop: 6 }}>
          <Txt v="display" style={{ fontSize: 28 }}>{plan.name}</Txt>
          {plan.goal ? <Txt v="small" style={{ marginTop: 2 }}>{plan.goal}</Txt> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 12 }}>
            <Chip label={plan.days.length + ' days'} color={C.red} />
            <Chip label={totalSets + ' sets / week'} color={C.blue} />
            {plan.source === 'pdf' ? <Chip label="From PDF" color={C.green} icon="document-text" /> : null}
            {plan.author ? <Chip label={'by ' + plan.author} color={C.muted} /> : null}
          </View>
          <View style={{ flexDirection: 'row', marginTop: 14 }}>
            {[['kcal', t.kcal], ['protein g', t.protein], ['carbs g', t.carbs], ['fat g', t.fat]].map(([l, v]) => (
              <View key={String(l)} style={{ flex: 1 }}><Txt v="mono" style={{ fontSize: 20 }}>{String(v)}</Txt><Txt v="label">{l}</Txt></View>
            ))}
          </View>
        </LinearGradient>
      </FadeIn>

      <SectionTitle title="Week" action="Add day" onAction={addDay} />
      {[1, 2, 3, 4, 5, 6, 7].map((wd) => {
        const days = plan.days.filter((d) => d.weekday === wd);
        if (!days.length) {
          return (
            <View key={wd} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 6, opacity: 0.55 }}>
              <Txt v="label" style={{ width: 92 }}>{WEEKDAYS_LONG[wd - 1]}</Txt>
              <Txt v="small">Rest</Txt>
            </View>
          );
        }
        return days.map((d) => {
          const muscles = Array.from(new Set(d.exercises.map((e) => e.muscle))).slice(0, 4) as Muscle[];
          const isToday = wd === today;
          return (
            <FadeIn key={d.id}>
              <Card style={{ marginBottom: 10, padding: 14, borderColor: isToday ? C.red : C.border, borderWidth: isToday ? 1.6 : 1 }} onPress={() => router.push({ pathname: '/day/[id]', params: { id: d.id } })}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View style={{ width: 52 }}>
                    <Txt v="mono" color={C.red}>{WEEKDAYS_LONG[wd - 1].slice(0, 3).toUpperCase()}</Txt>
                    {isToday ? <Txt v="label" color={C.red}>today</Txt> : null}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Txt v="h2">{d.name}{d.tag ? '  ' : ''}<Txt v="small">{d.tag}</Txt></Txt>
                    <Txt v="small">{d.exercises.length} exercises | {d.exercises.reduce((a, e) => a + e.sets, 0)} sets | ~{d.minutes} min</Txt>
                    <View style={{ flexDirection: 'row', marginTop: 6, flexWrap: 'wrap' }}>
                      {muscles.map((m) => <Chip key={m} label={MUSCLE_LABEL[m]} color={MUSCLE_COLOR[m]} small />)}
                    </View>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={C.dim} />
                </View>
              </Card>
            </FadeIn>
          );
        });
      })}

      {plan.meals.length ? (
        <>
          <SectionTitle title="Nutrition plan" />
          <Card>
            {plan.meals.map((m, i) => (
              <View key={i} style={{ flexDirection: 'row', paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: C.border }}>
                <Txt v="mono" style={{ width: 80, fontSize: 14 }} color={C.orange}>{m.time}</Txt>
                <View style={{ flex: 1 }}>
                  <Txt v="h2" style={{ fontSize: 14 }}>{m.name}</Txt>
                  <Txt v="small">{m.desc}</Txt>
                </View>
                <View style={{ alignItems: 'flex-end' }}><Txt v="small" color={C.text}>{m.kcal}</Txt><Txt v="small">{m.protein} g</Txt></View>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      {plans.length > 1 ? (
        <>
          <SectionTitle title="Your plans" />
          {plans.map((p) => (
            <Card key={p.id} style={{ marginBottom: 8, padding: 14, flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1 }}><Txt v="h2" style={{ fontSize: 15 }}>{p.name}</Txt><Txt v="small">{p.days.length} days</Txt></View>
              {p.id === plan.id ? <Chip label="ACTIVE" color={C.green} small /> : <Button small title="Use" variant="ghost" onPress={() => setActive(p.id)} />}
            </Card>
          ))}
        </>
      ) : null}

      <View style={{ marginTop: 18 }}>
        <Button title="Export plan file" icon="share-outline" variant="ghost" onPress={() => sharePlanFile(plan).catch((e) => Alert.alert('Could not share', errMsg(e)))} />
        <Button title="Delete this plan" icon="trash-outline" variant="danger" style={{ marginTop: 10 }} onPress={() => Alert.alert('Delete plan?', plan.name + '. Your logged workouts stay saved.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => del(plan.id) }])} />
      </View>
    </Screen>
  );
}
