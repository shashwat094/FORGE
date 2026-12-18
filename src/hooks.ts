import { useEffect, useMemo, useState } from 'react';
import { useStore, selectActivePlan } from './lib/store';
import { coach } from './lib/suggest';

export function useNow(ms = 1000): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

export function useHydrated(): boolean {
  const [h, setH] = useState(useStore.persist.hasHydrated());
  useEffect(() => {
    const unsub = useStore.persist.onFinishHydration(() => setH(true));
    setH(useStore.persist.hasHydrated());
    return unsub;
  }, []);
  return h;
}

export function useActivePlan() {
  return useStore(selectActivePlan);
}

export function useCoach() {
  const profile = useStore((s) => s.profile);
  const sessions = useStore((s) => s.sessions);
  const body = useStore((s) => s.body);
  const daily = useStore((s) => s.daily);
  const plan = useStore(selectActivePlan);
  const dayKey = new Date().toDateString();
  return useMemo(() => coach({ now: Date.now(), plan, profile, sessions, body, daily }), [plan, profile, sessions, body, daily, dayKey]);
}
