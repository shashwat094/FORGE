import * as Haptics from 'expo-haptics';
import { Vibration } from 'react-native';
import { useStore } from './lib/store';

const on = () => useStore.getState().settings.haptics;
const safe = (p: Promise<unknown>) => { p.catch(() => undefined); };

export const hap = {
  tap: () => { if (on()) safe(Haptics.selectionAsync()); },
  light: () => { if (on()) safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)); },
  medium: () => { if (on()) safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)); },
  heavy: () => { if (on()) safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)); },
  success: () => { if (on()) safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)); },
  warn: () => { if (on()) safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)); },
  restDone: () => { if (on()) { Vibration.vibrate([0, 250, 120, 250, 120, 400]); safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)); } },
};
