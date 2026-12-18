import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { ComponentProps, ReactNode, useEffect, useRef, useState } from 'react';
import {
  Animated, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleProp, StyleSheet, Switch, Text, TextInput, TextStyle, View, ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hap } from '../hap';
import { C, F, R } from '../theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/* ---------- text ---------- */
type Variant = 'display' | 'h1' | 'h2' | 'body' | 'small' | 'label' | 'mono';
const VARIANT: Record<Variant, TextStyle> = {
  display: { fontFamily: F.display, fontSize: 34, letterSpacing: 0.5, textTransform: 'uppercase', color: C.text },
  h1: { fontFamily: F.display, fontSize: 24, letterSpacing: 0.4, textTransform: 'uppercase', color: C.text },
  h2: { fontFamily: F.bold, fontSize: 16, color: C.text },
  body: { fontFamily: F.body, fontSize: 14, lineHeight: 20, color: C.text },
  small: { fontFamily: F.body, fontSize: 12, lineHeight: 17, color: C.muted },
  label: { fontFamily: F.bold, fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase', color: C.dim },
  mono: { fontFamily: F.display, fontSize: 18, letterSpacing: 0.5, color: C.text },
};
export function Txt({ v = 'body', color, style, children, numberOfLines, onPress }: {
  v?: Variant; color?: string; style?: StyleProp<TextStyle>; children?: ReactNode; numberOfLines?: number; onPress?: () => void;
}) {
  return <Text onPress={onPress} numberOfLines={numberOfLines} style={[VARIANT[v], color ? { color } : null, style]}>{children}</Text>;
}

/* ---------- press feedback ---------- */
const WRAP_KEYS = ['flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf', 'width', 'height', 'minWidth', 'maxWidth', 'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical', 'position', 'left', 'right', 'top', 'bottom', 'zIndex'] as const;
const MOVE_KEYS = ['margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical', 'position', 'left', 'right', 'top', 'bottom', 'zIndex'];

export function PressScale({ onPress, onLongPress, style, children, disabled, scale = 0.97, haptic = true, label }: {
  onPress?: () => void; onLongPress?: () => void; style?: StyleProp<ViewStyle>; children?: ReactNode; disabled?: boolean; scale?: number; haptic?: boolean; label?: string;
}) {
  const v = useRef(new Animated.Value(1)).current;
  const to = (x: number) => Animated.spring(v, { toValue: x, useNativeDriver: true, speed: 40, bounciness: 6 }).start();
  const flat = (StyleSheet.flatten(style) || {}) as Record<string, unknown>;
  const wrap: Record<string, unknown> = {};
  const inner: Record<string, unknown> = {};
  for (const k of Object.keys(flat)) {
    if ((WRAP_KEYS as readonly string[]).includes(k)) wrap[k] = flat[k];
    if (!MOVE_KEYS.includes(k)) inner[k] = flat[k];
  }
  // when the wrapper owns width/flex, the inner view must fill it
  if (wrap.flex !== undefined || wrap.alignSelf === 'stretch') inner.flex = 1;
  return (
    <Pressable
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={wrap as ViewStyle}
      onPressIn={() => to(scale)}
      onPressOut={() => to(1)}
      onPress={() => { if (haptic) hap.tap(); onPress?.(); }}
      onLongPress={onLongPress}
    >
      <Animated.View style={[inner as ViewStyle, { transform: [{ scale: v }], opacity: disabled ? 0.45 : 1 }]}>{children}</Animated.View>
    </Pressable>
  );
}

export function Button({ title, onPress, icon, variant = 'primary', small, disabled, style, color }: {
  title: string; onPress?: () => void; icon?: IconName; variant?: 'primary' | 'ghost' | 'danger' | 'outline'; small?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; color?: string;
}) {
  const h = small ? 40 : 54;
  const content = (
    <View style={{ height: h, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: small ? 14 : 22 }}>
      {icon ? <Ionicons name={icon} size={small ? 16 : 20} color={variant === 'outline' ? color ?? C.text : '#fff'} style={{ marginRight: 8 }} /> : null}
      <Text style={{ fontFamily: F.bold, fontSize: small ? 13 : 16, color: variant === 'outline' ? color ?? C.text : '#fff', letterSpacing: 0.3 }}>{title}</Text>
    </View>
  );
  if (variant === 'primary') {
    return (
      <PressScale onPress={onPress} disabled={disabled} style={style}>
        <LinearGradient colors={color ? [color, color] : [C.red, C.orange]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: R.md }}>{content}</LinearGradient>
      </PressScale>
    );
  }
  const bg = variant === 'danger' ? '#3A1512' : variant === 'ghost' ? C.surface2 : 'transparent';
  const border = variant === 'outline' ? (color ?? C.border) : variant === 'danger' ? '#5A2420' : 'transparent';
  return (
    <PressScale onPress={onPress} disabled={disabled} style={[{ backgroundColor: bg, borderRadius: R.md, borderWidth: 1.2, borderColor: border }, style]}>
      {variant === 'danger' ? (
        <View style={{ height: h, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 }}>
          {icon ? <Ionicons name={icon} size={18} color="#FF6A5C" style={{ marginRight: 8 }} /> : null}
          <Text style={{ fontFamily: F.bold, fontSize: small ? 13 : 15, color: '#FF6A5C' }}>{title}</Text>
        </View>
      ) : content}
    </PressScale>
  );
}

