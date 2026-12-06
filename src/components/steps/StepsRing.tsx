import { View, Text, Pressable, StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors, font, radius, spacing } from '../../theme';
import { stepLayers, STEP_DARK_GREEN, STEP_GOLD } from './stepColors';

interface Props {
  steps: number;
  goal: number;
  size?: number;
  strokeWidth?: number;
  /** Tapping the goal box. */
  onGoalPress?: () => void;
}

/** Solid-colour progress ring: red / yellow / green by progress, dark green over 100 %, gold at 200 %. */
export function StepsRing({ steps, goal, size = 200, strokeWidth = 8, onGoalPress }: Props) {
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const cx = size / 2;
  const L = stepLayers(steps, goal);
  const arc = (frac: number, color: string) => (
    <Circle
      cx={cx} cy={cx} r={r} stroke={color} strokeWidth={strokeWidth} fill="none"
      strokeDasharray={`${c * frac} ${c}`} strokeLinecap="butt"
      transform={`rotate(-90 ${cx} ${cx})`}
    />
  );
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={cx} cy={cx} r={r} stroke={colors.surface2} strokeWidth={strokeWidth} fill="none" />
        {L.gold ? arc(1, STEP_GOLD) : (
          <>
            {L.base > 0 && arc(L.base, L.baseColor)}
            {L.over > 0 && arc(L.over, STEP_DARK_GREEN)}
          </>
        )}
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <Text style={[styles.steps, { fontSize: size * 0.19 }]}>{steps.toLocaleString()}</Text>
        <Pressable onPress={onGoalPress} hitSlop={8} style={styles.goalBox}>
          <Text style={styles.goal}>🎯 {goal.toLocaleString()}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  steps: { color: colors.text, fontWeight: '700' },
  goalBox: {
    marginTop: spacing.xs, paddingHorizontal: spacing.md, paddingVertical: 3,
    borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface2,
  },
  goal: { color: colors.textMuted, fontSize: font.sm, fontWeight: '600' },
});
