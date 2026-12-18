import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { Button, Card, ChoiceRow, Field, Screen, SectionTitle, Txt } from '../components/ui';
import { useActivePlan } from '../hooks';
import { useStore } from '../lib/store';
import { calcTargets } from '../lib/targets';
import type { Diet, Experience, Goal, Profile, Sex } from '../lib/types';
import { C } from '../theme';

const n = (t: string, d: number) => { const v = parseFloat(t.replace(',', '.')); return isFinite(v) ? v : d; };

export default function ProfileEdit() {
  const router = useRouter();
  const profile = useStore((s) => s.profile);
  const update = useStore((s) => s.updateProfile);
  const plan = useActivePlan();
  const [name, setName] = useState(profile.name);
  const [age, setAge] = useState(String(profile.age));
  const [height, setHeight] = useState(String(profile.heightCm));
  const [weight, setWeight] = useState(String(profile.weightKg));
  const [goalW, setGoalW] = useState(String(profile.goalWeightKg));
  const [sex, setSex] = useState<Sex>(profile.sex);
  const [goal, setGoal] = useState<Goal>(profile.goal);
  const [exp, setExp] = useState<Experience>(profile.experience);
  const [diet, setDiet] = useState<Diet>(profile.diet);
  const [days, setDays] = useState(String(profile.daysPerWeek));
  const [kcal, setKcal] = useState(profile.kcalOverride ? String(profile.kcalOverride) : '');
  const [protein, setProtein] = useState(profile.proteinOverride ? String(profile.proteinOverride) : '');

  const draft: Profile = {
    ...profile, name: name.trim(), age: n(age, 21), sex, heightCm: n(height, 170), weightKg: n(weight, 65), goalWeightKg: n(goalW, 70), goal, experience: exp, diet,
    daysPerWeek: Math.round(n(days, 4)), kcalOverride: kcal ? n(kcal, 0) : undefined, proteinOverride: protein ? n(protein, 0) : undefined,
  };
  const t = calcTargets(draft, plan);

  const save = () => {
    if (!draft.name) { Alert.alert('Name needed', 'Please enter your name.'); return; }
    if (draft.age < 12 || draft.age > 99 || draft.heightCm < 100 || draft.heightCm > 250 || draft.weightKg < 30 || draft.weightKg > 250 || draft.goalWeightKg < 30 || draft.goalWeightKg > 250 || draft.daysPerWeek < 1 || draft.daysPerWeek > 7) {
      Alert.alert('Check your numbers', 'Age 12-99, height 100-250 cm, weights 30-250 kg and 1-7 training days.');
      return;
    }
    update(draft);
    router.back();
  };

  return (
    <Screen back title="Your details" subtitle="Used for calorie and protein targets">
      <View style={{ height: 8 }} />
      <Field label="Name" value={name} onChangeText={setName} placeholder="Your name" />
      <View style={{ flexDirection: 'row' }}>
        <View style={{ flex: 1, marginRight: 10 }}><Field label="Age" value={age} onChangeText={setAge} keyboardType="numeric" /></View>
        <View style={{ flex: 1 }}><Field label="Height" value={height} onChangeText={setHeight} keyboardType="numeric" suffix="cm" /></View>
      </View>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ flex: 1, marginRight: 10 }}><Field label="Weight" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" suffix="kg" /></View>
        <View style={{ flex: 1 }}><Field label="Goal weight" value={goalW} onChangeText={setGoalW} keyboardType="decimal-pad" suffix="kg" /></View>
      </View>
      <Txt v="label" style={{ marginBottom: 6 }}>Sex</Txt>
      <ChoiceRow<Sex> value={sex} onChange={setSex} options={[{ key: 'male', label: 'Male' }, { key: 'female', label: 'Female' }, { key: 'other', label: 'Other' }]} />
      <Txt v="label" style={{ marginTop: 14, marginBottom: 6 }}>Goal</Txt>
      <ChoiceRow<Goal> value={goal} onChange={setGoal} options={[{ key: 'gain', label: 'Build muscle' }, { key: 'lose', label: 'Lose fat' }, { key: 'recomp', label: 'Recomp' }, { key: 'maintain', label: 'Maintain' }]} />
      <Txt v="label" style={{ marginTop: 14, marginBottom: 6 }}>Experience</Txt>
      <ChoiceRow<Experience> value={exp} onChange={setExp} options={[{ key: 'beginner', label: 'Beginner' }, { key: 'intermediate', label: 'Intermediate' }, { key: 'advanced', label: 'Advanced' }]} />
      <Txt v="label" style={{ marginTop: 14, marginBottom: 6 }}>Diet</Txt>
      <ChoiceRow<Diet> value={diet} onChange={setDiet} options={[{ key: 'veg', label: 'Vegetarian' }, { key: 'egg', label: 'Eggetarian' }, { key: 'nonveg', label: 'Non-veg' }, { key: 'vegan', label: 'Vegan' }]} />
      <View style={{ height: 14 }} />
      <Field label="Training days per week" value={days} onChangeText={setDays} keyboardType="numeric" />

      <SectionTitle title="Targets" />
      <Card>
        <View style={{ flexDirection: 'row' }}>
          {[['kcal', t.kcal, C.red], ['protein g', t.protein, C.orange], ['carbs g', t.carbs, C.blue], ['fat g', t.fat, C.green]].map(([l, v, c]) => (
            <View key={String(l)} style={{ flex: 1 }}><Txt v="mono" color={String(c)} style={{ fontSize: 22 }}>{String(v)}</Txt><Txt v="label">{String(l)}</Txt></View>
          ))}
        </View>
        <Txt v="small" style={{ marginTop: 8 }}>{t.source === 'plan' ? 'Your plan sets these numbers. Fill the boxes below to override.' : 'Calculated from your details. Maintenance is about ' + t.maintenance + ' kcal.'}</Txt>
      </Card>
      <View style={{ height: 14 }} />
      <View style={{ flexDirection: 'row' }}>
        <View style={{ flex: 1, marginRight: 10 }}><Field label="Custom kcal (optional)" value={kcal} onChangeText={setKcal} keyboardType="numeric" /></View>
        <View style={{ flex: 1 }}><Field label="Custom protein g" value={protein} onChangeText={setProtein} keyboardType="numeric" /></View>
      </View>
      <Button title="Save" icon="checkmark" onPress={save} style={{ marginTop: 6 }} />
    </Screen>
  );
}
