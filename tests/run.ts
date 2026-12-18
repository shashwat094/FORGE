import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { addToBests, bodyTrend, detectPR, e1rm, emptyBests, exerciseHistory, heatmap, sessionStats, summarizeExercises, weekStreak, weeklyRate } from '../src/lib/calc';
import { bytesToBase64, base64ToBytes, utf8Decode, utf8Encode } from '../src/lib/base64';
import { buildDemo } from '../src/lib/demo';
import { expandPlan, hulkPlan, parsePlanJson, planToJson, TEMPLATES, exerciseLibrary } from '../src/lib/planData';
import { extractPlanPayload, planFromPdfBytes, PLAN_MARKER } from '../src/lib/pdfPlan';
import { coach, isPlateau, suggestNext } from '../src/lib/suggest';
import { calcTargets } from '../src/lib/targets';
import { startOfWeek } from '../src/lib/dates';
import type { Profile, SetLog } from '../src/lib/types';

let n = 0;
const t = (name: string, fn: () => void) => { fn(); n++; console.log('  ok  ' + name); };

const profile: Profile = { name: 'Shashwat', age: 21, sex: 'male', heightCm: 175, weightKg: 66, goalWeightKg: 75, goal: 'gain', experience: 'intermediate', diet: 'veg', daysPerWeek: 6 };
const NOW = new Date(2026, 11, 16, 9, 0).getTime(); // Wed 16 Dec 2026

t('base64 + utf8 roundtrip', () => {
  const s = 'Hulk 66 → 75 kg ✓ 😀';
  assert.equal(utf8Decode(base64ToBytes(bytesToBase64(utf8Encode(s)))), s);
  assert.equal(utf8Decode(base64ToBytes(Buffer.from(s).toString('base64'))), s);
});

t('hulk plan expands correctly', () => {
  const p = hulkPlan();
  assert.equal(p.days.length, 6);
  assert.equal(p.days.reduce((a, d) => a + d.exercises.length, 0), 67);
  assert.equal(p.days[0].weekday, 1);
  assert.equal(p.days[5].weekday, 6);
  const sq = p.days[2].exercises[0];
  assert.equal(sq.name, 'Barbell Squat');
  assert.equal(sq.sets, 5); assert.equal(sq.backoff?.count, 1); assert.equal(sq.repMin, 5); assert.equal(sq.repMax, 6);
  const plank = p.days.flatMap((d) => d.exercises).find((e) => e.name === "Farmer's Walk")!;
  assert.equal(plank.unit, 'sec'); assert.equal(plank.repMin, 40);
  for (const d of p.days) for (const e of d.exercises) {
    assert.ok(e.sets >= 1 && e.repMax >= e.repMin, e.name);
    if (e.group) { assert.ok(d.exercises.filter((x) => x.group === e.group).length === 2, 'superset pair ' + e.name); }
  }
  const s1 = p.days[0].exercises.filter((e) => e.group === '6');
  assert.equal(s1[0].rest, 0); assert.ok(s1[1].rest > 0);
  assert.equal(p.meals.length, 7); assert.equal(p.targets.kcal, 3275);
  const total = p.days.reduce((a, d) => a + d.exercises.reduce((b, e) => b + e.sets, 0), 0);
  
});

t('plan json roundtrip + templates', () => {
  const p = hulkPlan();
  const again = parsePlanJson(planToJson(p));
  assert.equal(again.days.length, 6);
  assert.equal(again.days[2].exercises[0].backoff?.count, 1);
  for (const tpl of TEMPLATES) { const pl = tpl.build(); assert.ok(pl.days.length === tpl.days, tpl.key); assert.ok(pl.days.every((d) => d.exercises.length >= 5)); }
  assert.throws(() => parsePlanJson('{"a":1}'));
  assert.throws(() => parsePlanJson('nope'));
  assert.ok(exerciseLibrary([p]).length > 60);
});

