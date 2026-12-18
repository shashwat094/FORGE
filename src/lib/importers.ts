import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';
import { parsePlanJson, planToJson } from './planData';
import { planFromPdfBytes } from './pdfPlan';
import type { Plan } from './types';

async function pick(type: string | string[]): Promise<DocumentPicker.DocumentPickerAsset | null> {
  const res = await DocumentPicker.getDocumentAsync({ type, copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets || !res.assets[0]) return null;
  return res.assets[0];
}

/** Pick a Forge-compatible PDF (like the Hulk Plan) and turn it into a plan. Returns null if cancelled. */
export async function pickPdfPlan(): Promise<Plan | null> {
  const a = await pick(['application/pdf']);
  if (!a) return null;
  const bytes = await new File(a.uri).bytes();
  return planFromPdfBytes(bytes);
}

export async function pickJsonPlan(): Promise<Plan | null> {
  const a = await pick(['application/json', 'text/plain', '*/*']);
  if (!a) return null;
  const text = await new File(a.uri).text();
  return parsePlanJson(text, 'json');
}

export async function pickBackupText(): Promise<string | null> {
  const a = await pick(['application/json', 'text/plain', '*/*']);
  if (!a) return null;
  return new File(a.uri).text();
}

export async function shareTextFile(name: string, content: string, mime = 'application/json'): Promise<void> {
  const f = new File(Paths.cache, name);
  if (f.exists) f.delete();
  f.create();
  await f.write(content);
  if (!(await Sharing.isAvailableAsync())) {
    Alert.alert('Sharing not available', 'Your device cannot share files from this app.');
    return;
  }
  await Sharing.shareAsync(f.uri, { mimeType: mime, dialogTitle: name });
}

export const sharePlanFile = (plan: Plan) => shareTextFile(plan.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase() + '.forge.json', planToJson(plan));

export function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : 'Something went wrong.';
}
