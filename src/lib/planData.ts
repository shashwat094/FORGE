import { MUSCLES } from './types';
import type { Equip, Muscle, Plan, PlanCfg, PlanDay, PlanExercise, Technique, Unit } from './types';
import { uid } from './calc';
import hulk from '../data/hulk-plan.json';

export const DEFAULT_CFG: PlanCfg = { gainLo: 0.2, gainHi: 0.35, gainMax: 0.5, kcalStep: 200, deload: 6 };

export function slug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'exercise';
}

const num = (v: unknown, def: number, lo = 0, hi = 10000): number => {
  const n = typeof v === 'number' ? v : Number(v);
  if (!isFinite(n)) return def;
  return Math.min(hi, Math.max(lo, n));
};
const str = (v: unknown, def = ''): string => (typeof v === 'string' ? v : def);

const EQUIPS: Equip[] = ['bb', 'db', 'cb', 'mc', 'bw'];

/** Turn a compact plan payload (from the PDF or a .json file) into a full Plan. Throws on junk. */
export function expandPlan(raw: any, source: Plan['source']): Plan {
  if (!raw || typeof raw !== 'object' || raw.kind !== 'forge-plan' || !Array.isArray(raw.days)) {
    throw new Error('This is not a Forge plan.');
  }
  if (raw.days.length === 0 || raw.days.length > 7) throw new Error('A plan needs 1 to 7 training days.');
  const days: PlanDay[] = raw.days.map((d: any, di: number) => {
    const exs: PlanExercise[] = (Array.isArray(d.ex) ? d.ex : []).slice(0, 40).map((e: any) => {
      const name = str(e.n, 'Exercise').slice(0, 60);
      const muscle: Muscle = MUSCLES.includes(e.m) ? e.m : 'chest';
      const equip: Equip = EQUIPS.includes(e.eq) ? e.eq : 'cb';
      const unit: Unit = e.u === 'sec' ? 'sec' : 'reps';
      const tech: Technique[] = (Array.isArray(e.tc) ? e.tc : []).filter((t: string) => t === 'RP' || t === 'DD' || t === 'DS');
      const ex: PlanExercise = {
        id: slug(name), name, muscle, equip, unit,
        sets: Math.round(num(e.s, 3, 1, 12)),
        repMin: Math.round(num(e.lo, 8, 0, 100)),
        repMax: Math.round(num(e.hi, 12, 0, 100)),
        rest: Math.round(num(e.r, 90, 0, 600)),
        inc: num(e.w, equip === 'db' ? 2 : 2.5, 0, 25),
        note: str(e.no).slice(0, 160),
      };
      if (ex.repMax < ex.repMin) ex.repMax = ex.repMin;
      if (e.g !== undefined && e.g !== null && String(e.g)) ex.group = String(e.g);
      if (tech.length) ex.tech = tech;
      if (e.hv) ex.heavy = true;
      if (e.sd) ex.perSide = true;
      if (e.bo) ex.backoff = { count: Math.round(num(e.bo, 1, 1, 4)), repMin: Math.round(num(e.bl, 8)), repMax: Math.round(num(e.bh, 10)) };
      return ex;
    });
    return {
      id: 'day' + (di + 1), weekday: Math.round(num(d.d, di + 1, 1, 7)), name: str(d.n, 'Day ' + (di + 1)).slice(0, 40),
      tag: str(d.t).slice(0, 30), minutes: Math.round(num(d.min, 60, 10, 240)), exercises: exs,
    };
  });
  const t = raw.targets || {};
  const c = raw.cfg || {};
  return {
    id: uid('plan'),
    name: str(raw.name, 'Imported plan').slice(0, 40),
    author: str(raw.author) || undefined,
    goal: str(raw.goal) || undefined,
    source,
    days,
    meals: (Array.isArray(raw.meals) ? raw.meals : []).slice(0, 12).map((m: any) => ({
      time: str(m.t), name: str(m.n), desc: str(m.d), kcal: num(m.k, 0), protein: num(m.p, 0),
    })),
    targets: {
      kcal: t.kcal ? num(t.kcal, 0) : undefined, protein: t.protein ? num(t.protein, 0) : undefined,
      carbs: t.carbs ? num(t.carbs, 0) : undefined, fat: t.fat ? num(t.fat, 0) : undefined,
      steps: t.steps ? num(t.steps, 0) : undefined, water: t.water ? num(t.water, 0) : undefined,
      sleep: t.sleep ? num(t.sleep, 0) : undefined,
    },
    cfg: {
      gainLo: num(c.gainLo, DEFAULT_CFG.gainLo), gainHi: num(c.gainHi, DEFAULT_CFG.gainHi), gainMax: num(c.gainMax, DEFAULT_CFG.gainMax),
      kcalStep: num(c.kcalStep, DEFAULT_CFG.kcalStep), deload: num(c.deload, DEFAULT_CFG.deload, 2, 12),
    },
    createdAt: Date.now(),
  };
}