t('e1RM and PR detection', () => {
  assert.equal(e1rm(100, 1), 100);
  assert.ok(Math.abs(e1rm(100, 5) - 116.67) < 0.01);
  const b = emptyBests();
  const mk = (w: number, r: number): SetLog => ({ weight: w, reps: r, done: true, kind: 'work' });
  assert.deepEqual(detectPR(b, mk(60, 8)), []); // first log is baseline
  addToBests(b, mk(60, 8));
  assert.deepEqual(detectPR(b, mk(62.5, 5)), ['weight']);
  assert.deepEqual(detectPR(b, mk(60, 9)), ['e1rm']);
  assert.deepEqual(detectPR(b, mk(55, 8)), []);
  addToBests(b, mk(60, 9));
  assert.deepEqual(detectPR(b, { ...mk(60, 12), kind: 'warmup' }), []);
  const bw = emptyBests(); addToBests(bw, mk(0, 10));
  assert.deepEqual(detectPR(bw, mk(0, 12)), ['reps']);
});

t('progression suggestions (double progression)', () => {
  const ex = { repMin: 5, repMax: 7, inc: 2.5, sets: 4, unit: 'reps' as const, equip: 'bb' };
  const entry = (sets: [number, number][]) => ({
    sessionId: 'x', ts: 1, date: 'd', topWeight: 0, topE1rm: 0, volume: 0, repMin: 5, repMax: 7,
    sets: sets.map(([weight, reps]) => ({ weight, reps, done: true, kind: 'work' as const })),
  });
  assert.equal(suggestNext(ex, []).kind, 'start');
  const up = suggestNext(ex, [entry([[80, 7], [80, 7], [80, 7], [80, 7]])]);
  assert.equal(up.kind, 'increase'); assert.equal(up.weight, 82.5); assert.equal(up.reps, 5);
  const hold = suggestNext(ex, [entry([[80, 7], [80, 6], [80, 5], [80, 5]])]);
  assert.equal(hold.kind, 'hold'); assert.equal(hold.weight, 80); assert.equal(hold.reps, 6);
  const dl = suggestNext(ex, [entry([[80, 4], [80, 4], [80, 3], [80, 3]]), entry([[80, 4], [80, 4], [80, 4], [80, 3]])]);
  assert.equal(dl.kind, 'deload'); assert.equal(dl.weight, 72.5);
  const sec = suggestNext({ ...ex, unit: 'sec', repMin: 30, repMax: 60 }, [entry([[0, 60], [0, 60]])]);
  assert.equal(sec.kind, 'increase'); assert.equal(sec.reps, 65);
});

t('plateau detection ignores rep drops after a weight increase', () => {
  const mk = (w: number, reps: number[], i: number) => ({
    sessionId: 's' + i, ts: i, date: 'd', topWeight: w, topE1rm: Math.max(...reps.map((r) => e1rm(w, r))), volume: reps.reduce((a, r) => a + r * w, 0), repMin: 6, repMax: 8,
    sets: reps.map((r) => ({ weight: w, reps: r, done: true, kind: 'work' as const })),
  });
  const progressing = [mk(80, [8, 8, 8], 1), mk(80, [8, 8, 8], 2), mk(82.5, [7, 6, 6], 3), mk(82.5, [8, 7, 7], 4), mk(82.5, [8, 8, 8], 5), mk(85, [6, 6, 6], 6)];
  assert.equal(isPlateau(progressing, 3), false);
  const flat = [mk(80, [8, 8, 8], 1), mk(80, [8, 8, 8], 2), mk(80, [8, 8, 8], 3), mk(80, [8, 8, 7], 4), mk(80, [8, 7, 7], 5), mk(80, [8, 8, 7], 6)];
  assert.equal(isPlateau(flat, 3), true);
});

