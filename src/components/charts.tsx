import React, { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { C, F } from '../theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
let gid = 0;
const useGid = () => useRef('g' + ++gid).current;

export function useWidth(initial = 300): [number, (e: LayoutChangeEvent) => void] {
  const [w, setW] = useState(initial);
  return [w, (e) => { const n = Math.round(e.nativeEvent.layout.width); if (n > 0 && n !== w) setW(n); }];
}

/* ---------------- ring ---------------- */
export function Ring({ size = 120, stroke = 12, progress, colors = [C.red, C.orange], children, animated = true, track = C.surface3 }: {
  size?: number; stroke?: number; progress: number; colors?: [string, string]; children?: ReactNode; animated?: boolean; track?: string;
}) {
  const id = useGid();
  const p = Math.max(0, Math.min(1, isFinite(progress) ? progress : 0));
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (animated) Animated.timing(a, { toValue: p, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [p, animated, a]);
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const common = { cx: size / 2, cy: size / 2, r, stroke: `url(#${id})`, strokeWidth: stroke, strokeLinecap: 'round' as const, fill: 'none', strokeDasharray: circ, rotation: -90, origin: `${size / 2}, ${size / 2}` };
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors[0]} />
            <Stop offset="1" stopColor={colors[1]} />
          </LinearGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        {animated ? (
          <AnimatedCircle {...common} strokeDashoffset={a.interpolate({ inputRange: [0, 1], outputRange: [circ, 0] })} />
        ) : (
          <Circle {...common} strokeDashoffset={circ * (1 - p)} />
        )}
      </Svg>
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>{children}</View>
    </View>
  );
}

/* ---------------- line chart ---------------- */
export interface Pt { x: number; y: number }
export function LineChart({ data, avg, height = 170, color = C.red, target, targetLabel, format = (n: number) => String(Math.round(n * 10) / 10), xLabel, minY, maxY }: {
  data: Pt[]; avg?: Pt[]; height?: number; color?: string; target?: number; targetLabel?: string; format?: (n: number) => string; xLabel?: (x: number) => string; minY?: number; maxY?: number;
}) {
  const [w, onLayout] = useWidth();
  const [sel, setSel] = useState<number | null>(null);
  const id = useGid();
  const padL = 36, padR = 10, padT = 14, padB = 22;
  const calc = useMemo(() => {
    if (!data.length) return null;
    const ys = data.map((d) => d.y).concat(avg ? avg.map((d) => d.y) : [], target !== undefined ? [target] : []);
    let lo = minY ?? Math.min(...ys), hi = maxY ?? Math.max(...ys);
    if (hi - lo < 1e-6) { lo -= 1; hi += 1; }
    const pad = (hi - lo) * 0.12;
    if (minY === undefined) lo -= pad;
    if (maxY === undefined) hi += pad;
    const x0 = Math.min(...data.map((d) => d.x)), x1 = Math.max(...data.map((d) => d.x));
    return { lo, hi, x0, x1: x1 === x0 ? x0 + 1 : x1 };
  }, [data, avg, target, minY, maxY]);
  if (!calc) return <View style={{ height }} />;
  const iw = w - padL - padR, ih = height - padT - padB;
  const sx = (x: number) => padL + ((x - calc.x0) / (calc.x1 - calc.x0)) * iw;
  const sy = (y: number) => padT + (1 - (y - calc.lo) / (calc.hi - calc.lo)) * ih;
  const path = (pts: Pt[]) => pts.map((p, i) => (i ? 'L' : 'M') + sx(p.x).toFixed(1) + ' ' + sy(p.y).toFixed(1)).join(' ');
  const area = data.length > 1 ? path(data) + ` L${sx(data[data.length - 1].x).toFixed(1)} ${padT + ih} L${sx(data[0].x).toFixed(1)} ${padT + ih} Z` : '';
  const ticks = [0, 0.5, 1].map((t) => calc.lo + (calc.hi - calc.lo) * t);
  const pick = (locX: number) => {
    let best = 0, bd = 1e9;
    data.forEach((d, i) => { const dd = Math.abs(sx(d.x) - locX); if (dd < bd) { bd = dd; best = i; } });
    setSel(best);
  };
  const last = data[data.length - 1];
  const cur = sel !== null ? data[sel] : last;
  return (
    <View onLayout={onLayout}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 }}>
        <Text style={{ fontFamily: F.display, fontSize: 20, color }}>{format(cur.y)}</Text>
        {xLabel ? <Text style={{ fontFamily: F.body, fontSize: 12, color: C.muted, alignSelf: 'flex-end' }}>{xLabel(cur.x)}</Text> : null}
      </View>
      <View
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => pick(e.nativeEvent.locationX)}
        onResponderMove={(e) => pick(e.nativeEvent.locationX)}
        onResponderRelease={() => setSel(null)}
        onResponderTerminate={() => setSel(null)}
      >
        <Svg width={w} height={height}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={color} stopOpacity={0.35} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          {ticks.map((t, i) => (
            <React.Fragment key={i}>
              <Line x1={padL} x2={w - padR} y1={sy(t)} y2={sy(t)} stroke={C.border} strokeWidth={1} strokeDasharray="3 4" />
              <SvgText x={padL - 6} y={sy(t) + 4} fontSize={10} fill={C.dim} textAnchor="end" fontFamily={F.body}>{format(t)}</SvgText>
            </React.Fragment>
          ))}
          {target !== undefined ? (
            <>
              <Line x1={padL} x2={w - padR} y1={sy(target)} y2={sy(target)} stroke={C.green} strokeWidth={1.4} strokeDasharray="6 4" />
              <SvgText x={w - padR} y={sy(target) - 5} fontSize={10} fill={C.green} textAnchor="end" fontFamily={F.bold}>{targetLabel ?? 'goal'}</SvgText>
            </>
          ) : null}
          {area ? <Path d={area} fill={`url(#${id})`} /> : null}
          {avg && avg.length > 1 ? <Path d={path(avg)} stroke={C.text} strokeOpacity={0.55} strokeWidth={1.6} fill="none" strokeDasharray="2 3" /> : null}
          {data.length > 1 ? <Path d={path(data)} stroke={color} strokeWidth={2.6} fill="none" strokeLinejoin="round" strokeLinecap="round" /> : null}
          {data.length <= 40 ? data.map((d, i) => <Circle key={i} cx={sx(d.x)} cy={sy(d.y)} r={3} fill={C.bg} stroke={color} strokeWidth={1.8} />) : null}
          <Circle cx={sx(cur.x)} cy={sy(cur.y)} r={6} fill={color} stroke={C.bg} strokeWidth={2.5} />
          {sel !== null ? <Line x1={sx(cur.x)} x2={sx(cur.x)} y1={padT} y2={padT + ih} stroke={color} strokeOpacity={0.5} strokeWidth={1} /> : null}
        </Svg>
      </View>
    </View>
  );
}

