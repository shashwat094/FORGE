import { dateKey, startOfWeek, DAY_MS, addDays } from './dates';
import type { BodyLog, ExerciseLog, Muscle, PRKind, Session, SetLog } from './types';

export const round1 = (n: number) => Math.round(n * 10) / 10;
export const roundTo = (n: number, step: number) => (step > 0 ? Math.round(n / step) * step : n);

/** Epley estimated 1RM. Reps above 12 are capped so high-rep sets don't inflate it. */
export function e1rm(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return weight;
  return weight * (1 + Math.min(reps, 12) / 30);
}

export function isWork(s: SetLog): boolean {
  return s.done && s.kind !== 'warmup';
}

export interface Bests {
  weight: number; // heaviest weight lifted for >= 1 rep
  e1rm: number;
  repsAt: Record<string, number>; // weight(string) -> most reps
  count: number; // number of historic work sets
}

export function emptyBests(): Bests {
  return { weight: 0, e1rm: 0, repsAt: {}, count: 0 };
}

export function addToBests(b: Bests, s: SetLog) {
  if (!isWork(s) || s.reps <= 0) return;
  b.count += 1;
  if (s.weight > b.weight) b.weight = s.weight;
  const e = e1rm(s.weight, s.reps);
  if (e > b.e1rm) b.e1rm = e;
  const k = String(s.weight);
  if (!b.repsAt[k] || s.reps > b.repsAt[k]) b.repsAt[k] = s.reps;
}

export function bestsFor(sessions: Session[], exerciseId: string, extra?: ExerciseLog, skipSet?: SetLog): Bests {
  const b = emptyBests();
  for (const s of sessions) {
    for (const ex of s.exercises) {
      if (ex.exerciseId !== exerciseId) continue;
      for (const st of ex.sets) addToBests(b, st);
    }
  }
  if (extra) for (const st of extra.sets) if (st !== skipSet) addToBests(b, st);
  return b;
}

/** Which PR kinds does this set earn against prior bests? First-ever log is a baseline, not a PR. */
export function detectPR(b: Bests, s: SetLog, unit: 'reps' | 'sec' = 'reps'): PRKind[] {
  if (s.kind === 'warmup' || s.reps <= 0 || b.count === 0) return [];
  const out: PRKind[] = [];
  if (s.weight > 0) {
    if (s.weight > b.weight) out.push('weight');
    if (unit === 'reps' && e1rm(s.weight, s.reps) > b.e1rm + 0.01 && !out.includes('weight')) out.push('e1rm');
    const prev = b.repsAt[String(s.weight)];
    if (prev !== undefined && s.reps > prev && !out.length) out.push('reps');
  } else {
    // bodyweight / timed: best reps (or seconds) at zero added weight
    const prev = b.repsAt['0'];
    if (prev !== undefined && s.reps > prev) out.push('reps');
  }
  return out;
}

export interface HistoryEntry {
  sessionId: string;
  ts: number;
  date: string;
  sets: SetLog[];
  topWeight: number;
  topE1rm: number;
  volume: number;
  bestSet?: SetLog;
  repMin: number;
  repMax: number;
}

export function exerciseHistory(sessions: Session[], exerciseId: string): HistoryEntry[] {
  const out: HistoryEntry[] = [];
  for (const s of sessions) {
    for (const ex of s.exercises) {
      if (ex.exerciseId !== exerciseId) continue;
      const sets = ex.sets.filter(isWork);
      if (!sets.length) continue;
      let topWeight = 0, topE = 0, vol = 0;
      let best: SetLog | undefined;
      for (const st of sets) {
        vol += st.weight * st.reps;
        if (st.weight > topWeight) topWeight = st.weight;
        const e = e1rm(st.weight, st.reps);
        if (e > topE || (!best && topE === 0)) { topE = Math.max(topE, e); }
        if (!best || e > e1rm(best.weight, best.reps) || (e === 0 && st.reps > best.reps)) best = st;
      }
      out.push({
        sessionId: s.id, ts: s.start, date: dateKey(s.start), sets, topWeight, topE1rm: topE,
        volume: vol, bestSet: best, repMin: ex.repMin, repMax: ex.repMax,
      });
    }
  }
  return out.sort((a, b) => a.ts - b.ts);
}

