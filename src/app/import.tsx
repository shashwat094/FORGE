import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { PlanPreview } from '../components/PlanPreview';
import { Button, Card, Chip, Row, Screen, SectionTitle, Txt } from '../components/ui';
import { errMsg, pickJsonPlan, pickPdfPlan } from '../lib/importers';
import { emptyPlan, TEMPLATES } from '../lib/planData';
import { useStore } from '../lib/store';
import type { Plan } from '../lib/types';
import { C } from '../theme';
import { Ionicons } from '@expo/vector-icons';
import { hap } from '../hap';

export default function ImportPlan() {
  const router = useRouter();
  const addPlan = useStore((s) => s.addPlan);
  const [preview, setPreview] = useState<Plan | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<Plan | null>) => {
    setBusy(true);
    try {
      const p = await fn();
      if (p) setPreview(p);
    } catch (e) {
      Alert.alert('Could not import', errMsg(e));
    } finally { setBusy(false); }
  };

  const use = (p: Plan) => { hap.success(); addPlan(p, true); setPreview(null); router.back(); };

  return (
    <Screen back title="Choose plan" subtitle="Import one, pick a template, or build your own">
      <Card style={{ marginTop: 8, borderColor: C.red + '66' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
          <Ionicons name="document-text" size={22} color={C.red} />
          <Txt v="h2" style={{ marginLeft: 10 }}>Import from PDF</Txt>
        </View>
        <Txt v="small" style={{ marginBottom: 12 }}>Pick the Hulk Plan v3 PDF. Forge reads the plan data inside it and sets up every day, exercise, set, rep range, rest time and meal automatically.</Txt>
        <Button title={busy ? 'Reading...' : 'Choose PDF'} icon="cloud-upload" disabled={busy} onPress={() => run(pickPdfPlan)} />
        <Txt v="small" style={{ marginTop: 8 }} color={C.dim}>Works with PDFs made for Forge. Other PDFs have no plan data inside, so use a template or build your own.</Txt>
      </Card>

      <SectionTitle title="Templates" />
      {TEMPLATES.map((t) => (
        <Card key={t.key} style={{ marginBottom: 10, flexDirection: 'row', alignItems: 'center' }} onPress={() => setPreview(t.build())}>
          <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: C.red + '22', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
            <Ionicons name={t.icon as keyof typeof Ionicons.glyphMap} size={22} color={C.red} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt v="h2">{t.title}</Txt>
            <Txt v="small">{t.subtitle}</Txt>
          </View>
          <Chip label={t.days + ' days'} color={C.muted} small />
        </Card>
      ))}

      <SectionTitle title="More" />
      <Card>
        <Row icon="code-slash" title="Import plan file (.json)" subtitle="A plan exported from Forge" onPress={() => run(pickJsonPlan)} />
        <Row icon="construct" title="Build my own" subtitle="Start empty, add days and exercises" color={C.green}
          onPress={() => { const p = emptyPlan('My plan'); addPlan(p, true); router.back(); router.push('/plan'); }} />
      </Card>
      <PlanPreview plan={preview} onClose={() => setPreview(null)} onUse={use} />
    </Screen>
  );
}
