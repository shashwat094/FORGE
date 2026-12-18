import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { CoachCards } from '../../components/Coach';
import { Ring, Sparkline } from '../../components/charts';
import { Logo } from '../../components/Logo';
import { Button, Card, Chip, FadeIn, NumInput, PressScale, Screen, SectionTitle, Sheet, Stat, Txt, ProgressBar } from '../../components/ui';
import { hap } from '../../hap';
import { useActivePlan, useCoach, useNow } from '../../hooks';
import { bodyTrend, sessionStats, weekStreak } from '../../lib/calc';
import { addDays, dateKey, fmtClock, fmtDateLong, startOfWeek, weekdayOf, WEEKDAYS } from '../../lib/dates';
import { emptyDay, useStore } from '../../lib/store';
import { MUSCLE_COLOR, MUSCLE_LABEL, C, F } from '../../theme';
import type { Muscle, PlanDay } from '../../lib/types';

function greet(h: number) { return h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }

export default function Home() {
  const router = useRouter();
  const now = useNow(30000);
  const profile = useStore((s) => s.profile);
  const sessions = useStore((s) => s.sessions);
  const active = useStore((s) => s.active);
  const body = useStore((s) => s.body);
  const daily = useStore((s) => s.daily);
  const startSession = useStore((s) => s.startSession);
  const patchDaily = useStore((s) => s.patchDaily);
  const toggleMeal = useStore((s) => s.toggleMeal);
  const plan = useActivePlan();
  const tips = useCoach();
  const [pick, setPick] = useState(false);
  const [mealsOpen, setMealsOpen] = useState(false);

  const today = weekdayOf(now);
  const todayKey = dateKey(now);
  const todayDay = plan?.days.find((d) => d.weekday === today);
  const doneToday = sessions.filter((s) => dateKey(s.start) === todayKey);
  const wk = startOfWeek(now);
  const weekSessions = sessions.filter((s) => s.start >= wk);
  const plannedWeek = plan?.days.length ?? 0;
  const log = daily[todayKey] ?? emptyDay();

  const stats = useMemo(() => {
    const vol = weekSessions.reduce((a, s) => a + sessionStats(s).volume, 0);
    const prs30 = sessions.filter((s) => s.start > now - 30 * 86400000).reduce((a, s) => a + sessionStats(s).prs, 0);
    return { vol, prs30, streak: weekStreak(sessions, now, Math.min(3, Math.max(1, plannedWeek - 1))) };
  }, [sessions, now, plannedWeek]); // eslint-disable-line react-hooks/exhaustive-deps
  const trend = useMemo(() => bodyTrend(body, now), [body, now]);

  const begin = (day: PlanDay) => {
    if (!plan) return;
    if (active && active.session.dayId !== day.id) {
      Alert.alert('Workout in progress', 'Finish or discard your current workout first.');
      return;
    }
    hap.medium();
    if (!active) startSession(day, plan);
    router.push('/workout');
  };

  const nextDay = plan ? [...plan.days].sort((a, b) => ((a.weekday - today + 7) % 7 || 7) - ((b.weekday - today + 7) % 7 || 7))[0] : undefined;
  const waterTarget = Math.round(((plan?.targets.water ?? 3.5) * 1000) / 250);
  const mealKcal = plan ? plan.meals.reduce((a, m, i) => a + (log.meals.includes(i) ? m.kcal : 0), 0) : 0;
  const mealTotal = plan ? plan.meals.reduce((a, m) => a + m.kcal, 0) : 0;
  const muscles = todayDay ? Array.from(new Set(todayDay.exercises.map((e) => e.muscle))).slice(0, 5) : [];
  const setCount = todayDay ? todayDay.exercises.reduce((a, e) => a + e.sets, 0) : 0;

  return (
    <Screen tabBar>
      <FadeIn>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6, marginBottom: 18 }}>
          <Logo size={42} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Txt v="small">{fmtDateLong(now)}</Txt>
            <Txt v="h1" style={{ fontSize: 22 }} numberOfLines={1}>{greet(new Date(now).getHours())}{profile.name ? ', ' + profile.name.split(' ')[0] : ''}</Txt>
          </View>
          <PressScale onPress={() => router.push('/account')} style={{ width: 44, height: 44, borderRadius: 22, overflow: 'hidden' }}>
            <LinearGradient colors={[C.red, C.orange]} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: F.display, fontSize: 20, color: '#fff' }}>{(profile.name || 'F').charAt(0).toUpperCase()}</Text>
            </LinearGradient>
          </PressScale>
        </View>
      </FadeIn>

      {/* hero */}
      <FadeIn delay={60}>
        <LinearGradient colors={active ? [C.red, '#B8200F'] : ['#1E1E2A', '#14141C']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 26, padding: 20, borderWidth: 1, borderColor: active ? C.red : C.border }}>
          {!plan ? (
            <View>
              <Txt v="label" color={C.red}>Get started</Txt>
              <Txt v="h1" style={{ marginVertical: 8 }}>Choose a training plan</Txt>
              <Button title="Pick a plan" onPress={() => router.push('/import')} icon="albums" />
            </View>
          ) : active ? (
            <View>
              <Txt v="label" color="#FFD9D4">Workout in progress</Txt>
              <Txt v="display" style={{ marginVertical: 4 }}>{active.session.dayName}</Txt>
              <Txt v="small" color="#FFE3DF" style={{ marginBottom: 14 }}>{fmtClock((now - active.session.start) / 1000)} elapsed | {active.session.exercises.reduce((a, e) => a + e.sets.filter((x) => x.done).length, 0)} sets done</Txt>
              <Button title="Resume workout" icon="play" onPress={() => router.push('/workout')} variant="ghost" />
            </View>
          ) : doneToday.length && todayDay ? (
            <View>
              <Txt v="label" color={C.green}>Done for today</Txt>
              <Txt v="display" style={{ marginVertical: 4 }}>{doneToday[doneToday.length - 1].dayName}</Txt>
              <Txt v="small" style={{ marginBottom: 14 }}>{sessionStats(doneToday[doneToday.length - 1]).sets} sets | {Math.round(sessionStats(doneToday[doneToday.length - 1]).volume).toLocaleString()} kg volume | {sessionStats(doneToday[doneToday.length - 1]).prs} PRs</Txt>
              <Button title="View summary" variant="outline" icon="trophy" onPress={() => router.push({ pathname: '/summary', params: { id: doneToday[doneToday.length - 1].id } })} />
            </View>
          ) : todayDay ? (
            <View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Txt v="label" color={C.red}>Today | {plan.name}</Txt>
                <Txt v="label">~{todayDay.minutes} min</Txt>
              </View>
              <Txt v="display" style={{ marginVertical: 4 }}>{todayDay.name}</Txt>
              <Txt v="small" style={{ marginBottom: 10 }}>{todayDay.exercises.length} exercises | {setCount} sets{todayDay.tag ? ' | ' + todayDay.tag : ''}</Txt>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 14 }}>
                {muscles.map((m: Muscle) => <Chip key={m} label={MUSCLE_LABEL[m]} color={MUSCLE_COLOR[m]} />)}
              </View>
              <Button title="Start workout" icon="flash" onPress={() => begin(todayDay)} />
            </View>
          ) : (
            <View>
              <Txt v="label" color={C.teal}>Rest day</Txt>
              <Txt v="display" style={{ marginVertical: 4 }}>Recover and grow</Txt>
              <Txt v="small" style={{ marginBottom: 14 }}>{nextDay ? 'Next up: ' + nextDay.name + ' on ' + WEEKDAYS[nextDay.weekday - 1] : 'Hit your steps, eat enough, sleep well.'}</Txt>
              {nextDay ? <Button title={'Train ' + nextDay.name + ' anyway'} variant="ghost" onPress={() => begin(nextDay)} /> : null}
            </View>
          )}
          {plan && !active ? (
            <PressScale onPress={() => setPick(true)} style={{ marginTop: 14, alignSelf: 'flex-start' }}>
              <Txt v="small" color={C.muted} style={{ fontFamily: F.bold }}>Train a different day</Txt>
            </PressScale>
          ) : null}
        </LinearGradient>
      </FadeIn>

      {/* week strip */}
      {plan ? (
        <FadeIn delay={120}>
          <Card style={{ marginTop: 14, flexDirection: 'row', alignItems: 'center' }}>
            <Ring size={74} stroke={8} progress={plannedWeek ? weekSessions.length / plannedWeek : 0}>
              <Text style={{ fontFamily: F.display, fontSize: 22, color: C.text }}>{weekSessions.length}/{plannedWeek}</Text>
            </Ring>
            <View style={{ flex: 1, marginLeft: 16 }}>
              <Txt v="label" style={{ marginBottom: 8 }}>This week</Txt>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                {WEEKDAYS.map((w, i) => {
                  const ts = addDays(wk, i);
                  const done = sessions.some((s) => dateKey(s.start) === dateKey(ts));
                  const planned = plan.days.some((d) => d.weekday === i + 1);
                  const isToday = i + 1 === today;
                  return (
                    <View key={w} style={{ alignItems: 'center' }}>
                      <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? C.red : 'transparent', borderWidth: done ? 0 : 1.4, borderColor: isToday ? C.red : planned ? C.surface3 : 'transparent' }}>
                        {done ? <Ionicons name="checkmark" size={16} color="#fff" /> : planned ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: isToday ? C.red : C.dim }} /> : null}
                      </View>
                      <Text style={{ fontFamily: F.bold, fontSize: 9.5, color: isToday ? C.text : C.dim, marginTop: 4 }}>{w.charAt(0)}</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </Card>
        </FadeIn>
      ) : null}

      <FadeIn delay={170}>
        <Card style={{ marginTop: 12, flexDirection: 'row' }}>
          <Stat value={stats.streak + 'w'} label="Streak" icon="flame" color={C.orange} />
          <Stat value={String(stats.prs30)} label="PRs 30d" icon="trophy" color={C.yellow} />
          <Stat value={(stats.vol / 1000).toFixed(1) + 't'} label="Volume" icon="barbell" color={C.blue} />
        </Card>
      </FadeIn>

      {/* coach */}
      <SectionTitle title="Coach" />
      <CoachCards items={tips} limit={3} />

      {/* daily */}
      <SectionTitle title="Today's habits" />
      <FadeIn delay={80}>
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Txt v="label">Water</Txt>
              <Txt v="mono" style={{ fontSize: 24, marginVertical: 2 }}>{(log.water * 0.25).toFixed(2).replace(/0$/, '')} L</Txt>
              <Txt v="small">goal {(waterTarget * 0.25).toFixed(1)} L</Txt>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <PressScale onPress={() => patchDaily(todayKey, { water: Math.max(0, log.water - 1) })} style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: C.surface3, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="remove" size={20} color={C.text} />
              </PressScale>
              <PressScale onPress={() => { hap.light(); patchDaily(todayKey, { water: log.water + 1 }); }} style={{ width: 52, height: 52, borderRadius: 18, backgroundColor: C.blue, alignItems: 'center', justifyContent: 'center', marginLeft: 10 }}>
                <Ionicons name="water" size={24} color="#fff" />
              </PressScale>
            </View>
          </View>
          <View style={{ marginTop: 10 }}><ProgressBar value={log.water / waterTarget} color={C.blue} /></View>
          <View style={{ height: 1, backgroundColor: C.border, marginVertical: 14 }} />
          <View style={{ flexDirection: 'row' }}>
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Txt v="label" style={{ marginBottom: 8 }}>Steps</Txt>
              <NumInput value={log.steps ?? 0} onChange={(n) => patchDaily(todayKey, { steps: Math.round(n) })} step={500} max={80000} decimals={0} width={72} compact accent={C.green} />
            </View>
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Txt v="label" style={{ marginBottom: 8 }}>Sleep (h)</Txt>
              <NumInput value={log.sleep ?? 0} onChange={(n) => patchDaily(todayKey, { sleep: n })} step={0.5} max={16} width={64} compact accent={C.violet} />
            </View>
          </View>
        </Card>
      </FadeIn>

      {plan && plan.meals.length ? (
        <Card style={{ marginTop: 12 }} onPress={() => setMealsOpen(!mealsOpen)}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Txt v="label">Nutrition</Txt>
              <Txt v="mono" style={{ fontSize: 24, marginVertical: 2 }}>{mealKcal.toLocaleString()} <Text style={{ fontSize: 14, color: C.muted }}>/ {mealTotal.toLocaleString()} kcal</Text></Txt>
              <Txt v="small">{log.meals.length} of {plan.meals.length} meals eaten</Txt>
            </View>
            <Ionicons name={mealsOpen ? 'chevron-up' : 'chevron-down'} size={20} color={C.dim} />
          </View>
          <View style={{ marginTop: 10 }}><ProgressBar value={mealTotal ? mealKcal / mealTotal : 0} color={C.orange} /></View>
          {mealsOpen ? (
            <View style={{ marginTop: 10 }}>
              {plan.meals.map((m, i) => {
                const on = log.meals.includes(i);
                return (
                  <PressScale key={i} onPress={() => { hap.light(); toggleMeal(todayKey, i); }} scale={0.985} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 9 }}>
                    <View style={{ width: 24, height: 24, borderRadius: 8, borderWidth: 1.6, borderColor: on ? C.green : C.surface3, backgroundColor: on ? C.green : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                      {on ? <Ionicons name="checkmark" size={16} color="#fff" /> : null}
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Txt v="h2" style={{ fontSize: 13, textDecorationLine: on ? 'line-through' : 'none', opacity: on ? 0.6 : 1 }}>{m.time}  {m.name}</Txt>
                      <Txt v="small" numberOfLines={2}>{m.desc}</Txt>
                    </View>
                    <Txt v="small" style={{ fontFamily: F.bold }}>{m.kcal}</Txt>
                  </PressScale>
                );
              })}
            </View>
          ) : null}
        </Card>
      ) : null}

      {/* body */}
      <SectionTitle title="Body weight" action="Log" onAction={() => router.push('/body-log')} />
      <Card onPress={() => router.push('/progress')} style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Txt v="mono" style={{ fontSize: 30 }}>{trend.latest?.weight ?? profile.weightKg} <Text style={{ fontSize: 14, color: C.muted }}>kg</Text></Txt>
          <Txt v="small">goal {profile.goalWeightKg} kg{trend.ratePerWeek !== undefined ? ' | ' + (trend.ratePerWeek >= 0 ? '+' : '') + trend.ratePerWeek.toFixed(2) + ' kg/week' : ''}</Txt>
        </View>
        <Sparkline values={trend.points.slice(-14).map((p) => p.avg)} width={110} height={38} color={C.green} />
      </Card>

      <Sheet visible={pick} onClose={() => setPick(false)} title="Train a day">
        {plan?.days.map((d) => (
          <PressScale key={d.id} onPress={() => { setPick(false); begin(d); }} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12 }}>
            <View style={{ width: 46 }}><Txt v="mono" color={C.red}>{WEEKDAYS[d.weekday - 1].toUpperCase()}</Txt></View>
            <View style={{ flex: 1 }}>
              <Txt v="h2">{d.name}</Txt>
              <Txt v="small">{d.exercises.length} exercises | {d.exercises.reduce((a, e) => a + e.sets, 0)} sets</Txt>
            </View>
            <Ionicons name="play-circle" size={26} color={C.red} />
          </PressScale>
        ))}
      </Sheet>
    </Screen>
  );
}
