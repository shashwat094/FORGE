import { Ionicons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import { hap } from '../hap';
import { exerciseHistory } from '../lib/calc';
import { fmtClock } from '../lib/dates';
import { suggestNext } from '../lib/suggest';
import type { ExerciseLog, PRKind, Session } from '../lib/types';
import { C, F, MUSCLE_COLOR, MUSCLE_LABEL } from '../theme';
import { Card, Chip, NumInput, PressScale, Txt } from './ui';

const PR_TEXT: Record<PRKind, string> = { weight: 'WEIGHT PR', e1rm: 'STRENGTH PR', reps: 'REP PR' };
const TECH_TEXT = { RP: 'Rest-pause', DD: 'Double drop', DS: 'Drop set' } as const;

export function ExerciseCard({ ex, index, open, onToggle, nextSet, sessions, onPatch, onToggleSet, onAddSet, onRemoveSet, onRemove, supersetPartner }: {
  ex: ExerciseLog; index: number; open: boolean; onToggle: () => void; nextSet: number | null; sessions: Session[];
  onPatch: (si: number, patch: { weight?: number; reps?: number }) => void; onToggleSet: (si: number) => void;
  onAddSet: (kind?: 'work' | 'warmup') => void; onRemoveSet: (si: number) => void; onRemove: () => void; supersetPartner?: string;
}) {
  const hist = useMemo(() => exerciseHistory(sessions, ex.exerciseId), [sessions, ex.exerciseId]);
  const sug = useMemo(() => suggestNext({ repMin: ex.repMin, repMax: ex.repMax, inc: ex.inc, sets: ex.sets.filter((s) => s.kind === 'work').length, unit: ex.unit, equip: ex.equip }, hist), [ex, hist]);
  const last = hist[hist.length - 1];
  const done = ex.sets.filter((s) => s.done).length;
  const complete = done === ex.sets.length && ex.sets.length > 0;
  const mc = MUSCLE_COLOR[ex.muscle];
  const sec = ex.unit === 'sec';
  const bw = ex.equip === 'bw';
  const lastText = last ? last.sets.map((s) => (sec ? s.reps + 's' : (s.weight ? s.weight + 'x' : '') + s.reps)).join('  ') : null;

  return (
    <Card style={{ padding: 0, marginBottom: 12, borderColor: complete ? C.green + '66' : C.border, overflow: 'hidden' }}>
      <PressScale onPress={onToggle} scale={0.99} haptic={false} style={{ flexDirection: 'row', alignItems: 'center', padding: 14 }}>
        <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: complete ? C.green : mc + '26', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
          {complete ? <Ionicons name="checkmark" size={20} color="#fff" /> : <Text style={{ fontFamily: F.display, fontSize: 16, color: mc }}>{index + 1}</Text>}
        </View>
        <View style={{ flex: 1 }}>
          <Txt v="h2" style={{ fontSize: 15 }} numberOfLines={1}>{ex.name}</Txt>
          <Txt v="small">{MUSCLE_LABEL[ex.muscle]} | {done}/{ex.sets.length} sets | {ex.repMin === 0 && ex.repMax === 0 ? 'to failure' : ex.repMin + (ex.repMax !== ex.repMin ? '-' + ex.repMax : '') + (sec ? ' sec' : ' reps')}</Txt>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={C.dim} />
      </PressScale>

      {open ? (
        <View style={{ paddingHorizontal: 14, paddingBottom: 14 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
            {supersetPartner ? <Chip label={'SUPERSET with ' + supersetPartner} color={C.orange} icon="swap-horizontal" small /> : null}
            {ex.rest > 0 ? <Chip label={'Rest ' + fmtClock(ex.rest)} color={C.blue} icon="timer-outline" small /> : null}
            {ex.tech?.map((t) => <Chip key={t} label={'Last set: ' + TECH_TEXT[t]} color={C.violet} small />)}
          </View>
          {ex.note ? <Txt v="small" style={{ marginBottom: 8 }}>{ex.note}</Txt> : null}

          {last || sug.kind === 'start' ? (
            <View style={{ backgroundColor: C.bg, borderRadius: 12, padding: 10, marginBottom: 10, borderLeftWidth: 3, borderLeftColor: sug.kind === 'increase' ? C.green : sug.kind === 'deload' ? C.orange : C.blue }}>
              {lastText ? <Txt v="small"><Text style={{ fontFamily: F.bold, color: C.text }}>Last: </Text>{lastText}</Txt> : null}
              <Txt v="small" style={{ marginTop: lastText ? 3 : 0 }}><Text style={{ fontFamily: F.bold, color: sug.kind === 'increase' ? C.green : sug.kind === 'deload' ? C.orange : C.blue }}>Coach: </Text>{sug.reason}</Txt>
            </View>
          ) : null}

          <View style={{ flexDirection: 'row', alignItems: 'center', paddingBottom: 6 }}>
            <Text style={{ width: 30, fontFamily: F.bold, fontSize: 10, color: C.dim, letterSpacing: 1 }}>SET</Text>
            <Text style={{ flex: 1, textAlign: 'center', fontFamily: F.bold, fontSize: 10, color: C.dim, letterSpacing: 1 }}>{sec ? (bw ? 'KG' : 'KG') : bw ? '+KG' : 'KG'}</Text>
            <Text style={{ flex: 1, textAlign: 'center', fontFamily: F.bold, fontSize: 10, color: C.dim, letterSpacing: 1 }}>{sec ? 'SEC' : 'REPS'}</Text>
            <View style={{ width: 44 }} />
          </View>

          {ex.sets.map((st, si) => {
            const isNext = nextSet === si;
            const tag = st.kind === 'warmup' ? 'W' : st.kind === 'backoff' ? 'B' : String(ex.sets.slice(0, si + 1).filter((x) => x.kind !== 'warmup').length);
            const tagColor = st.kind === 'warmup' ? C.teal : st.kind === 'backoff' ? C.orange : isNext ? C.red : C.dim;
            return (
              <View key={si}>
                <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 5, borderRadius: 14, backgroundColor: st.done ? C.green + '14' : isNext ? C.red + '10' : 'transparent' }}>
                  <PressScale onPress={() => undefined} onLongPress={() => { hap.warn(); onRemoveSet(si); }} haptic={false} scale={0.9} style={{ width: 30, alignItems: 'center' }}>
                    <Text style={{ fontFamily: F.display, fontSize: 17, color: tagColor }}>{tag}</Text>
                  </PressScale>
                  <View style={{ flex: 1, alignItems: 'center' }}>
                    <NumInput dense value={st.weight} onChange={(n) => onPatch(si, { weight: n })} step={ex.inc || 2.5} width={46} accent={mc} max={999} />
                  </View>
                  <View style={{ flex: 1, alignItems: 'center' }}>
                    <NumInput dense value={st.reps} onChange={(n) => onPatch(si, { reps: Math.round(n) })} step={sec ? 5 : 1} width={42} decimals={0} accent={mc} max={999} />
                  </View>
                  <PressScale onPress={() => onToggleSet(si)} haptic={false} label={(st.done ? 'Undo set ' : 'Complete set ') + tag + ' of ' + ex.name} style={{ width: 44, alignItems: 'center' }}>
                    <View style={{ width: 38, height: 38, borderRadius: 13, borderWidth: 2, borderColor: st.done ? C.green : isNext ? C.red : C.surface3, backgroundColor: st.done ? C.green : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name="checkmark" size={22} color={st.done ? '#fff' : C.surface3} />
                    </View>
                  </PressScale>
                </View>
                {st.pr && st.pr.length ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: 30, marginBottom: 4 }}>
                    <Ionicons name="trophy" size={13} color={C.yellow} />
                    <Text style={{ fontFamily: F.bold, fontSize: 10.5, color: C.yellow, marginLeft: 5, letterSpacing: 0.8 }}>{st.pr.map((p) => PR_TEXT[p]).join(' + ')}</Text>
                  </View>
                ) : null}
              </View>
            );
          })}

          <View style={{ flexDirection: 'row', marginTop: 10 }}>
            <PressScale onPress={() => onAddSet('work')} style={{ flex: 1, height: 38, borderRadius: 12, backgroundColor: C.surface3, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="add" size={16} color={C.text} /><Text style={{ fontFamily: F.bold, fontSize: 12, color: C.text, marginLeft: 4 }}>Set</Text>
            </PressScale>
            <PressScale onPress={() => onAddSet('warmup')} style={{ flex: 1, height: 38, borderRadius: 12, backgroundColor: C.surface3, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginLeft: 8 }}>
              <Ionicons name="flame-outline" size={15} color={C.teal} /><Text style={{ fontFamily: F.bold, fontSize: 12, color: C.text, marginLeft: 4 }}>Warm-up</Text>
            </PressScale>
            <PressScale onPress={onRemove} style={{ width: 44, height: 38, borderRadius: 12, backgroundColor: '#3A1512', alignItems: 'center', justifyContent: 'center', marginLeft: 8 }}>
              <Ionicons name="trash-outline" size={17} color="#FF6A5C" />
            </PressScale>
          </View>
          <Txt v="small" style={{ marginTop: 8, textAlign: 'center', color: C.dim }}>Long-press a set number to delete that set</Txt>
        </View>
      ) : null}
    </Card>
  );
}
