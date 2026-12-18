import type { ExerciseLog, Session } from './types';

export interface NextUp { ei: number; si: number; label: string }

const doneCount = (ex: ExerciseLog) => ex.sets.filter((s) => s.done).length;

/** The set the lifter should do next, respecting superset alternation. */
export function nextUp(s: Session): NextUp | null {
  for (let i = 0; i < s.exercises.length; i++) {
    const ex = s.exercises[i];
    if (!ex.sets.some((x) => !x.done)) continue;
    let pick = i;
    if (ex.group) {
      const members = s.exercises.map((e, j) => ({ e, j })).filter((m) => m.e.group === ex.group && m.e.sets.some((x) => !x.done));
      members.sort((a, b) => doneCount(a.e) - doneCount(b.e) || a.j - b.j);
      pick = members[0].j;
    }
    const e = s.exercises[pick];
    const si = e.sets.findIndex((x) => !x.done);
    return { ei: pick, si, label: e.name + ' | set ' + (si + 1) + ' of ' + e.sets.length };
  }
  return null;
}

export function progressOf(s: Session): { done: number; total: number } {
  let done = 0, total = 0;
  for (const e of s.exercises) for (const x of e.sets) { total += 1; if (x.done) done += 1; }
  return { done, total };
}