export function parsePlanJson(text: string, source: Plan['source'] = 'json'): Plan {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new Error('That file is not valid JSON.'); }
  return expandPlan(raw, source);
}

export function planToJson(plan: Plan): string {
  const payload = {
    v: 1, kind: 'forge-plan', name: plan.name, author: plan.author, goal: plan.goal, targets: plan.targets, cfg: plan.cfg,
    days: plan.days.map((d) => ({
      d: d.weekday, n: d.name, t: d.tag, min: d.minutes,
      ex: d.exercises.map((e) => ({
        n: e.name, m: e.muscle, eq: e.equip, s: e.sets, lo: e.repMin, hi: e.repMax, u: e.unit, r: e.rest, w: e.inc,
        g: e.group, tc: e.tech, hv: e.heavy ? 1 : undefined, sd: e.perSide ? 1 : undefined, no: e.note,
        bo: e.backoff?.count, bl: e.backoff?.repMin, bh: e.backoff?.repMax,
      })),
    })),
    meals: plan.meals.map((m) => ({ t: m.time, n: m.name, d: m.desc, k: m.kcal, p: m.protein })),
  };
  return JSON.stringify(payload);
}

type Opt = Partial<Pick<PlanExercise, 'group' | 'tech' | 'heavy' | 'perSide' | 'unit' | 'note' | 'inc'>>;
function E(name: string, muscle: Muscle, equip: Equip, sets: number, lo: number, hi: number, rest: number, o: Opt = {}): PlanExercise {
  return {
    id: slug(name), name, muscle, equip, sets, repMin: lo, repMax: hi, rest, unit: o.unit ?? 'reps',
    inc: o.inc ?? (equip === 'db' ? 2 : 2.5), note: o.note ?? '', group: o.group, tech: o.tech, heavy: o.heavy, perSide: o.perSide,
  };
}
const D = (weekday: number, name: string, tag: string, minutes: number, exercises: PlanExercise[]): PlanDay => ({
  id: 'day' + weekday, weekday, name, tag, minutes, exercises,
});
const mk = (name: string, goal: string, days: PlanDay[]): Plan => ({
  id: uid('plan'), name, goal, source: 'builtin', days, meals: [], targets: {}, cfg: DEFAULT_CFG, createdAt: Date.now(),
});

export function hulkPlan(): Plan {
  const p = expandPlan(hulk, 'builtin');
  p.id = 'builtin-hulk';
  return p;
}

