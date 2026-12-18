import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Confetti } from '../components/Confetti';
import { Button, Card, Chip, FadeIn, ProgressBar, Screen, SectionTitle, Txt } from '../components/ui';
import { sessionStats } from '../lib/calc';
import { fmtDateLong, fmtDuration } from '../lib/dates';
import { useStore } from '../lib/store';
import { C, F, MUSCLE_COLOR, MUSCLE_LABEL } from '../theme';
import type { Muscle } from '../lib/types';

export default function Summary() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const sessions = useStore((s) => s.sessions);
  const session = sessions.find((s) => s.id === id);
  const [burst, setBurst] = useState(0);
  const stats = session ? sessionStats(session) : null;
  useEffect(() => { if (stats && stats.prs > 0) setBurst(1); }, [stats?.prs]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!session || !stats) {
    return <Screen back title="Summary"><Txt v="small">Session not found.</Txt></Screen>;
  }
  const prev = [...sessions].filter((s) => s.dayId === session.dayId && s.planId === session.planId && s.start < session.start).pop();
  const prevVol = prev ? sessionStats(prev).volume : 0;
  const delta = prevVol > 0 ? Math.round(((stats.volume - prevVol) / prevVol) * 100) : null;
  const total = Object.values(stats.muscles).reduce((a, b) => a + (b || 0), 0) || 1;
  const prSets = session.exercises.flatMap((ex) => ex.sets.filter((s) => s.pr && s.pr.length).map((s) => ({ ex, s })));

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Confetti burst={burst} />
      <Screen contentStyle={undefined}>
        <FadeIn>
          <LinearGradient colors={[C.red, '#B8200F']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 26, padding: 22, marginTop: 10 }}>
            <Txt v="label" color="#FFD9D4">Workout complete</Txt>
            <Txt v="display" style={{ fontSize: 40, marginVertical: 4 }}>{session.dayName}</Txt>
            <Txt v="small" color="#FFE3DF">{fmtDateLong(session.start)} | {fmtDuration(stats.durationSec)}</Txt>
          </LinearGradient>
        </FadeIn>

        <FadeIn delay={80}>
          <Card style={{ marginTop: 12 }}>
            <View style={{ flexDirection: 'row' }}>
              {[['Volume', Math.round(stats.volume).toLocaleString() + ' kg'], ['Sets', String(stats.sets)], ['Reps', String(stats.reps)], ['PRs', String(stats.prs)]].map(([l, v], i) => (
                <View key={l} style={{ flex: 1, alignItems: 'center' }}>
                  <Text style={{ fontFamily: F.display, fontSize: i === 0 ? 19 : 26, color: l === 'PRs' && stats.prs > 0 ? C.yellow : C.text, marginTop: i === 0 ? 5 : 0 }}>{v}</Text>
                  <Txt v="label" style={{ marginTop: 2 }}>{l}</Txt>
                </View>
              ))}
            </View>
            {delta !== null ? (
              <View style={{ marginTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={delta >= 0 ? 'trending-up' : 'trending-down'} size={18} color={delta >= 0 ? C.green : C.orange} />
                <Txt v="small" style={{ marginLeft: 6 }} color={delta >= 0 ? C.green : C.orange}>{delta >= 0 ? '+' : ''}{delta}% volume vs last {session.dayName}</Txt>
              </View>
            ) : null}
          </Card>
        </FadeIn>

        {prSets.length ? (
          <>
            <SectionTitle title="Personal records" />
            {prSets.map(({ ex, s }, i) => (
              <Card key={i} style={{ marginBottom: 8, flexDirection: 'row', alignItems: 'center', borderColor: C.yellow + '66' }}>
                <Ionicons name="trophy" size={24} color={C.yellow} style={{ marginRight: 12 }} />
                <View style={{ flex: 1 }}>
                  <Txt v="h2" style={{ fontSize: 15 }}>{ex.name}</Txt>
                  <Txt v="small">{(s.weight ? s.weight + ' kg x ' : '') + s.reps + (ex.unit === 'sec' ? ' sec' : ' reps')}</Txt>
                </View>
                <Chip label={(s.pr || []).map((p) => (p === 'e1rm' ? 'STRENGTH' : p.toUpperCase())).join(' + ')} color={C.yellow} small />
              </Card>
            ))}
          </>
        ) : null}

        <SectionTitle title="Muscles trained" />
        <Card>
          {(Object.keys(stats.muscles) as Muscle[]).sort((a, b) => (stats.muscles[b] || 0) - (stats.muscles[a] || 0)).map((m) => (
            <View key={m} style={{ marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 }}>
                <Txt v="small" color={C.text}>{MUSCLE_LABEL[m]}</Txt><Txt v="small">{stats.muscles[m]} sets</Txt>
              </View>
              <ProgressBar value={(stats.muscles[m] || 0) / total * 2.2} color={MUSCLE_COLOR[m]} />
            </View>
          ))}
        </Card>

        <SectionTitle title="Exercises" />
        {session.exercises.map((ex, i) => (
          <Card key={i} style={{ marginBottom: 8 }} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: ex.exerciseId } })}>
            <Txt v="h2" style={{ fontSize: 15 }}>{ex.name}</Txt>
            <Txt v="small" style={{ marginTop: 3 }}>{ex.sets.filter((s) => s.kind !== 'warmup').map((s) => (ex.unit === 'sec' ? s.reps + 's' : (s.weight ? s.weight + ' x ' : '') + s.reps)).join('   ')}</Txt>
          </Card>
        ))}
        {session.notes ? <Card style={{ marginTop: 6 }}><Txt v="label">Notes</Txt><Txt v="body" style={{ marginTop: 4 }}>{session.notes}</Txt></Card> : null}
        <Button title="Done" icon="checkmark" onPress={() => router.replace('/')} style={{ marginTop: 18 }} />
      </Screen>
    </View>
  );
}
