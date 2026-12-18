import type { Muscle } from './lib/types';

export const C = {
  bg: '#0B0B10', surface: '#14141C', surface2: '#1C1C26', surface3: '#252533', border: '#272735',
  text: '#F5F5F7', muted: '#9A9AAA', dim: '#6B6B7B',
  red: '#FF3D2E', orange: '#FF9F1C', blue: '#2F7BFF', green: '#22C55E', violet: '#8B5CF6', teal: '#14B8A6', pink: '#EC4899', yellow: '#FACC15',
};

export const F = {
  display: 'Anton_400Regular',
  body: 'DMSans_400Regular',
  med: 'DMSans_500Medium',
  bold: 'DMSans_700Bold',
};

export const R = { sm: 10, md: 16, lg: 22, pill: 999 };

export const MUSCLE_COLOR: Record<Muscle, string> = {
  chest: C.red, back: C.blue, shoulders: C.orange, biceps: C.violet, triceps: C.pink, quads: C.green,
  hamstrings: C.teal, glutes: '#F97316', calves: '#84CC16', abs: C.yellow, forearms: '#A78BFA', traps: '#38BDF8', neck: '#94A3B8',
};

export const MUSCLE_LABEL: Record<Muscle, string> = {
  chest: 'Chest', back: 'Back', shoulders: 'Shoulders', biceps: 'Biceps', triceps: 'Triceps', quads: 'Quads', hamstrings: 'Hamstrings',
  glutes: 'Glutes', calves: 'Calves', abs: 'Abs', forearms: 'Forearms', traps: 'Traps', neck: 'Neck',
};

export const TONE_COLOR = { good: C.green, warn: C.orange, info: C.blue } as const;
