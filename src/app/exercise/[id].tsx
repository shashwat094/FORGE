import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { LineChart } from '../../components/charts';
import { Card, Chip, EmptyState, Screen, SectionTitle, Segmented, Stat, Txt } from '../../components/ui';
import { e1rm, exerciseHistory, summarizeExercises } from '../../lib/calc';
import { fmtDate } from '../../lib/dates';
import { useStore } from '../../lib/store';
import { suggestNext } from '../../lib/suggest';
import { C, MUSCLE_COLOR, MUSCLE_LABEL } from '../../theme';

type Metric = 'e1rm' | 'weight' | 'volume';

export default function ExerciseDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessions = useStore((s) => s.sessions);
  const [metric, setMetric] = useState<Metric>('e1rm');
  const hist = useMemo(() => exerciseHistory(sessions, String(id)), [sessions, id]);
  const meta = useMemo(() => { for (let i = sessions.length - 1; i >= 0; i--) { const e = sessions[i].exercises.find((x) => x.exerciseId === id); if (e) return e; } return null; }, [sessions, id]);
  const sum = useMemo(() => summarizeExercises(sessions).find((s) => s.exerciseId === id), [sessions, id]);

  if (!meta || !hist.length || !sum) {
    return <Screen back title="Exercise"><EmptyState icon="barbell-outline" title="No data yet" text="Log this exercise in a workout and its history will appear here." /></Screen>;
  }
  const sec = meta.unit === 'sec';
  const noWeight = hist.every((h) => h.topWeight === 0);
  const m: Metric = noWeight && metric !== 'volume' ? 'volume' : metric;
  const data = hist.map((h) => ({ x: h.ts, y: m === 'e1rm' ? (h.topE1rm || h.sets.reduce((a, s) => Math.max(a, s.reps), 0)) : m === 'weight' ? h.topWeight : h.volume || h.sets.reduce((a, s) => a + s.reps, 0) }));
  const color = MUSCLE_COLOR[meta.muscle];
  const sug = suggestNext({ repMin: meta.repMin, repMax: meta.repMax, inc: meta.inc, sets: meta.sets.length, unit: meta.unit, equip: meta.equip }, hist);
  const prs = hist.flatMap((h) => h.sets.filter((s) => s.pr && s.pr.length).map((s) => ({ ts: h.ts, s }))).reverse().slice(0, 6);
  const delta = sum.firstE1rm > 0 ? Math.round(((hist[hist.length - 1].topE1rm - sum.firstE1rm) / sum.firstE1rm) * 100) : 0;

  return (
    <Screen back title={meta.name} subtitle={MUSCLE_LABEL[meta.muscle] + ' | ' + hist.length + ' sessions'}>
      <Card style={{ marginTop: 6, flexDirection: 'row' }}>
        {noWeight || sec ? (
          <><Stat value={String(sum.bestReps)} label={sec ? 'Best seconds' : 'Best reps'} color={color} /><Stat value={String(hist.length)} label="Sessions" /></>
        ) : (
          <><Stat value={Math.round(sum.bestE1rm) + ''} label="Est. 1RM kg" color={color} /><Stat value={String(sum.bestWeight)} label="Top weight" /><Stat value={(delta >= 0 ? '+' : '') + delta + '%'} label="Since start" color={delta >= 0 ? C.green : C.orange} /></>
        )}
      </Card>

      <View style={{ marginTop: 14 }}>
        <Segmented<Metric> value={m} onChange={setMetric} options={noWeight ? [{ key: 'volume', label: sec ? 'Seconds' : 'Reps' }] : [{ key: 'e1rm', label: 'Est. 1RM' }, { key: 'weight', label: 'Top weight' }, { key: 'volume', label: 'Volume' }]} />
      </View>
      <Card style={{ marginTop: 12 }}>
        <LineChart data={data} color={color} xLabel={fmtDate} format={(n) => (m === 'volume' && !noWeight ? Math.round(n).toLocaleString() : String(Math.round(n * 10) / 10))} />
      </Card>

      <SectionTitle title="Next session" />
      <Card style={{ borderLeftWidth: 4, borderLeftColor: sug.kind === 'increase' ? C.green : sug.kind === 'deload' ? C.orange : C.blue }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
          <Ionicons name={sug.kind === 'increase' ? 'arrow-up-circle' : sug.kind === 'deload' ? 'arrow-down-circle' : 'remove-circle'} size={22} color={sug.kind === 'increase' ? C.green : sug.kind === 'deload' ? C.orange : C.blue} />
          <Txt v="mono" style={{ marginLeft: 8 }}>{sec ? sug.reps + ' sec' : (sug.weight ? sug.weight + ' kg x ' : '') + sug.reps + ' reps'}</Txt>
        </View>
        <Txt v="small">{sug.reason}</Txt>
      </Card>

      {prs.length ? (
        <>
          <SectionTitle title="Personal records" />
          {prs.map((p, i) => (
            <Card key={i} style={{ marginBottom: 8, flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name="trophy" size={20} color={C.yellow} style={{ marginRight: 12 }} />
              <View style={{ flex: 1 }}><Txt v="h2" style={{ fontSize: 15 }}>{(p.s.weight ? p.s.weight + ' kg x ' : '') + p.s.reps}{sec ? ' sec' : ''}</Txt>{p.s.weight && !sec ? <Txt v="small">est. 1RM {Math.round(e1rm(p.s.weight, p.s.reps))} kg</Txt> : null}</View>
              <Chip label={fmtDate(p.ts)} color={C.muted} small />
            </Card>
          ))}
        </>
      ) : null}

      <SectionTitle title="History" />
      {[...hist].reverse().slice(0, 20).map((h) => (
        <Card key={h.sessionId} style={{ marginBottom: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt v="h2" style={{ fontSize: 14 }}>{fmtDate(h.ts)}</Txt>
            <Txt v="small">{noWeight ? '' : Math.round(h.volume).toLocaleString() + ' kg volume'}</Txt>
          </View>
          <Txt v="small" style={{ marginTop: 4 }}>{h.sets.map((s) => (sec ? s.reps + 's' : (s.weight ? s.weight + ' x ' : '') + s.reps)).join('   ')}</Txt>
        </Card>
      ))}
    </Screen>
  );
}
