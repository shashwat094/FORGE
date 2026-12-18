import { inflate } from 'pako';
import { base64ToBytes, utf8Decode } from './base64';
import { expandPlan } from './planData';
import type { Plan } from './types';

export const PLAN_MARKER = 'FORGEPLAN1:';

function indexOfMarker(bytes: Uint8Array, marker: string): number {
  const m = Array.from(marker).map((c) => c.charCodeAt(0));
  outer: for (let i = 0; i <= bytes.length - m.length; i++) {
    if (bytes[i] !== m[0]) continue;
    for (let j = 1; j < m.length; j++) if (bytes[i + j] !== m[j]) continue outer;
    return i;
  }
  return -1;
}

function latin1(bytes: Uint8Array, from: number, to: number): string {
  let s = '';
  for (let i = Math.max(0, from); i < Math.min(bytes.length, to); i++) s += String.fromCharCode(bytes[i]);
  return s;
}

/** Read the base64 payload that follows the marker, tolerating line wraps inside a PDF string. */
function readPayload(bytes: Uint8Array, at: number): unknown | null {
  let b64 = '';
  for (let i = at + PLAN_MARKER.length; i < bytes.length; i++) {
    const c = bytes[i];
    const ok = (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c === 43 || c === 47 || c === 61;
    if (ok) { b64 += String.fromCharCode(c); continue; }
    if (c === 10 || c === 13) continue;
    if (c === 92 && (bytes[i + 1] === 10 || bytes[i + 1] === 13)) continue;
    break;
  }
  if (b64.length < 16) return null;
  try { return JSON.parse(utf8Decode(base64ToBytes(b64))); } catch { return null; }
}

/** [start, end) byte ranges of every stream body, plus the dictionary text that precedes it. */
function streams(bytes: Uint8Array): { start: number; end: number; dict: string }[] {
  const out: { start: number; end: number; dict: string }[] = [];
  const key = 'stream'.split('').map((c) => c.charCodeAt(0));
  const endKey = 'endstream';
  let i = 0;
  while (i < bytes.length - 6) {
    let hit = true;
    for (let j = 0; j < key.length; j++) if (bytes[i + j] !== key[j]) { hit = false; break; }
    if (!hit || (i >= 3 && bytes[i - 1] === 100 && bytes[i - 2] === 110 && bytes[i - 3] === 101)) { i++; continue; }
    let st = i + 6;
    if (bytes[st] === 13) st++;
    if (bytes[st] === 10) st++;
    let en = st;
    // find the matching endstream
    for (; en < bytes.length - endKey.length; en++) {
      if (bytes[en] === 101 && latin1(bytes, en, en + endKey.length) === endKey) break;
    }
    out.push({ start: st, end: en, dict: latin1(bytes, i - 320, i) });
    i = en + endKey.length;
  }
  return out;
}

/**
 * Read the plan payload that Forge-compatible PDFs carry in their document metadata.
 * Many PDF writers keep the metadata inside a compressed object stream, so those are inflated too.
 */
export function extractPlanPayload(bytes: Uint8Array): unknown | null {
  const plain = indexOfMarker(bytes, PLAN_MARKER);
  if (plain >= 0) { const r = readPayload(bytes, plain); if (r) return r; }
  let list: { start: number; end: number; dict: string }[] = [];
  try { list = streams(bytes); } catch { return null; }
  const attempt = (s: { start: number; end: number }): unknown | null => {
    if (s.end - s.start > 4_000_000) return null;
    try {
      const raw = inflate(bytes.subarray(s.start, s.end));
      const at = indexOfMarker(raw, PLAN_MARKER);
      return at >= 0 ? readPayload(raw, at) : null;
    } catch { return null; }
  };
  for (const s of list) if (s.dict.includes('ObjStm')) { const r = attempt(s); if (r) return r; }
  let tried = 0;
  for (const s of list) {
    if (s.dict.includes('ObjStm') || !s.dict.includes('FlateDecode') || tried++ > 400) continue;
    const r = attempt(s); if (r) return r;
  }
  return null;
}

export function planFromPdfBytes(bytes: Uint8Array): Plan {
  const raw = extractPlanPayload(bytes);
  if (!raw) {
    throw new Error('This PDF has no Forge plan data in it. Use the Hulk Plan v3 PDF, a Forge plan .json file, or build your own plan.');
  }
  return expandPlan(raw, 'pdf');
}