export interface SessionStats {
  volume: number; sets: number; reps: number; durationSec: number; prs: number;
  muscles: Partial<Record<Muscle, number>>;
}

export function sessionStats(s: Session): SessionStats {
  let volume = 0, sets = 0, reps = 0, prs = 0;
  const muscles: Partial<Record<Muscle, number>> = {};
  for (const ex of s.exercises) {
    if (ex.sets.some((x) => isWork(x) && x.pr && x.pr.length)) prs += 1; // one PR per exercise per session
    for (const st of ex.sets) {
      if (!isWork(st)) continue;
      sets += 1;
      reps += st.reps;
      volume += st.weight * st.reps;
      muscles[ex.muscle] = (muscles[ex.muscle] || 0) + 1;
    }
  }
  const end = s.end ?? Date.now();
  return { volume, sets, reps, durationSec: Math.max(0, Math.round((end - s.start) / 1000)), prs, muscles };
}

export interface ExerciseSummary {
  exerciseId: string; name: string; muscle: Muscle; equip: string; unit: 'reps' | 'sec';
  sessions: number; bestE1rm: number; bestWeight: number; bestReps: number; lastTs: number;
  lastPRTs: number; firstE1rm: number; recent: number[]; bestSet?: SetLog;
}

/** One row per exercise that has been logged, for the PR board. */
export function summarizeExercises(sessions: Session[]): ExerciseSummary[] {
  const ids = new Map<string, ExerciseLog>();
  for (const s of sessions) for (const ex of s.exercises) ids.set(ex.exerciseId, ex);
  const out: ExerciseSummary[] = [];
  ids.forEach((meta, id) => {
    const hist = exerciseHistory(sessions, id);
    if (!hist.length) return;
    let bestE = 0, bestW = 0, bestR = 0, bestSet: SetLog | undefined, lastPR = 0;
    for (const h of hist) {
      for (const st of h.sets) {
        const e = e1rm(st.weight, st.reps);
        if (e > bestE) { bestE = e; bestSet = st; }
        if (st.weight > bestW) bestW = st.weight;
        if (st.reps > bestR) bestR = st.reps;
        if (st.pr && st.pr.length && h.ts > lastPR) lastPR = h.ts;
      }
      if (bestE === 0) {
        const top = h.sets.reduce((a, b) => (b.reps > a.reps ? b : a), h.sets[0]);
        if (!bestSet || top.reps > bestSet.reps) bestSet = top;
      }
    }
    const series = hist.map((h) => (h.topE1rm > 0 ? h.topE1rm : h.sets.reduce((m, st) => Math.max(m, st.reps), 0)));
    out.push({
      exerciseId: id, name: meta.name, muscle: meta.muscle, equip: meta.equip, unit: meta.unit,
      sessions: hist.length, bestE1rm: bestE, bestWeight: bestW, bestReps: bestR,
      lastTs: hist[hist.length - 1].ts, lastPRTs: lastPR, firstE1rm: series[0], recent: series.slice(-12), bestSet,
    });
  });
  return out;
}

export function weeklySets(sessions: Session[], weekStart: number): Partial<Record<Muscle, number>> {
  const end = weekStart + 7 * DAY_MS;
  const out: Partial<Record<Muscle, number>> = {};
  for (const s of sessions) {
    if (s.start < weekStart || s.start >= end) continue;
    const st = sessionStats(s);
    for (const k of Object.keys(st.muscles) as Muscle[]) out[k] = (out[k] || 0) + (st.muscles[k] || 0);
  }
  return out;
}