const PUSH_A = () => [
  E('Barbell Bench Press', 'chest', 'bb', 4, 5, 7, 180, { heavy: true }), E('Incline DB Press', 'chest', 'db', 3, 8, 10, 120),
  E('Seated DB Shoulder Press', 'shoulders', 'db', 3, 8, 10, 120), E('Cable Fly', 'chest', 'cb', 3, 12, 15, 75, { tech: ['DS'] }),
  E('Cable Lateral Raise', 'shoulders', 'cb', 4, 12, 20, 60, { tech: ['DD'] }), E('Overhead Cable Extension', 'triceps', 'cb', 3, 10, 12, 75),
  E('Rope Pushdown', 'triceps', 'cb', 3, 12, 15, 60),
];
const PULL_A = () => [
  E('Weighted Pull-ups', 'back', 'bw', 4, 6, 10, 150, { heavy: true }), E('Barbell Row', 'back', 'bb', 4, 6, 8, 150, { heavy: true }),
  E('Seated Cable Row', 'back', 'cb', 3, 10, 12, 90), E('Face Pull', 'shoulders', 'cb', 3, 15, 20, 60),
  E('EZ Bar Curl', 'biceps', 'bb', 3, 8, 10, 90), E('Incline DB Curl', 'biceps', 'db', 3, 10, 12, 75),
];
const LEGS_A = () => [
  E('Barbell Squat', 'quads', 'bb', 4, 5, 7, 180, { heavy: true }), E('Romanian Deadlift', 'hamstrings', 'bb', 3, 8, 10, 150),
  E('Leg Press', 'quads', 'mc', 3, 10, 12, 120, { inc: 5 }), E('Lying Leg Curl', 'hamstrings', 'mc', 3, 10, 12, 90),
  E('Standing Calf Raise', 'calves', 'mc', 4, 12, 15, 60), E('Cable Crunch', 'abs', 'cb', 3, 12, 15, 60),
];
const PUSH_B = () => [
  E('Standing Barbell Overhead Press', 'shoulders', 'bb', 4, 5, 7, 180, { heavy: true }), E('Incline Barbell Press', 'chest', 'bb', 3, 6, 8, 150),
  E('Weighted Chest Dips', 'chest', 'bw', 3, 8, 12, 120), E('Pec Deck', 'chest', 'mc', 3, 12, 15, 75),
  E('DB Lateral Raise', 'shoulders', 'db', 4, 15, 20, 60), E('EZ Bar Skullcrusher', 'triceps', 'bb', 3, 8, 10, 90),
];
const PULL_B = () => [
  E('Wide Lat Pulldown', 'back', 'cb', 4, 8, 12, 120), E('Chest-Supported Row', 'back', 'mc', 3, 8, 10, 120),
  E('Single Arm Cable Row', 'back', 'cb', 3, 12, 12, 75, { perSide: true }), E('DB Shrug', 'traps', 'db', 3, 12, 15, 60),
  E('Preacher Curl', 'biceps', 'db', 3, 10, 12, 75), E('Cross-Body Hammer Curl', 'biceps', 'db', 3, 10, 12, 75),
];
const LEGS_B = () => [
  E('Hack Squat / Front Squat', 'quads', 'mc', 4, 8, 10, 150), E('Bulgarian Split Squat', 'quads', 'db', 3, 8, 10, 120, { perSide: true }),
  E('Hip Thrust', 'glutes', 'bb', 3, 8, 12, 120), E('Seated Leg Curl', 'hamstrings', 'mc', 3, 10, 12, 90),
  E('Leg Extension', 'quads', 'mc', 3, 12, 15, 75, { tech: ['DD'] }), E('Seated Calf Raise', 'calves', 'mc', 4, 12, 20, 60),
];

export function buildPPL(): Plan {
  return mk('Push Pull Legs (6 day)', 'Size and strength, every muscle 2x per week', [
    D(1, 'Push A', 'chest focus', 70, PUSH_A()), D(2, 'Pull A', 'back width', 70, PULL_A()), D(3, 'Legs A', 'quads', 75, LEGS_A()),
    D(4, 'Push B', 'shoulder focus', 70, PUSH_B()), D(5, 'Pull B', 'back thickness', 70, PULL_B()), D(6, 'Legs B', 'glutes + hams', 75, LEGS_B()),
  ]);
}

export function buildUpperLower(): Plan {
  return mk('Upper / Lower (4 day)', 'Balanced strength and size on 4 days', [
    D(1, 'Upper A', 'heavy', 70, [
      E('Barbell Bench Press', 'chest', 'bb', 4, 5, 7, 180, { heavy: true }), E('Barbell Row', 'back', 'bb', 4, 6, 8, 150, { heavy: true }),
      E('Seated DB Shoulder Press', 'shoulders', 'db', 3, 8, 10, 120), E('Wide Lat Pulldown', 'back', 'cb', 3, 10, 12, 90),
      E('EZ Bar Curl', 'biceps', 'bb', 3, 8, 12, 75), E('Rope Pushdown', 'triceps', 'cb', 3, 10, 12, 75)]),
    D(2, 'Lower A', 'quads', 70, [
      E('Barbell Squat', 'quads', 'bb', 4, 5, 7, 180, { heavy: true }), E('Romanian Deadlift', 'hamstrings', 'bb', 3, 8, 10, 150),
      E('Leg Press', 'quads', 'mc', 3, 10, 12, 120, { inc: 5 }), E('Lying Leg Curl', 'hamstrings', 'mc', 3, 10, 12, 90),
      E('Standing Calf Raise', 'calves', 'mc', 4, 10, 15, 60), E('Hanging Leg Raise', 'abs', 'bw', 3, 10, 15, 60)]),
    D(4, 'Upper B', 'volume', 70, [
      E('Standing Barbell Overhead Press', 'shoulders', 'bb', 4, 6, 8, 150, { heavy: true }), E('Weighted Pull-ups', 'back', 'bw', 4, 6, 10, 150),
      E('Incline DB Press', 'chest', 'db', 3, 8, 12, 120), E('Seated Cable Row', 'back', 'cb', 3, 10, 12, 90),
      E('DB Lateral Raise', 'shoulders', 'db', 4, 15, 20, 60), E('Incline DB Curl', 'biceps', 'db', 3, 10, 12, 75), E('EZ Bar Skullcrusher', 'triceps', 'bb', 3, 8, 12, 75)]),
    D(5, 'Lower B', 'hamstrings + glutes', 70, [
      E('Hack Squat / Front Squat', 'quads', 'mc', 4, 8, 10, 150), E('Hip Thrust', 'glutes', 'bb', 3, 8, 12, 120),
      E('Bulgarian Split Squat', 'quads', 'db', 3, 8, 10, 120, { perSide: true }), E('Seated Leg Curl', 'hamstrings', 'mc', 3, 10, 12, 90),
      E('Seated Calf Raise', 'calves', 'mc', 4, 12, 20, 60), E('Cable Crunch', 'abs', 'cb', 3, 12, 15, 60)]),
  ]);
}