t('PDF payload extraction', () => {
  const json = planToJson(hulkPlan());
  const b64 = Buffer.from(json).toString('base64');
  const fake = Buffer.concat([Buffer.from('%PDF-1.7\n1 0 obj\n<< /Subject (' + PLAN_MARKER), Buffer.from(b64.slice(0, 500) + '\\\n' + b64.slice(500)), Buffer.from(') /Producer (x) >>\nendobj\n')]);
  const p = planFromPdfBytes(new Uint8Array(fake));
  assert.equal(p.days.length, 6); assert.equal(p.name, 'Hulk Plan v3');
  assert.equal(extractPlanPayload(new Uint8Array(Buffer.from('%PDF-1.4 nothing here'))), null);
  assert.throws(() => planFromPdfBytes(new Uint8Array(Buffer.from('%PDF-1.4 nothing here'))), /no Forge plan data/);
  const real = '/mnt/user-data/outputs/Hulk_Plan_v3_Designed.pdf';
  if (existsSync(real)) {
    const rp = planFromPdfBytes(new Uint8Array(readFileSync(real)));
    assert.equal(rp.days.length, 6); assert.equal(rp.source, 'pdf');
    assert.equal(rp.days.reduce((a, d) => a + d.exercises.length, 0), 67);
    console.log('       (real PDF imported: ' + rp.name + ')');
  }
});

t('targets', () => {
  const c = calcTargets(profile);
  assert.ok(c.kcal > 2800 && c.kcal < 3300, 'kcal ' + c.kcal);
  assert.ok(c.protein >= 120 && c.protein <= 150);
  const withPlan = calcTargets(profile, hulkPlan());
  assert.equal(withPlan.kcal, 3275); assert.equal(withPlan.protein, 168); assert.equal(withPlan.source, 'plan');
  assert.equal(calcTargets({ ...profile, kcalOverride: 3000 }, hulkPlan()).kcal, 3000);
});

t('demo data, stats, history, coach', () => {
  const plan = hulkPlan();
  const d = buildDemo(plan, profile, NOW);
  assert.ok(d.sessions.length >= 30, 'sessions ' + d.sessions.length);
  assert.ok(d.sessions.every((s) => s.start <= NOW));
  const st = sessionStats(d.sessions[d.sessions.length - 1]);
  assert.ok(st.sets > 20 && st.volume > 1000);
  const sums = summarizeExercises(d.sessions);
  assert.ok(sums.length > 50);
  const bench = sums.find((s) => s.exerciseId === 'barbell-bench-press')!;
  console.log('       bench sessions', bench.sessions, 'best e1rm', Math.round(bench.bestE1rm)); assert.ok(bench.sessions >= 5 && bench.bestE1rm > 60);
  const hist = exerciseHistory(d.sessions, 'barbell-bench-press');
  assert.ok(hist[hist.length - 1].topWeight >= hist[0].topWeight);
  const tr = bodyTrend(d.body, NOW);
  assert.ok(tr.ratePerWeek !== undefined && tr.ratePerWeek > 0 && tr.ratePerWeek < 0.8, 'rate ' + tr.ratePerWeek);
  assert.equal(weeklyRate([], NOW), undefined);
  assert.ok(weekStreak(d.sessions, NOW, 3) >= 5);
  const hm = heatmap(d.sessions, 12, NOW);
  assert.equal(hm.length, 12); assert.equal(hm[0].length, 7);
  const tips = coach({ now: NOW, plan, profile, sessions: d.sessions, body: d.body, daily: d.daily });
  assert.ok(tips.length >= 2);
  assert.ok(tips.every((x) => x.title && x.body && x.id));
  console.log('       coach: ' + tips.map((x) => x.id + ':' + x.tone).join(', '));
  // empty state must not throw
  const empty = coach({ now: NOW, plan, profile, sessions: [], body: [], daily: {} });
  assert.ok(empty.some((x) => x.id === 'log-weight'));
  assert.ok(startOfWeek(NOW) < NOW);
  assert.equal(isPlateau([], 3), false);
});

console.log('\n' + n + ' test groups passed');
