import { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { colors, font, spacing } from '../../theme';
import { stepLayers, STEP_DARK_GREEN, STEP_GOLD } from './stepColors';

export interface ChartBar { key: string; value: number; label: string }

const H = 170;
const PAD = { l: 34, r: 6, t: 8, b: 22 };

function niceStep(max: number) {
  const raw = max / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * mag;
}
const fmtK = (v: number) => (v === 0 ? '0' : v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : `${v}`);

/** Bars colored like the habit markers; a dashed line marks the goal. Tap a bar to read it. */
export function StepsBarChart({ bars, goal, firstLabel, lastLabel }: { bars: ChartBar[]; goal: number; firstLabel: string; lastLabel: string }) {
  const [w, setW] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const top = Math.max(goal * 1.05, ...bars.map((b) => Math.min(b.value, goal * 2)));
  const step = niceStep(top);
  const yMax = Math.ceil(top / step) * step;
  const plotW = Math.max(1, w - PAD.l - PAD.r);
  const slot = plotW / Math.max(1, bars.length);
  const bw = Math.max(2, Math.min(22, slot * 0.7));
  const y = (v: number) => PAD.t + (1 - Math.min(v, yMax) / yMax) * (H - PAD.t - PAD.b);
  const ticks = Array.from({ length: Math.round(yMax / step) + 1 }, (_, i) => i * step);
  const selected = sel != null ? bars[sel] : null;

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <Text style={styles.readout}>
        {selected ? `${selected.label} · ${Math.round(selected.value).toLocaleString()}` : ' '}
      </Text>
      {w > 0 && (
        <Pressable onPress={(e) => setSel(Math.max(0, Math.min(bars.length - 1, Math.floor((e.nativeEvent.locationX - PAD.l) / slot))))}>
          <Svg width={w} height={H}>
            {ticks.map((t) => (
              <G key={t}>
                <Line x1={PAD.l} x2={w - PAD.r} y1={y(t)} y2={y(t)} stroke={colors.border} strokeWidth={1} />
                <SvgText x={PAD.l - 6} y={y(t) + 4} fill={colors.textMuted} fontSize={10} textAnchor="end">{fmtK(t)}</SvgText>
              </G>
            ))}
            {bars.map((b, i) => {
              const L = stepLayers(b.value, goal);
              const x = PAD.l + i * slot + (slot - bw) / 2;
              const dim = sel != null && sel !== i ? 0.45 : 1;
              const baseTop = y(Math.min(b.value, goal));
              const yBase = y(0);
              if (b.value <= 0) return null;
              return (
                <G key={b.key} opacity={dim}>
                  {L.gold ? (
                    <Rect x={x} y={y(goal * 2)} width={bw} height={yBase - y(goal * 2)} rx={bw / 4} fill={STEP_GOLD} />
                  ) : (
                    <>
                      <Rect x={x} y={baseTop} width={bw} height={Math.max(1, yBase - baseTop)} rx={bw / 4} fill={L.baseColor} />
                      {L.over > 0 && <Rect x={x} y={y(goal * (1 + L.over))} width={bw} height={baseTop - y(goal * (1 + L.over))} fill={STEP_DARK_GREEN} />}
                    </>
                  )}
                </G>
              );
            })}
            <Line x1={PAD.l} x2={w - PAD.r} y1={y(goal)} y2={y(goal)} stroke={colors.text} strokeWidth={1} strokeDasharray="4 4" strokeOpacity={0.6} />
            <SvgText x={PAD.l} y={H - 5} fill={colors.textMuted} fontSize={10} textAnchor="start">{firstLabel}</SvgText>
            <SvgText x={w - PAD.r} y={H - 5} fill={colors.textMuted} fontSize={10} textAnchor="end">{lastLabel}</SvgText>
          </Svg>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  readout: { color: colors.text, fontSize: font.sm, fontWeight: '600', textAlign: 'center', marginBottom: spacing.xs },
});