export function buildFullBody(): Plan {
  return mk('Full Body (3 day)', 'Best starting point: each lift 3x per week', [
    D(1, 'Full Body A', 'squat + bench', 65, [
      E('Barbell Squat', 'quads', 'bb', 3, 5, 8, 150, { heavy: true }), E('Barbell Bench Press', 'chest', 'bb', 3, 5, 8, 150, { heavy: true }),
      E('Barbell Row', 'back', 'bb', 3, 6, 10, 120), E('Seated DB Shoulder Press', 'shoulders', 'db', 2, 8, 12, 90),
      E('EZ Bar Curl', 'biceps', 'bb', 2, 8, 12, 60), E('Plank', 'abs', 'bw', 3, 30, 60, 45, { unit: 'sec' })]),
    D(3, 'Full Body B', 'deadlift + press', 65, [
      E('Romanian Deadlift', 'hamstrings', 'bb', 3, 6, 10, 150), E('Standing Barbell Overhead Press', 'shoulders', 'bb', 3, 5, 8, 150, { heavy: true }),
      E('Wide Lat Pulldown', 'back', 'cb', 3, 8, 12, 90), E('Incline DB Press', 'chest', 'db', 3, 8, 12, 90),
      E('Leg Press', 'quads', 'mc', 2, 10, 12, 90, { inc: 5 }), E('Rope Pushdown', 'triceps', 'cb', 2, 10, 15, 60)]),
    D(5, 'Full Body C', 'volume', 65, [
      E('Hack Squat / Front Squat', 'quads', 'mc', 3, 8, 10, 120), E('Flat DB Press', 'chest', 'db', 3, 8, 12, 90),
      E('Seated Cable Row', 'back', 'cb', 3, 8, 12, 90), E('DB Lateral Raise', 'shoulders', 'db', 3, 12, 20, 60),
      E('Lying Leg Curl', 'hamstrings', 'mc', 3, 10, 12, 75), E('Standing Calf Raise', 'calves', 'mc', 3, 10, 15, 60), E('Hanging Leg Raise', 'abs', 'bw', 3, 8, 15, 60)]),
  ]);
}

export interface TemplateInfo { key: string; title: string; subtitle: string; days: number; build: () => Plan; icon: string }
export const TEMPLATES: TemplateInfo[] = [
  { key: 'hulk', title: 'Hulk Plan v3', subtitle: 'High volume, 6 days, built for lean mass', days: 6, build: hulkPlan, icon: 'flame' },
  { key: 'ppl', title: 'Push Pull Legs', subtitle: 'Classic 6 day split', days: 6, build: buildPPL, icon: 'layers' },
  { key: 'ul', title: 'Upper / Lower', subtitle: '4 days, balanced', days: 4, build: buildUpperLower, icon: 'swap-vertical' },
  { key: 'fb', title: 'Full Body', subtitle: '3 days, best for beginners', days: 3, build: buildFullBody, icon: 'body' },
];

export function emptyPlan(name = 'My plan'): Plan {
  return { id: uid('plan'), name, source: 'custom', days: [], meals: [], targets: {}, cfg: DEFAULT_CFG, createdAt: Date.now() };
}

export interface LibraryItem { id: string; name: string; muscle: Muscle; equip: Equip; unit: Unit; inc: number }
export function exerciseLibrary(plans: Plan[]): LibraryItem[] {
  const map = new Map<string, LibraryItem>();
  const add = (e: PlanExercise) => { if (!map.has(e.id)) map.set(e.id, { id: e.id, name: e.name, muscle: e.muscle, equip: e.equip, unit: e.unit, inc: e.inc }); };
  for (const t of TEMPLATES) for (const d of t.build().days) d.exercises.forEach(add);
  for (const p of plans) for (const d of p.days) d.exercises.forEach(add);
  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
}
