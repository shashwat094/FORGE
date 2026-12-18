import { writeFileSync } from 'node:fs';
import { buildDemo } from '../src/lib/demo';
import { hulkPlan } from '../src/lib/planData';
import type { Profile } from '../src/lib/types';

const profile: Profile = { name: 'Shashwat', age: 21, sex: 'male', heightCm: 175, weightKg: 66, goalWeightKg: 75, goal: 'gain', experience: 'intermediate', diet: 'veg', daysPerWeek: 6 };
const now = new Date(2026, 11, 17, 9, 0).getTime(); // Thu 17 Dec 2026
const plan = hulkPlan();
const d = buildDemo(plan, profile, now);
const state = {
  onboarded: true, profile, settings: { autoRest: true, defaultRest: 90, haptics: true, restNotification: false, keepAwake: false },
  plans: [plan], activePlanId: plan.id, sessions: d.sessions.filter((s) => s.start < now - 6 * 3600 * 1000), active: null, body: d.body, daily: d.daily, devMode: true,
};
writeFileSync('/tmp/forge-state.json', JSON.stringify({ state, version: 1 }));
console.log('sessions', state.sessions.length, 'bytes', JSON.stringify(state).length);
