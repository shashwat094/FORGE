import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import { CoachCards } from '../../components/Coach';
import { BarChart, Heatmap, LineChart, Sparkline } from '../../components/charts';
import { Button, Card, Chip, EmptyState, FadeIn, PressScale, ProgressBar, Screen, SectionTitle, Segmented, Stat, Txt } from '../../components/ui';
import { useActivePlan, useCoach } from '../../hooks';
import { bodyTrend, heatmap, sessionStats, summarizeExercises, weeklySets, weeklyVolume, weightSeries } from '../../lib/calc';
import { fmtDate, fmtDateLong, parseKey, startOfWeek } from '../../lib/dates';
import { useStore } from '../../lib/store';
import type { Muscle } from '../../lib/types';
import { C, MUSCLE_COLOR, MUSCLE_LABEL } from '../../theme';

type Tab = 'prs' | 'trends' | 'body';

export default function Progress() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('prs');
  return (
    <Screen tabBar title="Progress" subtitle="Every set, every PR, every kilo">
      <Segmented<Tab> value={tab} onChange={setTab} options={[{ key: 'prs', label: 'PRs' }, { key: 'trends', label: 'Trends' }, { key: 'body', label: 'Body' }]} />
      <View style={{ height: 14 }} />
      {tab === 'prs' ? <PRs /> : tab === 'trends' ? <Trends /> : <Body />}
      {tab !== 'body' ? <Button title="Workout history" icon="time-outline" variant="ghost" onPress={() => router.push('/history')} style={{ marginTop: 18 }} /> : null}
    </Screen>
  );
}

function PRs() {
  const router = useRouter();
  const sessions = useStore((s) => s.sessions);
  const [sort, setSort] = useState<'recent' | 'strength'>('recent');
  const now = Date.now();
  const rows = useMemo(() => {
    const r = summarizeExercises(sessions);
    return r.sort((a, b) => (sort === 'recent' ? b.lastPRTs - a.lastPRTs || b.lastTs - a.lastTs : b.bestE1rm - a.bestE1rm || b.bestReps - a.bestReps));
  }, [sessions, sort]);
  const totalPR = useMemo(() => sessions.reduce((a, s) => a + sessionStats(s).prs, 0), [sessions]);
  if (!rows.length) return <EmptyState icon="trophy-outline" title="No PRs yet" text="Log a workout. Your best lifts and every personal record will be tracked automatically." />;
  return (
    <View>
      <Card style={{ flexDirection: 'row', marginBottom: 12 }}>
        <Stat value={String(totalPR)} label="PRs earned" icon="trophy" color={C.yellow} />
        <Stat value={String(rows.length)} label="Lifts tracked" icon="barbell" color={C.blue} />
        <Stat value={String(sessions.length)} label="Workouts" icon="calendar" color={C.green} />
      </Card>
      <Segmented<'recent' | 'strength'> value={sort} onChange={setSort} options={[{ key: 'recent', label: 'Recent' }, { key: 'strength', label: 'Strongest' }]} />
      <View style={{ height: 12 }} />
      {rows.map((r, i) => {
        const fresh = r.lastPRTs > 0 && now - r.lastPRTs < 14 * 86400000;
        const best = r.bestSet;
        const sec = r.unit === 'sec';
        return (
          <FadeIn key={r.exerciseId} delay={Math.min(i, 8) * 30}>
            <Card style={{ marginBottom: 8, flexDirection: 'row', alignItems: 'center', padding: 14 }} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: r.exerciseId } })}>
              <View style={{ width: 6, alignSelf: 'stretch', borderRadius: 3, backgroundColor: MUSCLE_COLOR[r.muscle], marginRight: 12 }} />
              <View style={{ flex: 1 }}>
                <Txt v="h2" style={{ fontSize: 15 }} numberOfLines={1}>{r.name}</Txt>
                <Txt v="small">
                  {best ? (sec ? best.reps + ' sec' : (best.weight ? best.weight + ' kg x ' : '') + best.reps) : '-'}{r.bestE1rm > 0 && !sec ? '  |  1RM ' + Math.round(r.bestE1rm) : ''}
                </Txt>
                {fresh ? <View style={{ flexDirection: 'row', marginTop: 5 }}><Chip label="NEW PR" color={C.yellow} icon="trophy" small /></View> : null}
              </View>
              <Sparkline values={r.recent} color={MUSCLE_COLOR[r.muscle]} />
            </Card>
          </FadeIn>
        );
      })}
    </View>
  );
}