export function Card({ children, style, onPress }: { children?: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const base: ViewStyle = { backgroundColor: C.surface, borderRadius: R.lg, borderWidth: 1, borderColor: C.border, padding: 16 };
  if (onPress) return <PressScale onPress={onPress} style={[base, style]}>{children}</PressScale>;
  return <View style={[base, style]}>{children}</View>;
}

export function Chip({ label, color = C.muted, icon, solid, small }: { label: string; color?: string; icon?: IconName; solid?: boolean; small?: boolean }) {
  return (
    <View style={{
      flexDirection: 'row', alignItems: 'center', paddingHorizontal: small ? 7 : 10, paddingVertical: small ? 2 : 4, borderRadius: R.pill,
      backgroundColor: solid ? color : color + '22', marginRight: 6,
    }}>
      {icon ? <Ionicons name={icon} size={small ? 10 : 12} color={solid ? '#fff' : color} style={{ marginRight: 4 }} /> : null}
      <Text style={{ fontFamily: F.bold, fontSize: small ? 9.5 : 11, color: solid ? '#fff' : color, letterSpacing: 0.4 }}>{label}</Text>
    </View>
  );
}

export function SectionTitle({ title, action, onAction, style }: { title: string; action?: string; onAction?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22, marginBottom: 10 }, style]}>
      <Txt v="h1" style={{ fontSize: 18 }}>{title}</Txt>
      {action ? <Txt v="small" color={C.red} onPress={onAction} style={{ fontFamily: F.bold, fontSize: 13 }}>{action}</Txt> : null}
    </View>
  );
}

export function Stat({ value, label, color = C.text, icon }: { value: string; label: string; color?: string; icon?: IconName }) {
  return (
    <View style={{ flex: 1 }}>
      {icon ? <Ionicons name={icon} size={16} color={color} style={{ marginBottom: 6 }} /> : null}
      <Text style={{ fontFamily: F.display, fontSize: 26, color, letterSpacing: 0.4 }}>{value}</Text>
      <Txt v="label" style={{ marginTop: 2 }}>{label}</Txt>
    </View>
  );
}

