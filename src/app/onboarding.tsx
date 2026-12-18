import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Text, View } from 'react-native';
import { PlanPreview } from '../components/PlanPreview';
import { Logo } from '../components/Logo';
import { Button, Card, ChoiceRow, Chip, FadeIn, Field, PressScale, Screen, Txt } from '../components/ui';
import { APP_NAME, APP_TAGLINE } from '../config';
import { hap } from '../hap';
import { errMsg, pickPdfPlan } from '../lib/importers';
import { emptyPlan, TEMPLATES } from '../lib/planData';
import { DEFAULT_PROFILE, useStore } from '../lib/store';
import { calcTargets } from '../lib/targets';
import type { Diet, Experience, Goal, Plan, Profile, Sex } from '../lib/types';
import { C, F } from '../theme';

const num = (t: string, d: number) => { const v = parseFloat(t.replace(',', '.')); return isFinite(v) ? v : d; };

export default function Onboarding() {
  const complete = useStore((s) => s.completeOnboarding);
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [age, setAge] = useState('21');
  const [sex, setSex] = useState<Sex>('male');
  const [height, setHeight] = useState('170');
  const [weight, setWeight] = useState('65');
  const [goalW, setGoalW] = useState('72');
  const [goal, setGoal] = useState<Goal>('gain');
  const [exp, setExp] = useState<Experience>('beginner');
  const [diet, setDiet] = useState<Diet>('veg');
  const [days, setDays] = useState('4');
  const [plan, setPlan] = useState<Plan | null>(null);
  const [preview, setPreview] = useState<Plan | null>(null);
  const [busy, setBusy] = useState(false);
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.loop(Animated.sequence([Animated.timing(pulse, { toValue: 1, duration: 1800, useNativeDriver: true }), Animated.timing(pulse, { toValue: 0, duration: 1800, useNativeDriver: true })])).start(); }, [pulse]);

  const draft = (): Profile => ({
    ...DEFAULT_PROFILE, name: name.trim(), age: num(age, 21), sex, heightCm: num(height, 170), weightKg: num(weight, 65), goalWeightKg: num(goalW, 70),
    goal, experience: exp, diet, daysPerWeek: Math.round(num(days, 4)),
  });

  const next = () => {
    hap.tap();
    if (step === 1) {
      const p = draft();
      if (!p.name) { Alert.alert('Name needed', 'What should we call you?'); return; }
      if (p.age < 12 || p.age > 99 || p.heightCm < 100 || p.heightCm > 250 || p.weightKg < 30 || p.weightKg > 250) { Alert.alert('Check your numbers', 'Age 12-99, height 100-250 cm, weight 30-250 kg.'); return; }
    }
    if (step === 2) {
      const p = draft();
      if (p.goalWeightKg < 30 || p.goalWeightKg > 250 || p.daysPerWeek < 1 || p.daysPerWeek > 7) { Alert.alert('Check your numbers', 'Goal weight 30-250 kg and 1-7 training days.'); return; }
    }
    setStep(step + 1);
  };

  const finish = (p: Plan | null) => { hap.success(); complete(draft(), p); };

  const importPdf = async () => {
    setBusy(true);
    try { const p = await pickPdfPlan(); if (p) setPreview(p); }
    catch (e) { Alert.alert('Could not import', errMsg(e)); }
    finally { setBusy(false); }
  };

  const t = calcTargets(draft(), plan);
  return (
    <Screen>
      {step > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 18, marginTop: 6 }}>
          <PressScale onPress={() => setStep(step - 1)} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="chevron-back" size={22} color={C.text} />
          </PressScale>
          <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'center' }}>
            {[1, 2, 3].map((i) => <View key={i} style={{ width: i === step ? 28 : 8, height: 8, borderRadius: 4, marginHorizontal: 3, backgroundColor: i <= step ? C.red : C.surface3 }} />)}
          </View>
          <View style={{ width: 40 }} />
        </View>
      ) : null}

      {step === 0 ? (
        <FadeIn style={{ alignItems: 'center', paddingTop: 70 }}>
          <Animated.View style={{ transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }] }}>
            <Logo size={150} />
          </Animated.View>
          <Txt v="display" style={{ fontSize: 56, marginTop: 24, letterSpacing: 4 }}>{APP_NAME}</Txt>
          <Txt v="h2" color={C.red} style={{ letterSpacing: 2, marginTop: 4 }}>{APP_TAGLINE.toUpperCase()}</Txt>
          <Txt v="small" style={{ textAlign: 'center', marginTop: 22, marginBottom: 40, paddingHorizontal: 20 }}>Track every set, get an automatic rest timer, catch every personal record and get coaching that adapts to your progress. Works offline, for everyone.</Txt>
          <Button title="Get started" icon="arrow-forward" onPress={() => setStep(1)} style={{ alignSelf: 'stretch' }} />
        </FadeIn>
      ) : null}

      {step === 1 ? (
        <FadeIn key="s1">
          <Txt v="display">About you</Txt>
          <Txt v="small" style={{ marginBottom: 18 }}>Used for calorie and protein targets. Stays on your phone.</Txt>
          <Field label="Name" value={name} onChangeText={setName} placeholder="Your name" />
          <View style={{ flexDirection: 'row' }}>
            <View style={{ flex: 1, marginRight: 10 }}><Field label="Age" value={age} onChangeText={setAge} keyboardType="numeric" /></View>
            <View style={{ flex: 1 }}><Field label="Height" value={height} onChangeText={setHeight} keyboardType="numeric" suffix="cm" /></View>
          </View>
          <Field label="Weight" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" suffix="kg" />
          <Txt v="label" style={{ marginBottom: 6 }}>Sex</Txt>
          <ChoiceRow<Sex> value={sex} onChange={setSex} options={[{ key: 'male', label: 'Male' }, { key: 'female', label: 'Female' }, { key: 'other', label: 'Other' }]} />
          <Button title="Continue" icon="arrow-forward" onPress={next} style={{ marginTop: 22 }} />
        </FadeIn>
      ) : null}

      {step === 2 ? (
        <FadeIn key="s2">
          <Txt v="display">Your goal</Txt>
          <Txt v="small" style={{ marginBottom: 18 }}>This decides how the coach reads your weight trend.</Txt>
          <ChoiceRow<Goal> value={goal} onChange={(g) => { setGoal(g); if (g === 'lose') setGoalW(String(Math.max(40, Math.round(num(weight, 65) - 5)))); else if (g === 'gain') setGoalW(String(Math.round(num(weight, 65) + 6))); else setGoalW(weight); }}
            options={[{ key: 'gain', label: 'Build muscle' }, { key: 'lose', label: 'Lose fat' }, { key: 'recomp', label: 'Recomp' }, { key: 'maintain', label: 'Maintain' }]} />
          <View style={{ height: 14 }} />
          <Field label="Goal weight" value={goalW} onChangeText={setGoalW} keyboardType="decimal-pad" suffix="kg" />
          <Txt v="label" style={{ marginBottom: 6 }}>Experience</Txt>
          <ChoiceRow<Experience> value={exp} onChange={setExp} options={[{ key: 'beginner', label: 'Beginner' }, { key: 'intermediate', label: 'Intermediate' }, { key: 'advanced', label: 'Advanced' }]} />
          <Txt v="label" style={{ marginTop: 14, marginBottom: 6 }}>Diet</Txt>
          <ChoiceRow<Diet> value={diet} onChange={setDiet} options={[{ key: 'veg', label: 'Vegetarian' }, { key: 'egg', label: 'Eggetarian' }, { key: 'nonveg', label: 'Non-veg' }, { key: 'vegan', label: 'Vegan' }]} />
          <View style={{ height: 14 }} />
          <Field label="Training days per week" value={days} onChangeText={setDays} keyboardType="numeric" />
          <Button title="Continue" icon="arrow-forward" onPress={next} style={{ marginTop: 8 }} />
        </FadeIn>
      ) : null}

      {step === 3 ? (
        <FadeIn key="s3">
          <Txt v="display">Pick a plan</Txt>
          <Txt v="small" style={{ marginBottom: 14 }}>You can change or edit it any time.</Txt>
          <Card style={{ borderColor: C.red + '66', marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
              <Ionicons name="document-text" size={20} color={C.red} /><Txt v="h2" style={{ marginLeft: 8 }}>Have the Hulk Plan PDF?</Txt>
            </View>
            <Txt v="small" style={{ marginBottom: 10 }}>Upload it and Forge reads every day, exercise, set and meal from the file.</Txt>
            <Button small title={busy ? 'Reading...' : 'Upload PDF'} icon="cloud-upload" disabled={busy} onPress={importPdf} />
          </Card>
          {TEMPLATES.map((tp) => {
            const on = plan?.name === tp.title || (tp.key === 'hulk' && plan?.id === 'builtin-hulk');
            return (
              <PressScale key={tp.key} onPress={() => setPlan(tp.build())} style={{ flexDirection: 'row', alignItems: 'center', padding: 14, marginBottom: 10, borderRadius: 20, backgroundColor: on ? C.red + '1A' : C.surface, borderWidth: 1.5, borderColor: on ? C.red : C.border }}>
                <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: C.red + '22', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                  <Ionicons name={tp.icon as keyof typeof Ionicons.glyphMap} size={20} color={C.red} />
                </View>
                <View style={{ flex: 1 }}><Txt v="h2">{tp.title}</Txt><Txt v="small">{tp.subtitle}</Txt></View>
                {on ? <Ionicons name="checkmark-circle" size={24} color={C.red} /> : <Chip label={tp.days + ' days'} color={C.muted} small />}
              </PressScale>
            );
          })}
          {plan && !TEMPLATES.some((x) => x.title === plan.name) ? (
            <Card style={{ borderColor: C.green + '88', marginBottom: 10, flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name="checkmark-circle" size={22} color={C.green} /><Txt v="h2" style={{ marginLeft: 10, flex: 1 }}>{plan.name} loaded</Txt>
            </Card>
          ) : null}
          <Card style={{ marginTop: 4 }}>
            <Txt v="label" style={{ marginBottom: 6 }}>Your daily targets</Txt>
            <View style={{ flexDirection: 'row' }}>
              {[['kcal', t.kcal, C.red], ['protein g', t.protein, C.orange], ['carbs g', t.carbs, C.blue], ['fat g', t.fat, C.green]].map(([l, v, c]) => (
                <View key={String(l)} style={{ flex: 1 }}><Text style={{ fontFamily: F.display, fontSize: 22, color: String(c) }}>{String(v)}</Text><Txt v="label">{String(l)}</Txt></View>
              ))}
            </View>
          </Card>
          <Button title={plan ? 'Start with ' + plan.name : 'Start without a plan'} icon="flash" onPress={() => finish(plan)} style={{ marginTop: 16 }} />
          <PressScale onPress={() => finish(emptyPlan('My plan'))} style={{ alignItems: 'center', paddingVertical: 14 }}>
            <Txt v="small" color={C.muted} style={{ fontFamily: F.bold }}>I will build my own plan</Txt>
          </PressScale>
        </FadeIn>
      ) : null}

      <PlanPreview plan={preview} onClose={() => setPreview(null)} cta="Use this plan" onUse={(p) => { setPlan(p); setPreview(null); }} />
    </Screen>
  );
}
