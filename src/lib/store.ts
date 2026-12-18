import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { bestsFor, detectPR, exerciseHistory, roundTo, uid } from './calc';
import { buildDemo } from './demo';
import { cancelRest, scheduleRest } from './notify';
import { suggestNext } from './suggest';
import type {
  BodyLog, DayLog, ExerciseLog, Plan, PlanDay, PlanExercise, PRKind, Profile, Session, SetKind, SetLog, Settings,
} from './types';
import { dateKey } from './dates';

export const DEFAULT_PROFILE: Profile = {
  name: '', age: 21, sex: 'male', heightCm: 170, weightKg: 65, goalWeightKg: 72, goal: 'gain', experience: 'beginner', diet: 'veg', daysPerWeek: 4,
};
export const DEFAULT_SETTINGS: Settings = { autoRest: true, defaultRest: 90, haptics: true, restNotification: true, keepAwake: true };

export interface RestState { endsAt: number; total: number; label: string; notifId?: string | null }
export interface ActiveSession { session: Session; rest: RestState | null }

interface State {
  onboarded: boolean;
  profile: Profile;
  settings: Settings;
  plans: Plan[];
  activePlanId: string | null;
  sessions: Session[];
  active: ActiveSession | null;
  body: BodyLog[];
  daily: Record<string, DayLog>;
  devMode: boolean;

  completeOnboarding: (profile: Profile, plan: Plan | null) => void;
  updateProfile: (patch: Partial<Profile>) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  addPlan: (plan: Plan, activate?: boolean) => void;
  setActivePlan: (id: string) => void;
  deletePlan: (id: string) => void;
  updatePlan: (id: string, fn: (p: Plan) => Plan) => void;

  startSession: (day: PlanDay, plan: Plan) => void;
  patchSet: (ei: number, si: number, patch: Partial<SetLog>) => void;
  toggleSet: (ei: number, si: number) => { pr: PRKind[]; resting: boolean } | null;
  addSet: (ei: number, kind?: SetKind) => void;
  removeSet: (ei: number, si: number) => void;
  addExercise: (ex: PlanExercise) => void;
  removeExercise: (ei: number) => void;
  startRest: (seconds: number, label: string) => void;
  adjustRest: (delta: number) => void;
  clearRest: () => void;
  finishSession: (feeling?: number, notes?: string) => string | null;
  discardSession: () => void;
  deleteSession: (id: string) => void;

  addBody: (log: Omit<BodyLog, 'id'>) => void;
  deleteBody: (id: string) => void;
  patchDaily: (date: string, patch: Partial<DayLog>) => void;
  toggleMeal: (date: string, idx: number) => void;

  setDevMode: (on: boolean) => void;
  seedDemo: () => void;
  clearDemo: () => void;
  exportData: () => string;
  importData: (json: string) => void;
  resetAll: () => void;
}

export const emptyDay = (): DayLog => ({ water: 0, meals: [] });

function exerciseLogFrom(ex: PlanExercise, sessions: Session[]): ExerciseLog {
  const sug = suggestNext(ex, exerciseHistory(sessions, ex.id));
  const sets: SetLog[] = [];
  for (let i = 0; i < ex.sets; i++) {
    const back = ex.backoff && i >= ex.sets - ex.backoff.count;
    sets.push({
      weight: back ? roundTo(sug.weight * 0.85, ex.inc || 2.5) : sug.weight,
      reps: back ? ex.backoff!.repMin : sug.reps,
      done: false, kind: back ? 'backoff' : 'work',
    });
  }
  return {
    exerciseId: ex.id, name: ex.name, muscle: ex.muscle, equip: ex.equip, unit: ex.unit, repMin: ex.repMin, repMax: ex.repMax,
    rest: ex.rest, inc: ex.inc, group: ex.group, tech: ex.tech, note: ex.note, sets,
  };
}