export function ProgressBar({ value, color = C.red, height = 6, track = C.surface3 }: { value: number; color?: string; height?: number; track?: string }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(a, { toValue: Math.max(0, Math.min(1, value)), duration: 600, useNativeDriver: false }).start(); }, [value, a]);
  return (
    <View style={{ height, borderRadius: height, backgroundColor: track, overflow: 'hidden' }}>
      <Animated.View style={{ height, borderRadius: height, backgroundColor: color, width: a.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
    </View>
  );
}

export function Divider() { return <View style={{ height: 1, backgroundColor: C.border, marginVertical: 12 }} />; }

/* ---------- layout ---------- */
export function Screen({ children, title, subtitle, back, right, tabBar, scroll = true, contentStyle }: {
  children?: ReactNode; title?: string; subtitle?: string; back?: boolean; right?: ReactNode; tabBar?: boolean; scroll?: boolean; contentStyle?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const head = (title || back || right) ? (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: 10, paddingBottom: 8 }}>
      {back ? (
        <PressScale onPress={() => router.back()} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
          <Ionicons name="chevron-back" size={22} color={C.text} />
        </PressScale>
      ) : null}
      <View style={{ flex: 1 }}>
        {title ? <Txt v="display" style={{ fontSize: 30 }} numberOfLines={1}>{title}</Txt> : null}
        {subtitle ? <Txt v="small">{subtitle}</Txt> : null}
      </View>
      {right}
    </View>
  ) : null;
  const pad = { paddingTop: insets.top + 6, paddingHorizontal: 18, paddingBottom: (tabBar ? 120 : 40) + insets.bottom };
  if (!scroll) return <View style={[{ flex: 1, backgroundColor: C.bg }, pad]}>{head}{children}</View>;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={[pad, contentStyle]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {head}
        {children}
      </ScrollView>
    </View>
  );
}

export function Row({ icon, title, subtitle, right, onPress, color = C.red, danger }: {
  icon?: IconName; title: string; subtitle?: string; right?: ReactNode; onPress?: () => void; color?: string; danger?: boolean;
}) {
  const inner = (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12 }}>
      {icon ? (
        <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: (danger ? C.red : color) + '1F', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
          <Ionicons name={icon} size={18} color={danger ? C.red : color} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Txt v="h2" color={danger ? C.red : C.text} style={{ fontSize: 15 }}>{title}</Txt>
        {subtitle ? <Txt v="small">{subtitle}</Txt> : null}
      </View>
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={C.dim} /> : null)}
    </View>
  );
  return onPress ? <PressScale onPress={onPress} scale={0.985}>{inner}</PressScale> : inner;
}

export function SwitchRow({ icon, title, subtitle, value, onChange }: { icon?: IconName; title: string; subtitle?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Row icon={icon} title={title} subtitle={subtitle}
      right={<Switch value={value} onValueChange={(v) => { hap.tap(); onChange(v); }} trackColor={{ false: C.surface3, true: C.red + '99' }} thumbColor={value ? C.red : '#8A8A96'} />} />
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { key: T; label: string }[]; value: T; onChange: (k: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: C.surface, borderRadius: R.md, padding: 4, borderWidth: 1, borderColor: C.border }}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <PressScale key={o.key} onPress={() => onChange(o.key)} scale={0.97} style={{ flex: 1, paddingVertical: 10, borderRadius: R.md - 4, backgroundColor: on ? C.red : 'transparent', alignItems: 'center' }}>
            <Text style={{ fontFamily: F.bold, fontSize: 13, color: on ? '#fff' : C.muted }}>{o.label}</Text>
          </PressScale>
        );
      })}
    </View>
  );
}

export function ChoiceRow<T extends string>({ options, value, onChange }: { options: { key: T; label: string }[]; value: T; onChange: (k: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <PressScale key={o.key} onPress={() => onChange(o.key)} scale={0.96} style={{ margin: 4, paddingHorizontal: 14, paddingVertical: 10, borderRadius: R.pill, borderWidth: 1.2, borderColor: on ? C.red : C.border, backgroundColor: on ? C.red + '22' : C.surface }}>
            <Text style={{ fontFamily: F.bold, fontSize: 13, color: on ? C.red : C.muted }}>{o.label}</Text>
          </PressScale>
        );
      })}
    </View>
  );
}

/* ---------- inputs ---------- */
export function Field({ label, value, onChangeText, placeholder, keyboardType, suffix, multiline }: {
  label: string; value: string; onChangeText: (t: string) => void; placeholder?: string; keyboardType?: 'default' | 'numeric' | 'decimal-pad' | 'email-address'; suffix?: string; multiline?: boolean;
}) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ marginBottom: 14 }}>
      <Txt v="label" style={{ marginBottom: 6 }}>{label}</Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderRadius: R.md, borderWidth: 1.4, borderColor: focus ? C.red : C.border, paddingHorizontal: 14 }}>
        <TextInput
          value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={C.dim} keyboardType={keyboardType}
          multiline={multiline} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} selectionColor={C.red}
          style={{ flex: 1, color: C.text, fontFamily: F.med, fontSize: 16, paddingVertical: multiline ? 12 : 14, minHeight: multiline ? 80 : undefined, textAlignVertical: multiline ? 'top' : 'center' }}
        />
        {suffix ? <Txt v="small" style={{ marginLeft: 8 }}>{suffix}</Txt> : null}
      </View>
    </View>
  );
}

