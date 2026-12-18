export type Muscle =
  | 'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps' | 'quads' | 'hamstrings'
  | 'glutes' | 'calves' | 'abs' | 'forearms' | 'traps' | 'neck';
export type Equip = 'bb' | 'db' | 'cb' | 'mc' | 'bw';
export type Technique = 'RP' | 'DD' | 'DS';
export type Unit = 'reps' | 'sec';

export const MUSCLES: Muscle[] = [
  'chest', 'back', 'shoulders', 'biceps', 'triceps', 'quads', 'hamstrings',
  'glutes', 'calves', 'abs', 'forearms', 'traps', 'neck',
];

export interface PlanExercise {
  id: string;
  name: string;
  muscle: Muscle;
  equip: Equip;
  sets: number;
  repMin: number;
  repMax: number;
  unit: Unit;
  rest: number; // seconds after the set (0 = superset, go to next)
  inc: number; // kg progression step
  group?: string; // superset group
  tech?: Technique[];
  heavy?: boolean;
  perSide?: boolean;
  backoff?: { count: number; repMin: number; repMax: number };
  note: string;
}

export interface PlanDay {
  id: string;
  weekday: number; // 1=Mon .. 7=Sun
  name: string;
  tag: string;
  minutes: number;
  exercises: PlanExercise[];
}

export interface Meal { time: string; name: string; desc: string; kcal: number; protein: number }

export interface PlanTargets {
  kcal?: number; protein?: number; carbs?: number; fat?: number;
  steps?: number; water?: number; sleep?: number;
}
export interface PlanCfg { gainLo: number; gainHi: number; gainMax: number; kcalStep: number; deload: number }

export interface Plan {
  id: string;
  name: string;
  author?: string;
  goal?: string;
  source: 'builtin' | 'pdf' | 'json' | 'custom';
  days: PlanDay[];
  meals: Meal[];
  targets: PlanTargets;
  cfg: PlanCfg;
  createdAt: number;
}

export type SetKind = 'work' | 'warmup' | 'backoff';
export type PRKind = 'weight' | 'e1rm' | 'reps';

export interface SetLog {
  weight: number;
  reps: number;
  done: boolean;
  kind: SetKind;
  ts?: number;
  pr?: PRKind[];
}

export interface ExerciseLog {
  exerciseId: string;
  name: string;
  muscle: Muscle;
  equip: Equip;
  unit: Unit;
  repMin: number;
  repMax: number;
  rest: number;
  inc: number;
  group?: string;
  tech?: Technique[];
  note?: string;
  sets: SetLog[];
}

export interface Session {
  id: string;
  planId: string;
  dayId: string;
  dayName: string;
  start: number;
  end?: number;
  exercises: ExerciseLog[];
  notes?: string;
  feeling?: number;
  demo?: boolean;
}

export interface BodyLog { id: string; date: string; weight?: number; waist?: number; note?: string; demo?: boolean }
export interface DayLog { water: number; steps?: number; sleep?: number; meals: number[] }

export type Goal = 'gain' | 'lose' | 'maintain' | 'recomp';
export type Sex = 'male' | 'female' | 'other';
export type Diet = 'veg' | 'nonveg' | 'vegan' | 'egg';
export type Experience = 'beginner' | 'intermediate' | 'advanced';

export interface Profile {
  name: string;
  age: number;
  sex: Sex;
  heightCm: number;
  weightKg: number;
  goalWeightKg: number;
  goal: Goal;
  experience: Experience;
  diet: Diet;
  daysPerWeek: number;
  kcalOverride?: number;
  proteinOverride?: number;
}

export interface Settings {
  autoRest: boolean;
  defaultRest: number;
  haptics: boolean;
  restNotification: boolean;
  keepAwake: boolean;
}

export interface Suggestion {
  id: string;
  tone: 'good' | 'warn' | 'info';
  icon: string;
  title: string;
  body: string;
}