const withActive = (s: State, fn: (a: ActiveSession) => ActiveSession): Partial<State> => (s.active ? { active: fn(s.active) } : {});

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      onboarded: false,
      profile: DEFAULT_PROFILE,
      settings: DEFAULT_SETTINGS,
      plans: [],
      activePlanId: null,
      sessions: [],
      active: null,
      body: [],
      daily: {},
      devMode: false,

      completeOnboarding: (profile, plan) =>
        set((s) => {
          const plans = plan ? [...s.plans.filter((p) => p.id !== plan.id), plan] : s.plans;
          const body = profile.weightKg > 0 ? [...s.body, { id: uid('b'), date: dateKey(Date.now()), weight: profile.weightKg }] : s.body;
          return { onboarded: true, profile, plans, activePlanId: plan ? plan.id : s.activePlanId, body };
        }),
      updateProfile: (patch) => set((s) => ({ profile: { ...s.profile, ...patch } })),
      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      addPlan: (plan, activate = true) =>
        set((s) => ({ plans: [...s.plans.filter((p) => p.id !== plan.id), plan], activePlanId: activate ? plan.id : s.activePlanId })),
      setActivePlan: (id) => set({ activePlanId: id }),
      deletePlan: (id) =>
        set((s) => {
          const plans = s.plans.filter((p) => p.id !== id);
          return { plans, activePlanId: s.activePlanId === id ? (plans[0]?.id ?? null) : s.activePlanId };
        }),
      updatePlan: (id, fn) => set((s) => ({ plans: s.plans.map((p) => (p.id === id ? fn(p) : p)) })),

      startSession: (day, plan) => {
        if (get().active) return;
        const sessions = get().sessions;
        const session: Session = {
          id: uid('s'), planId: plan.id, dayId: day.id, dayName: day.name, start: Date.now(),
          exercises: day.exercises.map((e) => exerciseLogFrom(e, sessions)),
        };
        set({ active: { session, rest: null } });
      },
      patchSet: (ei, si, patch) =>
        set((s) =>
          withActive(s, (a) => ({
            ...a,
            session: {
              ...a.session,
              exercises: a.session.exercises.map((ex, i) => (i !== ei ? ex : { ...ex, sets: ex.sets.map((st, j) => (j === si ? { ...st, ...patch } : st)) })),
            },
          })),
        ),
      toggleSet: (ei, si) => {
        const st = get();
        const a = st.active;
        if (!a) return null;
        const ex = a.session.exercises[ei];
        const cur = ex?.sets[si];
        if (!ex || !cur) return null;
        if (cur.done) {
          get().patchSet(ei, si, { done: false, pr: undefined, ts: undefined });
          return { pr: [], resting: false };
        }
        const bests = bestsFor(st.sessions, ex.exerciseId, ex, cur);
        const pr = cur.kind === 'work' ? detectPR(bests, cur, ex.unit) : [];
        get().patchSet(ei, si, { done: true, ts: Date.now(), pr: pr.length ? pr : undefined });

        // rest logic: supersets only rest after the last exercise of the pair
        let resting = false;
        const inGroup = ex.group ? a.session.exercises.filter((e) => e.group === ex.group) : [];
        const lastInGroup = !ex.group || inGroup[inGroup.length - 1].exerciseId === ex.exerciseId;
        const planned = cur.kind === 'warmup' ? Math.min(45, ex.rest) : ex.rest > 0 ? ex.rest : 0;
        if (st.settings.autoRest && lastInGroup && planned > 0) {
          const more = a.session.exercises.some((e, i) => e.sets.some((x, j) => !x.done && !(i === ei && j === si)));
          if (more) { get().startRest(planned, ex.name); resting = true; }
        }
        return { pr, resting };
      },
      addSet: (ei, kind = 'work') =>
        set((s) =>
          withActive(s, (a) => ({
            ...a,
            session: {
              ...a.session,
              exercises: a.session.exercises.map((ex, i) => {
                if (i !== ei) return ex;
                const last = [...ex.sets].reverse().find((x) => x.kind !== 'warmup') ?? ex.sets[ex.sets.length - 1];
                const base: SetLog = kind === 'warmup'
                  ? { weight: roundTo((last?.weight ?? 0) * 0.5, ex.inc || 2.5), reps: Math.max(ex.repMax, 8), done: false, kind }
                  : { weight: last?.weight ?? 0, reps: last?.reps ?? ex.repMin, done: false, kind };
                const sets = kind === 'warmup' ? [base, ...ex.sets] : [...ex.sets, base];
                return { ...ex, sets };
              }),
            },
          })),
        ),
      removeSet: (ei, si) =>
        set((s) =>
          withActive(s, (a) => ({
            ...a,
            session: { ...a.session, exercises: a.session.exercises.map((ex, i) => (i !== ei ? ex : { ...ex, sets: ex.sets.filter((_, j) => j !== si) })) },
          })),
        ),
      addExercise: (ex) =>
        set((s) => withActive(s, (a) => ({ ...a, session: { ...a.session, exercises: [...a.session.exercises, exerciseLogFrom(ex, s.sessions)] } }))),
      removeExercise: (ei) =>
        set((s) => withActive(s, (a) => ({ ...a, session: { ...a.session, exercises: a.session.exercises.filter((_, i) => i !== ei) } }))),

      startRest: (seconds, label) => {
        const prev = get().active?.rest;
        if (prev?.notifId) void cancelRest(prev.notifId);
        const endsAt = Date.now() + seconds * 1000;
        set((s) => withActive(s, (a) => ({ ...a, rest: { endsAt, total: seconds, label } })));
        if (get().settings.restNotification) {
          void scheduleRest(seconds, 'Rest over', 'Next set. ' + label).then((id) => {
            const r = get().active?.rest;
            if (id && r && r.endsAt === endsAt) set((s) => withActive(s, (a) => ({ ...a, rest: a.rest ? { ...a.rest, notifId: id } : null })));
            else if (id) void cancelRest(id);
          });
        }
      },
      adjustRest: (delta) => {
        const r = get().active?.rest;
        if (!r) return;
        const remaining = Math.max(0, Math.round((r.endsAt - Date.now()) / 1000) + delta);
        if (remaining <= 0) { get().clearRest(); return; }
        get().startRest(remaining, r.label);
        set((s) => withActive(s, (a) => ({ ...a, rest: a.rest ? { ...a.rest, total: Math.max(a.rest.total, remaining) } : null })));
      },
      clearRest: () => {
        const r = get().active?.rest;
        if (r?.notifId) void cancelRest(r.notifId);
        set((s) => withActive(s, (a) => ({ ...a, rest: null })));
      },
      finishSession: (feeling, notes) => {
        const a = get().active;
        if (!a) return null;
        if (a.rest?.notifId) void cancelRest(a.rest.notifId);
        const exercises = a.session.exercises
          .map((ex) => ({ ...ex, sets: ex.sets.filter((x) => x.done) }))
          .filter((ex) => ex.sets.length > 0);
        if (!exercises.length) { set({ active: null }); return null; }
        const done: Session = { ...a.session, exercises, end: Date.now(), feeling, notes };
        set((s) => ({ sessions: [...s.sessions, done], active: null }));
        return done.id;
      },
      discardSession: () => {
        const r = get().active?.rest;
        if (r?.notifId) void cancelRest(r.notifId);
        set({ active: null });
      },
      deleteSession: (id) => set((s) => ({ sessions: s.sessions.filter((x) => x.id !== id) })),

      addBody: (log) => set((s) => ({ body: [...s.body.filter((b) => !(b.date === log.date && !b.demo && b.weight !== undefined && log.weight !== undefined)), { ...log, id: uid('b') }] })),
      deleteBody: (id) => set((s) => ({ body: s.body.filter((b) => b.id !== id) })),
      patchDaily: (date, patch) => set((s) => ({ daily: { ...s.daily, [date]: { ...(s.daily[date] ?? emptyDay()), ...patch } } })),
      toggleMeal: (date, idx) =>
        set((s) => {
          const cur = s.daily[date] ?? emptyDay();
          const meals = cur.meals.includes(idx) ? cur.meals.filter((m) => m !== idx) : [...cur.meals, idx];
          return { daily: { ...s.daily, [date]: { ...cur, meals } } };
        }),

      setDevMode: (on) => set({ devMode: on }),
      seedDemo: () => {
        const s = get();
        const plan = s.plans.find((p) => p.id === s.activePlanId) ?? s.plans[0];
        if (!plan) return;
        const d = buildDemo(plan, s.profile, Date.now());
        set({
          sessions: [...s.sessions.filter((x) => !x.demo), ...d.sessions],
          body: [...s.body.filter((x) => !x.demo), ...d.body],
          daily: { ...d.daily, ...Object.fromEntries(Object.entries(s.daily)) },
        });
      },
      clearDemo: () => set((s) => ({ sessions: s.sessions.filter((x) => !x.demo), body: s.body.filter((x) => !x.demo) })),
      exportData: () => {
        const s = get();
        return JSON.stringify({
          app: 'forge', v: 1, exportedAt: new Date().toISOString(), profile: s.profile, settings: s.settings, plans: s.plans,
          activePlanId: s.activePlanId, sessions: s.sessions.filter((x) => !x.demo), body: s.body.filter((x) => !x.demo), daily: s.daily,
        });
      },
      importData: (json) => {
        let d: any;
        try { d = JSON.parse(json); } catch { throw new Error('That file is not valid JSON.'); }
        if (!d || d.app !== 'forge' || !Array.isArray(d.sessions) || !d.profile) throw new Error('This is not a Forge backup file.');
        set({
          onboarded: true, profile: { ...DEFAULT_PROFILE, ...d.profile }, settings: { ...DEFAULT_SETTINGS, ...(d.settings || {}) },
          plans: Array.isArray(d.plans) ? d.plans : [], activePlanId: d.activePlanId ?? null, sessions: d.sessions,
          body: Array.isArray(d.body) ? d.body : [], daily: d.daily && typeof d.daily === 'object' ? d.daily : {}, active: null,
        });
      },
      resetAll: () => {
        const r = get().active?.rest;
        if (r?.notifId) void cancelRest(r.notifId);
        set({
          onboarded: false, profile: DEFAULT_PROFILE, settings: DEFAULT_SETTINGS, plans: [], activePlanId: null, sessions: [], active: null,
          body: [], daily: {}, devMode: false,
        });
      },
    }),
    {
      name: 'forge-store-v1',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

export const selectActivePlan = (s: State): Plan | null => s.plans.find((p) => p.id === s.activePlanId) ?? null;
