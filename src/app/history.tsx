import { useRouter } from 'expo-router';
import React from 'react';
import { Alert, View } from 'react-native';
import { Card, Chip, EmptyState, Screen, Txt } from '../components/ui';
import { sessionStats } from '../lib/calc';
import { fmtDateLong, fmtDuration } from '../lib/dates';
import { useStore } from '../lib/store';
import { C } from '../theme';

export default function History() {
  const router = useRouter();
  const sessions = useStore((s) => s.sessions);
  const del = useStore((s) => s.deleteSession);
  const list = [...sessions].sort((a, b) => b.start - a.start);
  return (
    <Screen back title="History" subtitle={list.length + ' workouts logged'}>
      {list.length === 0 ? <EmptyState icon="time-outline" title="No workouts yet" text="Finish your first workout and it will be saved here." /> : null}
      {list.map((s) => {
        const st = sessionStats(s);
        return (
          <Card key={s.id} style={{ marginBottom: 10 }} onPress={() => router.push({ pathname: '/summary', params: { id: s.id } })}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Txt v="h2">{s.dayName}</Txt>
              <Txt v="small" onPress={() => Alert.alert('Delete workout?', s.dayName + ' on ' + fmtDateLong(s.start), [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => del(s.id) }])} color={C.dim}>Delete</Txt>
            </View>
            <Txt v="small" style={{ marginTop: 2 }}>{fmtDateLong(s.start)} | {fmtDuration(st.durationSec)}</Txt>
            <View style={{ flexDirection: 'row', marginTop: 8 }}>
              <Chip label={st.sets + ' sets'} color={C.blue} small />
              <Chip label={Math.round(st.volume).toLocaleString() + ' kg'} color={C.green} small />
              {st.prs ? <Chip label={st.prs + ' PR'} color={C.yellow} small icon="trophy" /> : null}
              {s.demo ? <Chip label="demo" color={C.dim} small /> : null}
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}