/* ---------------- bar chart ---------------- */
export function BarChart({ data, height = 140, format = (n: number) => String(Math.round(n)), highlightLast = true, color = C.red }: {
  data: { label: string; value: number; color?: string }[]; height?: number; format?: (n: number) => string; highlightLast?: boolean; color?: string;
}) {
  const [w, onLayout] = useWidth();
  const padB = 20, padT = 18;
  const max = Math.max(1, ...data.map((d) => d.value));
  const n = Math.max(1, data.length);
  const gap = 8;
  const bw = Math.max(8, (w - gap * (n - 1)) / n);
  const ih = height - padB - padT;
  return (
    <View onLayout={onLayout}>
      <Svg width={w} height={height}>
        {data.map((d, i) => {
          const h = Math.max(d.value > 0 ? 3 : 0, (d.value / max) * ih);
          const x = i * (bw + gap);
          const last = highlightLast && i === data.length - 1;
          const fill = d.color ?? (last ? color : color + '66');
          return (
            <React.Fragment key={i}>
              <Rect x={x} y={padT + ih - h} width={bw} height={h} rx={5} fill={fill} />
              {d.value > 0 ? <SvgText x={x + bw / 2} y={padT + ih - h - 5} fontSize={9.5} fill={last ? C.text : C.muted} textAnchor="middle" fontFamily={F.bold}>{format(d.value)}</SvgText> : null}
              <SvgText x={x + bw / 2} y={height - 5} fontSize={9.5} fill={C.dim} textAnchor="middle" fontFamily={F.body}>{d.label}</SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
    </View>
  );
}

/* ---------------- sparkline ---------------- */
export function Sparkline({ values, width = 80, height = 28, color = C.red }: { values: number[]; width?: number; height?: number; color?: string }) {
  if (values.length < 2) return <View style={{ width, height }} />;
  const lo = Math.min(...values), hi = Math.max(...values);
  const span = hi - lo || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (width - 4) + 2, height - 3 - ((v - lo) / span) * (height - 6)]);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const lp = pts[pts.length - 1];
  return (
    <Svg width={width} height={height}>
      <Path d={d} stroke={color} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <Circle cx={lp[0]} cy={lp[1]} r={2.8} fill={color} />
    </Svg>
  );
}

/* ---------------- heatmap ---------------- */
export function Heatmap({ cols }: { cols: { key: string; sets: number; future: boolean }[][] }) {
  const [w, onLayout] = useWidth();
  const gap = 4;
  const cell = Math.min(26, Math.floor((w - gap * (cols.length - 1)) / cols.length));
  const shade = (n: number) => (n <= 0 ? C.surface2 : n < 14 ? C.red + '55' : n < 24 ? C.red + 'AA' : C.red);
  return (
    <View onLayout={onLayout} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      {cols.map((col, i) => (
        <View key={i}>
          {col.map((c) => (
            <View key={c.key} style={{ width: cell, height: cell, borderRadius: 6, marginBottom: gap, backgroundColor: c.future ? 'transparent' : shade(c.sets), borderWidth: c.future ? 1 : 0, borderColor: C.border }} />
          ))}
        </View>
      ))}
    </View>
  );
}
