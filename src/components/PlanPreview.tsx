import React from 'react';
import { ScrollView, View } from 'react-native';
import { WEEKDAYS } from '../lib/dates';
import type { Plan } from '../lib/types';
import { C } from '../theme';
import { Button, Card, Chip, Sheet, Txt } from './ui';

export function PlanPreview({ plan, onClose, onUse, cta = 'Use this plan' }: { plan: Plan | null; onClose: () => void; onUse: (p: Plan) => void; cta?: string }) {
  const sets = plan ? plan.days.reduce((a, d) => a + d.exercises.reduce((b, e) => b + e.sets, 0), 0) : 0;
  const ex = plan ? plan.days.reduce((a, d) => a + d.exercises.length, 0) : 0;
  return (
    <Sheet visible={!!plan} onClose={onClose} title={plan?.name}>
      {plan ? (
        <>
          <Txt v="small" style={{ marginBottom: 10 }}>{plan.goal ?? 'Custom training plan'}</Txt>
          <View style={{ flexDirection: 'row', marginBottom: 12, flexWrap: 'wrap' }}>
            <Chip label={plan.days.length + ' days'} color={C.red} />
            <Chip label={ex + ' exercises'} color={C.blue} />
            <Chip label={sets + ' sets / week'} color={C.green} />
            {plan.meals.length ? <Chip label={plan.meals.length + ' meals'} color={C.orange} /> : null}
          </View>
          <ScrollView style={{ maxHeight: 280 }}>
            {plan.days.map((d) => (
              <Card key={d.id} style={{ marginBottom: 8, padding: 12, flexDirection: 'row', alignItems: 'center' }}>
                <Txt v="mono" color={C.red} style={{ width: 48 }}>{WEEKDAYS[d.weekday - 1].toUpperCase()}</Txt>
                <View style={{ flex: 1 }}>
                  <Txt v="h2" style={{ fontSize: 14 }}>{d.name}</Txt>
                  <Txt v="small">{d.exercises.length} exercises | {d.exercises.reduce((a, e) => a + e.sets, 0)} sets | ~{d.minutes} min</Txt>
                </View>
              </Card>
            ))}
          </ScrollView>
          <Button title={cta} icon="checkmark-circle" onPress={() => onUse(plan)} style={{ marginTop: 10 }} />
        </>
      ) : null}
    </Sheet>
  );
}
