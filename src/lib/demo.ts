import { addToBests, detectPR, emptyBests, round1, roundTo, uid } from './calc';
import type { Bests } from './calc';
import { addDays, dateKey, DAY_MS, startOfWeek } from './dates';
import type { BodyLog, DayLog, Plan, PlanExercise, Profile, Session, SetLog } from './types';

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function baseWeight(e: Pick<PlanExercise, 'name' | 'equip' | 'unit'>): number {
  if (e.unit === 'sec') return 0;
  const n = e.name.toLowerCase();
  const table: [string, number][] = [
    ['squat', 80], ['romanian', 80], ['hip thrust', 80], ['leg press', 140], ['bench', 62], ['overhead press', 40],
    ['row', 55], ['t-bar', 50], ['pulldown', 50], ['curl', 18], ['skullcrusher', 25], ['jm press', 35], ['pushdown', 25],
    ['lateral', 8], ['face pull', 20], ['fly', 14], ['pec deck', 40], ['shrug', 24], ['calf', 70], ['leg extension', 45],
    ['leg curl', 35], ['crunch', 35], ['press', 22], ['extension', 20], ['split squat', 16], ['pullover', 20],
  ];
  for (const [k, v] of table) if (n.includes(k)) return e.equip === 'db' && v > 30 ? 24 : v;
  if (e.equip === 'bw') return 0;
  return { bb: 40, db: 14, cb: 30, mc: 50, bw: 0 }[e.equip];
}

/** Eight weeks of believable training, bodyweight and habit data so charts can be previewed. */
export function buildDemo(plan: Plan, profile: Profile, now: number, weeks = 8) {
  const r = rng(42);
  const sessions: Session[] = [];
  const bests = new Map<string, Bests>();
  const firstWeek = addDays(startOfWeek(now), -7 * (weeks - 1));

  for (let w = 0; w < weeks; w++) {
    for (const day of plan.days) {
      const base = startOfDay(addDays(firstWeek, 7 * w + (day.weekday - 1))) + 5.5 * 3600 * 1000 + Math.floor(r() * 20) * 60000;
      if (base > now) continue;
      if (r() < 0.1) continue; // missed day
      const exs = day.exercises.map((e) => {
        const span = Math.max(1, e.repMax - e.repMin + 1);
        const level = Math.floor(w / 2);
        const cycle = level % span;
        const bump = Math.floor(level / span);
        const wt = e.unit === 'sec' ? 0 : round1(roundTo(baseWeight(e) + bump * e.inc + 0, e.inc || 2.5));
        const sets: SetLog[] = [];
        for (let i = 0; i < e.sets; i++) {
          const isBack = !!e.backoff && i >= e.sets - e.backoff.count;
          let reps = e.unit === 'sec' ? e.repMin + cycle * 5 : (isBack ? e.backoff!.repMin : e.repMin + cycle);
          if (i > 0 && r() < 0.35) reps = Math.max(1, reps - 1);
          if (e.repMin === 0 && e.repMax === 0) reps = 20 + Math.floor(r() * 8);
          const weight = isBack ? roundTo(wt * 0.85, e.inc || 2.5) : wt;
          sets.push({ weight, reps, done: true, kind: isBack ? 'backoff' : 'work', ts: base + i * 150000 });
        }
        const b = bests.get(e.id) || emptyBests();
        for (const st of sets) {
          if (st.kind === 'work') {
            const pr = detectPR(b, st, e.unit);
            if (pr.length) st.pr = pr;
          }
          addToBests(b, st);
        }
        bests.set(e.id, b);
        return {
          exerciseId: e.id, name: e.name, muscle: e.muscle, equip: e.equip, unit: e.unit, repMin: e.repMin, repMax: e.repMax,
          rest: e.rest, inc: e.inc, group: e.group, tech: e.tech, sets,
        };
      });
      sessions.push({
        id: uid('s'), planId: plan.id, dayId: day.id, dayName: day.name, start: base, end: base + day.minutes * 60000 - 600000,
        exercises: exs, feeling: 3 + Math.floor(r() * 3), demo: true,
      });
    }
  }
  sessions.sort((a, b) => a.start - b.start);

  const body: BodyLog[] = [];
  const startKg = profile.weightKg || 66;
  const rate = profile.goal === 'lose' ? -0.4 : profile.goal === 'maintain' ? 0 : 0.28;
  for (let d = weeks * 7; d >= 0; d--) {
    if (r() < 0.25 && d !== 0) continue;
    const ts = now - d * DAY_MS;
    const wk = (weeks * 7 - d) / 7;
    body.push({ id: uid('b'), date: dateKey(ts), weight: round1(startKg + rate * wk + (r() - 0.5) * 0.6), waist: round1(80 + wk * (profile.goal === 'lose' ? -0.4 : 0.1) + (r() - 0.5) * 0.4), demo: true });
  }

  const daily: Record<string, DayLog> = {};
  for (let d = 13; d >= 0; d--) {
    const k = dateKey(now - d * DAY_MS);
    daily[k] = { water: 8 + Math.floor(r() * 8), steps: 6500 + Math.floor(r() * 4500), sleep: round1(6.4 + r() * 1.8), meals: [0, 1, 2, 3, 4, 5, 6].filter(() => r() > 0.15) };
  }
  return { sessions, body, daily };
}

function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