/** Numeric input that lets you type "62." without fighting you, with +/- steppers. */
export function NumInput({ value, onChange, step = 1, min = 0, max = 9999, decimals = 1, width = 84, compact, dense, accent = C.red }: {
  value: number; onChange: (n: number) => void; step?: number; min?: number; max?: number; decimals?: number; width?: number; compact?: boolean; dense?: boolean; accent?: string;
}) {
  const fmt = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 10 ** decimals) / 10 ** decimals));
  const [txt, setTxt] = useState(fmt(value));
  const [focus, setFocus] = useState(false);
  useEffect(() => { if (!focus) setTxt(fmt(value)); }, [value, focus]); // eslint-disable-line react-hooks/exhaustive-deps
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const bump = (d: number) => { hap.tap(); const n = clamp(Math.round((value + d) * 100) / 100); onChange(n); setTxt(fmt(n)); };
  const btn = dense ? 28 : compact ? 30 : 34;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <PressScale onPress={() => bump(-step)} haptic={false} style={{ width: btn, height: btn, borderRadius: 10, backgroundColor: C.surface3, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="remove" size={18} color={C.text} />
      </PressScale>
      <TextInput
        value={txt}
        onChangeText={(t) => {
          const clean = t.replace(',', '.').replace(/[^0-9.]/g, '');
          setTxt(clean);
          const n = parseFloat(clean);
          if (!isNaN(n)) onChange(clamp(n));
        }}
        onFocus={() => setFocus(true)}
        onBlur={() => { setFocus(false); const n = parseFloat(txt); const v = isNaN(n) ? value : clamp(n); onChange(v); setTxt(fmt(v)); }}
        keyboardType="decimal-pad" selectTextOnFocus selectionColor={accent}
        style={{
          width, height: btn + 8, marginHorizontal: dense ? 3 : 6, textAlign: 'center', color: C.text, fontFamily: F.display, fontSize: dense ? 17 : compact ? 18 : 22,
          backgroundColor: C.bg, borderRadius: 12, borderWidth: 1.4, borderColor: focus ? accent : C.border, padding: 0,
        }}
      />
      <PressScale onPress={() => bump(step)} haptic={false} style={{ width: btn, height: btn, borderRadius: 10, backgroundColor: accent + '33', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="add" size={18} color={accent} />
      </PressScale>
    </View>
  );
}

/* ---------- bottom sheet ---------- */
export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title?: string; children?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose}><View style={{ flex: 1, backgroundColor: '#000A' }} /></Pressable>
        <View style={{ backgroundColor: C.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20, paddingBottom: 24 + insets.bottom, maxHeight: '88%', borderTopWidth: 1, borderColor: C.border }}>
          <View style={{ alignSelf: 'center', width: 42, height: 4, borderRadius: 2, backgroundColor: C.surface3, marginBottom: 14 }} />
          {title ? <Txt v="h1" style={{ marginBottom: 14 }}>{title}</Txt> : null}
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function EmptyState({ icon, title, text, action, onAction }: { icon: IconName; title: string; text: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 36, paddingHorizontal: 24 }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: C.red + '1F', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
        <Ionicons name={icon} size={32} color={C.red} />
      </View>
      <Txt v="h1" style={{ textAlign: 'center', fontSize: 20 }}>{title}</Txt>
      <Txt v="small" style={{ textAlign: 'center', marginTop: 6, marginBottom: 16 }}>{text}</Txt>
      {action ? <Button title={action} onPress={onAction} small /> : null}
    </View>
  );
}

export function FadeIn({ children, delay = 0, style }: { children?: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(a, { toValue: 1, duration: 420, delay, useNativeDriver: true }).start(); }, [a, delay]);
  return (
    <Animated.View style={[style, { opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}>{children}</Animated.View>
  );
}
