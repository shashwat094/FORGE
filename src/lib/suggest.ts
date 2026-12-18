import {
  bodyTrend, e1rm, exerciseHistory, HistoryEntry, roundTo, sessionStats, summarizeExercises, weekStreak, weeklySets, weightSeries,
} from './calc';
import { DAY_MS, dateKey, startOfWeek, weekdayOf } from './dates';
import type { BodyLog, DayLog, Muscle, Plan, Profile, Session, Suggestion } from './types';

export interface NextSuggestion {
  kind: 'start' | 'increase' | 'hold' | 'deload';
  weight: number;
  reps: number;
  reason: string;
}

interface ExLike { repMin: number; repMax: number; inc: number; sets: number; unit: 'reps' | 'sec'; equip: string }

/** Double progression: hit the top of the range on (almost) every set, then add weight. */
export function suggestNext(ex: ExLike, hist: HistoryEntry[]): NextSuggestion {
  if (!hist.length) {
    return { kind: 'start', weight: 0, reps: ex.repMin, reason: 'First time. Pick a weight you can lift for ' + ex.repMin + ' reps with 1-2 reps in reserve.' };
  }
  const last = hist[hist.length - 1];
  const work = last.sets.filter((s) => s.kind === 'work');
  const sets = work.length ? work : last.sets;
  const top = sets.reduce((m, s) => Math.max(m, s.weight), 0);
  const atTop = sets.filter((s) => s.weight === top);
  const minReps = atTop.reduce((m, s) => Math.min(m, s.reps), 999);
  const unitLabel = ex.unit === 'sec' ? 's' : ' reps';

  if (ex.unit === 'sec') {
    if (minReps >= ex.repMax) return { kind: 'increase', weight: top, reps: minReps + 5, reason: 'You held ' + minReps + 's on every set. Aim for ' + (minReps + 5) + 's.' };
    return { kind: 'hold', weight: top, reps: Math.min(ex.repMax, minReps + 2), reason: 'Beat your last hold of ' + minReps + 's.' };
  }

  const needed = Math.max(1, Math.min(ex.sets, 3));
  const hitAll = atTop.length >= needed && minReps >= ex.repMax;
  if (hitAll) {
    const w = top + (ex.inc || 2.5);
    return { kind: 'increase', weight: w, reps: ex.repMin, reason: 'Every set hit ' + ex.repMax + unitLabel + ' at ' + top + ' kg. Go up to ' + w + ' kg and restart at ' + ex.repMin + '.' };
  }

  if (hist.length >= 2) {
    const prev = hist[hist.length - 2];
    const prevTop = prev.sets.reduce((m, s) => Math.max(m, s.weight), 0);
    const prevMin = prev.sets.filter((s) => s.weight === prevTop).reduce((m, s) => Math.min(m, s.reps), 999);
    if (prevTop === top && top > 0 && minReps < ex.repMin && prevMin < ex.repMin) {
      const w = Math.max(0, roundTo(top * 0.9, ex.inc || 2.5));
      return { kind: 'deload', weight: w, reps: ex.repMax, reason: 'Below ' + ex.repMin + ' reps at ' + top + ' kg twice in a row. Drop to ' + w + ' kg, build back up with clean reps.' };
    }
  }

  const target = Math.min(ex.repMax, Math.max(minReps, ex.repMin) + 1);
  return { kind: 'hold', weight: top, reps: target, reason: 'Last: ' + top + ' kg x ' + minReps + '. Same weight, aim for ' + target + ' reps on every set.' };
}

/**
 * Plateau = the last n sessions beat neither the earlier best estimated 1RM nor the earlier best volume.
 * Checking both avoids false alarms right after a weight increase, when reps drop but the lift is really progressing.
 */
export function isPlateau(hist: HistoryEntry[], n = 3): boolean {
  if (hist.length < n + 2) return false;
  const recent = hist.slice(-n);
  const before = hist.slice(0, -n);
  const strength = (h: HistoryEntry) => (h.topE1rm > 0 ? h.topE1rm : h.sets.reduce((a, s) => Math.max(a, s.reps), 0));
  const work = (h: HistoryEntry) => (h.volume > 0 ? h.volume : h.sets.reduce((a, s) => a + s.reps, 0));
  const best = (xs: HistoryEntry[], f: (h: HistoryEntry) => number) => xs.reduce((m, h) => Math.max(m, f(h)), 0);
  return best(recent, strength) <= best(before, strength) * 1.005 && best(recent, work) <= best(before, work) * 1.01;
}

export interface CoachCtx {
  now: number;
  plan: Plan | null;
  profile: Profile;
  sessions: Session[];
  body: BodyLog[];
  daily: Record<string, DayLog>;
}

