import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { View } from 'react-native';
import type { Suggestion } from '../lib/types';
import { C, TONE_COLOR } from '../theme';
import { Card, FadeIn, IconName, PressScale, Txt } from './ui';

export function CoachCards({ items, limit = 3 }: { items: Suggestion[]; limit?: number }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, limit);
  return (
    <View>
      {shown.map((s, i) => {
        const col = TONE_COLOR[s.tone];
        return (
          <FadeIn key={s.id} delay={i * 60} style={{ marginBottom: 10 }}>
            <Card style={{ padding: 0, overflow: 'hidden', flexDirection: 'row' }}>
              <View style={{ width: 4, backgroundColor: col }} />
              <View style={{ flex: 1, padding: 14, flexDirection: 'row' }}>
                <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: col + '22', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                  <Ionicons name={s.icon as IconName} size={20} color={col} />
                </View>
                <View style={{ flex: 1 }}>
                  <Txt v="h2" style={{ fontSize: 15 }}>{s.title}</Txt>
                  <Txt v="small" style={{ marginTop: 3, color: C.muted }}>{s.body}</Txt>
                </View>
              </View>
            </Card>
          </FadeIn>
        );
      })}
      {items.length > limit ? (
        <PressScale onPress={() => setAll(!all)} style={{ alignItems: 'center', paddingVertical: 8 }}>
          <Txt v="small" color={C.red} style={{ fontFamily: 'DMSans_700Bold' }}>{all ? 'Show less' : 'Show ' + (items.length - limit) + ' more'}</Txt>
        </PressScale>
      ) : null}
    </View>
  );
}