function Trends() {
  const sessions = useStore((s) => s.sessions);
  const plan = useActivePlan();
  const tips = useCoach();
  const now = Date.now();
  const vol = useMemo(() => weeklyVolume(sessions, 8, now), [sessions]); // eslint-disable-line react-hooks/exhaustive-deps
  const heat = useMemo(() => heatmap(sessions, 12, now), [sessions]); // eslint-disable-line react-hooks/exhaustive-deps
  const done = useMemo(() => weeklySets(sessions, startOfWeek(now)), [sessions]); // eslint-disable-line react-hooks/exhaustive-deps
  const planned = useMemo(() => {
    const m: Partial<Record<Muscle, number>> = {};
    plan?.days.forEach((d) => d.exercises.forEach((e) => { m[e.muscle] = (m[e.muscle] || 0) + e.sets; }));
    return m;
  }, [plan]);
  const muscles = (Object.keys({ ...planned, ...done }) as Muscle[]).sort((a, b) => (planned[b] || 0) - (planned[a] || 0));
  return (
    <View>
      <CoachCards items={tips} limit={4} />
      <SectionTitle title="Weekly volume" />
      <Card>
        <BarChart data={vol.map((w) => ({ label: fmtDate(w.start).replace(/ \w+$/, ''), value: Math.round(w.volume / 100) / 10 }))} format={(n) => n + 't'} height={150} />
        <Txt v="small" style={{ marginTop: 6 }}>Total weight lifted per week, in tonnes (sets x reps x kg).</Txt>
      </Card>
      <SectionTitle title="Sets this week" />
      <Card>
        {muscles.length === 0 ? <Txt v="small">Nothing logged this week yet.</Txt> : null}
        {muscles.map((m) => {
          const d = done[m] || 0, p = planned[m] || 0;
          return (
            <View key={m} style={{ marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 }}>
                <Txt v="small" color={C.text}>{MUSCLE_LABEL[m]}</Txt>
                <Txt v="small">{d}{p ? ' / ' + p : ''} sets</Txt>
              </View>
              <ProgressBar value={p ? d / p : d > 0 ? 1 : 0} color={MUSCLE_COLOR[m]} />
            </View>
          );
        })}
      </Card>
      <SectionTitle title="Consistency" />
      <Card><Heatmap cols={heat} /><Txt v="small" style={{ marginTop: 8 }}>Last 12 weeks. Darker means more sets that day.</Txt></Card>
    </View>
  );
}

function Body() {
  const router = useRouter();
  const body = useStore((s) => s.body);
  const profile = useStore((s) => s.profile);
  const del = useStore((s) => s.deleteBody);
  const now = Date.now();
  const trend = useMemo(() => bodyTrend(body, now), [body]); // eslint-disable-line react-hooks/exhaustive-deps
  const waist = useMemo(() => weightSeries(body, 'waist'), [body]);
  const cur = trend.avg7 ?? trend.latest?.weight ?? profile.weightKg;
  const toGoal = profile.goalWeightKg - cur;
  const rate = trend.ratePerWeek;
  const weeksLeft = rate && Math.sign(rate) === Math.sign(toGoal) && Math.abs(rate) > 0.02 ? Math.round(Math.abs(toGoal / rate)) : null;
  const list = [...body].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 25);
  return (
    <View>
      <Button title="Log weight / waist" icon="add-circle" onPress={() => router.push('/body-log')} />
      {trend.points.length === 0 ? (
        <EmptyState icon="scale-outline" title="No entries yet" text="Weigh in each morning. The app smooths the noise and tells you whether your calories are right." />
      ) : (
        <>
          <Card style={{ marginTop: 14, flexDirection: 'row' }}>
            <Stat value={cur.toFixed(1)} label="7-day avg kg" color={C.green} />
            <Stat value={rate === undefined ? '-' : (rate >= 0 ? '+' : '') + rate.toFixed(2)} label="kg / week" color={C.orange} />
            <Stat value={(toGoal >= 0 ? '+' : '') + toGoal.toFixed(1)} label="to goal kg" color={C.blue} />
          </Card>
          {weeksLeft ? <Txt v="small" style={{ marginTop: 8, textAlign: 'center' }}>At this pace you reach {profile.goalWeightKg} kg in about {weeksLeft} weeks.</Txt> : null}
          <SectionTitle title="Weight" />
          <Card>
            <LineChart data={trend.points.map((p) => ({ x: p.ts, y: p.value }))} avg={trend.points.map((p) => ({ x: p.ts, y: p.avg }))} color={C.green} target={profile.goalWeightKg} targetLabel={'goal ' + profile.goalWeightKg} xLabel={fmtDate} format={(n) => n.toFixed(1)} />
            <Txt v="small" style={{ marginTop: 6 }}>Solid line: daily weight. Dotted: 7-day average, the number that matters.</Txt>
          </Card>
          {waist.length >= 2 ? (
            <>
              <SectionTitle title="Waist (cm)" />
              <Card><LineChart data={waist.map((p) => ({ x: p.ts, y: p.value }))} color={C.orange} xLabel={fmtDate} format={(n) => n.toFixed(1)} height={140} /></Card>
            </>
          ) : null}
          <SectionTitle title="Entries" />
          {list.map((b) => (
            <Card key={b.id} style={{ marginBottom: 8, flexDirection: 'row', alignItems: 'center', padding: 14 }}>
              <View style={{ flex: 1 }}>
                <Txt v="h2" style={{ fontSize: 15 }}>{b.weight ? b.weight + ' kg' : ''}{b.weight && b.waist ? '   ' : ''}{b.waist ? b.waist + ' cm waist' : ''}</Txt>
                <Txt v="small">{fmtDateLong(parseKey(b.date))}{b.note ? ' | ' + b.note : ''}</Txt>
              </View>
              <PressScale onPress={() => Alert.alert('Delete entry?', b.date, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => del(b.id) }])}>
                <Ionicons name="trash-outline" size={18} color={C.dim} />
              </PressScale>
            </Card>
          ))}
        </>
      )}
    </View>
  );
}
