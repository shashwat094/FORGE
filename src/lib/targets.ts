import type { Plan, PlanTargets, Profile } from './types';

export function bmr(p: Profile): number {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age;
  return base + (p.sex === 'male' ? 5 : p.sex === 'female' ? -161 : -78);
}

export function tdee(p: Profile): number {
  const factor = 1.2 + 0.075 * Math.min(7, Math.max(0, p.daysPerWeek));
  return bmr(p) * factor;
}

export interface ComputedTargets { kcal: number; protein: number; fat: number; carbs: number; maintenance: number; source: 'profile' | 'plan' | 'override' }

/** Calories/macros from the profile; the plan's own numbers win when it ships them. */
export function calcTargets(p: Profile, plan?: Plan | null): ComputedTargets {
  const maintenance = Math.round(tdee(p));
  const adj = p.goal === 'gain' ? 1.1 : p.goal === 'lose' ? 0.82 : p.goal === 'recomp' ? 1.03 : 1.0;
  let kcal = Math.round((maintenance * adj) / 25) * 25;
  let protein = Math.round(p.weightKg * (p.goal === 'lose' ? 2.2 : 2.0));
  let source: ComputedTargets['source'] = 'profile';
  const pt: PlanTargets | undefined = plan?.targets;
  if (pt?.kcal) { kcal = pt.kcal; source = 'plan'; }
  if (pt?.protein) protein = pt.protein;
  if (p.kcalOverride) { kcal = p.kcalOverride; source = 'override'; }
  if (p.proteinOverride) protein = p.proteinOverride;
  const fat = Math.round((kcal * 0.27) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { kcal, protein, fat, carbs, maintenance, source };
}

export function bmi(p: Profile): number {
  const m = p.heightCm / 100;
  return m > 0 ? p.weightKg / (m * m) : 0;
}