const prio = { warn: 0, info: 1, good: 2 } as const;

export function coach(ctx: CoachCtx): Suggestion[] {
  const { now, plan, profile, sessions, body, daily } = ctx;
  const out: Suggestion[] = [];
  const cfg = plan?.cfg ?? { gainLo: 0.2, gainHi: 0.35, gainMax: 0.5, kcalStep: 200, deload: 6 };

  // 1. body weight vs goal
  const trend = bodyTrend(body, now);
  const rate = trend.ratePerWeek;
  if (rate === undefined) {
    out.push({ id: 'log-weight', tone: 'info', icon: 'scale-outline', title: 'Log your weight 3x a week', body: 'Weigh in every morning after the toilet. Three or more entries over a week unlocks calorie coaching.' });
  } else {
    const r = Math.round(rate * 100) / 100;
    const k = cfg.kcalStep;
    if (profile.goal === 'gain') {
      if (r < 0) out.push({ id: 'w-drop', tone: 'warn', icon: 'trending-down', title: 'Weight is dropping on a bulk', body: 'Trend is ' + r + ' kg/week. Add about ' + (k + 100) + ' kcal today (extra rice or a milk + banana shake). Muscle will not grow in a deficit.' });
      else if (r < 0.1) out.push({ id: 'w-slow', tone: 'warn', icon: 'trending-flat', title: 'Weight gain has stalled', body: 'Trend is ' + r + ' kg/week, target ' + cfg.gainLo + '-' + cfg.gainHi + '. Add about ' + k + ' kcal (100 g more cooked rice at lunch plus a roti at dinner).' });
      else if (r > cfg.gainMax) out.push({ id: 'w-fast', tone: 'warn', icon: 'trending-up', title: 'Gaining too fast', body: 'Trend is +' + r + ' kg/week. Above ' + cfg.gainMax + ' most of it is fat. Cut about ' + k + ' kcal (1 tbsp peanut butter and 1 roti).' });
      else out.push({ id: 'w-good', tone: 'good', icon: 'trending-up', title: 'Weight gain is on target', body: '+' + r + ' kg/week is right in the ' + cfg.gainLo + '-' + cfg.gainHi + ' kg window. Keep calories the same.' });
    } else if (profile.goal === 'lose') {
      if (r > -0.15) out.push({ id: 'l-slow', tone: 'warn', icon: 'trending-flat', title: 'Fat loss has stalled', body: 'Trend is ' + r + ' kg/week. Add 10 minutes of walking first. If it is still flat after two weeks, cut about 150 kcal.' });
      else if (r < -0.9) out.push({ id: 'l-fast', tone: 'warn', icon: 'trending-down', title: 'Losing too fast', body: 'Trend is ' + r + ' kg/week. Add 150 kcal or you will lose muscle.' });
      else out.push({ id: 'l-good', tone: 'good', icon: 'trending-down', title: 'Fat loss is on track', body: r + ' kg/week is a good, muscle-safe pace.' });
    } else if (Math.abs(r) > 0.3) {
      out.push({ id: 'm-drift', tone: 'info', icon: 'swap-vertical', title: 'Weight is drifting', body: 'Trend is ' + (r > 0 ? '+' : '') + r + ' kg/week while your goal is ' + (profile.goal === 'maintain' ? 'maintenance' : 'recomposition') + '. Adjust calories by about ' + Math.round(k / 2) + ' kcal ' + (r > 0 ? 'down' : 'up') + '.' });
    } else {
      out.push({ id: 'm-good', tone: 'good', icon: 'checkmark-circle-outline', title: 'Weight is steady', body: 'Trend is ' + (r > 0 ? '+' : '') + r + ' kg/week, exactly what you want right now.' });
    }
  }

  // 2. waist creeping up
  const waist = weightSeries(body, 'waist');
  if (waist.length >= 2 && profile.goal === 'gain') {
    const recent = waist.filter((p) => p.ts >= now - 28 * DAY_MS);
    if (recent.length >= 2) {
      const delta = recent[recent.length - 1].value - recent[0].value;
      if (delta >= 1 && (rate ?? 0) > cfg.gainHi) out.push({ id: 'waist', tone: 'warn', icon: 'resize', title: 'Waist is growing faster than muscle', body: 'Waist is up ' + delta.toFixed(1) + ' cm in 4 weeks and weight is above pace. Cut ' + cfg.kcalStep + ' kcal for 2 weeks.' });
    }
  }

  // 3. plateaus per exercise
  const sums = summarizeExercises(sessions).filter((s) => now - s.lastTs < 21 * DAY_MS);
  const stalled = sums.filter((s) => isPlateau(exerciseHistory(sessions, s.exerciseId)));
  if (stalled.length) {
    const names = stalled.slice(0, 2).map((s) => s.name).join(' and ');
    const more = stalled.length > 2 ? ' (+' + (stalled.length - 2) + ' more)' : '';
    out.push({ id: 'plateau', tone: 'warn', icon: 'pause-circle-outline', title: stalled.length === 1 ? names + ' has stalled' : stalled.length + ' lifts have stalled', body: names + more + (stalled.length === 1 ? ' has' : ' have') + ' not improved in 3 sessions. Check sleep and food first, then try 1 extra rep per set before adding weight.' });
  }

  // 4. deload timing
  const streak = weekStreak(sessions, now, 3);
  if (streak >= cfg.deload || stalled.length >= 3) {
    out.push({ id: 'deload', tone: 'warn', icon: 'battery-half-outline', title: 'Time for a deload week', body: (streak >= cfg.deload ? streak + ' hard weeks in a row. ' : '') + 'Keep the same weights but do half the sets this week. You will come back stronger.' });
  }

  // 5. consistency this week
  if (plan) {
    const wk = startOfWeek(now);
    const today = weekdayOf(now);
    const planned = plan.days.filter((d) => d.weekday < today).length;
    const done = new Set(sessions.filter((s) => s.start >= wk).map((s) => dateKey(s.start))).size;
    if (planned > 0 && done < planned) {
      const missed = planned - done;
      out.push({ id: 'behind', tone: 'info', icon: 'calendar-outline', title: missed === 1 ? 'You are 1 session behind' : 'You are ' + missed + ' sessions behind', body: 'The plan has ' + planned + ' sessions before today and you logged ' + done + '. Do not double up, just hit today and get back on schedule.' });
    }
    // 6. weekly volume gaps (late in the week)
    if (today >= 5) {
      const planSets: Partial<Record<Muscle, number>> = {};
      for (const d of plan.days) for (const e of d.exercises) planSets[e.muscle] = (planSets[e.muscle] || 0) + e.sets;
      const done2 = weeklySets(sessions, wk);
      const lag = (Object.keys(planSets) as Muscle[]).filter((m) => (planSets[m] || 0) >= 8 && (done2[m] || 0) < (planSets[m] || 0) * 0.5);
      if (lag.length) out.push({ id: 'volume-gap', tone: 'info', icon: 'barbell-outline', title: 'Low volume: ' + lag.slice(0, 3).join(', '), body: 'You have done under half of the planned sets for ' + lag.slice(0, 3).join(', ') + ' this week. Make the next sessions count.' });
    }
  }

  // 7. recovery habits (last 7 logged days)
  const keys = Object.keys(daily).filter((k) => daily[k] && k >= dateKey(now - 7 * DAY_MS)).sort();
  const sleeps = keys.map((k) => daily[k].sleep).filter((v): v is number => typeof v === 'number' && v > 0);
  const steps = keys.map((k) => daily[k].steps).filter((v): v is number => typeof v === 'number' && v > 0);
  const sleepTarget = plan?.targets.sleep ?? 7.5;
  const stepTarget = plan?.targets.steps ?? 8000;
  if (sleeps.length >= 3) {
    const avg = sleeps.reduce((a, b) => a + b, 0) / sleeps.length;
    if (avg < 7) out.push({ id: 'sleep', tone: 'warn', icon: 'moon-outline', title: 'Sleep is the weak link', body: 'You are averaging ' + avg.toFixed(1) + ' h. Muscle is built while you sleep. Aim for ' + sleepTarget + ' h and add a 20-30 min nap if you must.' });
  }
  if (steps.length >= 3) {
    const avg = steps.reduce((a, b) => a + b, 0) / steps.length;
    if (avg < stepTarget * 0.8) out.push({ id: 'steps', tone: 'info', icon: 'walk-outline', title: 'Steps are below target', body: 'Average ' + Math.round(avg) + ' vs target ' + stepTarget + '. A 20 minute walk after dinner closes most of the gap.' });
  }

  // 8. PR momentum
  const weekAgo = now - 7 * DAY_MS;
  let prs = 0;
  for (const s of sessions) if (s.start >= weekAgo) prs += sessionStats(s).prs;
  if (prs > 0) out.push({ id: 'prs', tone: 'good', icon: 'trophy-outline', title: prs + (prs === 1 ? ' new PR this week' : ' new PRs this week'), body: 'Progress is real. Keep logging every set and keep the same food and sleep habits.' });

  void e1rm;
  return out.sort((a, b) => prio[a.tone] - prio[b.tone]);
}
