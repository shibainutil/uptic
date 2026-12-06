import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../../theme';
import { stepLayers, STEP_DARK_GREEN, STEP_GOLD } from './stepColors';

/** Horizontal progress bar: its right end is the goal; dark green over it above the goal; gold + star at 200 %. */
export function StepBar({ steps, goal }: { steps: number; goal: number }) {
  const L = stepLayers(steps, goal);
  return (
    <View style={styles.wrap}>
      <View style={styles.track}>
        {L.gold ? (
          <View style={[styles.fill, { width: '100%', backgroundColor: STEP_GOLD }]} />
        ) : (
          <>
            <View style={[styles.fill, { width: `${L.base * 100}%`, backgroundColor: L.baseColor }]} />
            {L.over > 0 && <View style={[styles.fill, { width: `${L.over * 100}%`, backgroundColor: STEP_DARK_GREEN }]} />}
          </>
        )}
      </View>
      {L.gold && <Text style={styles.star}>⭐</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, height: 16, justifyContent: 'center' },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.surface2, overflow: 'hidden' },
  // Layers share one row slot: the later one is drawn over the first, from the left.
  fill: { position: 'absolute', left: 0, top: 0, height: 6, borderRadius: 3 },
  star: { position: 'absolute', left: -5, top: 0, fontSize: 14, lineHeight: 16 },
});