export function weeklyVolume(sessions: Session[], weeks: number, now: number): { start: number; volume: number; sessions: number; sets: number }[] {
  const cur = startOfWeek(now);
  const out = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = addDays(cur, -7 * i);
    const end = addDays(start, 7);
    let volume = 0, n = 0, sets = 0;
    for (const s of sessions) {
      if (s.start >= start && s.start < end) {
        const st = sessionStats(s);
        volume += st.volume; sets += st.sets; n += 1;
      }
    }
    out.push({ start, volume, sessions: n, sets });
  }
  return out;
}

/** consecutive weeks (ending this week or last) with at least `min` sessions */
export function weekStreak(sessions: Session[], now: number, min = 3): number {
  const cur = startOfWeek(now);
  const count = (start: number) => sessions.filter((s) => s.start >= start && s.start < addDays(start, 7)).length;
  let w = cur;
  if (count(w) < min) w = addDays(w, -7); // current week still in progress
  let streak = 0;
  while (count(w) >= min) { streak += 1; w = addDays(w, -7); if (streak > 520) break; }
  return streak;
}

/** training heat: sets per calendar day for the last N weeks, Monday-first columns */
export function heatmap(sessions: Session[], weeks: number, now: number): { key: string; sets: number; future: boolean }[][] {
  const cur = startOfWeek(now);
  const bySet = new Map<string, number>();
  for (const s of sessions) bySet.set(dateKey(s.start), (bySet.get(dateKey(s.start)) || 0) + sessionStats(s).sets);
  const cols = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const col = [];
    for (let d = 0; d < 7; d++) {
      const ts = addDays(addDays(cur, -7 * w), d);
      col.push({ key: dateKey(ts), sets: bySet.get(dateKey(ts)) || 0, future: ts > now });
    }
    cols.push(col);
  }
  return cols;
}

export interface BodyTrend {
  latest?: BodyLog; avg7?: number; ratePerWeek?: number; days: number; points: { ts: number; value: number; avg: number }[];
}

function logTs(l: BodyLog): number {
  const [y, m, d] = l.date.split('-').map(Number);
  return new Date(y, m - 1, d, 12).getTime();
}

export function weightSeries(logs: BodyLog[], field: 'weight' | 'waist' = 'weight') {
  const pts = logs.filter((l) => typeof l[field] === 'number').map((l) => ({ ts: logTs(l), value: l[field] as number }));
  pts.sort((a, b) => a.ts - b.ts);
  return pts.map((p, i) => {
    const win = pts.filter((q) => q.ts <= p.ts && q.ts > p.ts - 7 * DAY_MS);
    return { ...p, avg: win.reduce((a, q) => a + q.value, 0) / win.length };
  });
}

/** kg per week via least squares over the last `windowDays` of entries */
export function weeklyRate(points: { ts: number; value: number }[], now: number, windowDays = 28): number | undefined {
  const pts = points.filter((p) => p.ts >= now - windowDays * DAY_MS);
  if (pts.length < 3) return undefined;
  const span = pts[pts.length - 1].ts - pts[0].ts;
  if (span < 7 * DAY_MS) return undefined;
  const xs = pts.map((p) => (p.ts - pts[0].ts) / (7 * DAY_MS));
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = pts.reduce((a, p) => a + p.value, 0) / pts.length;
  let num = 0, den = 0;
  xs.forEach((x, i) => { num += (x - mx) * (pts[i].value - my); den += (x - mx) * (x - mx); });
  return den === 0 ? undefined : num / den;
}

export function bodyTrend(logs: BodyLog[], now: number): BodyTrend {
  const points = weightSeries(logs);
  const latest = [...logs].filter((l) => typeof l.weight === 'number').sort((a, b) => logTs(a) - logTs(b)).pop();
  const last7 = points.filter((p) => p.ts > now - 7 * DAY_MS);
  const avg7 = last7.length ? last7.reduce((a, p) => a + p.value, 0) / last7.length : undefined;
  return { latest, avg7, ratePerWeek: weeklyRate(points, now), days: points.length, points };
}

export function uid(prefix = 'id'): string {
  return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
}
